const express = require('express');
const authenticate = require('../middleware/authenticate');
const {
  createTrip,
  deleteTrip,
  getTrip,
  listMyTrips,
  updateTrip
} = require('../controllers/tripController');

const router = express.Router();

router.use(authenticate);
router.post('/', createTrip);
router.get('/my-trips', listMyTrips);
router.get('/:id', getTrip);
router.put('/:id', updateTrip);
router.delete('/:id', deleteTrip);

module.exports = router;