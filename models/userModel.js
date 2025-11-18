const db = require('../config/db');

const User = {
  register: (data, callback) => {
    const { name, email, phone, password, role, id_number, license_number } = data;
    const sql = `
      INSERT INTO users (name, email, phone, password, role, id_number, license_number)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    db.query(sql, [name, email, phone, password, role, id_number, license_number], callback);
  },

  findByEmail: (email, callback) => {
    const sql = 'SELECT * FROM users WHERE email = ?';
    db.query(sql, [email], callback);
  },

  findById: (id, callback) => {
    const sql = 'SELECT * FROM users WHERE id = ?';
    db.query(sql, [id], callback);
  },

  updateProfile: (id, data, callback) => {
    const fields = [];
    const values = [];

    if (data.name) { fields.push('name = ?'); values.push(data.name); }
    if (data.phone) { fields.push('phone = ?'); values.push(data.phone); }
    if (data.id_number) { fields.push('id_number = ?'); values.push(data.id_number); }
    if (data.license_number) { fields.push('license_number = ?'); values.push(data.license_number); }

    if (fields.length === 0) return callback(null, { message: 'Nothing to update' });

    const sql = `UPDATE users SET ${fields.join(', ')} WHERE id = ?`;
    values.push(id);
    db.query(sql, values, callback);
  }
};

module.exports = User;
