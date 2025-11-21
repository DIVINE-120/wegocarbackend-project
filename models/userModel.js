const db = require('../config/db');

const User = {
  // Register a user (admin can assign role)
  register: (data, callback) => {
    const { name, email, phone, password, role = 'user', id_number = null, license_number = null } = data;

    // Ensure role is valid
    const validRoles = ['user', 'driver', 'admin'];
    const assignedRole = validRoles.includes(role) ? role : 'user';

    const sql = `
      INSERT INTO users (name, email, phone, password, role, id_number, license_number)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(
      sql,
      [name, email, phone, password, assignedRole, id_number, license_number],
      callback
    );
  },

  // Find user by email
  findByEmail: (email, callback) => {
    const sql = 'SELECT * FROM users WHERE email = ?';
    db.query(sql, [email], callback);
  },

  // Find user by id
  findById: (id, callback) => {
    const sql = 'SELECT * FROM users WHERE id = ?';
    db.query(sql, [id], callback);
  },

  // Update profile (users can update their own profile)
  updateProfile: (id, data, callback) => {
    const fields = [];
    const values = [];

    if (data.name) fields.push('name = ?'), values.push(data.name);
    if (data.phone) fields.push('phone = ?'), values.push(data.phone);
    if (data.id_number) fields.push('id_number = ?'), values.push(data.id_number);
    if (data.license_number) fields.push('license_number = ?'), values.push(data.license_number);

    if (data.role) fields.push('role = ?'), values.push(data.role); // only admin should change this at controller level

    if (fields.length === 0) return callback(null, { message: 'Nothing to update' });

    const sql = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;
    values.push(id);
    db.query(sql, values, callback);
  },

  // Admin can assign driver role
  assignRole: (id, role, callback) => {
    const validRoles = ['user', 'driver', 'admin'];
    if (!validRoles.includes(role)) return callback(new Error('Invalid role'));
    const sql = 'UPDATE users SET role = ? WHERE id = ?';
    db.query(sql, [role, id], callback);
  }
};

module.exports = User;
