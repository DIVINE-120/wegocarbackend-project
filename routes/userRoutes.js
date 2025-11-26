const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const auth = require('../middleware/auth');
const adminAuth = require('../middleware/adminAuth'); 
const upload = require('../middleware/upload');

// User registration with file uploads
router.post(
  '/register',
  upload.fields([
    { name: 'id_document', maxCount: 1 },
    { name: 'driver_license', maxCount: 1 }
  ]),
  userController.registerUser
);

// Login
router.post('/login', userController.loginUser);

// Forgot password / Reset password
router.post('/forgot-password', userController.forgotPassword);
router.post('/reset-password', userController.resetPassword);
router.put('/promote/:id', auth, adminAuth, userController.promoteToDriver);
router.put('/demote/:id', auth, adminAuth, userController.demoteUser);
router.delete('/delete/:id', auth, adminAuth, userController.deleteUser);
router.get('/drivers', auth, adminAuth, userController.getDrivers);




// Update profile (protected)
router.put(
  '/profile',
  auth,
  upload.fields([
    { name: 'id_document', maxCount: 1 },
    { name: 'driver_license', maxCount: 1 }
  ]),
  userController.updateProfile
);

// Promote user to driver (admin only)
router.put('/promote/:id', auth, adminAuth, userController.promoteToDriver);

// Dashboard (protected)
router.get('/dashboard', auth, (req, res) => {
  res.json({
    message: `Welcome to your dashboard, ${req.user.email}`,
    user: req.user
  });
});

// Update driver (admin only)
router.put(
  '/drivers/update/:id',
  auth,
  adminAuth,
  upload.single('photo'), // photo upload
  userController.updateDriver
);


// ===========================
// Admin-only route: get all users
// ===========================
router.get('/all', auth, adminAuth, async (req, res) => {
  try {
    const users = await userController.getAllUsers(); // fetch all users from DB
    res.status(200).json({ users });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

module.exports = router;
