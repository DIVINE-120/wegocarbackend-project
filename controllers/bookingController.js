const db = require('../config/db');

// Create a new booking
exports.createBooking = (req, res) => {
  let {
    user_id,
    vehicle_id,
    driver_id,
    type,
    pickup_location,
    dropoff_location,
    start_datetime,
    end_datetime,
    duration_hours,
    price,
    extras
  } = req.body;

  if (!user_id || !vehicle_id || !type || !pickup_location || !dropoff_location || !start_datetime || !end_datetime || !price) {
    return res.status(400).json({ message: 'Please fill all required fields!' });
  }

  driver_id = driver_id || null;

  const sql = `
    INSERT INTO bookings
    (user_id, vehicle_id, driver_id, type, pickup_location, dropoff_location, start_datetime, end_datetime, duration_hours, price, extras)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(sql, [user_id, vehicle_id, driver_id, type, pickup_location, dropoff_location, start_datetime, end_datetime, duration_hours, price, extras], (err, result) => {
    if (err) {
      console.error("DB ERROR:", err);
      return res.status(500).json({ message: 'Database error', error: err });
    }
    res.status(201).json({ message: 'Booking created successfully', bookingId: result.insertId });
  });
};

// Get all bookings
exports.getAllBookings = (req, res) => {
  const sql = `
    SELECT b.*, u.name AS user_name, v.model AS vehicle_model, d.name AS driver_name
    FROM bookings b
    JOIN users u ON b.user_id = u.id
    JOIN vehicles v ON b.vehicle_id = v.id
    LEFT JOIN users d ON b.driver_id = d.id
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });
    res.json(results);
  });
};

// Get booking by ID
exports.getBookingById = (req, res) => {
  const { id } = req.params;
  const sql = `SELECT * FROM bookings WHERE id = ?`;
  db.query(sql, [id], (err, result) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });
    if (result.length === 0) return res.status(404).json({ message: 'Booking not found' });
    res.json(result[0]);
  });
};

// Update booking
exports.updateBooking = (req, res) => {
  let {
    user_id,
    vehicle_id,
    driver_id,
    type,
    pickup_location,
    dropoff_location,
    start_datetime,
    end_datetime,
    duration_hours,
    price,
    extras
  } = req.body;

  driver_id = driver_id || null;

  const { id } = req.params;
  const sql = `
    UPDATE bookings
    SET user_id=?, vehicle_id=?, driver_id=?, type=?, pickup_location=?, dropoff_location=?, start_datetime=?, end_datetime=?, duration_hours=?, price=?, extras=?
    WHERE id=?
  `;
  db.query(sql, [user_id, vehicle_id, driver_id, type, pickup_location, dropoff_location, start_datetime, end_datetime, duration_hours, price, extras, id], (err, result) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });
    res.json({ message: 'Booking updated successfully' });
  });
};

// Delete booking
exports.deleteBooking = (req, res) => {
  const { id } = req.params;
  const sql = `DELETE FROM bookings WHERE id = ?`;
  db.query(sql, [id], (err, result) => {
    if (err) return res.status(500).json({ message: 'Database error', error: err });
    res.json({ message: 'Booking deleted successfully' });
  });
};
