const mongoose = require('mongoose');

const profileSchema = new mongoose.Schema({
  bio: { type: String, trim: true, maxlength: 500, default: '' },
  avatarUrl: { type: String, trim: true, maxlength: 500, default: '' },
  travelPreferences: { type: [String], default: [] }
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  profile: { type: profileSchema, default: () => ({}) }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);