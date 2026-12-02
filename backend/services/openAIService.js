const OpenAI = require('openai');

let client;
let clientKey;

const getOpenAIClient = () => {
  const apiKey = String(process.env.OPENAI_API_KEY || '').trim();
  if (!apiKey) return null;

  if (!client || clientKey !== apiKey) {
    client = new OpenAI({
      apiKey,
      maxRetries: 1,
      timeout: 30000
    });
    clientKey = apiKey;
  }
  return client;
};

const createChatCompletion = (request) => {
  const openAIClient = getOpenAIClient();
  if (!openAIClient) {
    const error = new Error('OPENAI_API_KEY is not configured.');
    error.code = 'OPENAI_API_KEY_MISSING';
    throw error;
  }
  return openAIClient.chat.completions.create(request);
};

module.exports = { createChatCompletion, getOpenAIClient };
