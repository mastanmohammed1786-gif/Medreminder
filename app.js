// Client-side Storage Key
const STORAGE_KEY = 'med_reminders_data';

const medForm = document.getElementById('medForm');
const medList = document.getElementById('medList');
const emptyState = document.getElementById('emptyState');
const mainAlarm = document.getElementById('mainAlarm');
const alarmOverlay = document.getElementById('alarmOverlay');
const volumeControl = document.getElementById('volumeControl');
const setReminderBtn = document.getElementById('setReminderBtn');
const scanInput = document.getElementById('scanInput');
const capturePreview = document.getElementById('capturePreview');
const previewImg = document.getElementById('previewImg');
const captureOptions = document.getElementById('captureOptions');
const optionsList = document.getElementById('optionsList');
const btnText = document.getElementById('btnText');
const spinner = document.getElementById('spinner');

let medications = [];
let activeAlarmMed = null;
let retriggerInterval = null;
let voiceRepeatInterval = null;
let isAudioUnlocked = false;
let currentCapturedImg = null;
let recordedAudioBlob = null;
let mediaRecorder = null;
let audioChunks = [];
let customSoundBase64 = null;

const VOICE_TRANSLATIONS = {
    'en-US': { intro: "It is time to take your medicine.", name: "Medicine Name", dosage: "Dosage", outro: "Please take your medicine now.", test: "Voice test successful" },
    'hi-IN': { intro: "आपकी दवा लेने का समय हो गया है।", name: "दवा का नाम", dosage: "खुराक", outro: "कृपया अभी अपनी दवा लें।", test: "आवाज़ परीक्षण सफल रहा" },
    'te-IN': { intro: "మీ మందు తీసుకునే సమయం వచ్చింది.", name: "మందు పేరు", dosage: "మోతాదు", outro: "దయచేసి ఇప్పుడు మీ మందు తీసుకోండి.", test: "వాయిస్ పరీక్ష విజయవంతమైంది" },
    'ta-IN': { intro: "உங்கள் மருந்து எடுத்துக்கொள்ள வேண்டிய நேரம் இது.", name: "மருந்தின் பெயர்", dosage: "மருந்தின் அளவு", outro: "தயவுசெய்து இப்போது உங்கள் மருந்தை எடுத்துக் கொள்ளுங்கள்.", test: "குரல் சோதனை வெற்றிகரமாக முடிந்தது" },
    'kn-IN': { intro: "ನಿಮ್ಮ ಔಷಧಿಯನ್ನು ತೆಗೆದುಕೊಳ್ಳುವ ಸಮಯ ಬಂದಿದೆ.", name: "ಔಷಧಿಯ ಹೆಸರು", dosage: "ಡೋಸೇಜ್", outro: "ದಯವಿಟ್ಟು ಈಗ ನಿಮ್ಮ ಔಷಧಿಯನ್ನು ತೆಗೆದುಕೊಳ್ಳಿ.", test: "ಧ್ವನಿ ಪರೀಕ್ಷೆ ಯಶಸ್ವಿಯಾಗಿದೆ" },
    'ml-IN': { intro: "നിങ്ങളുടെ മരുന്ന് കഴിക്കാനുള്ള സമയമായി.", name: "മരുന്നിന്റെ പേര്", dosage: "ഡോസേജ്", outro: "ദയവಾಯಿ ഇപ്പോൾ നിങ്ങളുടെ മരുന്ന് കഴിക്കുക.", test: "ശബ്ദ പരിശോധന വിജയിച്ചു" },
    'bn-IN': { intro: "আপনার ওষুধ নেওয়ার সময় হয়েছে।", name: "ওষুধের নাম", dosage: "ডোজ", outro: "দয়া করে এখন আপনার ওষুধ নিন।", test: "ভয়েস টেস্ট সফল হয়েছে" },
    'mr-IN': { intro: "तुमची औषध घेण्याची वेळ झाली आहे.", name: "औषधाचे नाव", dosage: "डोस", outro: "कृपया आता तुमचे औषध घ्या.", test: "आवाज चाचणी यशस्वी झाली" },
    'ur-PK': { intro: "آپ کی دوا لینے کا وقت ہو گیا ہے۔", name: "दवा का नाम", dosage: "خوراک", outro: "براہ کرم اب اپنی دوا لیں۔", test: "آواز کا ٹیسٹ کامیاب رہا" }
};

// 1. Fetch and Display Medications
function fetchMedications() {
    const data = localStorage.getItem(STORAGE_KEY);
    medications = data ? JSON.parse(data) : [];
    console.log("Medications loaded from storage:", medications.length);
    
    const searchTerm = (document.getElementById('searchTerm')?.value || "").toLowerCase();
    const filterCat = document.getElementById('filterCategory')?.value || "All";
    const filterStat = document.getElementById('filterStatus')?.value || "All";
    
    const filteredMeds = medications.filter(med => {
        const matchesSearch = med.name.toLowerCase().includes(searchTerm);
        const matchesCat = filterCat === 'All' || med.category === filterCat;
        const matchesStat = filterStat === 'All' || med.status === filterStat;
        return matchesSearch && matchesCat && matchesStat;
    });

    renderMedications(filteredMeds);
    renderGallery();
}

function saveMedications() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(medications));
}

function renderMedications(meds) {
    console.log("Rendering reminders:", meds.length);
    if (meds.length === 0) {
        emptyState.classList.remove('d-none');
        medList.innerHTML = '';
        return;
    }
    
    emptyState.classList.add('d-none');
    // Sort meds by time for better UX
    const sortedMeds = [...meds].sort((a, b) => a.time.localeCompare(b.time));

    medList.innerHTML = sortedMeds.map(med => `
        <tr id="med-row-${med.id}">
            <td class="ps-4">
                <div class="d-flex align-items-center">
                    ${med.image ? `<img src="${med.image}" class="rounded me-2" style="width: 40px; height: 40px; object-fit: cover; border: 1px solid #ddd;">` : `<div class="icon-box-sm me-2"><i class="bi bi-capsule"></i></div>`}
                    <div>
                        <div class="fw-bold text-dark">${med.name}</div>
                        <div class="text-muted small">${med.category || 'Other'} ${med.expiryDate ? '• Exp: '+med.expiryDate : ''}</div>
                    </div>
                </div>
                ${med.status === 'completed' ? '<span class="badge bg-success stat-badge">Taken Today</span>' : ''}
            </td>
            <td>${med.dosage}</td>
            <td><span class="med-time-badge">${med.time}</span></td>
            <td id="countdown-${med.id}" class="small fw-medium">Calculating...</td>
            <td class="text-end">
                <button class="btn btn-sm btn-link text-primary p-0 me-3" onclick="showMedDetails('${med.id}')">
                    <i class="bi bi-info-circle-fill"></i>
                </button>
                <button class="btn btn-sm btn-link text-danger p-0" onclick="deleteMed('${med.id}')">
                    <i class="bi bi-trash3"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

// Voice Recording Logic
const startRecordBtn = document.getElementById('startRecordBtn');
const stopRecordBtn = document.getElementById('stopRecordBtn');
const recordStatus = document.getElementById('recordStatus');
const recordPreview = document.getElementById('recordPreview');

startRecordBtn.onclick = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    audioChunks = [];
    mediaRecorder.ondataavailable = (e) => audioChunks.push(e.data);
    mediaRecorder.onstop = () => {
        recordedAudioBlob = new Blob(audioChunks, { type: 'audio/ogg; codecs=opus' });
        const url = URL.createObjectURL(recordedAudioBlob);
        recordPreview.src = url;
        recordPreview.classList.remove('d-none');
        recordStatus.innerText = "Recording ready!";
    };
    mediaRecorder.start();
    startRecordBtn.classList.add('d-none');
    stopRecordBtn.classList.remove('d-none');
    recordStatus.innerText = "Recording...";
};

stopRecordBtn.onclick = () => {
    mediaRecorder.stop();
    startRecordBtn.classList.remove('d-none');
    stopRecordBtn.classList.add('d-none');
};

medForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Convert blobs to base64 for storage
    const recordedVoiceBase64 = recordedAudioBlob ? await blobToBase64(recordedAudioBlob) : null;
    const customSoundFile = document.getElementById('medCustomSound').files[0];
    const customSoundData = customSoundFile ? await blobToBase64(customSoundFile) : null;

    const newMed = {
        id: Date.now().toString(),
        name: document.getElementById('medName').value.trim(),
        dosage: document.getElementById('dosage').value,
        expiryDate: document.getElementById('expiryDate').value,
        medType: document.getElementById('medType').value,
        instructions: document.getElementById('instructions').value,
        category: document.getElementById('medCategory').value,
        notes: document.getElementById('medNotes').value,
        repeatDays: Array.from(document.querySelectorAll('.day-check:checked')).map(cb => cb.value),
        intervalValue: document.getElementById('intervalValue').value,
        intervalType: document.getElementById('intervalType').value,
        image: currentCapturedImg,
        recordedVoice: recordedVoiceBase64,
        customSound: customSoundData,
        snoozeDuration: document.getElementById('snoozeDuration').value,
        alertMode: document.getElementById('alertMode').value,
        time: document.getElementById('medTime').value,
        warned: false, 
        triggeredDate: null, 
        status: 'active'
    };

    btnText.textContent = "Saving...";
    // Simulate minor delay for UI/UX satisfaction
    setTimeout(() => {
        medications.push(newMed);
        saveMedications();
        renderMedications(medications);
        medForm.reset();
        currentCapturedImg = null;
        capturePreview.classList.add('d-none');
        recordedAudioBlob = null;
        recordPreview.classList.add('d-none');
        recordStatus.innerText = "No recording";

        // Success Animation
        spinner.classList.add('d-none');
        btnText.classList.remove('d-none');
        btnText.textContent = "Saved Successfully!";
        setReminderBtn.classList.add('btn-success-animation');

        setTimeout(() => {
            btnText.textContent = "Set Reminder";
            setReminderBtn.classList.remove('btn-success-animation');
        }, 2000);
    }, 800);

    // Request notification permission if not already granted
    if (Notification.permission === "default") {
        Notification.requestPermission();
    }
});

function blobToBase64(blob) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
    });
}

// 3. Delete Medication
function deleteMed(id) {
    if (confirm("Remove this reminder?")) {
        medications = medications.filter(m => m.id !== id);
        saveMedications();
        renderMedications(medications);
    }
}

// 4. Real-time Reminder Engine
function updateEngine() {
    const now = new Date();
    const todayStr = now.toDateString();
    const currentHHMM = now.getHours().toString().padStart(2, '0') + ":" + 
                         now.getMinutes().toString().padStart(2, '0');
    
    updateClock();

    medications.forEach(med => {
        const currentDay = now.toLocaleDateString('en-US', { weekday: 'short' });
        const isScheduledToday = !med.repeatDays || med.repeatDays.length === 0 || med.repeatDays.includes(currentDay);
        
        const [h, m] = med.time.split(':');
        const targetDate = new Date();
        targetDate.setHours(parseInt(h), parseInt(m), 0, 0);

        const diff = targetDate.getTime() - now.getTime();
        const minutesRemaining = Math.floor(diff / 60000);
        const secondsRemaining = Math.floor((diff % 60000) / 1000);

        const cdElement = document.getElementById(`countdown-${med.id}`);
        const rowElement = document.getElementById(`med-row-${med.id}`);
        
        if (cdElement && rowElement) {
            if (diff < 0) {
                // If it passed more than 1 minute ago, it's "Passed", else it's "Active"
                cdElement.innerText = diff < -60000 ? "Passed" : "Triggering...";
                rowElement.className = "";
            } else {
                const minPart = minutesRemaining > 0 ? `${minutesRemaining}m ` : "";
                cdElement.innerText = `${minPart}${secondsRemaining}s`;
                
                if (minutesRemaining < 5) {
                    rowElement.className = "row-red";
                    if (!cdElement.innerHTML.includes('Due Soon')) {
                        cdElement.innerHTML += ' <span class="badge bg-danger due-soon-badge">Due Soon</span>';
                    }
                } else if (minutesRemaining < 10) {
                    rowElement.className = "row-orange";
                } else {
                    rowElement.className = "";
                }
            }
        }

        // 1-Minute Warning
        if (minutesRemaining === 0 && secondsRemaining === 59 && med.status === 'active' && !med.warned && document.getElementById('warningToggle').checked) {
            document.getElementById('warningSound').play();
            med.warned = true;
        }

        // Alarm Trigger
        if (isScheduledToday && currentHHMM === med.time && med.triggeredDate !== todayStr + " " + currentHHMM) {
            triggerAlarm(med);
        }
    });
}

function triggerAlarm(med) {
    if (activeAlarmMed) return; // Don't overlap alarms
    activeAlarmMed = med;

    // 1. Prevent duplicate firing: Mark as triggered for this specific minute immediately
    const now = new Date();
    const todayStr = now.toDateString();
    const currentHHMM = now.getHours().toString().padStart(2, '0') + ":" + 
                         now.getMinutes().toString().padStart(2, '0');
    med.triggeredDate = todayStr + " " + currentHHMM;
    saveMedications();
    
    const soundFile = localStorage.getItem('selectedSound') || document.getElementById('soundSelector').value;
    const soundPath = med.customSound || `sounds/${soundFile}`;
    
    console.log(`Attempting to trigger alarm with sound: ${soundPath}`);
    
    // Prepare Sound with Volume
    mainAlarm.src = soundPath;
    mainAlarm.load();

    // Feature 7: Continue alarm sound until stopped
    if (med.alertMode === 'alarm' || med.alertMode === 'both') {
        mainAlarm.volume = volumeControl.value;
    } else {
        mainAlarm.volume = 0; // Muted if voice only
    }

    mainAlarm.loop = true;
    
    const playPromise = mainAlarm.play();
    if (playPromise !== undefined) {
        playPromise.catch(err => {
            console.error(`Error playing alarm sound [${soundPath}]:`, err);
        });
    }

    // Visuals
    document.getElementById('popupMedName').innerText = med.name;
    document.getElementById('popupMedDosage').innerText = med.dosage;
    document.getElementById('popupScheduledTime').innerText = med.time;
    document.getElementById('popupMedDetails').innerText = `${med.category || 'Other'} | ${med.medType || ''} | ${med.instructions || ''} ${med.notes ? '\nNote: ' + med.notes : ''}`;
    
    const popupImg = document.getElementById('popupMedImg');
    if (med.image) {
        popupImg.src = med.image;
        popupImg.classList.remove('d-none');
    } else {
        popupImg.classList.add('d-none');
    }

    alarmOverlay.classList.remove('d-none');

    // 2. Clear any existing speech queue to prevent English "pre-speech" or overlaps
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }

    // 3. Language & Template Selection
    const langCode = localStorage.getItem('voiceLanguage') || 'en-US';
    const t = VOICE_TRANSLATIONS[langCode] || VOICE_TRANSLATIONS['en-US'];
    console.log("Selected language:", langCode);
    
    // 4. Build final text ONLY ONCE
    let finalSpeechText = `${t.intro} ${t.name}: ${med.name}. ${t.dosage}: ${med.dosage}. `;
    if (med.instructions && med.instructions.trim() !== "") {
        finalSpeechText += `${med.instructions}. `;
    }
    finalSpeechText += t.outro;

    const speed = parseFloat(document.getElementById('voiceSpeed')?.value || 1);
    const vol = parseFloat(document.getElementById('voiceVolume')?.value || 0.6);

    const speakReminder = () => {
        if ('speechSynthesis' in window && activeAlarmMed && activeAlarmMed.id === med.id) {
            const voices = window.speechSynthesis.getVoices();
            const bestVoice = voices.find(v => v.lang.startsWith(langCode.split('-')[0])) || 
                              voices.find(v => v.lang.startsWith('en'));
            
            console.log("Selected voice:", bestVoice ? bestVoice.name : "System Default");
            console.log("Final text being spoken:", finalSpeechText);

            // Use recorded voice if available, otherwise TTS
            if (med.recordedVoice) {
                const recordedAudio = new Audio(med.recordedVoice);
                recordedAudio.volume = vol;
                recordedAudio.onended = () => {
                    if (activeAlarmMed && activeAlarmMed.id === med.id) {
                        voiceRepeatInterval = setTimeout(speakReminder, 1000);
                    }
                };
                recordedAudio.play();
            } else {
                const msg = new SpeechSynthesisUtterance(finalSpeechText);
                msg.volume = vol; 
                msg.rate = speed;

                if (bestVoice) {
                    msg.voice = bestVoice;
                    msg.lang = bestVoice.lang;
                }

                msg.onend = () => {
                    if (activeAlarmMed && activeAlarmMed.id === med.id) {
                        voiceRepeatInterval = setTimeout(speakReminder, 1000);
                    }
                };
                window.speechSynthesis.speak(msg);
            }
        }
    };

    // Feature 7: Continue voice announcement until stopped
    if (med.alertMode === 'voice' || med.alertMode === 'both') {
        speakReminder();
    }

    // Browser Notification
    if (Notification && Notification.permission === "granted") {
        let notificationBody = "Dosage: " + med.dosage;
        if (med.instructions) notificationBody += " | " + med.instructions;
        
        new Notification("MedReminder: Time for " + med.name, {
            body: notificationBody,
            icon: "https://cdn-icons-png.flaticon.com/512/822/822143.png"
        });
    }

    // Mobile Vibration
    if (navigator.vibrate) navigator.vibrate([500, 200, 500, 200, 500]);

    // Repeat Logic (30-second nag if not acknowledged)
    retriggerInterval = setInterval(() => {
        if (mainAlarm.paused) {
            const p = mainAlarm.play();
            if (p) p.catch(() => {});
        }
        if (navigator.vibrate) navigator.vibrate(500);
    }, 30000);
}

window.handleAlarm = (action) => {
    mainAlarm.pause();
    mainAlarm.currentTime = 0;
    clearInterval(retriggerInterval);
    clearTimeout(voiceRepeatInterval);
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }
    alarmOverlay.classList.add('d-none');

    const now = new Date();
    const todayStr = now.toDateString();
    const timeStr = now.getHours().toString().padStart(2, '0') + ":" + now.getMinutes().toString().padStart(2, '0');

    // Update local object to prevent immediate re-trigger
    activeAlarmMed.triggeredDate = todayStr + " " + timeStr;

    if (action === 'snooze') {
        // Snooze for 5 minutes
        const snoozeMinutes = parseInt(activeAlarmMed.snoozeDuration) || 5;
        const now = new Date(); // Re-declaration fixed internally if needed, but keeping logic same
        now.setMinutes(now.getMinutes() + snoozeMinutes);
        const snoozeTime = now.getHours().toString().padStart(2, '0') + ":" + 
                           now.getMinutes().toString().padStart(2, '0');
        
        activeAlarmMed.time = snoozeTime;
        activeAlarmMed.warned = false;
        activeAlarmMed.triggeredDate = null; // Allow re-trigger for snooze time
    }

    if (action === 'taken') {
        activeAlarmMed.status = 'completed';
    }

    // Update memory and LocalStorage
    const idx = medications.findIndex(m => m.id === activeAlarmMed.id);
    if (idx !== -1) {
        medications[idx] = activeAlarmMed;
    }
    saveMedications();
    renderMedications(medications);
    activeAlarmMed = null;
};

// Settings Helpers
window.previewSound = () => {
    const errorEl = document.getElementById('audioError');
    errorEl.classList.add('d-none');
    
    const soundFile = document.getElementById('soundSelector').value;
    const soundPath = `sounds/${soundFile}`;
    
    console.log(`Testing sound: ${soundPath}`);
    
    mainAlarm.src = soundPath;
    mainAlarm.load();
    mainAlarm.volume = volumeControl.value;
    mainAlarm.loop = false;
    const p = mainAlarm.play();
    if (p !== undefined) {
        p.catch((err) => {
            console.error(`Test Sound failed for [${soundPath}]:`, err);
            errorEl.textContent = `Error: Missing file ${soundFile}`;
            errorEl.classList.remove('d-none');
        });
    }
    localStorage.setItem('selectedSound', soundFile);
};

volumeControl.addEventListener('input', () => {
    mainAlarm.volume = volumeControl.value;
});

window.requestNotificationPermission = () => {
    Notification.requestPermission().then(permission => {
        if (permission === "granted") alert("Notifications Enabled!");
    });
};

document.getElementById('customSoundInput').onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
        const url = URL.createObjectURL(file);
        mainAlarm.src = url;
        alert("Custom alarm sound loaded for this session!");
    }
};

function updateClock() {
    const now = new Date();
    const clockEl = document.getElementById('live-clock');
    const dateEl = document.getElementById('live-date');
    
    if (clockEl) clockEl.innerText = now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'});
    if (dateEl) dateEl.innerText = now.toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'});
    document.getElementById('popupCurrentTime').innerText = now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
}

window.debugVoices = () => {
    if (!('speechSynthesis' in window)) {
        console.error("Speech Synthesis not supported in this browser.");
        const list = document.getElementById('detectedVoicesList');
        if (list) list.innerHTML = '<div class="text-danger">Speech Synthesis Not Supported</div>';
        return;
    }
    
    const voices = window.speechSynthesis.getVoices();
    
    // 1. Update the Settings UI List
    const list = document.getElementById('detectedVoicesList');
    if (list && voices.length > 0) {
        list.innerHTML = voices.map(v => 
            `<div class="border-bottom py-1">${v.lang} - ${v.name} ${v.default ? '<b>[Default]</b>' : ''}</div>`
        ).join('');
    }

    // 2. Update Language Selector Labels
    const langSelector = document.getElementById('langSelector');
    if (langSelector) {
        Array.from(langSelector.options).forEach(option => {
            const langPrefix = option.value.split('-')[0];
            const voiceExists = voices.some(v => v.lang.startsWith(langPrefix));
            let cleanLabel = option.text.replace(' (Voice Not Available)', '');
            
            if (!voiceExists && option.value !== 'en-US') {
                option.text = cleanLabel + ' (Voice Not Available)';
            } else {
                option.text = cleanLabel;
            }
        });
    }

    console.group("--- Available Speech Synthesis Voices ---");
    voices.forEach((v, i) => console.log(`${i+1}. ${v.name} (${v.lang})`));
    console.groupEnd();

    const requiredLangs = [
        { code: 'te-IN', name: 'Telugu' },
        { code: 'ta-IN', name: 'Tamil' },
        { code: 'kn-IN', name: 'Kannada' },
        { code: 'ml-IN', name: 'Malayalam' },
        { code: 'bn-IN', name: 'Bengali' },
        { code: 'mr-IN', name: 'Marathi' },
        { code: 'ur-IN', name: 'Urdu' }
    ];

    console.group("--- Regional Language Verification ---");
    requiredLangs.forEach(lang => {
        const found = voices.some(v => v.lang.startsWith(lang.code.split('-')[0]));
        if (found) {
            console.log(`✅ ${lang.name} (${lang.code}): Available`);
        } else {
            console.warn(`❌ ${lang.name} (${lang.code}): NOT FOUND on this device/browser`);
        }
    });
    console.groupEnd();
};

window.saveLanguage = () => {
    const selector = document.getElementById('langSelector');
    const lang = selector.value;
    const selectedOptionText = selector.options[selector.selectedIndex].text;

    localStorage.setItem('voiceLanguage', lang);
    
    if (selectedOptionText.includes('(Voice Not Available)')) {
        const langName = selectedOptionText.replace(' (Voice Not Available)', '');
        alert(`Your device does not have a native ${langName} voice installed.\n\nPlease install the language speech pack in Windows System Settings (Time & Language > Speech) or choose another language.`);
    }
};

window.testVoice = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    
    const langCode = localStorage.getItem('voiceLanguage') || 'en-US';
    const t = VOICE_TRANSLATIONS[langCode] || VOICE_TRANSLATIONS['en-US'];
    const voices = window.speechSynthesis.getVoices();
    const bestVoice = voices.find(v => v.lang.startsWith(langCode.split('-')[0])) || 
                      voices.find(v => v.lang.startsWith('en'));

    const msg = new SpeechSynthesisUtterance(t.test);
    if (bestVoice) {
        msg.voice = bestVoice;
        msg.lang = bestVoice.lang;
    }
    msg.volume = parseFloat(document.getElementById('voiceVolume')?.value || 1);
    msg.rate = parseFloat(document.getElementById('voiceSpeed')?.value || 1);
    window.speechSynthesis.speak(msg);
};

// Listen for voices loading asynchronously
if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = debugVoices;
}

// Global interaction listener to "unlock" audio for the browser session
document.addEventListener('click', () => {
    if (isAudioUnlocked) return;

    // Ensure mainAlarm has a dummy source so the unlock play() doesn't reject immediately
    if (!mainAlarm.src || mainAlarm.src === window.location.href) {
        const soundFile = localStorage.getItem('selectedSound') || 'classic-bell.mp3';
        mainAlarm.src = `sounds/${soundFile}`;
        mainAlarm.load();
    }

    // Playing and immediately pausing audio on user click allows future script-initiated play() calls
    mainAlarm.play().then(() => {
        mainAlarm.pause();
        mainAlarm.currentTime = 0;
        isAudioUnlocked = true;
    }).catch(() => {});
}, { once: true });

// --- AI MEDICINE CAMERA CAPTURE & AUTO-FILL LOGIC ---
scanInput.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    console.log("Image captured"); // Requirement 2
    const reader = new FileReader();
    reader.onload = async (event) => {
        const dataUrl = event.target.result;
        currentCapturedImg = dataUrl;
        previewImg.src = dataUrl;
        capturePreview.classList.remove('d-none');
        
        const medicineName = await detectMedicineName(dataUrl); // Requirement 6
        if (medicineName) {
            document.getElementById('medName').value = medicineName; // Requirement 3 & 7
        } else {
            alert("Medicine name not detected. Please enter manually.");
        }
    };
    reader.readAsDataURL(file);
};

window.selectMedicine = (name) => {
    document.getElementById('medName').value = name;
    captureOptions.classList.add('d-none');
};

// Initialization
setInterval(updateEngine, 1000); // Check every second for countdown precision
fetchMedications();
initAutocomplete();
if (typeof applyAccessibilitySettings === 'function') applyAccessibilitySettings();
// Initialize Language Selector
const savedLang = localStorage.getItem('voiceLanguage') || 'en-US';
if (document.getElementById('langSelector')) {
    document.getElementById('langSelector').value = savedLang;
}

// --- LIVE MEDICINE CAMERA LOGIC ---
let currentStream = null;
let currentFacingMode = 'environment';

const startLiveCamera = async () => {
    if (currentStream) stopLiveCamera();
    try {
        currentStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: currentFacingMode }
        });
        const video = document.getElementById('videoFeed');
        video.srcObject = currentStream;
        // Mirror the preview if using the front camera
        video.style.transform = currentFacingMode === 'user' ? 'scaleX(-1)' : 'scaleX(1)';
        
        document.getElementById('liveCameraContainer').classList.remove('d-none');
        capturePreview.classList.add('d-none'); // Hide captured preview while live
    } catch (err) {
        console.error("Camera Access Error:", err);
        alert("Camera access denied or not available. Falling back to gallery.");
        document.getElementById('scanInput').click();
    }
};

const stopLiveCamera = () => {
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
    document.getElementById('videoFeed').srcObject = null;
    document.getElementById('liveCameraContainer').classList.add('d-none');
};

document.getElementById('liveCameraBtn').addEventListener('click', startLiveCamera);
document.getElementById('closeCameraBtn').addEventListener('click', stopLiveCamera);
document.getElementById('switchCameraBtn').addEventListener('click', () => {
    currentFacingMode = currentFacingMode === 'environment' ? 'user' : 'environment';
    startLiveCamera();
});

document.getElementById('takeSnapshotBtn').addEventListener('click', async () => {
    const video = document.getElementById('videoFeed');
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    
    // Handle mirroring for canvas if using front camera
    if (currentFacingMode === 'user') {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    const dataUrl = canvas.toDataURL('image/jpeg');
    console.log("Image captured"); // Requirement 2
    currentCapturedImg = dataUrl;
    previewImg.src = dataUrl;
    capturePreview.classList.remove('d-none');
    
    stopLiveCamera();
    const medicineName = await detectMedicineName(dataUrl); // Requirement 6
    if (medicineName) {
        document.getElementById('medName').value = medicineName; // Requirement 3 & 7
    } else {
        alert("Medicine name not detected. Please enter manually.");
    }
});

// --- AI AUTO-FILL & OCR LOGIC ---
// Expanded Smart Medicine Database (Brands & Generics)
const MEDICINE_DB = [
    "Paracetamol", "Ibuprofen", "Amoxicillin", "Metformin", "Atorvastatin",
    "Amlodipine", "Omeprazole", "Losartan", "Albuterol", "Gabapentin",
    "Sertraline", "Levothyroxine", "Lisinopril", "Hydrochlorothiazide", "Montelukast",
    "Azithromycin", "Prednisone", "Fluticasone", "Furosemide", "Rosuvastatin",
    "Pantoprazole", "Escitalopram", "Duloxetine", "Meloxicam", "Clopidogrel",
    "Cyclobenzaprine", "Trazodone", "Warfarin", "Carvedilol", "Tramadol",
    "Aspirin", "Clonazepam", "Ciprofloxacin", "Doxycycline", "Metoprolol",
    "Dolo 650", "Crocin Advance", "Calpol", "Augmentin", "Combiflam", 
    "Vicks Action 500", "Limcee", "Zincovit", "Cetirizine", "Allegra",
    "Telmisartan", "Glycomet", "Janumet", "Lipitor", "Nexium", "Zantac",
    "Pan 40", "Omez", "Digene", "Saridon", "Combiflam", "Meftal Spas",
    "Digoxin", "Warfarin", "Ecosprin", "Ativan", "Xanax", "Zoloft",
    "Dart", "Avil", "Dexona", "Betadine", "Volini", "Moov",
    "Clavam 625", "Taxim-O", "Azithral", "Wikoryl", "Solvin Cold",
    "Okacet", "Levocet", "Montair LC", "Rantac", "Pantocid",
    "Thyronorm", "Liv.52", "Cystone", "Septilin"
];

function levenshteinDistance(s, t) {
    if (!s.length) return t.length;
    if (!t.length) return s.length;
    const arr = [];
    for (let i = 0; i <= t.length; i++) {
        arr[i] = [i];
        for (let j = 1; j <= s.length; j++) {
            arr[i][j] = i === 0 ? j : Math.min(
                arr[i - 1][j] + 1,
                arr[i][j - 1] + 1,
                arr[i - 1][j - 1] + (s[j - 1] === t[i - 1] ? 0 : 1)
            );
        }
    }
    return arr[t.length][s.length];
}

function smartSearch(query, list) {
    if (!query) return [];
    const q = query.toLowerCase().trim();
    const scored = list.map(item => {
        const lowerItem = item.toLowerCase();
        let score = 100;
        if (lowerItem === q) score = 0;
        else if (lowerItem.startsWith(q)) score = 1;
        else if (lowerItem.includes(q)) score = 5;
        else {
            const dist = levenshteinDistance(q, lowerItem);
            if (dist <= 2) score = 10 + dist;
        }
        return { item, score };
    });
    return scored.filter(s => s.score < 20).sort((a, b) => a.score - b.score).map(s => s.item).slice(0, 5);
}

function initAutocomplete() {
    const input = document.getElementById('medName');
    const container = document.createElement('div');
    container.id = 'autocomplete-list';
    container.className = 'autocomplete-items d-none';
    if (input && input.parentElement) {
        input.parentElement.style.position = 'relative';
        input.parentElement.appendChild(container);
        input.addEventListener('input', function() {
            const matches = smartSearch(this.value, MEDICINE_DB);
            container.innerHTML = '';
            if (matches.length === 0 || this.value.length < 2) return container.classList.add('d-none');
            container.classList.remove('d-none');
            matches.forEach(m => {
                const div = document.createElement('div');
                div.innerText = m;
                div.onclick = () => { input.value = m; container.classList.add('d-none'); };
                container.appendChild(div);
            });
        });
        document.addEventListener('click', (e) => { if (e.target !== input) container.classList.add('d-none'); });
    }
}

async function detectMedicineName(imageFile) { // Requirement 5
    console.log("OCR started"); // Requirement 2
    
    const scanBtn = document.querySelector('[onclick*="scanInput.click()"]');
    const originalHtml = scanBtn.innerHTML;
    // Requirement 8: Scanning status
    scanBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Scanning image...`;
    scanBtn.disabled = true;

    try {
        const result = await Tesseract.recognize(imageFile, 'eng');
        const text = result.data.text;
        console.log("OCR result:", text); // Requirement 2

        // Update debug UI elements if they exist
        if (document.getElementById('rawDetectedText')) document.getElementById('rawDetectedText').innerText = text;
        if (document.getElementById('ocrAnalysisInfo')) document.getElementById('ocrAnalysisInfo').classList.remove('d-none');

        const lines = text.split('\n')
            .map(l => l.trim())
            .filter(l => l.length > 2)
            .filter(l => {
                // Blacklist to ignore unrelated text like batch numbers, MRP, addresses, etc.
                const blacklist = [
                    /\b(batch|b\.?no|lot|bno)\b/i,
                    /\bm\.?r\.?p\.?\b/i,
                    /\b(mfg|exp|mfd|expiry|dated|date)\b/i,
                    /\b(road|street|plot|industrial|regd|office|h\.o\.|mktg|area|dist|lane|nagar)\b/i,
                    /\b(lic|licence|l\.no|mf\.lic|mlno)\b/i,
                    /\b(tel|fax|phone|customer|care|mail|email|www|http)\b/i,
                    /\b(inc|pvt|ltd|corp|pharmaceuticals|labs|limited)\b/i,
                    /\d{8,}/ // Barcode numbers
                ];
                return !blacklist.some(rx => rx.test(l));
            })
            .map(l => l.replace(/[®™]/g, '').trim()); // Clean common symbols

        if (lines.length === 0) {
            // Requirement 8: Detection failed status
            scanBtn.innerHTML = `<i class="bi bi-exclamation-triangle-fill me-1"></i> Detection failed`;
            setTimeout(() => {
                scanBtn.innerHTML = originalHtml;
                scanBtn.disabled = false;
            }, 3000);
            return null;
        }

        let rawName = lines[0];
        // AI Correction: Find closest match from database for OCR text
        const matches = smartSearch(rawName, MEDICINE_DB);
        
        // If confidence is high (exact match or very close), use the DB name
        const medicineName = matches.length > 0 ? matches[0] : rawName; 

        console.log("Detected medicine:", medicineName); // Requirement 2
        
        // Requirement 8: Success status
        scanBtn.innerHTML = `<i class="bi bi-check-circle-fill me-1"></i> Medicine detected successfully`;
        setTimeout(() => {
            scanBtn.innerHTML = originalHtml;
            scanBtn.disabled = false;
        }, 3000);

        // Show multiple candidates if found to allow user correction
        if (lines.length > 1) {
            captureOptions.classList.remove('d-none');
            optionsList.innerHTML = lines.slice(0, 5).map(name => 
                `<button type="button" class="btn btn-sm btn-outline-primary" onclick="selectMedicine('${name.replace(/'/g, "\\'")}')">${name}</button>`
            ).join('');
        }

        return medicineName;

    } catch (err) {
        console.error("OCR Analysis failed:", err);
        // Requirement 8: Detection failed status
        scanBtn.innerHTML = `<i class="bi bi-exclamation-triangle-fill me-1"></i> Detection failed`;
        setTimeout(() => {
            scanBtn.innerHTML = originalHtml;
            scanBtn.disabled = false;
        }, 3000);
        return null;
    } 
}

// --- PHASE 3 HELPER FUNCTIONS ---
window.showMedDetails = (id) => {
    const med = medications.find(m => m.id === id);
    if (!med) return;
    
    const modalBody = document.getElementById('detailsModalBody');
    modalBody.innerHTML = `
        <div class="row">
            <div class="col-md-5 mb-3">
                ${med.image ? `<img src="${med.image}" class="img-fluid rounded shadow-sm">` : '<div class="bg-light p-5 text-center rounded"><i class="bi bi-capsule fs-1 opacity-25"></i></div>'}
            </div>
            <div class="col-md-7">
                <h3 class="fw-bold mb-0">${med.name}</h3>
                <span class="badge bg-primary-soft text-primary mb-3">${med.category || 'Other'}</span>
                <p><strong>Dosage:</strong> ${med.dosage}</p>
                <p><strong>Instructions:</strong> ${med.instructions || 'None'}</p>
                <p><strong>Notes:</strong> ${med.notes || 'No special notes'}</p>
                <p><strong>Schedule:</strong> ${med.repeatDays?.join(', ') || 'Daily'} at ${med.time}</p>
                <p><strong>Interval:</strong> Every ${med.intervalValue} ${med.intervalType}</p>
            </div>
        </div>
    `;
    new bootstrap.Modal(document.getElementById('medDetailsModal')).show();
};

function renderGallery() {
    const gallery = document.getElementById('imageGallery');
    if (!gallery) return;
    
    const medsWithImages = medications.filter(m => m.image);
    if (medsWithImages.length === 0) {
        gallery.innerHTML = '<div class="col-12 text-muted text-center py-4">No captured images yet.</div>';
        return;
    }

    gallery.innerHTML = medsWithImages.map(med => `
        <div class="col-6 col-md-3 col-lg-2">
            <div class="position-relative overflow-hidden rounded-3 border gallery-item shadow-sm">
                <img src="${med.image}" class="img-fluid" style="height: 120px; width: 100%; object-fit: cover;">
                <div class="position-absolute bottom-0 start-0 end-0 bg-dark bg-opacity-75 text-white small p-1 text-center">${med.name}</div>
                <button class="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0 m-1" onclick="deleteGalleryImage('${med.id}')">
                    <i class="bi bi-x"></i>
                </button>
            </div>
        </div>
    `).join('');
}

window.deleteGalleryImage = (id) => {
    if (confirm("Delete this medicine photo?")) {
        const med = medications.find(m => m.id === id);
        if (med) {
            med.image = null;
            saveMedications();
            fetchMedications();
        }
    }
};
