const express = require('express');
const router = express.Router();
const store = require('../config/store');
const auth = require('../middleware/auth');

// @route   PUT api/user/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', auth, async (req, res) => {
  const { name, bio, location, skills, interests, avatar } = req.body;
  
  const updateData = {};
  if (name !== undefined) updateData.name = name.trim();
  if (bio !== undefined) updateData.bio = bio.trim();
  if (location !== undefined) updateData.location = location.trim();
  if (avatar !== undefined) updateData.avatar = avatar;

  // Process skills (convert string comma-separated tags to array of clean lowercase tags)
  if (skills !== undefined) {
    updateData.skills = Array.isArray(skills) 
      ? skills 
      : skills.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  }

  // Process interests (convert string comma-separated tags to array of clean lowercase tags)
  if (interests !== undefined) {
    updateData.interests = Array.isArray(interests) 
      ? interests 
      : interests.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  }

  try {
    const updatedUser = await store.updateUser(req.user.id, updateData);
    if (!updatedUser) return res.status(404).json({ msg: 'User not found' });
    
    const { password, ...cleanUser } = updatedUser;
    res.json(cleanUser);
  } catch (err) {
    console.error('Update profile error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/user/all
// @desc    Get all users list (without password, simple details)
// @access  Private
router.get('/all', auth, async (req, res) => {
  try {
    const users = await store.getAllUsers();
    const list = users.map(({ password, email, ...u }) => u);
    res.json(list);
  } catch (err) {
    console.error('Get all users error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/user/search
// @desc    Search users by name, location, or interest
// @access  Private
router.get('/search', auth, async (req, res) => {
  const { q, location, interest } = req.query;

  try {
    const users = await store.getAllUsers();
    
    // Perform simple filtering
    let filtered = users;

    if (q) {
      const qLower = q.toLowerCase();
      filtered = filtered.filter(u => 
        u.name.toLowerCase().includes(qLower) || 
        u.username.toLowerCase().includes(qLower)
      );
    }

    if (location) {
      const locLower = location.toLowerCase();
      filtered = filtered.filter(u => 
        u.location.toLowerCase().includes(locLower)
      );
    }

    if (interest) {
      const intLower = interest.toLowerCase();
      filtered = filtered.filter(u => 
        u.interests.some(i => i.toLowerCase().includes(intLower))
      );
    }

    // Exclude password and map to clean object
    const results = filtered.map(({ password, ...u }) => u);
    res.json(results);
  } catch (err) {
    console.error('Search users error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/user/:id
// @desc    Get user by ID with friend count
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const user = await store.findUserById(req.params.id);
    if (!user) return res.status(404).json({ msg: 'User not found' });

    // Calculate number of friends
    const friendships = await store.getFriendships();
    const uidStr = user.id.toString();
    const friendsCount = friendships.filter(f => 
      f.user_a === uidStr || f.user_b === uidStr
    ).length;

    const { password, ...cleanUser } = user;
    cleanUser.num_friends = friendsCount;

    res.json(cleanUser);
  } catch (err) {
    console.error('Get user error:', err.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;
