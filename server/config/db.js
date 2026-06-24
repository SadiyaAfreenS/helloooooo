const mongoose = require('mongoose');

let isConnected = false;

const connectDB = async () => {
  const mongoURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/friend_recommendation';
  
  console.log(`Connecting to MongoDB at: ${mongoURI}...`);
  try {
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 5000 // Timeout after 5s
    });
    isConnected = true;
    console.log('MongoDB Connected Successfully.');
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    console.warn('\n============================================================');
    console.warn('WARNING: MongoDB is offline or could not be reached!');
    console.warn('The application will fall back to using an in-memory database.');
    console.warn('All changes will be lost when the server restarts.');
    console.warn('Please start MongoDB to persist your data.');
    console.warn('============================================================\n');
    isConnected = false;
  }
};

const getDBStatus = () => ({
  connected: isConnected,
  type: isConnected ? 'MongoDB' : 'In-Memory Fallback'
});

module.exports = { connectDB, getDBStatus };
