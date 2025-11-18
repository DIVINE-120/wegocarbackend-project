const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const auth = require('../middleware/auth');
const multer = require('multer');
const upload = multer(); // for parsing form-data (no files)

// ---------------------------
// Admin routes (put first to avoid conflict with :id)
// ---------------------------
router.get('/admin/all', auth, bookingController.getAllBookingsAdmin); // Get all bookings (admin)
router.post('/assign-driver', auth, upload.none(), bookingController.assignDriver); // Assign driver

// ---------------------------
// User routes
// ---------------------------
router.post('/', auth, bookingController.createBooking); // Create booking
router.get('/', auth, bookingController.getAllBookings); // Get all bookings for user
router.get('/:id', auth, bookingController.getBookingById); // Get booking by ID

// Export router
module.exports = router;
