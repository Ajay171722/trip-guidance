const express = require('express');
const { rateLimit } = require('express-rate-limit');
const authenticate = require('../middleware/authenticate');
const { requireDatabase, requireJwtSecret } = require('../middleware/requireReady');
const { currentUser, login, logout, signup } = require('../controllers/authController');

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => res.status(429).json({ message: 'Too many authentication attempts. Try again later.' })
});

router.post('/signup', authLimiter, requireDatabase, requireJwtSecret, signup);
router.post('/login', authLimiter, requireDatabase, requireJwtSecret, login);
router.post('/logout', logout);
router.get('/me', requireDatabase, requireJwtSecret, authenticate, currentUser);

module.exports = router;