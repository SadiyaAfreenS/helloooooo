/*
  Social Network Friend Recommendation Using Graphs
  Vis-Network Graph Controller (graph.js)
*/

let networkInstance = null;
let graphDataRaw = null;
let currentMetric = 'community'; // 'community', 'degree', 'closeness', 'betweenness', 'eigen'

// Vibrant palette of neon colors for communities
const COMMUNITY_COLORS = [
  { border: '#00f2fe', background: '#0b2a3c', highlight: { border: '#00f2fe', background: '#00f2fe' } }, // Cyan
  { border: '#9b5de5', background: '#24123a', highlight: { border: '#9b5de5', background: '#9b5de5' } }, // Purple
  { border: '#00ff87', background: '#0a2d1e', highlight: { border: '#00ff87', background: '#00ff87' } }, // Emerald
  { border: '#ff5e62', background: '#361118', highlight: { border: '#ff5e62', background: '#ff5e62' } }, // Orange
  { border: '#fee140', background: '#2b260b', highlight: { border: '#fee140', background: '#fee140' } }, // Yellow
  { border: '#f15bb5', background: '#321029', highlight: { border: '#f15bb5', background: '#f15bb5' } }  // Pink
];

// Fallback styling for nodes
const DEFAULT_NODE_COLOR = {
  border: '#94a3b8',
  background: '#1e293b',
  highlight: { border: '#f8fafc', background: '#334155' }
};

// Initialize the Vis-Network graph
function renderNetworkGraph(canvasContainerId, rawData, metric = 'community') {
  graphDataRaw = rawData;
  currentMetric = metric;

  const container = document.getElementById(canvasContainerId);
  if (!container) return;

  const nodes = [];
  const edges = [];

  // Determine scaling parameters for metrics
  let maxVal = 0.0001; // Avoid divide by zero
  if (metric !== 'community') {
    rawData.nodes.forEach(n => {
      const val = n.meta[metric] || 0;
      if (val > maxVal) maxVal = val;
    });
  }

  // Map nodes
  rawData.nodes.forEach(node => {
    let color = DEFAULT_NODE_COLOR;
    let size = 22;

    if (metric === 'community') {
      // Color based on community ID
      const colIndex = (node.community || 0) % COMMUNITY_COLORS.length;
      color = COMMUNITY_COLORS[colIndex];
    } else {
      // Scale size based on centrality metric score
      const score = node.meta[metric] || 0;
      // Scale size from 15 to 45
      size = 15 + (score / maxVal) * 30;
      
      // Keep a faint community color borders even when sized by centralities
      const colIndex = (node.community || 0) % COMMUNITY_COLORS.length;
      color = {
        border: COMMUNITY_COLORS[colIndex].border,
        background: '#10121a',
        highlight: { border: '#ffffff', background: COMMUNITY_COLORS[colIndex].border }
      };
    }

    nodes.push({
      id: node.id,
      label: node.label,
      title: `@${node.username} (${node.location || 'No Location'})`,
      shape: 'circularImage',
      image: `assets/${node.avatar || 'avatar1'}.svg`,
      size: size,
      color: {
        border: color.border,
        background: color.background,
        highlight: color.highlight
      },
      borderWidth: 3,
      borderWidthSelected: 5,
      font: {
        color: '#f1f5f9',
        size: 13,
        face: 'Outfit',
        strokeWidth: 3,
        strokeColor: '#08090d',
        vadjust: 8
      }
    });
  });

  // Map edges
  rawData.edges.forEach((edge, i) => {
    edges.push({
      id: `edge_${i}`,
      from: edge.from,
      to: edge.to,
      color: {
        color: 'rgba(255, 255, 255, 0.12)',
        highlight: '#00f2fe',
        hover: 'rgba(255, 255, 255, 0.3)'
      },
      width: 2,
      selectionWidth: 3
    });
  });

  const data = {
    nodes: new vis.DataSet(nodes),
    edges: new vis.DataSet(edges)
  };

  // Vis.js visual styles and configurations
  const options = {
    nodes: {
      shadow: {
        enabled: true,
        color: 'rgba(0, 0, 0, 0.5)',
        size: 10,
        x: 0,
        y: 4
      }
    },
    edges: {
      smooth: {
        type: 'continuous',
        roundness: 0.3
      }
    },
    interaction: {
      hover: true,
      tooltipDelay: 200,
      zoomView: true,
      dragView: true
    },
    physics: {
      stabilization: {
        enabled: true,
        iterations: 150,
        updateInterval: 25
      },
      barnesHut: {
        gravitationalConstant: -3000,
        centralGravity: 0.3,
        springLength: 95,
        springConstant: 0.04,
        damping: 0.09
      }
    }
  };

  // Create Network
  networkInstance = new vis.Network(container, data, options);

  // Hook event: Clicking a user node opens slide panel
  networkInstance.on('click', (params) => {
    if (params.nodes.length > 0) {
      const clickedNodeId = params.nodes[0];
      const user = rawData.nodes.find(n => n.id === clickedNodeId);
      if (user) {
        openUserGraphPanel(user);
      }
    } else {
      closeUserGraphPanel();
    }
  });

  // Render Legend
  renderGraphLegend(rawData.communities);
}

// Draw communities color legends on canvas
function renderGraphLegend(communities) {
  const container = document.getElementById('legend-colors-container');
  if (!container) return;

  container.innerHTML = '';
  
  if (currentMetric === 'community') {
    document.getElementById('legend-title-text').innerText = 'Detected Communities';
    communities.forEach((comm, idx) => {
      const color = COMMUNITY_COLORS[idx % COMMUNITY_COLORS.length].border;
      const item = document.createElement('div');
      item.className = 'legend-item';
      item.innerHTML = `
        <div class="legend-color" style="background: ${color};"></div>
        <span>Group ${idx + 1} (${comm.length} users)</span>
      `;
      container.appendChild(item);
    });
  } else {
    // Metric legend
    document.getElementById('legend-title-text').innerText = 'Metric Scale';
    container.innerHTML = `
      <div style="display:flex; flex-direction:column; gap:4px;">
        <div style="font-size:0.75rem; color:var(--text-secondary);">Size represents relative importance:</div>
        <div style="display:flex; align-items:center; gap:8px; margin-top:4px;">
          <div style="width:12px; height:12px; border-radius:50%; background:#94a3b8; border:1px solid #fff;"></div>
          <span>Small (Low centrality)</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <div style="width:24px; height:24px; border-radius:50%; background:#94a3b8; border:1px solid #fff;"></div>
          <span>Large (High centrality)</span>
        </div>
      </div>
    `;
  }
}

// Slide open details panel of clicked user
function openUserGraphPanel(user) {
  const panel = document.getElementById('graph-user-panel');
  if (!panel) return;

  document.getElementById('panel-user-avatar').src = `assets/${user.avatar || 'avatar1'}.svg`;
  document.getElementById('panel-user-name').innerText = user.label;
  document.getElementById('panel-user-username').innerText = `@${user.username}`;
  document.getElementById('panel-user-loc').querySelector('span').innerText = user.location || 'Not Specified';
  
  // Find bio
  const matchingRawNode = graphDataRaw.nodes.find(n => n.id === user.id);
  const bio = matchingRawNode ? (matchingRawNode.bio || 'No biography details provided.') : '';
  document.getElementById('panel-user-bio').innerText = bio;

  // Fill tags
  const tagsContainer = document.getElementById('panel-user-tags');
  tagsContainer.innerHTML = '';
  if (user.interests && user.interests.length > 0) {
    user.interests.forEach(interest => {
      const span = document.createElement('span');
      span.className = 'tag tag-highlight';
      span.innerText = interest;
      tagsContainer.appendChild(span);
    });
  } else {
    tagsContainer.innerHTML = '<span style="color:var(--text-muted); font-size:0.8rem;">No interests listed</span>';
  }

  // Fill metrics
  document.getElementById('panel-meta-degree').innerText = parseFloat(user.meta.degree).toFixed(3);
  document.getElementById('panel-meta-closeness').innerText = parseFloat(user.meta.closeness).toFixed(3);
  document.getElementById('panel-meta-betweenness').innerText = parseFloat(user.meta.betweenness).toFixed(3);
  document.getElementById('panel-meta-eigen').innerText = parseFloat(user.meta.eigen).toFixed(3);

  // Fill friendship action buttons
  const actionsContainer = document.getElementById('panel-user-actions');
  actionsContainer.innerHTML = '';

  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const loggedInId = currentUser.id ? currentUser.id.toString() : '';

  if (user.id !== loggedInId) {
    // Check if they are already friends
    // We can query the edge list to see if (loggedInId -> user.id) exists
    const edges = graphDataRaw.edges;
    const isFriend = edges.some(e => 
      (e.from === loggedInId && e.to === user.id) || 
      (e.from === user.id && e.to === loggedInId)
    );

    if (isFriend) {
      actionsContainer.innerHTML = `
        <button class="btn btn-danger" style="width: 100%;" onclick="executeGraphFriendAction('${user.id}', 'remove')">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><line x1="17" y1="11" x2="23" y2="11"></line></svg>
          Unfriend
        </button>
      `;
    } else {
      actionsContainer.innerHTML = `
        <button class="btn btn-primary" style="width: 100%;" onclick="executeGraphFriendAction('${user.id}', 'add')">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:6px;"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><line x1="19" y1="8" x2="19" y2="14"></line><line x1="22" y1="11" x2="16" y2="11"></line></svg>
          Add Friend
        </button>
      `;
    }
  } else {
    actionsContainer.innerHTML = '<p style="text-align:center; font-size:0.8rem; color:var(--text-muted);">This is your profile node</p>';
  }

  panel.style.display = 'block';
}

function closeUserGraphPanel() {
  const panel = document.getElementById('graph-user-panel');
  if (panel) panel.style.display = 'none';
}

// Friend actions from the graph node side-drawer
async function executeGraphFriendAction(friendId, action) {
  const url = action === 'add' ? '/api/graph/friendships' : '/api/graph/friendships/remove';
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ friendId })
    });
    
    if (!res.ok) throw new Error('Action failed');
    
    showToast(action === 'add' ? 'Friend connection created!' : 'Friendship removed.', 'success');
    
    // Close panel
    closeUserGraphPanel();

    // Trigger global graph reload event
    document.dispatchEvent(new CustomEvent('graphStateChanged'));
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Highlight shortest path edges visually on Canvas
function highlightNetworkPath(pathNodeIds) {
  if (!networkInstance || !pathNodeIds || pathNodeIds.length < 2) return;

  // Build key list of edges forming the path
  const pathEdges = [];
  for (let i = 0; i < pathNodeIds.length - 1; i++) {
    pathEdges.push({ u: pathNodeIds[i], v: pathNodeIds[i+1] });
  }

  // We need to access vis dataset to update
  // Let's find matches and update styles
  const allEdges = networkInstance.body.data.edges.get();
  const allNodes = networkInstance.body.data.nodes.get();

  // Reset all styles first
  const resetEdges = allEdges.map(e => ({
    id: e.id,
    color: { color: 'rgba(255, 255, 255, 0.05)' }, // dim down non-path edges
    width: 1.5,
    arrows: ''
  }));

  const resetNodes = allNodes.map(n => ({
    id: n.id,
    opacity: 0.35 // dim down non-path nodes
  }));

  // Update modifications on path
  pathNodeIds.forEach(id => {
    const matched = resetNodes.find(n => n.id === id);
    if (matched) {
      matched.opacity = 1.0;
      matched.borderWidth = 5;
    }
  });

  pathEdges.forEach(pe => {
    // Find edge matching pe.u and pe.v
    const matchedEdge = allEdges.find(e => 
      (e.from === pe.u && e.to === pe.v) || 
      (e.from === pe.v && e.to === pe.u)
    );
    if (matchedEdge) {
      const idx = resetEdges.findIndex(re => re.id === matchedEdge.id);
      if (idx !== -1) {
        resetEdges[idx] = {
          id: matchedEdge.id,
          color: { color: '#00ff87' }, // glow green
          width: 5,
          arrows: {
            to: { enabled: true, scaleFactor: 0.5, type: 'arrow' }
          }
        };
      }
    }
  });

  networkInstance.body.data.edges.update(resetEdges);
  networkInstance.body.data.nodes.update(resetNodes);

  // Focus camera on path nodes
  networkInstance.fit({
    nodes: pathNodeIds,
    animation: {
      duration: 1000,
      easingFunction: 'easeInOutQuad'
    }
  });
}

// Bind canvas Zoom buttons
document.addEventListener('DOMContentLoaded', () => {
  const btnZoomIn = document.getElementById('graph-zoom-in');
  const btnZoomOut = document.getElementById('graph-zoom-out');
  const btnFit = document.getElementById('graph-fit');
  const metricSelect = document.getElementById('graph-metric-select');
  const userClose = document.getElementById('panel-user-close');

  if (btnZoomIn) {
    btnZoomIn.addEventListener('click', () => {
      if (networkInstance) {
        const scale = networkInstance.getScale();
        networkInstance.moveTo({ scale: scale * 1.3 });
      }
    });
  }

  if (btnZoomOut) {
    btnZoomOut.addEventListener('click', () => {
      if (networkInstance) {
        const scale = networkInstance.getScale();
        networkInstance.moveTo({ scale: scale / 1.3 });
      }
    });
  }

  if (btnFit) {
    btnFit.addEventListener('click', () => {
      if (networkInstance) networkInstance.fit({ animation: true });
    });
  }

  if (metricSelect) {
    metricSelect.addEventListener('change', (e) => {
      if (graphDataRaw) {
        renderNetworkGraph('network-canvas', graphDataRaw, e.target.value);
      }
    });
  }

  if (userClose) {
    userClose.addEventListener('click', () => {
      closeUserGraphPanel();
    });
  }
});
