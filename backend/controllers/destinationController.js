const mongoose = require('mongoose');
const Destination = require('../models/Destination');
const asyncHandler = require('../utils/asyncHandler');
const { deduplicateDestinations } = require('../services/destinationIdentity');

const listDestinations = asyncHandler(async (req, res) => {
  const destinations = await Destination.find()
    .select('slug name country region description image imageMetadata imageGallery')
    .sort({ name: 1, country: 1, slug: 1 })
    .lean();

  res.json({ destinations: deduplicateDestinations(destinations) });
});

const getDestination = asyncHandler(async (req, res) => {
  const identifier = req.params.id;
  const lookup = mongoose.isValidObjectId(identifier)
    ? { _id: identifier }
    : { slug: identifier.toLowerCase() };
  const destination = await Destination.findOne(lookup).lean();

  if (!destination) {
    return res.status(404).json({ message: 'Destination not found.' });
  }

  res.json({ destination });
});

const searchDestinations = asyncHandler(async (req, res) => {
  const query = String(req.query.q || '').trim().slice(0, 80);
  if (!query) {
    return res.json({ destinations: [] });
  }

  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const destinations = await Destination.find({
    $or: [
      { name: { $regex: escapedQuery, $options: 'i' } },
      { region: { $regex: escapedQuery, $options: 'i' } },
      { description: { $regex: escapedQuery, $options: 'i' } }
    ]
  }).select('slug name country region description image imageMetadata imageGallery').sort({ name: 1, country: 1, slug: 1 }).lean();

  res.json({ destinations: deduplicateDestinations(destinations) });
});

module.exports = { getDestination, listDestinations, searchDestinations };