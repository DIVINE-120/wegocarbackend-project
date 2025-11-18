const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db'); // MySQL connection
const nodemailer = require('nodemailer');
require('dotenv').config();
const { OAuth2Client } = require('google-auth-library');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Helper: send email
const sendEmail = async (to, subject, text, html) => {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });

  return transporter.sendMail({
    from: `"WeGo Car" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html
  });
};
// ============================
// REGISTER USER
// ============================
exports.registerUser = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      role = 'user',
      id_number,
      license_number
    } = req.body || {}; // default empty object

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Format phone (optional)
    let formattedPhone = phone;
    if (!phone.startsWith('+250') && phone.length === 10 && phone.startsWith('0')) {
      formattedPhone = '+250' + phone.slice(1);
    }

    // Check if email exists
    const [existingEmail] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
    if (existingEmail.length > 0) return res.status(400).json({ message: 'Email already registered' });

    // Check if phone exists
    const [existingPhone] = await db.promise().query('SELECT * FROM users WHERE phone = ?', [formattedPhone]);
    if (existingPhone.length > 0) return res.status(400).json({ message: 'Phone number already registered' });

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user
    const [result] = await db.promise().query(
      `INSERT INTO users (name, email, phone, password, role, id_number, license_number)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, email, formattedPhone, hashedPassword, role, id_number, license_number]
    );

    // Send welcome email (optional)
    try {
      await sendEmail(
        email,
        'Welcome to WeGo Car🚗',
        `Hello ${name}, your account has been successfully created!`,
        `<p>Hello <b>${name}</b>,</p><p>Your account has been successfully created!</p>`
      );
    } catch (emailErr) {
      console.error('Email failed:', emailErr);
    }

    res.status(201).json({
      message: 'User registered successfully',
      user: { id: result.insertId, name, email, phone: formattedPhone, role }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// LOGIN USER
// ============================
exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) return res.status(400).json({ message: 'Email and password required' });

    const [users] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) return res.status(404).json({ message: 'User not found' });

    const user = users[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid password' });

    // Generate JWT
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.SECRET_KEY, {
      expiresIn: '1d'
    });

    res.status(200).json({
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// FORGOT PASSWORD
// ============================
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email required' });

    const [users] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) return res.status(404).json({ message: 'User not found' });

    const user = users[0];
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Save reset code
    await db.promise().query('UPDATE users SET reset_code = ? WHERE id = ?', [resetCode, user.id]);

    // Send reset code via email
    try {
      await sendEmail(
        email,
        'WeGo Car Password Reset',
        `Your reset code is: ${resetCode}`,
        `<p>Your password reset code is: <b>${resetCode}</b></p>`
      );
      res.status(200).json({ message: 'Password reset code sent to email' });
    } catch (emailErr) {
      console.error('❌ Email sending failed:', emailErr);
      res.status(500).json({ message: 'Failed to send reset code', email_error: emailErr.message });
    }

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// RESET PASSWORD
// ============================
exports.resetPassword = async (req, res) => {
  try {
    const { email, reset_code, newPassword } = req.body;
    if (!email || !reset_code || !newPassword)
      return res.status(400).json({ message: 'Missing required fields' });

    const [users] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) return res.status(404).json({ message: 'User not found' });

    const user = users[0];
    if (user.reset_code !== reset_code) return res.status(400).json({ message: 'Invalid reset code' });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.promise().query('UPDATE users SET password = ?, reset_code = NULL WHERE id = ?', [hashedPassword, user.id]);

    res.status(200).json({ message: 'Password reset successful' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
// ============================
// UPDATE PROFILE
// ============================
exports.updateProfile = async (req, res) => {
  try {
    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ message: 'No data provided' });
    }

    const { name, phone, id_number, license_number } = req.body;
    const userId = req.user.id;

    const fields = [];
    const values = [];

    if (name) { fields.push('name = ?'); values.push(name); }
    if (phone) { fields.push('phone = ?'); values.push(phone); }
    if (id_number) { fields.push('id_number = ?'); values.push(id_number); }
    if (license_number) { fields.push('license_number = ?'); values.push(license_number); }

    if (fields.length === 0) return res.status(400).json({ message: 'Nothing to update' });

    const sql = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;
    values.push(userId);

    await db.promise().query(sql, values);

    const [updated] = await db.promise().query(
      'SELECT id, name, email, phone, role FROM users WHERE id = ?',
      [userId]
    );

    res.status(200).json({ message: 'Profile updated successfully', user: updated[0] });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// SOCIAL LOGIN (optional)
// ============================
exports.socialLogin = async (req, res) => {
  try {
    const { email, name, social_id } = req.body || {};

    if (!email || !social_id) {
      return res.status(400).json({ message: 'Email and social_id are required' });
    }

    // Check if user exists
    const [users] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
    let user;

    if (users.length === 0) {
      // Register new user if doesn't exist
      const [result] = await db.promise().query(
        'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
        [name || 'Social User', email, null, 'user']
      );
      user = { id: result.insertId, name: name || 'Social User', email, role: 'user' };
    } else {
      user = users[0];
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.SECRET_KEY,
      { expiresIn: '1d' }
    );

    res.status(200).json({
      message: 'Social login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
// ============================
// SOCIAL LOGIN (Google)
// ============================
exports.socialLogin = async (req, res) => {
  try {
    const { id_token } = req.body;
    if (!id_token) return res.status(400).json({ message: 'ID token required' });

    // Verify token with Google
    const ticket = await client.verifyIdToken({
      idToken: id_token,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    const { email, name, sub: social_id } = payload;

    if (!email) return res.status(400).json({ message: 'Google token has no email' });

    // Check if user already exists
    const [users] = await db.promise().query('SELECT * FROM users WHERE social_id = ? OR email = ?', [social_id, email]);

    let user;
    if (users.length > 0) {
      user = users[0]; // existing user
    } else {
      // Create new user
      const [result] = await db.promise().query(
        'INSERT INTO users (name, email, role, social_id) VALUES (?, ?, ?, ?)',
        [name, email, 'user', social_id]
      );
      user = { id: result.insertId, name, email, role: 'user', social_id };
    }

    // Generate JWT
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.SECRET_KEY, {
      expiresIn: '1d'
    });

    res.status(200).json({
      message: 'Google login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });

  } catch (err) {
    console.error('Google login failed:', err);
    res.status(500).json({ message: 'Google login failed', error: err.message });
  }
};
