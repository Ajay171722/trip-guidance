const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const mongoose = require('mongoose');
const connectDatabase = require('../config/database');
const Destination = require('../models/Destination');
const ImageLookupCache = require('../models/ImageLookupCache');
const { normalizeImageQuery, searchCommonsImage } = require('../services/imageSearch');

const IMAGE_FIELDS = ['places', 'hotels', 'restaurants', 'experiences'];
const DEFAULT_LIMIT = 30;
const DEFAULT_DELAY_MS = 1000;

const normalize = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

const IMAGE_QUERY_OVERRIDES = new Map([
  [normalize('Baa Atoll'), 'Baa Atoll, Eydhafushi, Maldives'],
  [normalize('Bali Temple Circuit'), 'Ulun Danu Beratan Temple, Bali, Indonesia']
]);

const getOption = (name, fallback) => {
  const argument = process.argv.find((value) => value.startsWith(`--${name}=`));
  if (!argument) return fallback;
  const value = Number(argument.slice(name.length + 3));
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};

const getTargetNames = () => {
  const argument = process.argv.find((value) => value.startsWith('--targets='));
  if (!argument) return null;
  return new Set(argument.slice('--targets='.length).split('|').map(normalize).filter(Boolean));
};

const hasValidImageUrl = (value) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch (error) {
    return false;
  }
};

const verifyImageUrl = async (url) => {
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
  if (response.status === 429 || response.status >= 500) {
    throw new Error(`Image host temporarily unavailable (HTTP ${response.status}).`);
  }
  return response.ok && /^image\/(?:jpeg|png|webp|gif|avif)$/i.test(
    response.headers.get('content-type') || ''
  );
};

const buildImageItems = (documents) => documents.flatMap((document) => {
  const baseQuery = [document.city, document.region, document.country].filter(Boolean);
  const items = [{
    identity: normalize([document.name, document.city, document.country].join('|')),
    entityKey: normalize([document.name, document.country].join('|')),
    name: document.name,
    query: IMAGE_QUERY_OVERRIDES.get(normalize(document.name))
      || [document.name, ...baseQuery].join(', '),
    image: document.image,
    prefix: '',
    documentId: document._id
  }];

  IMAGE_FIELDS.forEach((field) => {
    (document[field] || []).forEach((item, index) => {
      const location = [document.city || document.name, document.region, document.country]
        .filter(Boolean);
      items.push({
        identity: normalize([item.name, document.city || document.name, document.country].join('|')),
        entityKey: normalize([item.name, document.country].join('|')),
        name: item.name,
        query: IMAGE_QUERY_OVERRIDES.get(normalize(item.name))
          || [item.name, ...location].join(', '),
        image: item.image,
        prefix: `${field}.${index}`,
        documentId: document._id
      });
    });
  });
  return items.filter((item) => item.name && item.identity && item.query);
});

const main = async () => {
  const applyChanges = process.argv.includes('--apply');
  const limit = process.argv.includes('--all') ? Infinity : getOption('limit', DEFAULT_LIMIT);
  const delayMs = getOption('delay-ms', DEFAULT_DELAY_MS);
  const targetNames = getTargetNames();

  await connectDatabase(process.env.MONGODB_URI);
  const documents = await Destination.find()
    .select('name country region city image places hotels restaurants experiences')
    .lean();
  const items = buildImageItems(documents);
  const groupedItems = new Map();
  items.forEach((item) => {
    if (!groupedItems.has(item.identity)) groupedItems.set(item.identity, []);
    groupedItems.get(item.identity).push(item);
  });

  const ownersByUrl = new Map();
  items.forEach((item) => {
    if (!item.image) return;
    if (!ownersByUrl.has(item.image)) ownersByUrl.set(item.image, new Set());
    ownersByUrl.get(item.image).add(item.entityKey);
  });
  const isRepairable = (group) => {
    const image = group.find((item) => item.image)?.image || '';
    return !hasValidImageUrl(image) || (ownersByUrl.get(image)?.size || 0) > 1
      || image.includes('photo-1500530855697-b586d89ba3ee');
  };
  const repairable = [...groupedItems.values()].filter((group) => (
    targetNames
      ? group.some((item) => targetNames.has(normalize(item.name)))
      : isRepairable(group)
  )).slice(0, limit);
  const repairableIdentities = new Set(repairable.map((group) => group[0].identity));
  const claimedUrls = new Map();
  const claimUrl = (url, entityKey) => {
    if (!claimedUrls.has(url)) claimedUrls.set(url, new Set());
    claimedUrls.get(url).add(entityKey);
  };
  const isClaimedByAnotherEntity = (url, entityKey) => (
    [...(claimedUrls.get(url) || [])].some((owner) => owner !== entityKey)
  );
  items
    .filter((item) => item.image && !repairableIdentities.has(item.identity)
      && (ownersByUrl.get(item.image)?.size || 0) === 1)
    .forEach((item) => claimUrl(item.image, item.entityKey));
  const report = [];
  let repairedEntities = 0;
  let repairedFields = 0;
  let unavailableEntities = 0;
  let failedLookups = 0;

  for (const group of repairable) {
    const item = group[0];
    let result;
    let errorMessage = '';
    try {
      const queryKey = normalizeImageQuery(item.query);
      const cachedLookup = await ImageLookupCache.findOne({
        queryKey,
        expiresAt: { $gt: new Date() }
      }).lean();
      result = cachedLookup?.imageUrl
        ? {
          imageUrl: cachedLookup.imageUrl,
          imageMetadata: cachedLookup.imageMetadata,
          imageGallery: cachedLookup.imageGallery
        }
        : await searchCommonsImage(item.query);
    } catch (error) {
      failedLookups += 1;
      errorMessage = error.message || 'Image provider lookup failed.';
    }

    const candidates = result?.imageUrl
      ? [{
        url: result.imageUrl,
        ...result.imageMetadata
      }, ...(result.imageGallery || [])]
      : [];
    let selectedAsset = null;
    for (const candidate of candidates) {
      if (!hasValidImageUrl(candidate.url) || isClaimedByAnotherEntity(candidate.url, item.entityKey)) continue;
      try {
        if (await verifyImageUrl(candidate.url)) {
          selectedAsset = candidate;
          break;
        }
      } catch (error) {
        errorMessage = error.message || 'Image URL validation failed.';
      }
    }

    if (!selectedAsset && errorMessage) {
      report.push({ name: item.name, query: item.query, status: 'deferred', reason: errorMessage });
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
      continue;
    }

    const imageGallery = candidates
      .filter((candidate) => candidate.url !== selectedAsset?.url
        && hasValidImageUrl(candidate.url)
        && !isClaimedByAnotherEntity(candidate.url, item.entityKey))
      .slice(0, 3)
      .map((candidate) => ({
        url: candidate.url,
        ...Object.fromEntries(
          Object.entries(candidate).filter(([key]) => key !== 'url')
        )
      }));
    const verifiedAt = selectedAsset ? new Date() : null;
    const imageMetadata = selectedAsset
      ? {
        source: selectedAsset.source || 'Wikimedia Commons',
        sourceUrl: selectedAsset.sourceUrl || '',
        attribution: selectedAsset.attribution || '',
        license: selectedAsset.license || '',
        verificationStatus: 'verified',
        verifiedAt
      }
      : {
        source: 'Wikimedia Commons',
        sourceUrl: '',
        attribution: '',
        license: '',
        verificationStatus: 'unavailable',
        verifiedAt: null
      };

    if (applyChanges) {
      const queryKey = normalizeImageQuery(item.query);
      await ImageLookupCache.findOneAndUpdate(
        { queryKey },
        {
          $set: {
            query: item.query,
            imageUrl: selectedAsset?.url || '',
            imageMetadata,
            imageGallery,
            expiresAt: new Date(Date.now() + (selectedAsset
              ? 30 * 24 * 60 * 60 * 1000
              : 6 * 60 * 60 * 1000))
          }
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    if (selectedAsset) {
      claimUrl(selectedAsset.url, item.entityKey);
      imageGallery.forEach((asset) => claimUrl(asset.url, item.entityKey));
    } else {
      unavailableEntities += 1;
    }

    if (applyChanges) {
      const updatedDocuments = new Set();
      for (const matchingItem of group) {
        const pathFor = (field) => matchingItem.prefix
          ? `${matchingItem.prefix}.${field}`
          : field;
        await Destination.updateOne(
          { _id: matchingItem.documentId },
          {
            $set: {
              [pathFor('image')]: selectedAsset?.url || '',
              [pathFor('imageMetadata')]: imageMetadata,
              [pathFor('imageGallery')]: imageGallery
            }
          }
        );
        updatedDocuments.add(String(matchingItem.documentId));
        repairedFields += 1;
      }
      repairedEntities += updatedDocuments.size;
    }

    report.push({
      name: item.name,
      query: item.query,
      status: selectedAsset ? (applyChanges ? 'verified-and-saved' : 'verified-dry-run') : 'not-found',
      matchingRecords: group.length,
      galleryImages: imageGallery.length,
      imageUrl: selectedAsset?.url || null
    });

    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  console.log(JSON.stringify({
    mode: applyChanges ? 'apply' : 'dry-run',
    databaseDestinations: documents.length,
    imageRecords: items.length,
    uniqueImageEntities: groupedItems.size,
    targetNames: targetNames ? [...targetNames] : null,
    repairableEntitiesFound: [...groupedItems.values()].filter(isRepairable).length,
    limit: Number.isFinite(limit) ? limit : 'all',
    repairedEntities,
    repairedFields,
    unavailableEntities,
    failedLookups,
    report
  }, null, 2));
};

main()
  .catch((error) => {
    console.error(error.message || 'Destination image repair failed.');
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
