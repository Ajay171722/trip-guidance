const express = require('express');
const rateLimit = require('express-rate-limit');
const { searchImage } = require('../controllers/imageController');

const router = express.Router();
const imageSearchLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Image search is temporarily limited. Try again shortly.' }
});

router.get('/search', imageSearchLimit, searchImage);

module.exports = router;
