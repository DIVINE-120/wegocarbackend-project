const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const auth = require('../middleware/auth');

router.post('/', auth, bookingController.createBooking);
router.put('/:id/cancel', auth, bookingController.cancelBooking);
router.put('/:id/reschedule', auth, bookingController.rescheduleBooking);
router.post('/assign-driver', auth, bookingController.assignDriver);
router.get('/', auth, bookingController.getAllBookings);
router.get('/:id', auth, bookingController.getBookingById);
router.get('/admin/all', auth, bookingController.getAllBookingsAdmin);

module.exports = router;
