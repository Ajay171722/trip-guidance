const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const mongoose = require('mongoose');
const connectDatabase = require('../config/database');
const Destination = require('../models/Destination');

const IMAGE_FIELDS = ['places', 'hotels', 'restaurants', 'experiences'];
const CONCURRENCY = 6;

const normalize = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

const publicUrl = (value) => {
  try {
    const url = new URL(value);
    url.search = '';
    return url.toString();
  } catch (error) {
    return 'invalid-url';
  }
};

const isValidHttpsUrl = (value) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch (error) {
    return false;
  }
};

const verifyUrl = async (url) => {
  let response = await fetch(url, {
    method: 'HEAD',
    redirect: 'follow',
    signal: AbortSignal.timeout(10000)
  });
  if (response.status === 405 || response.status === 501) {
    response = await fetch(url, {
      method: 'GET',
      headers: { Range: 'bytes=0-0' },
      redirect: 'follow',
      signal: AbortSignal.timeout(10000)
    });
    if (response.body) await response.body.cancel();
  }
  const contentType = response.headers.get('content-type') || '';
  return {
    ok: response.ok && /^image\/(?:jpeg|png|webp|gif|avif)$/i.test(contentType),
    status: response.status,
    contentType,
    finalUrl: publicUrl(response.url || url)
  };
};

const checkAllUrls = async (urls) => {
  const queue = [...urls];
  const results = [];
  const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
    while (queue.length) {
      const url = queue.shift();
      try {
        results.push({ url, ...(await verifyUrl(url)) });
      } catch (error) {
        results.push({
          url,
          ok: false,
          status: 0,
          contentType: '',
          error: error.name || 'NetworkError'
        });
      }
    }
  });
  await Promise.all(workers);
  return results;
};

const main = async () => {
  await connectDatabase(process.env.MONGODB_URI);
  const documents = await Destination.find()
    .select('name country city image imageMetadata places hotels restaurants experiences')
    .lean();
  const entities = [];

  documents.forEach((destination) => {
    entities.push({
      key: normalize([destination.name, destination.city, destination.country].join('|')),
      category: 'destination',
      name: destination.name,
      image: destination.image,
      metadata: destination.imageMetadata
    });

    IMAGE_FIELDS.forEach((field) => {
      (destination[field] || []).forEach((item) => {
        entities.push({
          key: normalize([item.name, destination.city || destination.name, destination.country].join('|')),
          category: field,
          name: item.name,
          image: item.image,
          metadata: item.imageMetadata
        });
      });
    });
  });

  const urlOwners = new Map();
  entities.forEach((entity) => {
    if (!entity.image) return;
    if (!urlOwners.has(entity.image)) urlOwners.set(entity.image, new Set());
    urlOwners.get(entity.image).add(entity.key);
  });
  const duplicateGroups = [...urlOwners.entries()]
    .filter(([, owners]) => owners.size > 1)
    .map(([url, owners]) => ({
      url: publicUrl(url),
      entityCount: owners.size
    }))
    .sort((left, right) => right.entityCount - left.entityCount);
  const invalidEntities = entities.filter((entity) => entity.image && !isValidHttpsUrl(entity.image));
  const missingEntities = entities.filter((entity) => !entity.image);
  const unverifiedEntities = entities.filter((entity) => (
    entity.image && entity.metadata?.verificationStatus !== 'verified'
  ));
  const result = {
    databaseDestinations: documents.length,
    imageEntities: entities.length,
    uniqueImageUrls: urlOwners.size,
    missing: missingEntities.length,
    invalid: invalidEntities.length,
    duplicatesAcrossDifferentEntities: duplicateGroups.length,
    entitiesUsingDuplicateUrls: duplicateGroups.reduce((total, group) => total + group.entityCount, 0),
    verified: entities.length - unverifiedEntities.length,
    unverified: unverifiedEntities.length,
    duplicateSamples: duplicateGroups.slice(0, 20),
    missingSamples: missingEntities.slice(0, 30).map(({ category, name }) => ({ category, name })),
    invalidSamples: invalidEntities.slice(0, 30).map(({ category, name, image }) => ({
      category,
      name,
      url: publicUrl(image)
    }))
  };

  if (process.argv.includes('--check-urls')) {
    const checked = await checkAllUrls(urlOwners.keys());
    result.checkedUniqueUrls = checked.length;
    result.brokenOrUnsupportedUrls = checked.filter((entry) => !entry.ok).map((entry) => ({
      url: publicUrl(entry.url),
      status: entry.status,
      contentType: entry.contentType,
      error: entry.error
    }));
    result.workingImageUrls = checked.filter((entry) => entry.ok).length;
  }

  console.log(JSON.stringify(result, null, 2));
};

main()
  .catch((error) => {
    console.error(error.message || 'Destination image audit failed.');
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
