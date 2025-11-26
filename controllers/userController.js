const bcrypt = require('bcryptjs');
const db = require('../config/db');
const fs = require('fs');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const jwt = require("jsonwebtoken");
// Email transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});


transporter.verify((err, success) => {
  if (err) console.error('❌ Email transporter error:', err);
  else console.log('✅ Email transporter is ready');
});

// REGISTER

exports.registerUser = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;
    const idDocument = req.files?.id_document?.[0];
    const driverLicense = req.files?.driver_license?.[0];

    // Validate required files
    if (!idDocument || !driverLicense) {
      return res.status(400).json({ message: 'ID Document and Driver License are required' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Only allow 'user' or 'admin' roles
    let userRole = 'user'; // default
    if (role && role.toLowerCase() === 'admin') userRole = 'admin';

    // Insert user into DB
    const sql = `
      INSERT INTO users 
      (name, email, phone, password, role, id_document, driver_license) 
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
      name,
      email,
      phone,
      hashedPassword,
      userRole,
      idDocument.filename,
      driverLicense.filename
    ];

    db.query(sql, values, async (err, result) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: 'Database error', error: err });
      }

      // Create JWT token for newly registered user
      const token = jwt.sign(
        {
          id: result.insertId,
          email,
          role: userRole
        },
        process.env.SECRET_KEY,
        { expiresIn: '1d' }
      );

      // Try sending email
      try {
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: email,
          subject: 'Welcome to WeGoCar! 🚗 Registration Successful',
          text: `Hello ${name},

Thank you for registering with WeGoCar 🚗.
Your account has been successfully created and you can now access all our services.

If you have any questions, feel free to contact our team.

Welcome to the WeGoCar family!
Best regards,
WeGoCar Support Team`
        });

        return res.json({
          message: 'User registered successfully',
          role: userRole,
          emailStatus: 'Sent',
          token,
          user: {
            id: result.insertId,
            name,
            email,
            phone,
            role: userRole
          }
        });

      } catch (emailErr) {
        console.error(emailErr);

        return res.json({
          message: 'User registered successfully',
          role: userRole,
          emailStatus: 'Failed',
          token,
          user: {
            id: result.insertId,
            name,
            email,
            phone,
            role: userRole
          }
        });
      }
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Server error' });
  }
};

// LOGIN/////////////////////
//////////////////////////////
// LOGIN
exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    const [rows] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
    if (rows.length === 0) return res.status(400).json({ message: 'Invalid email or password' });

    const user = rows[0];

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid email or password' });

    // Use SECRET_KEY from .env
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.SECRET_KEY,
      { expiresIn: '1d' }
    );

    res.status(200).json({
      message: 'Login successful',
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};


// GET ALL USERS (Admin only)
exports.getAllUsers = async () => {
  const [rows] = await db
    .promise()
    .query('SELECT id, name, email, phone, role, created_at FROM users ORDER BY id ASC');

  // Ensure created_at is converted to ISO string
  const users = rows.map(user => ({
    ...user,
    created_at: user.created_at ? new Date(user.created_at).toISOString() : null
  }));

  return users;
};
// Promote user to driver

////////////////////////////////////
////////PROMOTE TO DRIVERS
exports.promoteToDriver = async (req, res) => {
  try {
    const userId = req.params.id;

    // 1. Update role in users table
    await db.promise().query(
      "UPDATE users SET role = 'driver' WHERE id = ?",
      [userId]
    );

    // 2. Check if driver already exists
    const [exists] = await db.promise().query(
      "SELECT * FROM drivers WHERE user_id = ?",
      [userId]
    );

    // 3. If driver does not exist, insert into drivers table
    if (exists.length === 0) {
      await db.promise().query(
        "INSERT INTO drivers (user_id, experience_years, license_number, status) VALUES (?, 0, '', 'active')",
        [userId]
      );
    }

    res.json({ message: "User promoted to driver successfully!" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};
/////////////////////////////////
///////////////////////////////////
exports.demoteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    // 1. Update role
    await db.promise().query(
      "UPDATE users SET role = 'user' WHERE id = ?",
      [userId]
    );

    // 2. Remove from drivers table
    await db.promise().query(
      "DELETE FROM drivers WHERE user_id = ?",
      [userId]
    );

    res.json({ message: "Driver demoted to user successfully!" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

exports.updateDriver = async (req, res) => {
  const driverId = req.params.id; // from URL
  const { experience_years, license_number, status } = req.body;
  const photo = req.file ? req.file.filename : null;

  try {
    // Build SQL query dynamically
    let sql = "UPDATE drivers SET experience_years = ?, license_number = ?, status = ?";
    let values = [experience_years, license_number, status];

    if (photo) {
      sql += ", photo = ?";
      values.push(photo);
    }

    sql += " WHERE user_id = ?";
    values.push(driverId);

    await db.promise().query(sql, values);

    // Fetch updated driver info
    const [updatedRows] = await db.promise().query(
      `SELECT u.id, u.name, d.photo, d.experience_years, d.license_number, d.status
       FROM users u
       LEFT JOIN drivers d ON u.id = d.user_id
       WHERE u.id = ?`,
      [driverId]
    );

    res.status(200).json({
      message: "Driver updated successfully!",
      updatedDriver: updatedRows[0]
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};




// Delete user
exports.deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;
    await db.promise().query("DELETE FROM users WHERE id = ?", [userId]);
    // ✅ Always return status 200 for successful delete
    res.status(200).json({ message: "User deleted successfully!" });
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



// RESET PASSWORD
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

// UPDATE PROFILE
exports.updateProfile = async (req, res) => {
  const { name, phone } = req.body;
  const idDocument = req.files?.id_document?.[0];
  const driverLicense = req.files?.driver_license?.[0];

  let fields = [];
  let values = [];

  if (name) { fields.push('name = ?'); values.push(name); }
  if (phone) { fields.push('phone = ?'); values.push(phone); }
  if (idDocument) { fields.push('id_document = ?'); values.push(idDocument.filename); }
  if (driverLicense) { fields.push('driver_license = ?'); values.push(driverLicense.filename); }

  if (fields.length === 0) return res.status(400).json({ message: 'Nothing to update' });

  const sql = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;
  values.push(req.user.id); // from auth middleware

  db.query(sql, values, (err) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });
    res.json({ message: 'Profile updated successfully' });
  });
};
////////////
// controllers/userController.js
exports.getDrivers = async (req, res) => {
  try {
    const [drivers] = await db.promise().query(
      `SELECT u.id, u.name, d.photo, d.experience_years, d.license_number, d.status
       FROM users u
       LEFT JOIN drivers d ON u.id = d.user_id
       WHERE u.role = 'driver'`
    );

    res.status(200).json(drivers); // frontend expects array directly
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error", error: err.message });
  }
};


