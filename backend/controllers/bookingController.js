const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Trip = require('../models/Trip');
const asyncHandler = require('../utils/asyncHandler');

const invalidData = (message) => Object.assign(new Error(message), { status: 400 });

const createBooking = asyncHandler(async (req, res) => {
  const {
    adventure,
    destination = '',
    date,
    people,
    timeSlot,
    pickupRequired = false,
    pickupLocation = '',
    specialRequirements = '',
    tripId
  } = req.body;

  if (!adventure || typeof adventure.name !== 'string' || !adventure.name.trim()) {
    throw invalidData('Choose an experience to book.');
  }
  const bookingDate = new Date(date);
  if (!date || Number.isNaN(bookingDate.getTime()) || bookingDate < new Date(new Date().toDateString())) {
    throw invalidData('Choose a valid date that is not in the past.');
  }
  const guestCount = Number(people);
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 10) {
    throw invalidData('Number of people must be between 1 and 10.');
  }
  if (!['morning', 'afternoon', 'evening'].includes(timeSlot)) {
    throw invalidData('Choose an available time slot.');
  }
  if (typeof pickupRequired !== 'boolean') {
    throw invalidData('Pickup selection is invalid.');
  }
  if (pickupRequired && (typeof pickupLocation !== 'string' || !pickupLocation.trim())) {
    throw invalidData('Enter a pickup location.');
  }
  const pricePerPerson = Number(adventure.price);
  if (!Number.isFinite(pricePerPerson) || pricePerPerson < 0 || pricePerPerson > 10000000) {
    throw invalidData('Experience price is invalid.');
  }

  let trip = null;
  if (tripId) {
    if (!mongoose.isValidObjectId(tripId)) throw invalidData('Trip reference is invalid.');
    trip = await Trip.findOne({ _id: tripId, user: req.user._id }).select('_id');
    if (!trip) return res.status(404).json({ message: 'Trip not found.' });
  }

  const booking = await Booking.create({
    user: req.user._id,
    trip: trip?._id || null,
    destination: typeof destination === 'string' ? destination.trim().slice(0, 100) : '',
    experienceName: adventure.name.trim().slice(0, 160),
    description: typeof adventure.description === 'string' ? adventure.description.slice(0, 2000) : '',
    image: typeof adventure.image === 'string' ? adventure.image.slice(0, 1000) : '',
    date: bookingDate,
    people: guestCount,
    timeSlot,
    pickupRequired,
    pickupLocation: pickupRequired ? pickupLocation.trim().slice(0, 300) : '',
    specialRequirements: typeof specialRequirements === 'string' ? specialRequirements.trim().slice(0, 1000) : '',
    pricePerPerson,
    total: (pricePerPerson * guestCount) + (pickupRequired ? 500 : 0)
  });

  res.status(201).json({ booking });
});

const listMyBookings = asyncHandler(async (req, res) => {
  const bookings = await Booking.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json({ bookings });
});

module.exports = { createBooking, listMyBookings };