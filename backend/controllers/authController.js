const bcrypt = require('bcryptjs');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { clearAuthCookie, publicUser, setAuthCookie } = require('../utils/auth');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 12;

const validateCredentials = ({ email, password }) => {
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    return 'Enter a valid email address.';
  }
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return 'Password must be at least 8 characters and no more than 72 bytes.';
  }
  return null;
};

const signup = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const credentialError = validateCredentials({ email, password });

  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    return res.status(400).json({ message: 'Name must be between 2 and 80 characters.' });
  }
  if (credentialError) {
    return res.status(400).json({ message: credentialError });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail }).select('_id');
  if (existingUser) {
    return res.status(409).json({ message: 'An account with this email already exists.' });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ name: name.trim(), email: normalizedEmail, passwordHash });
  setAuthCookie(res, user._id);
  res.status(201).json({ user: publicUser(user) });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Enter your email and password.' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const passwordMatches = user && await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  setAuthCookie(res, user._id);
  res.json({ user: publicUser(user) });
});

const logout = (req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Signed out successfully.' });
};

const currentUser = (req, res) => {
  res.json({ user: publicUser(req.user) });
};

module.exports = { currentUser, login, logout, signup, validateCredentials };