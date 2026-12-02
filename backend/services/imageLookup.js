const ImageLookupCache = require('../models/ImageLookupCache');
const { normalizeImageQuery, searchCommonsImage } = require('./imageSearch');

const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const pendingLookups = new Map();

const lookupImage = async (query) => {
  const queryKey = normalizeImageQuery(query);
  if (pendingLookups.has(queryKey)) return pendingLookups.get(queryKey);

  const lookup = (async () => {
    const now = new Date();
    const cached = await ImageLookupCache.findOne({
      queryKey,
      expiresAt: { $gt: now }
    }).lean();
    if (cached) {
      return {
        imageUrl: cached.imageUrl || null,
        imageMetadata: cached.imageMetadata || null,
        imageGallery: cached.imageGallery || []
      };
    }

    const result = await searchCommonsImage(query);
    await ImageLookupCache.findOneAndUpdate(
      { queryKey },
      {
        $set: {
          query,
          imageUrl: result?.imageUrl || '',
          imageMetadata: result?.imageMetadata || {},
          imageGallery: result?.imageGallery || [],
          expiresAt: new Date(Date.now() + (result ? CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS))
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return result || { imageUrl: null, imageMetadata: null, imageGallery: [] };
  })();

  pendingLookups.set(queryKey, lookup);
  try {
    return await lookup;
  } finally {
    pendingLookups.delete(queryKey);
  }
};

module.exports = { lookupImage };
