const jwt = require('jsonwebtoken');

const COOKIE_NAME = 'trip_token';
const TOKEN_LIFETIME = '7d';
const COOKIE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.COOKIE_SAME_SITE || 'lax',
  path: '/',
  maxAge: COOKIE_LIFETIME_MS
});

const createToken = (userId) => jwt.sign(
  { sub: userId.toString() },
  process.env.JWT_SECRET,
  { expiresIn: TOKEN_LIFETIME }
);

const setAuthCookie = (res, userId) => {
  res.cookie(COOKIE_NAME, createToken(userId), cookieOptions());
};

const clearAuthCookie = (res) => {
  const options = cookieOptions();
  delete options.maxAge;
  res.clearCookie(COOKIE_NAME, options);
};

const publicUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  profile: user.profile,
  createdAt: user.createdAt
});

module.exports = { COOKIE_NAME, clearAuthCookie, createToken, publicUser, setAuthCookie };