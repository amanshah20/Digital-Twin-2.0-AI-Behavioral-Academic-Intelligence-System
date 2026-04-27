const mongoose = require('mongoose');

let isConnected = false;

async function connectMongo() {
  if (isConnected) return mongoose.connection;

  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI is required. Set it in backend/.env');
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: parseInt(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS || '5000', 10),
    socketTimeoutMS: parseInt(process.env.MONGO_SOCKET_TIMEOUT_MS || '30000', 10),
    maxPoolSize: parseInt(process.env.MONGO_MAX_POOL_SIZE || '20', 10),
    minPoolSize: parseInt(process.env.MONGO_MIN_POOL_SIZE || '2', 10),
    maxIdleTimeMS: parseInt(process.env.MONGO_MAX_IDLE_TIME_MS || '300000', 10),
  });

  isConnected = true;
  return mongoose.connection;
}

module.exports = {
  connectMongo,
  mongoose,
};
