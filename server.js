const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'medications.json');

app.use(express.json());
app.use(express.static(path.join(__dirname)));
app.use('/sounds', express.static(path.join(__dirname, 'sounds')));

// Persistence Layer Initialization
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]));
}

// API Endpoints
app.get('/api/medications', (req, res) => {
    const data = JSON.parse(fs.readFileSync(DATA_FILE));
    res.json(data);
});

app.post('/api/medications', (req, res) => {
    const meds = JSON.parse(fs.readFileSync(DATA_FILE));
    const newMed = { ...req.body, id: Date.now().toString() };
    meds.push(newMed);
    fs.writeFileSync(DATA_FILE, JSON.stringify(meds, null, 2));
    res.status(201).json(newMed);
});

// Update medication (status, last triggered, etc.)
app.put('/api/medications/:id', (req, res) => {
    const meds = JSON.parse(fs.readFileSync(DATA_FILE));
    const index = meds.findIndex(m => m.id === req.params.id);
    if (index !== -1) {
        meds[index] = { ...meds[index], ...req.body };
        fs.writeFileSync(DATA_FILE, JSON.stringify(meds, null, 2));
        return res.json(meds[index]);
    }
    res.status(404).json({ message: 'Medication not found' });
});

app.delete('/api/medications/:id', (req, res) => {
    let meds = JSON.parse(fs.readFileSync(DATA_FILE));
    meds = meds.filter(m => m.id !== req.params.id);
    fs.writeFileSync(DATA_FILE, JSON.stringify(meds, null, 2));
    res.status(204).send();
});

// Serve Sound Assets from the root sounds directory
app.get('/sounds/:filename', (req, res) => {
    const filePath = path.join(__dirname, 'sounds', req.params.filename);
    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).json({ error: 'Sound file not found', path: filePath });
    }
});

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`
    🚀 MedReminder Pro running at http://localhost:${PORT}
    ---------------------------------------------------
    Ensure you have the following files in the /sounds/ folder:
    - classic-bell.mp3, digital-alarm.mp3, soft-chime.mp3, emergency-alert.mp3
    ---------------------------------------------------
    `);
});
