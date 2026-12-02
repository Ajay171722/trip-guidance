const express = require('express');
const authenticate = require('../middleware/authenticate');
const { createBooking, listMyBookings } = require('../controllers/bookingController');

const router = express.Router();

router.use(authenticate);
router.post('/', createBooking);
router.get('/my-bookings', listMyBookings);

module.exports = router;