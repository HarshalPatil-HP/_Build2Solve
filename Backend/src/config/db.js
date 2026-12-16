// MongoDB Atlas connection manager using Mongoose.

const mongoose = require('mongoose');
const config = require('./index');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(config.mongodbUri, {
      dbName: 'lm_compliance',
    });
    console.log(`[database] Connected to MongoDB`);
    return conn;
  } catch (error) {
    console.error(`[database] MongoDB connection failed`);
    process.exit(1);
  }
};

module.exports = connectDB;
