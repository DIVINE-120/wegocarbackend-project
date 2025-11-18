const db = require('../config/db'); // MySQL connection
const transporter = require('../config/email'); // Nodemailer transporter

// Helper to send email
const sendEmail = async (to, subject, text, html) => {
  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to,
    subject,
    text,
    html
  });
};

// ============================
// CREATE BOOKING
// ============================
exports.createBooking = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      vehicle_id,
      driver_id: requestedDriverId,
      type, // 'car_driver', 'car_only', 'driver_only'
      pickup_location,
      dropoff_location,
      start_datetime,
      end_datetime,
      extras = {}
    } = req.body;

    if (!type || !start_datetime || !end_datetime) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Validate dates
    const start = new Date(start_datetime);
    const end = new Date(end_datetime);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ message: 'Invalid start or end datetime' });
    }

    let duration_hours = Math.ceil((end - start) / (1000 * 60 * 60));
    if (duration_hours < 1) duration_hours = 1; // Minimum 1 hour

    let price = 0;
    let vehicle = null;
    let driverId = null;

    // ----------------------------
    // Handle vehicle selection
    // ----------------------------
    if (type === 'car_driver' || type === 'car_only') {
      if (!vehicle_id) return res.status(400).json({ message: 'Vehicle is required for this booking type' });
      const [vehicles] = await db.promise().query(
        `SELECT * FROM vehicles WHERE id = ? AND status = 'available'`,
        [vehicle_id]
      );
      if (vehicles.length === 0) return res.status(400).json({ message: 'Vehicle not available' });
      vehicle = vehicles[0];

      // Add vehicle price
      price += vehicle.rate_per_hour * duration_hours;
      price += vehicle.rate_per_day * Math.floor(duration_hours / 24);
    }

    // ----------------------------
    // Handle driver selection
    // ----------------------------
    if (type === 'driver_only' || type === 'car_driver') {
      if (type === 'driver_only') {
        if (!requestedDriverId) return res.status(400).json({ message: 'Driver ID is required for Driver only booking' });
        const [drivers] = await db.promise().query(
          `SELECT * FROM drivers WHERE id = ? AND status = 'active'`,
          [requestedDriverId]
        );
        if (drivers.length === 0) return res.status(400).json({ message: 'Driver not available' });
        driverId = drivers[0].id;
      }

      if (type === 'car_driver' && !driverId) {
        // Auto-assign first available driver
        const [availableDrivers] = await db.promise().query(
          `SELECT * FROM drivers WHERE status = 'active' LIMIT 1`
        );
        if (availableDrivers.length === 0) return res.status(400).json({ message: 'No available drivers' });
        driverId = availableDrivers[0].id;
      }

      // Add flat driver fee
      price += 5000;
    }

    // ----------------------------
    // Insert booking
    // ----------------------------
    const [result] = await db.promise().query(
      `INSERT INTO bookings 
      (user_id, vehicle_id, driver_id, type, pickup_location, dropoff_location, start_datetime, end_datetime, duration_hours, price, extras) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        vehicle ? vehicle.id : null,
        driverId || null,
        type,
        pickup_location,
        dropoff_location,
        start_datetime,
        end_datetime,
        duration_hours,
        price,
        JSON.stringify(extras)
      ]
    );

    // ----------------------------
    // Update vehicle & driver status
    // ----------------------------
    if (vehicle) await db.promise().query(`UPDATE vehicles SET status = 'booked' WHERE id = ?`, [vehicle.id]);
    if (driverId) await db.promise().query(`UPDATE drivers SET status = 'unavailable' WHERE id = ?`, [driverId]);

    // ----------------------------
    // Send professional email
    // ----------------------------
    try {
      const bookingTypeText =
        type === 'car_driver'
          ? 'Car + Driver'
          : type === 'driver_only'
          ? 'Driver only'
          : 'Car only';

      await sendEmail(
        req.user.email,
        'WeGo Car Rent – Booking Confirmation',
        `Hello ${req.user.name},

Thank you for choosing WeGo Car Rent! Your booking (#${result.insertId}) has been successfully created and is pending confirmation by our admin.

Booking Details:
- Booking Type: ${bookingTypeText}
- Vehicle: ${vehicle ? vehicle.model + ' (' + vehicle.registration_number + ')' : 'N/A'}
- Driver Assigned: ${driverId ? 'Assigned' : 'TBD'}
- Pickup Location: ${pickup_location}
- Drop-off Location: ${dropoff_location}
- Start: ${start_datetime}
- End: ${end_datetime}
- Price: ${price} RWF

You will receive another email once your booking is confirmed.

Thank you for choosing WeGo Car Rent!`,
        `<div style="font-family: Arial, sans-serif; color: #333;">
          <h2>WeGo Car Rent – Booking Confirmation</h2>
          <p>Hello <strong>${req.user.name}</strong>,</p>
          <p>Thank you for choosing <strong>WeGo Car Rent</strong>! Your booking <strong>#${result.insertId}</strong> has been successfully created and is <strong>pending confirmation</strong> by our admin.</p>
          <h3>Booking Details:</h3>
          <ul>
            <li><strong>Booking Type:</strong> ${bookingTypeText}</li>
            <li><strong>Vehicle:</strong> ${vehicle ? vehicle.model + ' (' + vehicle.registration_number + ')' : 'N/A'}</li>
            <li><strong>Driver Assigned:</strong> ${driverId ? 'Assigned' : 'TBD'}</li>
            <li><strong>Pickup Location:</strong> ${pickup_location}</li>
            <li><strong>Drop-off Location:</strong> ${dropoff_location}</li>
            <li><strong>Start:</strong> ${start_datetime}</li>
            <li><strong>End:</strong> ${end_datetime}</li>
            <li><strong>Price:</strong> ${price} RWF</li>
          </ul>
          <p>You will receive another email once your booking is confirmed.</p>
          <p>Thank you for choosing <strong>WeGo Car Rent</strong>!</p>
        </div>`
      );
    } catch (emailErr) {
      console.error('❌ Booking email sending failed:', emailErr);
    }

    res.status(201).json({
      message: 'Booking created',
      booking_id: result.insertId,
      driver_assigned: driverId,
      price
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// ASSIGN DRIVER (ADMIN ONLY)
// ============================
exports.assignDriver = async (req, res) => {
  try {
    const { booking_id, driver_id } = req.body;

    if (!booking_id || !driver_id) return res.status(400).json({ message: 'Booking ID and Driver ID are required' });

    const [bookings] = await db.promise().query(`SELECT * FROM bookings WHERE id = ?`, [booking_id]);
    if (bookings.length === 0) return res.status(404).json({ message: 'Booking not found' });

    const [drivers] = await db.promise().query(`SELECT * FROM drivers WHERE id = ? AND status = 'active'`, [driver_id]);
    if (drivers.length === 0) return res.status(400).json({ message: 'Driver not available' });

    await db.promise().query(`UPDATE bookings SET driver_id = ? WHERE id = ?`, [driver_id, booking_id]);
    await db.promise().query(`UPDATE drivers SET status = 'unavailable' WHERE id = ?`, [driver_id]);

    res.json({ message: 'Driver assigned successfully' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// GET BOOKING BY ID
// ============================
exports.getBookingById = async (req, res) => {
  try {
    const bookingId = req.params.id;
    const [bookings] = await db.promise().query(`SELECT * FROM bookings WHERE id = ?`, [bookingId]);
    if (bookings.length === 0) return res.status(404).json({ message: 'Booking not found' });
    res.json(bookings[0]);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// GET ALL BOOKINGS (USER)
// ============================
exports.getAllBookings = async (req, res) => {
  try {
    const userId = req.user.id;
    const [bookings] = await db.promise().query(`SELECT * FROM bookings WHERE user_id = ?`, [userId]);
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ============================
// GET ALL BOOKINGS (ADMIN)
// ============================
exports.getAllBookingsAdmin = async (req, res) => {
  try {
    const [bookings] = await db.promise().query(`SELECT * FROM bookings ORDER BY start_datetime DESC`);
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
// ============================
// ASSIGN DRIVER TO BOOKING (Admin only)
// ============================
exports.assignDriver = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
  return res.status(403).json({ message: 'Access denied: Admins only' });
}


    const { booking_id, driver_id } = req.body;
    if (!booking_id || !driver_id) {
      return res.status(400).json({ message: 'Missing booking_id or driver_id' });
    }

    const [drivers] = await db.promise().query(
      `SELECT * FROM drivers WHERE id = ? AND status = 'active'`,
      [driver_id]
    );
    if (drivers.length === 0) return res.status(400).json({ message: 'Driver not available' });

    await db.promise().query(
      `UPDATE bookings SET driver_id = ? WHERE id = ?`,
      [driver_id, booking_id]
    );

    await db.promise().query(
      `UPDATE drivers SET status = 'unavailable' WHERE id = ?`,
      [driver_id]
    );

    res.json({ message: `Driver ${driver_id} assigned to booking ${booking_id}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
