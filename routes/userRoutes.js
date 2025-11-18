const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const auth = require('../middleware/auth');
const multer = require('multer');
const upload = multer();

// Public routes
router.post('/register', upload.none(), userController.registerUser); // parse form-data
router.post('/login', userController.loginUser);
router.post('/forgot-password', userController.forgotPassword);
router.post('/reset-password', userController.resetPassword);
// Social login
router.post('/social-login', userController.socialLogin);



// Protected route
router.put('/profile', auth, upload.none(), userController.updateProfile);

module.exports = router;
