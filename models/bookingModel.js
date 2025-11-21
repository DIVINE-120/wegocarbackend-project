const db = require('../config/db');

const Booking = {
  findById: (id, callback) => {
    const sql = "SELECT * FROM bookings WHERE id = ?";
    db.query(sql, [id], callback);
  },

  cancel: (id, callback) => {
    const sql = "UPDATE bookings SET status = 'cancelled' WHERE id = ?";
    db.query(sql, [id], callback);
  },

  create: (data, callback) => {
    const { user_id, vehicle_id, start_date, end_date, price } = data;
    const sql = `
      INSERT INTO bookings (user_id, vehicle_id, start_date, end_date, price, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `;
    db.query(sql, [user_id, vehicle_id, start_date, end_date, price], callback);
  },

  findByUser: (user_id, callback) => {
    const sql = "SELECT * FROM bookings WHERE user_id = ?";
    db.query(sql, [user_id], callback);
  },

  findAll: callback => {
    const sql = "SELECT * FROM bookings";
    db.query(sql, callback);
  }
};

module.exports = Booking;
