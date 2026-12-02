const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  trip: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
  destination: { type: String, trim: true, maxlength: 100, default: '' },
  experienceName: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  image: { type: String, trim: true, maxlength: 1000, default: '' },
  date: { type: Date, required: true },
  people: { type: Number, required: true, min: 1, max: 10 },
  timeSlot: { type: String, required: true, enum: ['morning', 'afternoon', 'evening'] },
  pickupRequired: { type: Boolean, default: false },
  pickupLocation: { type: String, trim: true, maxlength: 300, default: '' },
  specialRequirements: { type: String, trim: true, maxlength: 1000, default: '' },
  pricePerPerson: { type: Number, required: true, min: 0 },
  currency: { type: String, trim: true, uppercase: true, maxlength: 3, default: 'INR' },
  total: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' }
}, { timestamps: true });

bookingSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Booking', bookingSchema);