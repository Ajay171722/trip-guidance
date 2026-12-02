const { deduplicateDestinations } = require('./destinationIdentity');

const STOP_WORDS = new Set([
  'a', 'about', 'and', 'are', 'can', 'could', 'day', 'days', 'do', 'for', 'give',
  'good', 'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on', 'or', 'plan',
  'places', 'please', 'recommend', 'should', 'suggest', 'tell', 'the', 'there',
  'things', 'to', 'top', 'tourist', 'trip', 'visit', 'want', 'what', 'when',
  'where', 'which', 'with', 'would', 'affordable', 'best', 'budget', 'cost',
  'destination', 'destinations', 'expenses', 'famous', 'family', 'food', 'foods',
  'honeymoon', 'international', 'itinerary', 'people', 'under', 'attraction',
  'attractions', 'nearby', 'time', 'times'
]);

const SEARCH_FIELDS = [
  'name', 'city', 'region', 'country', 'description', 'historicalBackground',
  'culturalImportance', 'whyFamous', 'attractions', 'thingsToDo', 'nearbyAttractions',
  'localFoods', 'places.name', 'places.description', 'hotels.name', 'restaurants.name'
];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getSearchTerms = (messages) => {
  const text = messages.slice(-8).map((message) => message.content).join(' ');
  const terms = text.toLocaleLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'-]*/gu) || [];
  return [...new Set(terms.filter((term) => (
    term.length > 2
    && /\p{L}/u.test(term)
    && !/^\d/u.test(term)
    && !STOP_WORDS.has(term)
  )))].slice(-12);
};

const scoreDestination = (destination, terms) => {
  const fields = ['name', 'city', 'region', 'country'];
  const score = terms.reduce((total, term) => {
    const matcher = new RegExp(escapeRegex(term), 'i');
    return total + fields.reduce((fieldScore, field) => (
      matcher.test(String(destination[field] || '')) ? fieldScore + (field === 'name' ? 5 : 3) : fieldScore
    ), 0);
  }, 0);
  const name = normalize(destination.name);
  const phrase = normalize(terms.join(' '));
  if (phrase && name === phrase) return score + 20;
  return phrase && name.startsWith(phrase) ? score + 10 : score;
};

const normalize = (value) => String(value || '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const retrieveDestinations = async (Destination, messages) => {
  const terms = getSearchTerms(messages);
  const queryText = messages.slice(-8).map((message) => message.content).join(' ').toLocaleLowerCase();
  const internationalRequest = /\b(international|abroad|outside india)\b/.test(queryText);
  const budgetRequest = /\b(budget|affordable|under|cost|expenses?|family|honeymoon)\b|₹|inr/.test(queryText);

  const termFilters = terms.map((term) => ({
    $or: SEARCH_FIELDS.map((field) => ({
      [field]: { $regex: escapeRegex(term), $options: 'i' }
    }))
  }));
  const baseFilter = termFilters.length
    ? termFilters.length === 1 ? termFilters[0] : { $and: termFilters }
    : internationalRequest
      ? { country: { $ne: 'India' } }
      : budgetRequest
        ? { country: 'India' }
        : {};
  const filter = internationalRequest && termFilters.length
    ? { $and: [baseFilter, { country: { $ne: 'India' } }] }
    : baseFilter;
  const destinations = await Destination.find(filter)
    .select('slug name country region city description historicalBackground culturalImportance whyFamous attractions thingsToDo bestTime openingHours entryFees visitDuration nearbyAttractions transportation nearestAirportOrRailway localFoods estimatedDailyExpenses travelTips coordinates officialLinks image places hotels restaurants')
    .sort({ name: 1, country: 1, slug: 1 })
    .limit(40)
    .lean();

  const ranked = destinations
    .map((destination) => ({ destination, score: scoreDestination(destination, terms) }))
    .filter(({ score }) => score > 0 || (internationalRequest && budgetRequest))
    .sort((left, right) => right.score - left.score)
    .map(({ destination }) => destination);
  return deduplicateDestinations(ranked).slice(0, 15);
};

const buildDestinationContext = (destinations) => destinations.length
  ? JSON.stringify(destinations)
  : 'No matching destination records were found in the MongoDB destination collection.';

module.exports = { buildDestinationContext, getSearchTerms, retrieveDestinations };
