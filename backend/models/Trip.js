const mongoose = require('mongoose');

const tripSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tripName: { type: String, required: true, trim: true, maxlength: 120 },
  destination: { type: String, required: true, trim: true, maxlength: 100 },
  country: { type: String, trim: true, maxlength: 100, default: 'India' },
  startDate: { type: Date, default: null },
  endDate: { type: Date, default: null },
  duration: { type: Number, required: true, min: 1, max: 365 },
  travelers: { type: Number, min: 1, max: 50, default: 1 },
  budget: { type: Number, min: 0, default: null },
  currency: { type: String, trim: true, uppercase: true, maxlength: 3, default: 'INR' },
  interests: { type: [String], default: [] },
  accommodationPreference: { type: String, trim: true, maxlength: 100, default: '' },
  selectedAttractions: { type: [mongoose.Schema.Types.Mixed], default: [] },
  itinerary: { type: [mongoose.Schema.Types.Mixed], default: [] },
  notes: { type: String, trim: true, maxlength: 5000, default: '' }
}, { timestamps: true });

tripSchema.index({ user: 1, updatedAt: -1 });

module.exports = mongoose.model('Trip', tripSchema);