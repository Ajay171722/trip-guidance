const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDestinationContext, getSearchTerms, retrieveDestinations } = require('../services/chatContext');

test('destination retrieval terms retain place and country names from follow-up history', () => {
  const terms = getSearchTerms([
    { role: 'user', content: 'Tell me about the Taj Mahal' },
    { role: 'assistant', content: 'The Taj Mahal is in Agra.' },
    { role: 'user', content: 'What is the best time to visit?' }
  ]);
  assert.ok(terms.includes('taj'));
  assert.ok(terms.includes('mahal'));
  assert.ok(terms.includes('agra'));
});

test('destination retrieval ignores generic intent words, day counts, and budget amounts', () => {
  assert.deepEqual(getSearchTerms([
    { role: 'user', content: 'What are the famous foods in Chennai?' }
  ]), ['chennai']);
  assert.deepEqual(getSearchTerms([
    { role: 'user', content: 'Suggest international destinations under ₹50,000.' }
  ]), []);
  assert.deepEqual(getSearchTerms([
    { role: 'user', content: 'What are the nearby attractions of Munnar?' }
  ]), ['munnar']);
  assert.deepEqual(getSearchTerms([
    { role: 'user', content: 'What is the best time to visit Ladakh?' }
  ]), ['ladakh']);
});

test('destination retrieval ranks matching database records and returns bounded context', async () => {
  const records = [
    { slug: 'jaipur', name: 'Jaipur', country: 'India', region: 'Rajasthan' },
    { slug: 'taj-mahal', name: 'Taj Mahal', country: 'India', region: 'Uttar Pradesh' },
    { slug: 'agra', name: 'Agra', country: 'India', region: 'Uttar Pradesh' }
  ];
  let filter;
  const chain = {
    select() { return this; },
    sort() { return this; },
    limit(limit) {
      assert.equal(limit, 40);
      return this;
    },
    async lean() { return records; }
  };
  const Model = {
    find(query) {
      filter = query;
      return chain;
    }
  };

  const results = await retrieveDestinations(Model, [
    { role: 'user', content: 'Tell me about the Taj Mahal' }
  ]);

  const termFilters = filter.$and || [filter];
  assert.ok(termFilters.every((termFilter) => termFilter.$or));
  assert.ok(termFilters[0].$or.some((condition) => condition.name));
  assert.equal(results[0].slug, 'taj-mahal');
  assert.match(buildDestinationContext(results), /"name":"Taj Mahal"/);
  assert.match(buildDestinationContext([]), /No matching destination records/);
});

test('broad international budget questions retrieve international database entries', async () => {
  let filter;
  const chain = {
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    async lean() { return []; }
  };
  const Model = {
    find(query) {
      filter = query;
      return chain;
    }
  };

  await retrieveDestinations(Model, [
    { role: 'user', content: 'Suggest international destinations under ₹50,000.' }
  ]);
  assert.deepEqual(filter, { country: { $ne: 'India' } });
});
