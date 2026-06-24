const User = require('../models/User');
const Friendship = require('../models/Friendship');
const { getDBStatus } = require('./db');

// In-Memory Database Storage
const memoryStore = {
  users: [],
  friendships: [],
  userCounter: 1,
  friendshipCounter: 1
};

// Helper to check if we should use MongoDB or Fallback In-Memory
function useMongo() {
  return getDBStatus().connected;
}

// Convert Mongoose Doc or JSON raw object to a clean standard User object
function formatUser(userDoc) {
  if (!userDoc) return null;
  const user = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  user.id = user._id ? user._id.toString() : user.id;
  return user;
}

// Convert Mongoose Doc or JSON raw object to clean Friendship
function formatFriendship(friendDoc) {
  if (!friendDoc) return null;
  const friendship = friendDoc.toObject ? friendDoc.toObject() : { ...friendDoc };
  friendship.id = friendship._id ? friendship._id.toString() : friendship.id;
  friendship.user_a = friendship.user_a.toString();
  friendship.user_b = friendship.user_b.toString();
  return friendship;
}

const store = {
  // Find User by ID
  findUserById: async (id) => {
    if (useMongo()) {
      try {
        const user = await User.findById(id);
        return formatUser(user);
      } catch (err) {
        return null;
      }
    } else {
      const user = memoryStore.users.find(u => u.id === id || u._id === id);
      return user ? { ...user } : null;
    }
  },

  // Find User by Username
  findUserByUsername: async (username) => {
    if (useMongo()) {
      const user = await User.findOne({ username: username.toLowerCase() });
      return formatUser(user);
    } else {
      const user = memoryStore.users.find(u => u.username === username.toLowerCase());
      return user ? { ...user } : null;
    }
  },

  // Find User by Email
  findUserByEmail: async (email) => {
    if (useMongo()) {
      const user = await User.findOne({ email: email.toLowerCase() });
      return formatUser(user);
    } else {
      const user = memoryStore.users.find(u => u.email === email.toLowerCase());
      return user ? { ...user } : null;
    }
  },

  // Create User
  createUser: async (userData) => {
    if (useMongo()) {
      const newUser = new User(userData);
      const savedUser = await newUser.save();
      return formatUser(savedUser);
    } else {
      const id = `mem_usr_${memoryStore.userCounter++}`;
      const newUser = {
        _id: id,
        id: id,
        username: userData.username.toLowerCase(),
        email: userData.email.toLowerCase(),
        password: userData.password,
        name: userData.name,
        bio: userData.bio || '',
        location: userData.location || '',
        skills: userData.skills || [],
        interests: userData.interests || [],
        avatar: userData.avatar || 'avatar1',
        cover: userData.cover || '',
        created_at: new Date()
      };
      memoryStore.users.push(newUser);
      return { ...newUser };
    }
  },

  // Update User
  updateUser: async (id, updateData) => {
    if (useMongo()) {
      const updatedUser = await User.findByIdAndUpdate(id, { $set: updateData }, { new: true });
      return formatUser(updatedUser);
    } else {
      const index = memoryStore.users.findIndex(u => u.id === id || u._id === id);
      if (index === -1) return null;
      memoryStore.users[index] = {
        ...memoryStore.users[index],
        ...updateData
      };
      return { ...memoryStore.users[index] };
    }
  },

  // Get All Users
  getAllUsers: async () => {
    if (useMongo()) {
      const users = await User.find({});
      return users.map(formatUser);
    } else {
      return memoryStore.users.map(u => ({ ...u }));
    }
  },

  // Get All Friendships
  getFriendships: async () => {
    if (useMongo()) {
      const friendships = await Friendship.find({});
      return friendships.map(formatFriendship);
    } else {
      return memoryStore.friendships.map(f => ({ ...f }));
    }
  },

  // Create Friendship
  createFriendship: async (userAId, userBId) => {
    if (useMongo()) {
      // Find if relationship already exists
      const existing = await Friendship.findOne({
        $or: [
          { user_a: userAId, user_b: userBId },
          { user_a: userBId, user_b: userAId }
        ]
      });
      if (existing) return formatFriendship(existing);

      const f1 = new Friendship({ user_a: userAId, user_b: userBId });
      const saved = await f1.save();
      return formatFriendship(saved);
    } else {
      const idA = userAId.toString();
      const idB = userBId.toString();
      const existing = memoryStore.friendships.find(f => 
        (f.user_a === idA && f.user_b === idB) || 
        (f.user_a === idB && f.user_b === idA)
      );
      if (existing) return { ...existing };

      const id = `mem_frd_${memoryStore.friendshipCounter++}`;
      const newFriendship = {
        _id: id,
        id: id,
        user_a: idA,
        user_b: idB,
        strength: 1.0,
        created_at: new Date()
      };
      memoryStore.friendships.push(newFriendship);
      return { ...newFriendship };
    }
  },

  // Remove Friendship
  removeFriendship: async (userAId, userBId) => {
    if (useMongo()) {
      const res = await Friendship.deleteMany({
        $or: [
          { user_a: userAId, user_b: userBId },
          { user_a: userBId, user_b: userAId }
        ]
      });
      return res.deletedCount > 0;
    } else {
      const idA = userAId.toString();
      const idB = userBId.toString();
      const prevLength = memoryStore.friendships.length;
      memoryStore.friendships = memoryStore.friendships.filter(f => 
        !((f.user_a === idA && f.user_b === idB) || 
          (f.user_a === idB && f.user_b === idA))
      );
      return memoryStore.friendships.length < prevLength;
    }
  },

  // Seed Database (Clears existing and inserts new data)
  seedData: async (usersData, friendshipsData) => {
    if (useMongo()) {
      // Clear
      await User.deleteMany({});
      await Friendship.deleteMany({});
      
      // Insert Users
      const usersMap = {};
      for (const u of usersData) {
        const { tempId, ...cleanUser } = u;
        const newUser = new User(cleanUser);
        const saved = await newUser.save();
        usersMap[tempId] = saved._id.toString();
      }

      // Insert Friendships
      for (const f of friendshipsData) {
        const actualA = usersMap[f.a];
        const actualB = usersMap[f.b];
        if (actualA && actualB) {
          const newFriendship = new Friendship({ user_a: actualA, user_b: actualB });
          await newFriendship.save();
        }
      }
    } else {
      // Memory seed
      memoryStore.users = [];
      memoryStore.friendships = [];
      memoryStore.userCounter = 1;
      memoryStore.friendshipCounter = 1;

      const usersMap = {};
      for (const u of usersData) {
        const { tempId, ...userData } = u;
        const id = `mem_usr_${memoryStore.userCounter++}`;
        const newUser = {
          _id: id,
          id: id,
          username: userData.username.toLowerCase(),
          email: userData.email.toLowerCase(),
          password: userData.password,
          name: userData.name,
          bio: userData.bio || '',
          location: userData.location || '',
          skills: userData.skills || [],
          interests: userData.interests || [],
          avatar: userData.avatar || 'avatar1',
          cover: userData.cover || '',
          created_at: new Date()
        };
        memoryStore.users.push(newUser);
        usersMap[tempId] = id;
      }

      for (const f of friendshipsData) {
        const idA = usersMap[f.a];
        const idB = usersMap[f.b];
        if (idA && idB) {
          const id = `mem_frd_${memoryStore.friendshipCounter++}`;
          memoryStore.friendships.push({
            _id: id,
            id: id,
            user_a: idA,
            user_b: idB,
            strength: 1.0,
            created_at: new Date()
          });
        }
      }
    }
    return { success: true };
  }
};

module.exports = store;
