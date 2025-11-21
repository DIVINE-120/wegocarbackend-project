const express = require('express');
const router = express.Router();
const vehicleController = require('../controllers/vehicleController');
const multer = require('multer');
const path = require('path');
const auth = require('../middleware/auth'); // <-- add this

// Multer setup for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'), // make sure uploads/ folder exists
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// Routes

// Add a new vehicle
router.post('/add', upload.array('photos', 5), vehicleController.addVehicle);

// Get all vehicles
router.get('/', vehicleController.getAllVehicles);
router.get('/all', auth, vehicleController.getAllVehicles); // now auth is defined

// Get a single vehicle by ID
router.get('/:id', vehicleController.getVehicleById);

// Update a vehicle by ID
router.put('/:id', upload.array('photos', 5), vehicleController.updateVehicle);

// Delete a vehicle by ID
router.delete('/:id', vehicleController.deleteVehicle);

module.exports = router;
