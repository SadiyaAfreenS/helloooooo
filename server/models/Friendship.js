const mongoose = require('mongoose');

const FriendshipSchema = new mongoose.Schema({
  user_a: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  user_b: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  strength: { type: Number, default: 1.0 },
  created_at: { type: Date, default: Date.now }
});

// Compound index to ensure uniqueness of friendships
FriendshipSchema.index({ user_a: 1, user_b: 1 }, { unique: true });

module.exports = mongoose.model('Friendship', FriendshipSchema);
