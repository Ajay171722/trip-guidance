const mongoose = require('mongoose');
const { isMongoUriConfigured } = require('../config/database');

const requireDatabase = (req, res, next) => {
  if (mongoose.connection.readyState === 1) return next();

  const message = !process.env.MONGODB_URI
    ? 'MONGODB_URI is missing. Add your Atlas connection string to backend/.env.'
    : !isMongoUriConfigured(process.env.MONGODB_URI)
      ? 'MONGODB_URI contains placeholder values. Replace the password placeholder in backend/.env.'
      : 'MongoDB is not connected. Check the URI, Atlas network access, and database user.';
  return res.status(503).json({ message });
};

const requireJwtSecret = (req, res, next) => {
  if (process.env.JWT_SECRET && Buffer.byteLength(process.env.JWT_SECRET, 'utf8') >= 32) {
    return next();
  }
  return res.status(503).json({
    message: 'JWT_SECRET is missing or too short. Add a random secret of at least 32 bytes to backend/.env.'
  });
};

module.exports = { requireDatabase, requireJwtSecret };