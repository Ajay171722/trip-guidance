const test = require('node:test');
const assert = require('node:assert/strict');
const destinationCatalog = require('../data/destinationCatalog');
const Destination = require('../models/Destination');
const seedDestinations = require('../services/seedDestinations');
const { deduplicateDestinations } = require('../services/destinationIdentity');

const requiredSlugs = [
  'taj-mahal', 'jaipur', 'goa', 'kerala-backwaters', 'munnar', 'ooty',
  'kodaikanal', 'varanasi', 'hampi', 'mysore-palace', 'charminar',
  'golden-temple', 'rameswaram', 'kanyakumari', 'meenakshi-amman-temple',
  'kashmir', 'ladakh', 'darjeeling', 'andaman-islands', 'hawa-mahal',
  'eiffel-tower', 'louvre-museum', 'colosseum', 'venice', 'swiss-alps',
  'statue-of-liberty', 'grand-canyon', 'times-square', 'burj-khalifa',
  'palm-jumeirah', 'great-wall-china', 'tokyo-tower', 'mount-fuji', 'bali',
  'marina-bay-sands', 'maldives', 'sydney-opera-house', 'great-barrier-reef',
  'pyramids-of-giza', 'petra'
];

test('destination catalog contains the requested India and international highlights', () => {
  assert.ok(destinationCatalog.length >= 100);
  const slugs = new Set(destinationCatalog.map((destination) => destination.slug));
  requiredSlugs.forEach((slug) => assert.ok(slugs.has(slug), `missing ${slug}`));
});

test('destination slugs and names are unique and records have safe display data', () => {
  const slugs = destinationCatalog.map((destination) => destination.slug);
  const names = destinationCatalog.map((destination) => `${destination.country}|${destination.name.toLocaleLowerCase()}`);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.equal(new Set(names).size, names.length);

  destinationCatalog.forEach((destination) => {
    assert.ok(destination.name && destination.country && destination.region && destination.city);
    assert.ok(destination.description);
    assert.ok(destination.image === null || destination.image === ''
      || destination.image.startsWith('https://'));
    assert.ok(destination.officialLinks.length > 0);
    destination.officialLinks.forEach(({ url }) => {
      assert.equal(new URL(url).protocol, 'https:');
    });
    assert.match(destination.openingHours, /Not verified/i);
    assert.match(destination.entryFees, /Not verified/i);
    assert.match(destination.estimatedDailyExpenses, /Not researched/i);
  });
});

test('catalog seeding preserves existing place, hotel, and restaurant recommendations', async () => {
  const originalBulkWrite = Destination.bulkWrite;
  let operations;
  Destination.bulkWrite = async (value) => {
    operations = value;
  };
  try {
    await seedDestinations();
  } finally {
    Destination.bulkWrite = originalBulkWrite;
  }

  assert.equal(operations.length, destinationCatalog.length);
  operations.forEach(({ updateOne }) => {
    assert.ok(updateOne.filter.$or.some((condition) => condition.slug));
    assert.ok(updateOne.filter.$or.some((condition) => condition.name && condition.country));
    assert.equal(updateOne.update.$setOnInsert.slug, updateOne.filter.$or[0].slug);
    assert.equal(updateOne.update.$set.historicalBackground, undefined);
    assert.equal(updateOne.update.$set.hotels, undefined);
    assert.equal(updateOne.update.$set.restaurants, undefined);
    assert.ok(updateOne.update.$addToSet.officialLinks.$each.length > 0);
  });
});

test('duplicate destination names retain the most complete record', () => {
  const destinations = deduplicateDestinations([
    { slug: 'old-taj', name: 'Taj Mahal', country: 'India', description: 'Old entry' },
    {
      slug: 'taj-mahal',
      name: 'Taj Mahal',
      country: 'India',
      description: 'Curated entry',
      historicalBackground: 'Verified history',
      attractions: ['Taj Mahal']
    },
    { slug: 'paris', name: 'Paris', country: 'France', description: 'Different destination' }
  ]);

  assert.equal(destinations.length, 2);
  assert.equal(destinations.find((destination) => destination.name === 'Taj Mahal').slug, 'taj-mahal');
});
