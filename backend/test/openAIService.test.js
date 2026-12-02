const test = require('node:test');
const assert = require('node:assert/strict');
const { getOpenAIClient } = require('../services/openAIService');

test('OpenAI client is lazily initialized from the server-side key', () => {
  const originalKey = process.env.OPENAI_API_KEY;
  try {
    delete process.env.OPENAI_API_KEY;
    assert.equal(getOpenAIClient(), null);

    process.env.OPENAI_API_KEY = 'test-key-not-for-network-use';
    const client = getOpenAIClient();
    assert.equal(typeof client.chat.completions.create, 'function');
    assert.equal(getOpenAIClient(), client);
  } finally {
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
  }
});
