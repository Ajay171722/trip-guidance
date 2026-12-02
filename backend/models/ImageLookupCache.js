const mongoose = require('mongoose');

const imageLookupCacheSchema = new mongoose.Schema({
  queryKey: { type: String, required: true, unique: true, trim: true },
  query: { type: String, required: true, trim: true, maxlength: 200 },
  imageUrl: { type: String, trim: true, default: '' },
  imageMetadata: {
    source: { type: String, trim: true, default: '' },
    sourceUrl: { type: String, trim: true, default: '' },
    attribution: { type: String, trim: true, default: '' },
    license: { type: String, trim: true, default: '' },
    verificationStatus: { type: String, trim: true, default: 'unverified' },
    verifiedAt: { type: Date, default: null }
  },
  imageGallery: [{
    url: { type: String, trim: true, required: true },
    source: { type: String, trim: true, default: '' },
    sourceUrl: { type: String, trim: true, default: '' },
    attribution: { type: String, trim: true, default: '' },
    license: { type: String, trim: true, default: '' },
    verificationStatus: { type: String, trim: true, default: 'unverified' },
    verifiedAt: { type: Date, default: null }
  }],
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
}, { timestamps: true });

module.exports = mongoose.model('ImageLookupCache', imageLookupCacheSchema);
