const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload'); // Multer middleware
const nodemailer = require('nodemailer');
require('dotenv').config();

// ----------------- Nodemailer Setup -----------------
const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,          // Use 587 instead of 465
    secure: false,      // false for TLS
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    },
    tls: {
        rejectUnauthorized: false
    }
});

transporter.verify((err, success) => {
    if (err) console.log('Email server error:', err);
    else console.log('Email server ready');
});

// ----------------- Upload Route -----------------
router.post('/', (req, res) => {
    upload.single('image')(req, res, function(err) {
        if (err) {
            if (err instanceof multer.MulterError) {
                return res.status(400).json({ error: 'Multer Error: ' + err.message });
            } else {
                return res.status(400).json({ error: err.message });
            }
        }

        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        // Send email after successful upload
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: process.env.EMAIL_USER, // can change recipient
            subject: 'New File Uploaded',
            text: `File uploaded successfully: ${req.file.filename}`
        };

        transporter.sendMail(mailOptions, (error, info) => {
            if (error) {
                return res.status(500).json({ error: 'Email error: ' + error.message });
            }
            res.json({ message: 'File uploaded and email sent!', file: req.file.filename });
        });
    });
});

module.exports = router;
