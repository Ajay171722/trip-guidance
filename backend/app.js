const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const os = require('node:os');
const mongoose = require('mongoose');
const authRoutes = require('./routes/authRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const chatRoutes = require('./routes/chatRoutes');
const destinationRoutes = require('./routes/destinationRoutes');
const imageRoutes = require('./routes/imageRoutes');
const tripRoutes = require('./routes/tripRoutes');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const authenticate = require('./middleware/authenticate');
const { requireDatabase } = require('./middleware/requireReady');
const { isMongoUriConfigured, mongoUriMatchesExpectedTarget } = require('./config/database');

const app = express();
const configuredOrigins = [process.env.CLIENT_ORIGIN, process.env.CLIENT_URL]
  .flatMap((value) => (value || '').split(','))
  .map((origin) => origin.trim())
  .filter(Boolean);
const developmentOrigins = process.env.NODE_ENV === 'production'
  ? []
  : ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3002'];
const allowedOrigins = new Set([...configuredOrigins, ...developmentOrigins]);
const localInterfaceAddresses = new Set(Object.values(os.networkInterfaces())
  .flatMap((interfaces) => (interfaces || [])
    .filter((entry) => entry.family === 'IPv4' && !entry.internal)
    .map((entry) => entry.address)));

const isDevelopmentFrontendOrigin = (origin) => {
  if (process.env.NODE_ENV === 'production' || !origin) return false;

  try {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin) return false;

    const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    const localHostname = hostname === 'localhost'
      || hostname === '127.0.0.1'
      || hostname === '::1'
      || localInterfaceAddresses.has(hostname);
    return localHostname && Boolean(url.port);
  } catch (error) {
    return false;
  }
};

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.has(origin) || isDevelopmentFrontendOrigin(origin)) return callback(null, true);
    const error = new Error('Origin is not allowed by CORS.');
    error.status = 403;
    return callback(error);
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  res.json({
    status: databaseConnected ? 'ok' : 'degraded',
    databaseConnected,
    configuration: {
      mongoUriConfigured: isMongoUriConfigured(process.env.MONGODB_URI),
      mongoHostMatchesTarget: Boolean(process.env.MONGODB_URI?.includes('cluster0.ft4xd.mongodb.net')),
      mongoDatabaseMatchesTarget: Boolean(process.env.MONGODB_URI && /\/tripguidance(?:\?|$)/.test(process.env.MONGODB_URI)),
      jwtSecretConfigured: Boolean(process.env.JWT_SECRET && Buffer.byteLength(process.env.JWT_SECRET, 'utf8') >= 32),
      openAiKeyConfigured: Boolean(String(process.env.OPENAI_API_KEY || '').trim())
    }
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/destinations', requireDatabase, destinationRoutes);
app.use('/api/images', requireDatabase, imageRoutes);
app.use('/api/chat', authenticate, requireDatabase, chatRoutes);
app.use('/api/bookings', bookingRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;