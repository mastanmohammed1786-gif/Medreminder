const Tesseract = require('tesseract.js');
const path = require('path');

exports.scanPrescription = async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'No image uploaded' });

    try {
        const imagePath = path.join(__dirname, '../', req.file.path);
        const result = await Tesseract.recognize(imagePath, 'eng');
        const text = result.data.text;

        // Basic Logic to extract info (In production, use NLP like OpenAI or regex)
        const lines = text.split('\n').filter(l => l.trim().length > 2);
        
        res.json({
            medicineName: lines[0] || '',
            dosage: lines.find(l => l.toLowerCase().includes('mg')) || '',
            instructions: text.substring(0, 200)
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'OCR Processing failed' });
    }
};