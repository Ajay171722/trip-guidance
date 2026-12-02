const test = require('node:test');
const assert = require('node:assert/strict');
const { buildTripData } = require('../controllers/tripController');

test('trip creation applies defaults to the current planner fields', () => {
  const trip = buildTripData({ destination: ' Goa ', duration: '4' });

  assert.equal(trip.destination, 'Goa');
  assert.equal(trip.duration, 4);
  assert.equal(trip.tripName, 'Goa trip');
  assert.equal(trip.country, 'India');
  assert.equal(trip.travelers, 1);
  assert.deepEqual(trip.interests, []);
  assert.deepEqual(trip.itinerary, []);
});

test('an explicitly unknown country is preserved for international city trips', () => {
  const trip = buildTripData({ destination: 'Paris', duration: 4, country: '' });

  assert.equal(trip.country, '');
});

test('trip duration outside supported limits is rejected', () => {
  assert.throws(() => buildTripData({ destination: 'Goa', duration: 0 }), /duration must be between/);
  assert.throws(() => buildTripData({ destination: 'Goa', duration: 366 }), /duration must be between/);
});

test('trip dates cannot end before they start', () => {
  assert.throws(() => buildTripData({
    destination: 'Goa',
    duration: 4,
    startDate: '2027-05-10',
    endDate: '2027-05-09'
  }), /End date must be on or after/);
});

test('trip updates only accept editable fields', () => {
  const updates = buildTripData({ notes: '  Pack walking shoes  ', user: 'someone-else' }, true);

  assert.deepEqual(updates, { notes: 'Pack walking shoes' });
});