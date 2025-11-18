const express = require('express');
const router = express.Router();
const vehicleController = require('../controllers/vehicleController');
const auth = require('../middleware/auth');
const adminAuth = require('../middleware/adminAuth');
const upload = require('../middleware/upload');

router.post(
  '/add-vehicle',
  auth,
  adminAuth,
  upload.single('photo'), // the field name must be "photo"
  vehicleController.addVehicle
);

module.exports = router;
