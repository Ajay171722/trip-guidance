const express = require('express');
const {
  getDestination,
  listDestinations,
  searchDestinations
} = require('../controllers/destinationController');

const router = express.Router();

router.get('/search', searchDestinations);
router.get('/', listDestinations);
router.get('/:id', getDestination);

module.exports = router;