const test = require('node:test');
const assert = require('node:assert/strict');
const Destination = require('../models/Destination');
const openAIService = require('../services/openAIService');
const { chat } = require('../controllers/chatController');

const invokeChat = (messages) => new Promise((resolve, reject) => {
  let status = 200;
  const res = {
    status(code) {
      status = code;
      return this;
    },
    json(body) {
      resolve({ status, body });
    }
  };
  chat({ body: { messages } }, res, reject);
});

const withEmptyDestinationResults = async (run) => {
  const originalFind = Destination.find;
  Destination.find = () => ({
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    async lean() { return []; }
  });
  try {
    await run();
  } finally {
    Destination.find = originalFind;
  }
};

test('chat reports missing server-side OpenAI configuration without exposing credentials', async () => {
  const configuredKey = process.env.OPENAI_API_KEY;
  const originalCreate = openAIService.createChatCompletion;
  let providerCalls = 0;
  delete process.env.OPENAI_API_KEY;
  openAIService.createChatCompletion = async () => {
    providerCalls += 1;
    throw new Error('Provider must not be called without a key');
  };
  try {
    const response = await invokeChat([{ role: 'user', content: 'Tell me about the Taj Mahal.' }]);
    assert.equal(response.status, 503);
    assert.match(response.body.message, /OPENAI_API_KEY/);
    assert.equal(JSON.stringify(response.body).includes('Bearer'), false);
    assert.equal(providerCalls, 0);
  } finally {
    openAIService.createChatCompletion = originalCreate;
    if (configuredKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = configuredKey;
  }
});

test('chat formats MongoDB-grounded messages and returns the SDK answer', async () => {
  const originalKey = process.env.OPENAI_API_KEY;
  const originalModel = process.env.OPENAI_CHAT_MODEL;
  const originalCreate = openAIService.createChatCompletion;
  const testKey = 'test-key-must-never-be-returned';
  let providerRequest;
  process.env.OPENAI_API_KEY = testKey;
  delete process.env.OPENAI_CHAT_MODEL;
  openAIService.createChatCompletion = async (request) => {
    providerRequest = request;
    return { choices: [{ message: { content: 'A grounded travel answer.' } }] };
  };

  try {
    await withEmptyDestinationResults(async () => {
      const response = await invokeChat([{ role: 'user', content: 'Tell me about the Taj Mahal.' }]);
      assert.equal(response.status, 200);
      assert.equal(response.body.answer, 'A grounded travel answer.');
      assert.deepEqual(response.body.sources, []);
      assert.equal(providerRequest.model, 'gpt-4o-mini');
      assert.match(providerRequest.messages[0].content, /MongoDB destination context/);
      assert.equal(JSON.stringify(providerRequest).includes(testKey), false);
      assert.equal(JSON.stringify(response.body).includes(testKey), false);
    });
  } finally {
    openAIService.createChatCompletion = originalCreate;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
    if (originalModel === undefined) delete process.env.OPENAI_CHAT_MODEL;
    else process.env.OPENAI_CHAT_MODEL = originalModel;
  }
});

test('chat maps rejected keys, rate limits, and network failures to safe messages', async () => {
  const originalKey = process.env.OPENAI_API_KEY;
  const originalCreate = openAIService.createChatCompletion;
  process.env.OPENAI_API_KEY = 'test-key-must-never-be-returned';
  const cases = [
    { error: Object.assign(new Error('invalid credential'), { status: 401 }), status: 503, text: /key was rejected/i },
    { error: Object.assign(new Error('too many requests'), { status: 429 }), status: 429, text: /rate-limited/i },
    { error: Object.assign(new Error('network unavailable'), { name: 'APIConnectionError' }), status: 502, text: /could not reach OpenAI/i }
  ];

  try {
    await withEmptyDestinationResults(async () => {
      for (const testCase of cases) {
        openAIService.createChatCompletion = async () => { throw testCase.error; };
        const response = await invokeChat([{ role: 'user', content: 'Plan a trip to Jaipur.' }]);
        assert.equal(response.status, testCase.status);
        assert.match(response.body.message, testCase.text);
        assert.equal(JSON.stringify(response.body).includes(process.env.OPENAI_API_KEY), false);
      }
    });
  } finally {
    openAIService.createChatCompletion = originalCreate;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
  }
});
