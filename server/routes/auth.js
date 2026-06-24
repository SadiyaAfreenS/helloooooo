const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const store = require('../config/store');
const auth = require('../middleware/auth');

// @route   POST api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', async (req, res) => {
  const { username, email, password, name } = req.body;

  if (!username || !email || !password || !name) {
    return res.status(400).json({ msg: 'Please enter all fields' });
  }

  try {
    // Check for existing user
    let user = await store.findUserByEmail(email);
    if (user) {
      return res.status(400).json({ msg: 'User with this email already exists' });
    }

    user = await store.findUserByUsername(username);
    if (user) {
      return res.status(400).json({ msg: 'Username is already taken' });
    }

    // Encrypt password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await store.createUser({
      username: username.trim().toLowerCase(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      name: name.trim(),
      bio: '',
      location: '',
      skills: [],
      interests: [],
      avatar: 'avatar' + (Math.floor(Math.random() * 8) + 1), // Assign random avatar from avatar1 to avatar8
      cover: ''
    });

    // Create JWT
    const payload = {
      user: {
        id: newUser.id,
        username: newUser.username
      }
    };

    const JWT_SECRET = process.env.JWT_SECRET || 'secret_key_friend_graphs_9988';
    jwt.sign(
      payload,
      JWT_SECRET,
      { expiresIn: 360000 }, // 100 hours for development
      (err, token) => {
        if (err) throw err;
        res.json({
          token,
          user: {
            id: newUser.id,
            username: newUser.username,
            name: newUser.name,
            email: newUser.email,
            avatar: newUser.avatar
          }
        });
      }
    );
  } catch (err) {
    console.error('Registration error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/auth/login
// @desc    Authenticate user & get token
// @access  Public
router.post('/login', async (req, res) => {
  const { usernameOrEmail, password } = req.body;

  if (!usernameOrEmail || !password) {
    return res.status(400).json({ msg: 'Please enter all fields' });
  }

  try {
    // Check user by username or email
    let user;
    if (usernameOrEmail.includes('@')) {
      user = await store.findUserByEmail(usernameOrEmail);
    } else {
      user = await store.findUserByUsername(usernameOrEmail);
    }

    if (!user) {
      return res.status(400).json({ msg: 'Invalid credentials' });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ msg: 'Invalid credentials' });
    }

    // Create JWT
    const payload = {
      user: {
        id: user.id,
        username: user.username
      }
    };

    const JWT_SECRET = process.env.JWT_SECRET || 'secret_key_friend_graphs_9988';
    jwt.sign(
      payload,
      JWT_SECRET,
      { expiresIn: 360000 },
      (err, token) => {
        if (err) throw err;
        res.json({
          token,
          user: {
            id: user.id,
            username: user.username,
            name: user.name,
            email: user.email,
            avatar: user.avatar
          }
        });
      }
    );
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/auth/me
// @desc    Get current user details
// @access  Private
router.get('/me', auth, async (req, res) => {
  try {
    const user = await store.findUserById(req.user.id);
    if (!user) return res.status(404).json({ msg: 'User not found' });
    
    // Remove password
    const { password, ...cleanUser } = user;
    res.json(cleanUser);
  } catch (err) {
    console.error('Auth error:', err.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;
