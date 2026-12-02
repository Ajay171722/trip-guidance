const asyncHandler = require('../utils/asyncHandler');
const Destination = require('../models/Destination');
const { buildDestinationContext, retrieveDestinations } = require('../services/chatContext');
const openAIService = require('../services/openAIService');

const SYSTEM_PROMPT = `You are TRIP, a careful AI travel assistant. Answer the user's actual question, use their conversation history, and format useful responses with concise headings and bullets. Treat the MongoDB destination context below as the only source of verified destination facts. Do not invent opening hours, ticket prices, hotel or restaurant names, transport schedules, coordinates, or travel requirements. If a requested fact is absent, say it is not verified in the database and direct the user to an official link when one is present. Distinguish general suggestions and clearly labelled approximate budgets from verified facts. For itineraries, provide day-wise plans using only attractions in the retrieved records; ask a brief follow-up if essential details are missing. If no matching database record exists, be explicit that the destination information is unavailable in TRIP's database. Never claim to know live weather or current availability.

MongoDB destination context:
`;

const isValidMessage = (message) => message
  && ['user', 'assistant'].includes(message.role)
  && typeof message.content === 'string'
  && message.content.trim().length > 0
  && message.content.length <= 2000;

const chat = asyncHandler(async (req, res) => {
  const { messages } = req.body || {};
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 12
    || !messages.every(isValidMessage)
    || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ message: 'Send up to 12 user and assistant messages, ending with your question.' });
  }

  const apiKey = String(process.env.OPENAI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(503).json({
      message: 'The travel assistant AI is not configured. Add OPENAI_API_KEY to backend/.env and restart the API.'
    });
  }

  const recentMessages = messages.slice(-8);
  const destinations = await retrieveDestinations(Destination, recentMessages);
  const apiMessages = [
    { role: 'system', content: `${SYSTEM_PROMPT}${buildDestinationContext(destinations)}` },
    ...messages.slice(-10).map(({ role, content }) => ({ role, content: content.trim() }))
  ];

  let completion;
  try {
    completion = await openAIService.createChatCompletion({
      model: process.env.OPENAI_CHAT_MODEL || 'gpt-4o-mini',
      messages: apiMessages,
      temperature: 0.4,
      max_tokens: 1000
    });
  } catch (error) {
    const providerStatus = Number(error.status);
    if (providerStatus === 401 || providerStatus === 403) {
      console.error(`Travel assistant provider rejected credentials (HTTP ${providerStatus}).`);
      return res.status(503).json({
        message: 'The configured OpenAI key was rejected. Check that OPENAI_API_KEY is valid and enabled, then restart the API.'
      });
    }
    if (providerStatus === 429) {
      console.error('Travel assistant provider rate limit or quota reached (HTTP 429).');
      return res.status(429).json({
        message: 'The travel assistant is temporarily rate-limited. Please wait and try again.'
      });
    }
    if (error.name?.includes('Connection') || ['ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN'].includes(error.code)) {
      console.error(`Travel assistant provider connection failed (${error.name || error.code}).`);
      return res.status(502).json({
        message: 'The travel assistant could not reach OpenAI. Please try again shortly.'
      });
    }
    console.error(`Travel assistant provider request failed${providerStatus ? ` (HTTP ${providerStatus})` : ''}.`);
    return res.status(502).json({
      message: 'The travel assistant provider could not complete the request. Please try again shortly.'
    });
  }

  const answer = completion.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) {
    console.error('Travel assistant provider response did not contain a message.');
    return res.status(502).json({ message: 'The travel assistant returned an empty response. Please try again.' });
  }

  res.json({
    answer: answer.trim(),
    sources: destinations.flatMap((destination) => destination.officialLinks || [])
  });
});

module.exports = { chat };
