const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authMiddleware');
const adminAuth = require('../middleware/adminAuth');

router.get('/dashboard', authenticate, adminAuth, (req, res) => {
  res.json({ message: 'Welcome to Admin Dashboard', user: req.user });
});

module.exports = router;
