const asyncHandler = require('../utils/asyncHandler');
const { lookupImage } = require('../services/imageLookup');

const searchImage = asyncHandler(async (req, res) => {
  const query = String(req.query.q || '').trim();
  if (!query || query.length > 200) {
    return res.status(400).json({ message: 'Provide an image search query of up to 200 characters.' });
  }

  res.json(await lookupImage(query));
});

module.exports = { searchImage };
