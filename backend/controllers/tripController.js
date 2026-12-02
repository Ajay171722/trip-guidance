const mongoose = require('mongoose');
const Trip = require('../models/Trip');
const asyncHandler = require('../utils/asyncHandler');

const editableFields = [
  'tripName', 'destination', 'country', 'startDate', 'endDate', 'duration',
  'travelers', 'budget', 'currency', 'interests', 'accommodationPreference',
  'selectedAttractions', 'itinerary', 'notes'
];

const invalidData = (message) => Object.assign(new Error(message), { status: 400 });

const readDate = (value, label) => {
  if (value === null || value === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw invalidData(`${label} must be a valid date.`);
  return date;
};

const readStringList = (value, label, maximumItems = 40) => {
  if (!Array.isArray(value) || value.length > maximumItems) {
    throw invalidData(`${label} must be a list with no more than ${maximumItems} items.`);
  }
  return value.map((item) => {
    if (typeof item !== 'string' || item.trim().length > 160) {
      throw invalidData(`${label} contains an invalid item.`);
    }
    return item.trim();
  });
};

const buildTripData = (body, partial = false) => {
  const data = {};
  const includes = (field) => Object.prototype.hasOwnProperty.call(body, field);

  if (!partial || includes('destination')) {
    if (typeof body.destination !== 'string' || !body.destination.trim() || body.destination.trim().length > 100) {
      throw invalidData('Choose a valid destination.');
    }
    data.destination = body.destination.trim();
  }

  if (!partial || includes('duration')) {
    const duration = Number(body.duration);
    if (!Number.isInteger(duration) || duration < 1 || duration > 365) {
      throw invalidData('Trip duration must be between 1 and 365 days.');
    }
    data.duration = duration;
  }

  for (const field of ['tripName', 'country', 'accommodationPreference', 'notes']) {
    if (includes(field)) {
      if (typeof body[field] !== 'string') throw invalidData(`${field} must be text.`);
      data[field] = body[field].trim();
    }
  }

  if (includes('tripName') && (!data.tripName || data.tripName.length > 120)) {
    throw invalidData('Trip name must be between 1 and 120 characters.');
  }

  if (includes('travelers')) {
    const travelers = Number(body.travelers);
    if (!Number.isInteger(travelers) || travelers < 1 || travelers > 50) {
      throw invalidData('Traveler count must be between 1 and 50.');
    }
    data.travelers = travelers;
  } else if (!partial) {
    data.travelers = 1;
  }

  if (includes('budget')) {
    if (body.budget === null || body.budget === '') {
      data.budget = null;
    } else {
      const budget = Number(body.budget);
      if (!Number.isFinite(budget) || budget < 0 || budget > 1000000000) {
        throw invalidData('Budget must be a non-negative number.');
      }
      data.budget = budget;
    }
  }

  if (includes('currency')) {
    if (typeof body.currency !== 'string' || !/^[A-Za-z]{3}$/.test(body.currency.trim())) {
      throw invalidData('Currency must be a three-letter code.');
    }
    data.currency = body.currency.trim().toUpperCase();
  }

  if (includes('interests')) data.interests = readStringList(body.interests, 'Interests');
  if (includes('selectedAttractions')) {
    if (!Array.isArray(body.selectedAttractions) || body.selectedAttractions.length > 200) {
      throw invalidData('Selected attractions must be a list of no more than 200 items.');
    }
    data.selectedAttractions = body.selectedAttractions;
  }
  if (includes('itinerary')) {
    if (!Array.isArray(body.itinerary) || body.itinerary.length > 365) {
      throw invalidData('Itinerary must be a list of no more than 365 days.');
    }
    data.itinerary = body.itinerary;
  }
  if (includes('startDate')) data.startDate = readDate(body.startDate, 'Start date');
  if (includes('endDate')) data.endDate = readDate(body.endDate, 'End date');

  const startDate = data.startDate ?? (partial ? undefined : null);
  const endDate = data.endDate ?? (partial ? undefined : null);
  if (startDate && endDate && endDate < startDate) {
    throw invalidData('End date must be on or after the start date.');
  }

  if (!partial) {
    data.tripName = data.tripName || `${data.destination} trip`;
    data.country = includes('country') ? data.country : 'India';
    data.currency = data.currency || 'INR';
    data.interests = data.interests || [];
    data.accommodationPreference = data.accommodationPreference || '';
    data.selectedAttractions = data.selectedAttractions || [];
    data.itinerary = data.itinerary || [];
    data.notes = data.notes || '';
  }

  return data;
};

const createTrip = asyncHandler(async (req, res) => {
  const trip = await Trip.create({ ...buildTripData(req.body), user: req.user._id });
  res.status(201).json({ trip });
});

const listMyTrips = asyncHandler(async (req, res) => {
  const trips = await Trip.find({ user: req.user._id }).sort({ updatedAt: -1 }).lean();
  res.json({ trips });
});

const getTrip = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Trip not found.' });
  }
  const trip = await Trip.findOne({ _id: req.params.id, user: req.user._id }).lean();
  if (!trip) return res.status(404).json({ message: 'Trip not found.' });
  res.json({ trip });
});

const updateTrip = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Trip not found.' });
  }
  const existingTrip = await Trip.findOne({ _id: req.params.id, user: req.user._id }).select('startDate endDate');
  if (!existingTrip) return res.status(404).json({ message: 'Trip not found.' });

  const updates = buildTripData(req.body, true);
  if (!Object.keys(updates).length) {
    return res.status(400).json({ message: 'Provide at least one trip field to update.' });
  }

  const startDate = Object.prototype.hasOwnProperty.call(updates, 'startDate') ? updates.startDate : existingTrip.startDate;
  const endDate = Object.prototype.hasOwnProperty.call(updates, 'endDate') ? updates.endDate : existingTrip.endDate;
  if (startDate && endDate && endDate < startDate) {
    return res.status(400).json({ message: 'End date must be on or after the start date.' });
  }

  const trip = await Trip.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!trip) return res.status(404).json({ message: 'Trip not found.' });
  res.json({ trip });
});

const deleteTrip = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: 'Trip not found.' });
  }
  const trip = await Trip.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!trip) return res.status(404).json({ message: 'Trip not found.' });
  res.json({ message: 'Trip deleted successfully.' });
});

module.exports = { buildTripData, createTrip, deleteTrip, getTrip, listMyTrips, updateTrip };