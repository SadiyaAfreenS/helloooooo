/*
  Social Network Friend Recommendation Using Graphs
  Main UI Application Controller (app.js)
*/

let allUsersCache = [];
let recommendationsCache = [];

// Page headers map
const HEADERS_MAP = {
  dashboard: { title: 'Overview', sub: 'Social graph system monitoring and statistics' },
  recommendations: { title: 'Match Engine', sub: 'Find friends calculated using weighted graph parameters' },
  network: { title: 'Network Graph', sub: 'Interactive graph visualization overlaying centralities' },
  pathfinder: { title: 'Path Finder', sub: 'Map shortest paths and connection degrees between profiles' },
  profile: { title: 'My Profile', sub: 'Configure display details and tag settings' },
  settings: { title: 'System Settings', sub: 'Configure theme parameters and database properties' }
};

// Toast notification helper
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerText = message;

  container.appendChild(toast);

  // Fade out and remove after 3.5s
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.5s ease';
    setTimeout(() => toast.remove(), 500);
  }, 3000);
}

// Global scope export for Vis panel trigger
window.showToast = showToast;

// Theme configuration handler
function applySavedTheme() {
  const theme = localStorage.getItem('theme') || 'cyan';
  document.documentElement.setAttribute('data-theme', theme);
  
  // Highlight active selector button
  const themeBtns = document.querySelectorAll('.theme-btn');
  themeBtns.forEach(btn => {
    if (btn.getAttribute('data-theme') === theme) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
}

// Navigation Tab Switching
function bindNavigation() {
  const links = document.querySelectorAll('.sidebar-link[data-view]');
  const tabs = document.querySelectorAll('.view-tab');
  
  links.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = link.getAttribute('data-view');
      
      // Update sidebar links
      links.forEach(l => l.classList.remove('active'));
      link.classList.add('active');
      
      // Show/Hide tabs
      tabs.forEach(tab => {
        if (tab.id === `view-${targetView}`) {
          tab.classList.add('active');
        } else {
          tab.classList.remove('active');
        }
      });
      
      // Update top header text
      const head = HEADERS_MAP[targetView];
      if (head) {
        document.getElementById('page-heading').innerText = head.title;
        document.getElementById('page-subheading').innerText = head.sub;
      }
      
      // Initialize view load methods
      switch(targetView) {
        case 'dashboard':
          loadDashboardStats();
          loadTrendingRankings();
          break;
        case 'recommendations':
          loadRecommendations();
          break;
        case 'network':
          loadGraphData();
          break;
        case 'pathfinder':
          loadPathfinderDropdowns();
          break;
        case 'profile':
          loadProfileFields();
          break;
      }
    });
  });
}

// View Loader: Dashboard Stats
async function loadDashboardStats() {
  try {
    const res = await fetch('/api/graph/stats', {
      method: 'GET',
      headers: getAuthHeaders()
    });
    
    if (!res.ok) throw new Error('Stats fetch failed');
    const stats = await res.json();
    
    document.getElementById('stat-users').innerText = stats.total_users;
    document.getElementById('stat-connections').innerText = stats.total_connections;
    document.getElementById('stat-density').innerText = stats.density;
    document.getElementById('stat-communities').innerText = stats.communities;
    
    // Check fallback state (check if database name in header contains Fallback)
    const badge = document.getElementById('db-status-badge');
    if (badge) {
      if (stats.total_users === 0) {
        badge.innerText = 'Database Empty - Seed Required';
        badge.className = 'connection-badge fallback';
      } else {
        badge.innerText = 'System Live';
        badge.className = 'connection-badge';
      }
    }
  } catch (err) {
    console.error(err);
    showToast('Failed to load dashboard overview statistics.', 'error');
  }
}

// View Loader: Trending rankings panels
async function loadTrendingRankings() {
  try {
    const res = await fetch('/api/graph/trending', {
      method: 'GET',
      headers: getAuthHeaders()
    });
    
    if (!res.ok) throw new Error('Trending ranks fetch failed');
    const data = await res.json();
    
    // Render Panel 1: Connected Users
    const connectedContainer = document.getElementById('trending-connected');
    connectedContainer.innerHTML = '';
    if (data.top_connected && data.top_connected.length > 0) {
      data.top_connected.forEach((item, index) => {
        const row = document.createElement('div');
        row.className = 'trending-item';
        row.innerHTML = `
          <div class="trending-user-info">
            <img class="trending-user-avatar" src="assets/${item.avatar || 'avatar1'}.svg" onerror="this.src='https://api.dicebear.com/7.x/bottts/svg?seed=${item.name}'">
            <div>
              <div class="trending-user-name">${item.name}</div>
              <div class="trending-user-loc">${item.location || 'Not Specified'}</div>
            </div>
          </div>
          <div class="trending-score-badge">${item.cnt} friends</div>
        `;
        connectedContainer.appendChild(row);
      });
    } else {
      connectedContainer.innerHTML = '<p style="color:var(--text-muted); font-size:0.85rem;">No ranking data. Seed the database first.</p>';
    }

    // Render Panel 2: Influencers (Betweenness)
    const influencersContainer = document.getElementById('trending-influencers');
    influencersContainer.innerHTML = '';
    if (data.influencers && data.influencers.length > 0) {
      data.influencers.forEach(item => {
        const row = document.createElement('div');
        row.className = 'trending-item';
        row.innerHTML = `
          <div class="trending-user-info">
            <img class="trending-user-avatar" src="assets/${item.avatar || 'avatar1'}.svg" onerror="this.src='https://api.dicebear.com/7.x/bottts/svg?seed=${item.name}'">
            <div>
              <div class="trending-user-name">${item.name}</div>
              <div class="trending-user-loc">${item.location || 'Not Specified'}</div>
            </div>
          </div>
          <div class="trending-score-badge">${parseFloat(item.score).toFixed(3)}</div>
        `;
        influencersContainer.appendChild(row);
      });
    } else {
      influencersContainer.innerHTML = '<p style="color:var(--text-muted); font-size:0.85rem;">No ranking data.</p>';
    }

    // Render Panel 3: Recommended Profiles
    const recommendedContainer = document.getElementById('trending-recommended');
    recommendedContainer.innerHTML = '';
    if (data.most_recommended && data.most_recommended.length > 0) {
      data.most_recommended.forEach(item => {
        const row = document.createElement('div');
        row.className = 'trending-item';
        row.innerHTML = `
          <div class="trending-user-info">
            <img class="trending-user-avatar" src="assets/${item.avatar || 'avatar1'}.svg" onerror="this.src='https://api.dicebear.com/7.x/bottts/svg?seed=${item.name}'">
            <div>
              <div class="trending-user-name">${item.name}</div>
              <div class="trending-user-loc">${item.location || 'Not Specified'}</div>
            </div>
          </div>
          <div class="trending-score-badge">${item.count} hits</div>
        `;
        recommendedContainer.appendChild(row);
      });
    } else {
      recommendedContainer.innerHTML = '<p style="color:var(--text-muted); font-size:0.85rem;">No ranking data.</p>';
    }

  } catch (err) {
    console.error(err);
  }
}

// View Loader: Recommendations list (Match Engine)
async function loadRecommendations() {
  const container = document.getElementById('recommendations-container');
  if (!container) return;

  try {
    const res = await fetch('/api/graph/recommendations', {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!res.ok) throw new Error('Recommendations fetch failed');
    recommendationsCache = await res.json();
    
    renderRecommendationsList(recommendationsCache);
  } catch (err) {
    console.error(err);
    showToast('Failed to calculate graph recommendations.', 'error');
  }
}

// Render the HTML cards of recommendations
function renderRecommendationsList(recs) {
  const container = document.getElementById('recommendations-container');
  container.innerHTML = '';

  if (recs.length === 0) {
    container.innerHTML = `
      <div style="grid-column:1/-1; text-align:center; padding:50px;">
        <h4 style="margin-bottom:8px;">No Recommended Matches Found</h4>
        <p style="color:var(--text-secondary); font-size:0.9rem;">You are already friends with everyone, or there are no other users in the social network.</p>
        <p style="color:var(--text-secondary); font-size:0.9rem; margin-top:8px;">Go to Settings and Seed the database to load the standard 10-user graph structure.</p>
      </div>
    `;
    return;
  }

  // Get current user profile cache to highlight matching interest tags
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const myInterests = new Set((currentUser.interests || []).map(i => i.toLowerCase().trim()));

  recs.forEach(rec => {
    const card = document.createElement('div');
    card.className = 'rec-card glass-panel';
    
    // Build tags
    let tagsHTML = '';
    if (rec.user.interests && rec.user.interests.length > 0) {
      rec.user.interests.forEach(tag => {
        const isMatched = myInterests.has(tag.toLowerCase().trim());
        tagsHTML += `<span class="tag ${isMatched ? 'tag-highlight' : ''}">${tag}</span>`;
      });
    } else {
      tagsHTML = '<span style="color:var(--text-muted); font-size:0.75rem;">No interests listed</span>';
    }

    // Build metrics explanation
    const distanceText = rec.distance !== null 
      ? `${rec.distance} ${rec.distance === 1 ? 'hop' : 'hops'}`
      : 'Disconnected';

    card.innerHTML = `
      <div class="compatibility-gauge">${rec.compatibility}%</div>
      <img class="rec-avatar" src="assets/${rec.user.avatar || 'avatar1'}.svg" onerror="this.src='https://api.dicebear.com/7.x/bottts/svg?seed=${rec.user.name}'">
      <div class="rec-name">${rec.user.name}</div>
      <div class="rec-location">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
        ${rec.user.location || 'Not Specified'}
      </div>
      <div class="rec-bio">${rec.user.bio || 'No biography text.'}</div>
      
      <div class="rec-tags">
        ${tagsHTML}
      </div>

      <div class="rec-metrics">
        <div class="rec-metric">Mutual Friends: <span>${rec.mutual}</span></div>
        <div class="rec-metric">Network Hops: <span>${distanceText}</span></div>
      </div>

      <button class="btn btn-primary" style="width:100%; margin-top:auto;" onclick="addFriendFromRecs('${rec.user.id}')">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><line x1="19" y1="8" x2="19" y2="14"></line><line x1="22" y1="11" x2="16" y2="11"></line></svg>
        Connect
      </button>
    `;
    container.appendChild(card);
  });
}

// Add friend click event handler inside Match cards
async function addFriendFromRecs(friendId) {
  try {
    const res = await fetch('/api/graph/friendships', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ friendId })
    });

    if (!res.ok) throw new Error('Create connection failed');
    showToast('Friend connection added successfully!', 'success');
    
    // Refresh calculations
    loadRecommendations();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Bind to window to allow button onclick execution
window.addFriendFromRecs = addFriendFromRecs;

// Recommendations Tab: local filters typing binding
function bindRecsFilters() {
  const searchInput = document.getElementById('filter-search');
  const locInput = document.getElementById('filter-location');
  const interestInput = document.getElementById('filter-interest');
  const clearBtn = document.getElementById('btn-clear-filters');

  const performFilter = () => {
    const searchVal = searchInput.value.toLowerCase().trim();
    const locVal = locInput.value.toLowerCase().trim();
    const interestVal = interestInput.value.toLowerCase().trim();

    let filtered = recommendationsCache;

    if (searchVal) {
      filtered = filtered.filter(rec => 
        rec.user.name.toLowerCase().includes(searchVal) || 
        rec.user.username.toLowerCase().includes(searchVal)
      );
    }
    if (locVal) {
      filtered = filtered.filter(rec => 
        rec.user.location && rec.user.location.toLowerCase().includes(locVal)
      );
    }
    if (interestVal) {
      filtered = filtered.filter(rec => 
        rec.user.interests && rec.user.interests.some(i => i.toLowerCase().includes(interestVal))
      );
    }

    renderRecommendationsList(filtered);
  };

  if (searchInput) searchInput.addEventListener('input', performFilter);
  if (locInput) locInput.addEventListener('input', performFilter);
  if (interestInput) interestInput.addEventListener('input', performFilter);
  
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      locInput.value = '';
      interestInput.value = '';
      renderRecommendationsList(recommendationsCache);
    });
  }
}

// View Loader: Network Graph tab (graph-data endpoints)
async function loadGraphData() {
  try {
    const res = await fetch('/api/graph/graph-data', {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!res.ok) throw new Error('Graph fetch failed');
    const graphData = await res.json();
    
    // Call renderNetworkGraph from graph.js
    renderNetworkGraph('network-canvas', graphData, document.getElementById('graph-metric-select').value);
  } catch (err) {
    console.error(err);
    showToast('Failed to download graph topology.', 'error');
  }
}

// View Loader: Pathfinder dropdowns populator
async function loadPathfinderDropdowns() {
  const sourceSelect = document.getElementById('path-source-select');
  const targetSelect = document.getElementById('path-target-select');
  if (!sourceSelect || !targetSelect) return;

  try {
    const res = await fetch('/api/user/all', {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!res.ok) throw new Error('Fetch users list failed');
    allUsersCache = await res.json();

    // Preserve first placeholder
    sourceSelect.innerHTML = '<option value="">Choose start user...</option>';
    targetSelect.innerHTML = '<option value="">Choose target user...</option>';

    allUsersCache.forEach(u => {
      const optA = document.createElement('option');
      optA.value = u.id;
      optA.innerText = `${u.name} (@${u.username})`;
      
      const optB = optA.cloneNode(true);
      
      sourceSelect.appendChild(optA);
      targetSelect.appendChild(optB);
    });
    
    // If current logged-in user exists, pre-select it in source select
    const curUser = JSON.parse(localStorage.getItem('user') || '{}');
    if (curUser.id) {
      sourceSelect.value = curUser.id;
    }
  } catch (err) {
    console.error(err);
  }
}

// Pathfinder: submit action execute
async function executePathfinding() {
  const source = document.getElementById('path-source-select').value;
  const target = document.getElementById('path-target-select').value;
  const panel = document.getElementById('path-results-panel');
  const chain = document.getElementById('path-chain-nodes');

  if (!source || !target) {
    showToast('Please select both source and destination profiles.', 'error');
    return;
  }
  if (source === target) {
    showToast('Please choose two separate profiles.', 'error');
    return;
  }

  try {
    const res = await fetch(`/api/graph/shortest-path?a=${source}&b=${target}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!res.ok) throw new Error('Pathfinding calculation failed');
    const data = await res.json();
    
    chain.innerHTML = '';
    
    if (!data.path || data.path.length === 0) {
      panel.style.display = 'block';
      document.getElementById('path-results-title').innerText = 'No Connection Chain Exists';
      chain.innerHTML = `
        <div style="text-align:center; color:var(--accent-orange); padding:10px; font-weight:600;">
          Profiles are completely isolated in separate sub-networks.
        </div>
      `;
      document.getElementById('path-results-details').innerText = 'Graph distance: Infinite hops.';
      return;
    }

    panel.style.display = 'block';
    document.getElementById('path-results-title').innerText = 'Connection Path Identified';
    
    data.path.forEach((user, idx) => {
      const node = document.createElement('div');
      node.className = 'path-node';
      node.innerHTML = `
        <img class="path-node-avatar" src="assets/${user.avatar || 'avatar1'}.svg" onerror="this.src='https://api.dicebear.com/7.x/bottts/svg?seed=${user.name}'">
        <div>
          <div class="path-node-name">${user.name}</div>
          <div class="path-node-loc">${user.location || 'Not Specified'}</div>
        </div>
      `;
      chain.appendChild(node);

      // Add connecting arrow if not the last node in the array
      if (idx < data.path.length - 1) {
        const arrow = document.createElement('div');
        arrow.className = 'path-arrow';
        arrow.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="5" y1="12" x2="19" y2="12"></line>
            <polyline points="12 5 19 12 12 19"></polyline>
          </svg>
        `;
        chain.appendChild(arrow);
      }
    });

    const distance = data.path.length - 1;
    document.getElementById('path-results-details').innerHTML = `
      Distance: <strong>${distance} ${distance === 1 ? 'hop' : 'hops'}</strong> connecting them. 
      <button class="btn btn-outline" style="padding:6px 12px; font-size:0.8rem; margin-left:12px;" onclick="goToNetworkAndHighlightPath('${data.path.map(p => p.id).join(',')}')">
        Highlight in Canvas Graph
      </button>
    `;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Redirects client to network tab and triggers edge highlighting in graph.js
function goToNetworkAndHighlightPath(nodeIdsStr) {
  const networkLink = document.querySelector('.sidebar-link[data-view="network"]');
  if (networkLink) {
    networkLink.click(); // trigger tab switch click
    
    // Wait slightly for canvas load and execute highlight
    setTimeout(() => {
      const ids = nodeIdsStr.split(',');
      highlightNetworkPath(ids);
    }, 800);
  }
}

window.goToNetworkAndHighlightPath = goToNetworkAndHighlightPath;

// View Loader: Profile Configurations form
let selectedAvatarCode = 'avatar1';
function loadProfileFields() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  
  document.getElementById('profile-name-input').value = user.name || '';
  document.getElementById('profile-bio-input').value = user.bio || '';
  document.getElementById('profile-location-input').value = user.location || '';
  document.getElementById('profile-skills-input').value = (user.skills || []).join(', ');
  document.getElementById('profile-interests-input').value = (user.interests || []).join(', ');
  
  selectedAvatarCode = user.avatar || 'avatar1';
  document.getElementById('profile-avatar-large').src = `assets/${selectedAvatarCode}.svg`;
  
  // Render Avatar select choices grid
  const grid = document.getElementById('profile-avatar-options');
  grid.innerHTML = '';
  
  for (let i = 1; i <= 8; i++) {
    const code = `avatar${i}`;
    const img = document.createElement('img');
    img.src = `assets/${code}.svg`;
    img.className = `avatar-option ${code === selectedAvatarCode ? 'selected' : ''}`;
    img.alt = code;
    
    img.addEventListener('click', () => {
      // Clear borders
      document.querySelectorAll('.avatar-option').forEach(el => el.classList.remove('selected'));
      img.classList.add('selected');
      selectedAvatarCode = code;
      
      // Update preview card
      document.getElementById('profile-avatar-large').src = `assets/${code}.svg`;
    });
    
    grid.appendChild(img);
  }
}

// Profile Save handler
async function handleProfileSubmit(e) {
  e.preventDefault();
  
  const payload = {
    name: document.getElementById('profile-name-input').value,
    bio: document.getElementById('profile-bio-input').value,
    location: document.getElementById('profile-location-input').value,
    skills: document.getElementById('profile-skills-input').value,
    interests: document.getElementById('profile-interests-input').value,
    avatar: selectedAvatarCode
  };

  try {
    const res = await fetch('/api/user/profile', {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error('Update profile failed');
    const updated = await res.json();
    
    // Save updated to localStorage
    localStorage.setItem('user', JSON.stringify(updated));
    showToast('Profile specifications updated successfully!', 'success');
    
    // Update sidebar avatar and display fields
    document.getElementById('sidebar-name').innerText = updated.name;
    document.getElementById('sidebar-loc-text').innerText = updated.location || 'Not Specified';
    document.getElementById('sidebar-avatar').src = `assets/${updated.avatar}.svg`;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Settings: Seed database execution
async function handleDatabaseSeeding() {
  const btn = document.getElementById('btn-seed-db');
  btn.disabled = true;
  btn.innerText = 'Seeding network...';
  
  try {
    const res = await fetch('/api/graph/admin/seed', {
      method: 'POST',
      headers: getAuthHeaders()
    });

    if (!res.ok) throw new Error('DB Seeding failed');
    
    showToast('Database reset and seeded successfully!', 'success');
    
    // Reload components after 1s
    setTimeout(() => {
      window.location.reload();
    }, 1200);
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.innerText = 'Reset & Seed Graph Database';
  }
}

// Document Load binds
document.addEventListener('DOMContentLoaded', () => {
  applySavedTheme();
  bindNavigation();
  
  // Theme selectors binds
  const themeBtns = document.querySelectorAll('.theme-btn');
  themeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const theme = btn.getAttribute('data-theme');
      localStorage.setItem('theme', theme);
      applySavedTheme();
      showToast(`Interface theme changed to Neon ${theme.charAt(0).toUpperCase() + theme.slice(1)}.`, 'success');
    });
  });

  // Load first view (Overview Dashboard)
  const path = window.location.pathname;
  const page = path.substring(path.lastIndexOf('/') + 1);
  if (page === 'dashboard.html') {
    // Wait for currentUserLoaded event to execute calculations, keeping sync perfect
    document.addEventListener('currentUserLoaded', () => {
      loadDashboardStats();
      loadTrendingRankings();
    });
    
    // Global graph change listener
    document.addEventListener('graphStateChanged', () => {
      loadDashboardStats();
      loadTrendingRankings();
      loadGraphData();
    });
    
    // Bind filters typing in match engine
    bindRecsFilters();
    
    // Bind pathfinding execution
    const pathBtn = document.getElementById('btn-find-path');
    if (pathBtn) pathBtn.addEventListener('click', executePathfinding);
    
    // Bind profile edit form submission
    const profileForm = document.getElementById('profile-edit-form');
    if (profileForm) profileForm.addEventListener('submit', handleProfileSubmit);
    
    // Bind seeding button click
    const seedBtn = document.getElementById('btn-seed-db');
    if (seedBtn) seedBtn.addEventListener('click', handleDatabaseSeeding);
  }
});
