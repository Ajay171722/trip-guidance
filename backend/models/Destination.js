const mongoose = require('mongoose');

const imageMetadataSchema = new mongoose.Schema({
  source: { type: String, trim: true, default: '' },
  sourceUrl: { type: String, trim: true, default: '' },
  attribution: { type: String, trim: true, default: '' },
  license: { type: String, trim: true, default: '' },
  verificationStatus: {
    type: String,
    enum: ['unverified', 'provider-confirmed', 'verified', 'unavailable'],
    default: 'unverified'
  },
  verifiedAt: { type: Date, default: null }
}, { _id: false });

const imageGalleryItemSchema = new mongoose.Schema({
  url: { type: String, trim: true, required: true },
  ...imageMetadataSchema.obj
}, { _id: false });

const placeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  image: { type: String, trim: true, default: '' },
  imageMetadata: { type: imageMetadataSchema, default: () => ({}) },
  imageGallery: { type: [imageGalleryItemSchema], default: [] },
  description: { type: String, trim: true, default: '' },
  timeNeeded: { type: String, trim: true, default: '' },
  entryFee: { type: String, trim: true, default: '' },
  bestTime: { type: String, trim: true, default: '' },
  tips: { type: [String], default: [] }
}, { _id: false, strict: false });

const hotelSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  image: { type: String, trim: true, default: '' },
  imageMetadata: { type: imageMetadataSchema, default: () => ({}) },
  imageGallery: { type: [imageGalleryItemSchema], default: [] },
  description: { type: String, trim: true, default: '' },
  priceRange: mongoose.Schema.Types.Mixed,
  rating: { type: Number, min: 0, max: 5 },
  amenities: { type: [String], default: [] },
  category: { type: String, trim: true, default: '' }
}, { _id: false, strict: false });

const restaurantSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  image: { type: String, trim: true, default: '' },
  imageMetadata: { type: imageMetadataSchema, default: () => ({}) },
  imageGallery: { type: [imageGalleryItemSchema], default: [] },
  cuisine: { type: String, trim: true, default: '' },
  price: { type: String, trim: true, default: '' },
  rating: { type: Number, min: 0, max: 5 },
  averageCost: { type: String, trim: true, default: '' },
  mustTry: { type: [String], default: [] }
}, { _id: false, strict: false });

const experienceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  image: { type: String, trim: true, default: '' },
  imageMetadata: { type: imageMetadataSchema, default: () => ({}) },
  imageGallery: { type: [imageGalleryItemSchema], default: [] },
  description: { type: String, trim: true, default: '' },
  highlights: { type: [String], default: [] },
  timing: { type: String, trim: true, default: '' },
  price: { type: Number, min: 0 },
  includes: { type: [String], default: [] }
}, { _id: false, strict: false });

const sourceSchema = new mongoose.Schema({
  label: { type: String, trim: true, default: '' },
  url: { type: String, trim: true, default: '' }
}, { _id: false });

const destinationSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  country: { type: String, required: true, trim: true },
  region: { type: String, trim: true, default: '' },
  city: { type: String, trim: true, default: '' },
  description: { type: String, trim: true, default: '' },
  historicalBackground: { type: String, trim: true, default: '' },
  culturalImportance: { type: String, trim: true, default: '' },
  whyFamous: { type: String, trim: true, default: '' },
  attractions: { type: [String], default: [] },
  thingsToDo: { type: [String], default: [] },
  bestTime: { type: String, trim: true, default: '' },
  openingHours: { type: String, trim: true, default: '' },
  entryFees: { type: String, trim: true, default: '' },
  visitDuration: { type: String, trim: true, default: '' },
  nearbyAttractions: { type: [String], default: [] },
  transportation: { type: [String], default: [] },
  nearestAirportOrRailway: { type: String, trim: true, default: '' },
  localFoods: { type: [String], default: [] },
  estimatedDailyExpenses: { type: String, trim: true, default: '' },
  travelTips: { type: [String], default: [] },
  coordinates: {
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 }
  },
  officialLinks: { type: [sourceSchema], default: [] },
  image: { type: String, trim: true, default: '' },
  imageMetadata: { type: imageMetadataSchema, default: () => ({}) },
  imageGallery: { type: [imageGalleryItemSchema], default: [] },
  places: { type: [placeSchema], default: [] },
  hotels: { type: [hotelSchema], default: [] },
  restaurants: { type: [restaurantSchema], default: [] },
  experiences: { type: [experienceSchema], default: [] }
}, { timestamps: true });

module.exports = mongoose.model('Destination', destinationSchema);