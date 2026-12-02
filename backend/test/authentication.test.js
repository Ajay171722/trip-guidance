const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { validateCredentials } = require('../controllers/authController');

test('signup validates email and password length', () => {
  assert.equal(validateCredentials({ email: 'traveler@example.com', password: 'secure-pass-123' }), null);
  assert.match(validateCredentials({ email: 'not-an-email', password: 'secure-pass-123' }), /email address/);
  assert.match(validateCredentials({ email: 'traveler@example.com', password: 'short' }), /at least 8 characters/);
});

test('password hashes verify without storing the original password', async () => {
  const password = 'secure-pass-123';
  const passwordHash = await bcrypt.hash(password, 4);

  assert.notEqual(passwordHash, password);
  assert.equal(await bcrypt.compare(password, passwordHash), true);
  assert.equal(await bcrypt.compare('incorrect-pass', passwordHash), false);
  assert.equal(User.schema.path('passwordHash').options.select, false);
});