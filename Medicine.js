const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    medicineName: { type: String, required: true },
    dosage: { type: String, required: true },
    category: { type: String, default: 'pill' },
    scheduleType: { type: String, default: 'daily' },
    reminderTime: { type: String, required: true }, // HH:mm format
    notes: String,
    customRingtone: String,
    medicineImage: String,
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    history: [{ date: String, status: String }]
}, { timestamps: true });

module.exports = mongoose.model('Medicine', medicineSchema);