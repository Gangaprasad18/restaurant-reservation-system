// Vercel serverless entry point.
// Local dev still uses server.js (npm run dev) — this file is only used when
// deployed to Vercel, which invokes it per-request instead of running a
// long-lived process. The Mongoose connection is cached across invocations
// (a "warm" function reuses it) to avoid exhausting the connection pool.
require('dotenv').config();
const mongoose = require('mongoose');
const app = require('../src/app');

let cachedConnection = null;

async function connectDB() {
  if (cachedConnection && mongoose.connection.readyState === 1) {
    return cachedConnection;
  }
  cachedConnection = await mongoose.connect(process.env.MONGO_URI);
  return cachedConnection;
}

module.exports = async (req, res) => {
  try {
    await connectDB();
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    res.status(500).json({ message: 'Database connection failed.' });
    return;
  }
  return app(req, res);
};