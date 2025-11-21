const db = require('../config/db'); // MySQL connection
const transporter = require('../config/email'); // Nodemailer transporter

// Helper to send email
const sendEmail = async (to, subject, text, html) => {
  await transporter.sendMail({ from: process.env.EMAIL_USER, to, subject, text, html });
};

// ============================
// CREATE BOOKING
// ============================
const createBooking = async (req, res) => {
};

// ============================
// ASSIGN DRIVER (ADMIN ONLY)
// ============================
const assignDriver = async (req, res) => {
  try {
    const { booking_id, driver_id } = req.body;

    if (!booking_id || !driver_id) return res.status(400).json({ message: 'Booking ID and Driver ID are required' });
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admins only' });

    const [bookings] = await db.promise().query(`SELECT * FROM bookings WHERE id = ?`, [booking_id]);
    if (bookings.length === 0) return res.status(404).json({ message: 'Booking not found' });

    const [drivers] = await db.promise().query(`SELECT * FROM drivers WHERE id = ? AND status = 'active'`, [driver_id]);
    if (drivers.length === 0) return res.status(400).json({ message: 'Driver not available' });

    await db.promise().query(`UPDATE bookings SET driver_id = ? WHERE id = ?`, [driver_id, booking_id]);
    await db.promise().query(`UPDATE drivers SET status = 'unavailable' WHERE id = ?`, [driver_id]);

    res.json({ message: `Driver ${driver_id} assigned to booking ${booking_id}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// CANCEL BOOKING
// ============================
const cancelBooking = async (req, res) => {
  
};

// ============================
// OTHER FUNCTIONS
// ============================
const getBookingById = async (req, res) => { /* ... */ };
const getAllBookings = async (req, res) => { /* ... */ };
const getAllBookingsAdmin = async (req, res) => { /* ... */ };
const rescheduleBooking = async (req, res) => { /* ... */ };

// ============================
// EXPORT ALL FUNCTIONS
// ============================
module.exports = {
  createBooking,
  assignDriver,
  cancelBooking,
  getBookingById,
  getAllBookings,
  getAllBookingsAdmin,
  rescheduleBooking
};
