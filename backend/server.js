const path = require('path');
const envPath = path.resolve(__dirname, '.env');
const dotenvResult = require('dotenv').config({ path: envPath });
if (dotenvResult.error) {
  console.error(`Unable to load backend/.env (${dotenvResult.error.code || 'read error'}).`);
}

const mongoose = require('mongoose');
const app = require('./app');
const connectDatabase = require('./config/database');
const { isMongoUriConfigured } = require('./config/database');
const seedDestinations = require('./services/seedDestinations');

const connectDatabaseIfConfigured = () => {
  if (!process.env.MONGODB_URI) {
    console.error('MongoDB is not configured. Add MONGODB_URI to backend/.env; /api/health will report databaseConnected=false.');
  } else if (!isMongoUriConfigured(process.env.MONGODB_URI)) {
    console.error('MONGODB_URI contains placeholder values. Replace the password placeholder in backend/.env.');
  } else {
    connectDatabase(process.env.MONGODB_URI)
      .then(seedDestinations)
      .catch((error) => {
        console.error('MongoDB connection failed. Check the URI, Atlas network access, and database user.');
        const detail = String(error.message || error.name || 'ConnectionError')
          .replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, '[redacted MongoDB URI]')
          .slice(0, 500);
        console.error(detail);
      });
  }

  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
    console.error('JWT_SECRET is missing or too short. Set a random secret of at least 32 bytes in backend/.env.');
  }
};

const startServer = () => {
  const port = Number(process.env.PORT) || 5000;
  const server = app.listen(port);

  server.once('listening', () => {
    console.log(`TRIP API listening on port ${port}`);
    connectDatabaseIfConfigured();
  });

  server.once('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`Cannot start TRIP API: port ${port} is already in use. Another backend or application may already be listening; confirm the owner before stopping it.`);
    } else {
      console.error(`TRIP API failed to listen on port ${port}: ${error.message}`);
    }
    process.exitCode = 1;
  });

  const shutdown = () => {
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
};

startServer();