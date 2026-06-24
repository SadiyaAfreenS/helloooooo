const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const store = require('../config/store');
const auth = require('../middleware/auth');
const algos = require('../utils/graphAlgorithms');

// Helper to construct graph structure from DB
async function getGraphRepresentation() {
  const users = await store.getAllUsers();
  const friendships = await store.getFriendships();

  const nodes = users.map(u => u.id.toString());
  const edges = friendships.map(f => ({
    from: f.user_a.toString(),
    to: f.user_b.toString()
  }));

  return { users, friendships, nodes, edges };
}

// @route   GET api/graph/graph-data
// @desc    Get complete network graph data with communities and centralities
// @access  Private
router.get('/graph-data', auth, async (req, res) => {
  try {
    const { users, friendships, nodes, edges } = await getGraphRepresentation();

    if (nodes.length === 0) {
      return res.json({ nodes: [], edges: [], communities: [] });
    }

    // Compute metrics
    const deg = algos.degreeCentrality(nodes, edges);
    const clo = algos.closenessCentrality(nodes, edges);
    const bet = algos.betweennessCentrality(nodes, edges);
    const eig = algos.eigenvectorCentrality(nodes, edges);
    const communities = algos.detectCommunities(nodes, edges);

    // Build node payload
    const nodesOut = users.map(u => {
      const idStr = u.id.toString();
      
      // Determine which community index the node belongs to
      let communityId = 0;
      for (let i = 0; i < communities.length; i++) {
        if (communities[i].includes(idStr)) {
          communityId = i;
          break;
        }
      }

      return {
        id: idStr,
        label: u.name,
        username: u.username,
        location: u.location,
        interests: u.interests,
        avatar: u.avatar,
        community: communityId,
        meta: {
          degree: deg[idStr] || 0,
          closeness: clo[idStr] || 0,
          betweenness: bet[idStr] || 0,
          eigen: eig[idStr] || 0
        }
      };
    });

    const edgesOut = edges;

    res.json({ nodes: nodesOut, edges: edgesOut, communities });
  } catch (err) {
    console.error('Get graph data error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/graph/recommendations
// @desc    Get compatibility score recommendations for the logged in user
// @access  Private
router.get('/recommendations', auth, async (req, res) => {
  try {
    const me = await store.findUserById(req.user.id);
    if (!me) return res.status(404).json({ msg: 'User not found' });

    const { users, nodes, edges } = await getGraphRepresentation();
    const uidStr = me.id.toString();

    // Map friendships to easily check who is currently a friend
    const friendships = await store.getFriendships();
    const friendsList = new Set();
    friendships.forEach(f => {
      if (f.user_a === uidStr) friendsList.add(f.user_b);
      if (f.user_b === uidStr) friendsList.add(f.user_a);
    });

    // Build adjacency list for neighbors
    const adj = {};
    for (const v of nodes) adj[v] = new Set();
    for (const e of edges) {
      adj[e.from].add(e.to);
      adj[e.to].add(e.from);
    }

    const myFriends = adj[uidStr] || new Set();

    const results = [];
    const myInterests = new Set((me.interests || []).map(i => i.toLowerCase().trim()));

    for (const u of users) {
      const nidStr = u.id.toString();
      if (nidStr === uidStr) continue;
      if (friendsList.has(nidStr)) continue; // Don't recommend existing friends

      // 1. Mutual friends
      const otherFriends = adj[nidStr] || new Set();
      let mutualCount = 0;
      for (const f of myFriends) {
        if (otherFriends.has(f)) mutualCount++;
      }

      // 2. Shared interests
      let sharedCount = 0;
      const otherInterests = u.interests || [];
      otherInterests.forEach(i => {
        if (myInterests.has(i.toLowerCase().trim())) sharedCount++;
      });

      // 3. Location match
      const locMatch = (u.location && me.location && u.location.toLowerCase().trim() === me.location.toLowerCase().trim()) ? 1 : 0;

      // 4. Distance in network
      const path = algos.shortestPath(nodes, edges, uidStr, nidStr);
      const dist = path.length > 0 ? (path.length - 1) : 999;

      // 5. Weighted score calculation
      // Score = mutual * 30 + shared * 20 + loc_match * 15 + max(0, 6 - dist) * 10
      const score = (mutualCount * 30) + (sharedCount * 20) + (locMatch * 15) + (Math.max(0, 6 - dist) * 10);
      const compatibility = Math.min(99, Math.floor(score));

      results.push({
        user: {
          id: nidStr,
          name: u.name,
          username: u.username,
          location: u.location,
          interests: u.interests,
          avatar: u.avatar,
          bio: u.bio
        },
        mutual: mutualCount,
        shared: sharedCount,
        location_match: !!locMatch,
        distance: dist < 999 ? dist : null,
        compatibility
      });
    }

    // Sort by compatibility descending
    results.sort((a, b) => b.compatibility - a.compatibility);

    res.json(results);
  } catch (err) {
    console.error('Get recommendations error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/graph/shortest-path
// @desc    Get shortest path between two users
// @access  Private
router.get('/shortest-path', auth, async (req, res) => {
  const { a, b } = req.query;
  if (!a || !b) {
    return res.status(400).json({ msg: 'Please provide start user (a) and end user (b)' });
  }

  try {
    const { nodes, edges } = await getGraphRepresentation();
    const pathIds = algos.shortestPath(nodes, edges, a.toString(), b.toString());
    
    // Map path IDs back to full user objects
    const pathUsers = [];
    for (const id of pathIds) {
      const user = await store.findUserById(id);
      if (user) {
        pathUsers.push({
          id: user.id.toString(),
          name: user.name,
          username: user.username,
          avatar: user.avatar,
          location: user.location
        });
      }
    }

    res.json({ path: pathUsers });
  } catch (err) {
    console.error('Get shortest path error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/graph/stats
// @desc    Get dashboard metrics (users count, connections, density, communities count)
// @access  Private
router.get('/stats', auth, async (req, res) => {
  try {
    const { users, friendships, nodes, edges } = await getGraphRepresentation();
    const numUsers = users.length;
    const numFriendships = friendships.length;

    // Density calculation: 2 * E / (V * (V - 1))
    let density = 0;
    if (numUsers > 1) {
      density = (2 * numFriendships) / (numUsers * (numUsers - 1));
    }

    // Communities count
    let numCommunities = 0;
    if (nodes.length > 0) {
      const communities = algos.detectCommunities(nodes, edges);
      numCommunities = communities.length;
    }

    // Total recommendations generated in general
    // Simulating by calculating average compatibility for all user nodes
    let totalRecommendations = 0;
    for (const u of users) {
      const uidStr = u.id.toString();
      const userRecs = users.filter(o => o.id.toString() !== uidStr);
      totalRecommendations += userRecs.length;
    }

    res.json({
      total_users: numUsers,
      total_connections: numFriendships,
      density: parseFloat(density.toFixed(4)),
      communities: numCommunities,
      recommendations_generated: totalRecommendations
    });
  } catch (err) {
    console.error('Get network stats error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   GET api/graph/trending
// @desc    Get trending panels (top connected, network influencers, highly recommended)
// @access  Private
router.get('/trending', auth, async (req, res) => {
  try {
    const { users, nodes, edges } = await getGraphRepresentation();

    if (nodes.length === 0) {
      return res.json({ top_connected: [], influencers: [], most_recommended: [] });
    }

    // 1. Top connected: Sort users by actual number of friendships
    const friendships = await store.getFriendships();
    const counts = {};
    for (const v of nodes) counts[v] = 0;
    for (const f of friendships) {
      counts[f.user_a] = (counts[f.user_a] || 0) + 1;
      counts[f.user_b] = (counts[f.user_b] || 0) + 1;
    }

    const topConnectedList = users.map(u => ({
      id: u.id.toString(),
      name: u.name,
      avatar: u.avatar,
      location: u.location,
      cnt: counts[u.id.toString()] || 0
    })).sort((a, b) => b.cnt - a.cnt).slice(0, 6);

    // 2. Influencers: Sort users by Betweenness Centrality
    const bet = algos.betweennessCentrality(nodes, edges);
    const influencersList = users.map(u => ({
      id: u.id.toString(),
      name: u.name,
      avatar: u.avatar,
      location: u.location,
      score: bet[u.id.toString()] || 0
    })).sort((a, b) => b.score - a.score).slice(0, 6);

    // 3. Most recommended: Frequency of showing up as high compatibility match for other users
    // Build recommendations for every user and tally counts
    const frequency = {};
    for (const v of nodes) frequency[v] = 0;

    const myInterestsMap = {};
    users.forEach(u => {
      myInterestsMap[u.id.toString()] = new Set((u.interests || []).map(i => i.toLowerCase().trim()));
    });

    const adj = {};
    for (const v of nodes) adj[v] = new Set();
    for (const e of edges) {
      adj[e.from].add(e.to);
      adj[e.to].add(e.from);
    }

    for (const me of users) {
      const uidStr = me.id.toString();
      const myFriends = adj[uidStr] || new Set();
      const myInterests = myInterestsMap[uidStr];

      for (const other of users) {
        const otherIdStr = other.id.toString();
        if (otherIdStr === uidStr) continue;
        if (myFriends.has(otherIdStr)) continue; // skip existing friends

        // shared interests
        let shared = 0;
        (other.interests || []).forEach(i => {
          if (myInterests.has(i.toLowerCase().trim())) shared++;
        });

        // mutual friends
        const otherFriends = adj[otherIdStr] || new Set();
        let mutual = 0;
        for (const f of myFriends) {
          if (otherFriends.has(f)) mutual++;
        }

        const locMatch = (other.location && me.location && other.location.toLowerCase().trim() === me.location.toLowerCase().trim()) ? 1 : 0;
        const path = algos.shortestPath(nodes, edges, uidStr, otherIdStr);
        const dist = path.length > 0 ? (path.length - 1) : 999;

        const score = (mutual * 30) + (shared * 20) + (locMatch * 15) + (Math.max(0, 6 - dist) * 10);
        
        // If compatibility is high (e.g. score >= 40), they are highly recommended
        if (score >= 40) {
          frequency[otherIdStr] = (frequency[otherIdStr] || 0) + 1;
        }
      }
    }

    const mostRecommendedList = users.map(u => ({
      id: u.id.toString(),
      name: u.name,
      avatar: u.avatar,
      location: u.location,
      count: frequency[u.id.toString()] || 0
    })).sort((a, b) => b.count - a.count).slice(0, 6);

    res.json({
      top_connected: topConnectedList,
      influencers: influencersList,
      most_recommended: mostRecommendedList
    });
  } catch (err) {
    console.error('Get trending metrics error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/graph/friendships
// @desc    Add a friend connection
// @access  Private
router.post('/friendships', auth, async (req, res) => {
  const { friendId } = req.body;
  if (!friendId) {
    return res.status(400).json({ msg: 'Please provide friendId' });
  }

  try {
    const meId = req.user.id;
    if (meId.toString() === friendId.toString()) {
      return res.status(400).json({ msg: 'You cannot friend yourself' });
    }

    const friend = await store.findUserById(friendId);
    if (!friend) return res.status(404).json({ msg: 'User to friend not found' });

    const friendship = await store.createFriendship(meId, friendId);
    res.json(friendship);
  } catch (err) {
    console.error('Create friendship error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/graph/friendships/remove
// @desc    Remove a friend connection
// @access  Private
router.post('/friendships/remove', auth, async (req, res) => {
  const { friendId } = req.body;
  if (!friendId) {
    return res.status(400).json({ msg: 'Please provide friendId' });
  }

  try {
    const meId = req.user.id;
    const deleted = await store.removeFriendship(meId, friendId);
    if (!deleted) {
      return res.status(400).json({ msg: 'Friendship does not exist' });
    }
    res.json({ success: true, msg: 'Friendship removed' });
  } catch (err) {
    console.error('Remove friendship error:', err.message);
    res.status(500).send('Server error');
  }
});

// @route   POST api/graph/admin/seed
// @desc    Reset and Seed the database with the standard 10 users and edges
// @access  Private
router.post('/admin/seed', auth, async (req, res) => {
  try {
    const salt = await bcrypt.genSalt(10);
    const pass = await bcrypt.hash('password123', salt);

    const sampleUsers = [
      { tempId: 1, name: 'Alice', username: 'alice', email: 'alice@graph.com', password: pass, location: 'Hyderabad', interests: ['ai', 'photography', 'music'], avatar: 'avatar1', bio: 'AI researcher and concert photographer.' },
      { tempId: 2, name: 'Bob', username: 'bob', email: 'bob@graph.com', password: pass, location: 'Bangalore', interests: ['travel', 'ai', 'food'], avatar: 'avatar2', bio: 'Tech wanderer exploring local food spots.' },
      { tempId: 3, name: 'Carol', username: 'carol', email: 'carol@graph.com', password: pass, location: 'Hyderabad', interests: ['gaming', 'ai', 'design'], avatar: 'avatar3', bio: 'UI designer who spends weekends coding indie games.' },
      { tempId: 4, name: 'David', username: 'david', email: 'david@graph.com', password: pass, location: 'Mumbai', interests: ['design', 'photography', 'ai'], avatar: 'avatar4', bio: 'Product designer focusing on graph models.' },
      { tempId: 5, name: 'Eve', username: 'eve', email: 'eve@graph.com', password: pass, location: 'Bangalore', interests: ['food', 'music', 'travel'], avatar: 'avatar5', bio: 'Singer-songwriter searching for the ultimate ramen.' },
      { tempId: 6, name: 'Frank', username: 'frank', email: 'frank@graph.com', password: pass, location: 'Chennai', interests: ['gaming', 'travel', 'photography'], avatar: 'avatar6', bio: 'Landscape photographer and retro console builder.' },
      { tempId: 7, name: 'Grace', username: 'grace', email: 'grace@graph.com', password: pass, location: 'Hyderabad', interests: ['ai', 'design', 'food'], avatar: 'avatar7', bio: 'Product manager working at a robotics startup.' },
      { tempId: 8, name: 'Heidi', username: 'heidi', email: 'heidi@graph.com', password: pass, location: 'Bangalore', interests: ['music', 'food', 'photography'], avatar: 'avatar8', bio: 'DJ and coffee shop review blogger.' },
      { tempId: 9, name: 'Ivan', username: 'ivan', email: 'ivan@graph.com', password: pass, location: 'Pune', interests: ['ai', 'finance', 'travel'], avatar: 'avatar1', bio: 'Quantitative trader looking for graph-network indicators.' },
      { tempId: 10, name: 'Judy', username: 'judy', email: 'judy@graph.com', password: pass, location: 'Kolkata', interests: ['music', 'art', 'design'], avatar: 'avatar2', bio: 'Digital illustrator drawing canvas graphics.' }
    ];

    const sampleFriendships = [
      { a: 1, b: 2 }, { a: 1, b: 3 }, { a: 2, b: 4 }, { a: 3, b: 4 },
      { a: 5, b: 6 }, { a: 1, b: 7 }, { a: 7, b: 4 }, { a: 2, b: 8 },
      { a: 6, b: 5 }, { a: 3, b: 7 }, { a: 2, b: 9 }, { a: 9, b: 1 },
      { a: 10, b: 5 }, { a: 8, b: 5 }
    ];

    await store.seedData(sampleUsers, sampleFriendships);
    res.json({ success: true, msg: 'Graph database reset & successfully seeded!' });
  } catch (err) {
    console.error('Seed database error:', err.message);
    res.status(500).send('Server error');
  }
});

module.exports = router;
