const mongoose = require('mongoose');

const isMongoUriConfigured = (uri) => typeof uri === 'string'
  && /^mongodb(?:\+srv)?:\/\//i.test(uri)
  && !/(YOUR_PASSWORD|<password>|<username>|<cluster>|<database>|replace-with)/i.test(uri);

const mongoUriMatchesExpectedTarget = (uri) => isMongoUriConfigured(uri)
  && uri.includes('cluster0.ft4xd.mongodb.net')
  && /\/tripguidance(?:\?|$)/.test(uri);

const connectDatabase = async (uri) => {
  if (!uri) {
    throw new Error('MONGODB_URI is missing. Add your Atlas connection string to backend/.env.');
  }
  if (!isMongoUriConfigured(uri)) {
    throw new Error('MONGODB_URI contains placeholder values. Replace the password placeholder in backend/.env.');
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    autoIndex: process.env.NODE_ENV !== 'production'
  });

  console.log(`MongoDB connected: ${mongoose.connection.name}`);
};

module.exports = connectDatabase;
module.exports.isMongoUriConfigured = isMongoUriConfigured;
module.exports.mongoUriMatchesExpectedTarget = mongoUriMatchesExpectedTarget;