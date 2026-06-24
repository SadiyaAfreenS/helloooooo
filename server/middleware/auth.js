const jwt = require('jsonwebtoken');

const auth = (req, res, next) => {
  const authHeader = req.header('Authorization');
  if (!authHeader) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  // Expect token as: Bearer <token>
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ msg: 'Token format is invalid (should be Bearer <token>)' });
  }

  const token = parts[1];

  try {
    const JWT_SECRET = process.env.JWT_SECRET || 'secret_key_friend_graphs_9988';
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Set user ID and username in request context
    req.user = decoded.user;
    next();
  } catch (err) {
    res.status(401).json({ msg: 'Token is not valid' });
  }
};

module.exports = auth;
