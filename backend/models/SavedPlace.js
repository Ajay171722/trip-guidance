const mongoose = require('mongoose');

const savedPlaceSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  destination: { type: mongoose.Schema.Types.ObjectId, ref: 'Destination', required: true },
  placeName: { type: String, required: true, trim: true, maxlength: 160 },
  category: { type: String, enum: ['attraction', 'hotel', 'restaurant', 'experience'], default: 'attraction' },
  image: { type: String, trim: true, maxlength: 1000, default: '' },
  notes: { type: String, trim: true, maxlength: 1000, default: '' }
}, { timestamps: true });

savedPlaceSchema.index({ user: 1, destination: 1, placeName: 1 }, { unique: true });

module.exports = mongoose.model('SavedPlace', savedPlaceSchema);