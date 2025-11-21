const jwt = require('jsonwebtoken');
require('dotenv').config();

function authenticate(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ message: 'No token provided' });

  const token = authHeader.split(' ')[1]; // Bearer <token>
  if (!token) return res.status(401).json({ message: 'No token provided' });

  try {
    // Use SECRET_KEY from .env
    const decoded = jwt.verify(token, process.env.SECRET_KEY);
    req.user = decoded; // decoded contains id, email, role
    next();
  } catch (err) {
    console.log('JWT verify error:', err.message);
    return res.status(403).json({ message: 'Invalid or expired token' });
  }
}

module.exports = authenticate;
