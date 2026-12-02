const normalize = (value) => String(value || '')
  .normalize('NFKC')
  .trim()
  .toLocaleLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ');

const recordCompleteness = (destination) => [
  'description', 'historicalBackground', 'culturalImportance', 'whyFamous',
  'attractions', 'thingsToDo', 'bestTime', 'openingHours', 'entryFees',
  'visitDuration', 'nearbyAttractions', 'transportation', 'nearestAirportOrRailway',
  'localFoods', 'estimatedDailyExpenses', 'travelTips', 'coordinates',
  'officialLinks', 'image', 'places', 'hotels', 'restaurants'
].reduce((score, field) => {
  const value = destination[field];
  return score + (Array.isArray(value) ? Number(value.length > 0) : Number(Boolean(value)));
}, 0);

const deduplicateDestinations = (destinations) => {
  const unique = new Map();
  destinations.forEach((destination) => {
    const identity = `${normalize(destination.name)}|${normalize(destination.country)}`;
    const existing = unique.get(identity);
    if (!existing || recordCompleteness(destination) > recordCompleteness(existing)) {
      unique.set(identity, destination);
    }
  });
  return [...unique.values()];
};

module.exports = { deduplicateDestinations };
