/**
 * Computes standard graph algorithms in pure JavaScript.
 * Graph details: Nodes are User IDs (strings), Edges are Friendships (from-to pairs).
 */

// Helper: Build Adjacency List from nodes and edges
function buildAdjacencyList(nodes, edges) {
  const adj = {};
  for (const v of nodes) {
    adj[v] = new Set(); // Using Set to avoid duplicates
  }
  for (const e of edges) {
    if (adj[e.from] && adj[e.to]) {
      adj[e.from].add(e.to);
      adj[e.to].add(e.from);
    }
  }
  // Convert Sets to arrays for easier indexing
  const adjList = {};
  for (const v of nodes) {
    adjList[v] = Array.from(adj[v]);
  }
  return adjList;
}

// 1. Degree Centrality: C_D(v) = degree(v) / (N - 1)
function degreeCentrality(nodes, edges) {
  const DC = {};
  const adj = buildAdjacencyList(nodes, edges);
  const N = nodes.length;

  for (const v of nodes) {
    if (N > 1) {
      DC[v] = adj[v].length / (N - 1);
    } else {
      DC[v] = 0;
    }
  }
  return DC;
}

// 2. Closeness Centrality: C_C(v) = (reachable / (N - 1)) * (reachable / sum_distances)
function closenessCentrality(nodes, edges) {
  const CC = {};
  const adj = buildAdjacencyList(nodes, edges);
  const N = nodes.length;

  for (const s of nodes) {
    const d = {};
    for (const w of nodes) d[w] = -1;
    d[s] = 0;

    const Q = [s];
    let sumDist = 0;
    let reachable = 0;

    while (Q.length > 0) {
      const v = Q.shift();
      for (const w of adj[v]) {
        if (d[w] < 0) {
          d[w] = d[v] + 1;
          sumDist += d[w];
          reachable++;
          Q.push(w);
        }
      }
    }

    if (sumDist > 0 && N > 1) {
      // Wasserman and Faust formula for disconnected graphs:
      // CC = (reachable / (N - 1)) * (reachable / sumDist)
      CC[s] = (reachable / (N - 1)) * (reachable / sumDist);
    } else {
      CC[s] = 0;
    }
  }
  return CC;
}

// 3. Betweenness Centrality: Brandes' Algorithm (O(V*E) for unweighted graphs)
function betweennessCentrality(nodes, edges) {
  const CB = {};
  for (const v of nodes) CB[v] = 0;

  const adj = buildAdjacencyList(nodes, edges);

  for (const s of nodes) {
    const S = []; // stack of nodes in order of non-decreasing distance
    const P = {}; // predecessors of nodes on shortest paths from s
    const sigma = {}; // number of shortest paths from s to w
    const d = {}; // distance from s to w

    for (const w of nodes) {
      P[w] = [];
      sigma[w] = 0;
      d[w] = -1;
    }

    sigma[s] = 1;
    d[s] = 0;

    const Q = [s]; // queue for BFS

    while (Q.length > 0) {
      const v = Q.shift();
      S.push(v);
      for (const w of adj[v]) {
        // Path discovery
        if (d[w] < 0) {
          d[w] = d[v] + 1;
          Q.push(w);
        }
        // Path counting
        if (d[w] === d[v] + 1) {
          sigma[w] += sigma[v];
          P[w].push(v);
        }
      }
    }

    const delta = {};
    for (const w of nodes) delta[w] = 0;

    // Accumulation: back-propagate dependencies
    while (S.length > 0) {
      const w = S.pop();
      for (const v of P[w]) {
        delta[v] += (sigma[v] / sigma[w]) * (1 + delta[w]);
      }
      if (w !== s) {
        CB[w] += delta[w];
      }
    }
  }

  // Since graph is undirected, paths are counted twice (s->t and t->s).
  // Thus we divide by 2 to get the undirected betweenness centrality.
  for (const v of nodes) {
    CB[v] = CB[v] / 2;
  }

  return CB;
}

// 4. Eigenvector Centrality: Power Iteration method
function eigenvectorCentrality(nodes, edges, maxIter = 100, tol = 1e-6) {
  let EC = {};
  for (const v of nodes) EC[v] = 1.0;

  const adj = buildAdjacencyList(nodes, edges);

  for (let iter = 0; iter < maxIter; iter++) {
    const nextEC = {};
    let sumSq = 0;

    for (const v of nodes) {
      let sum = 0;
      for (const w of adj[v]) {
        sum += EC[w];
      }
      nextEC[v] = sum;
      sumSq += sum * sum;
    }

    const norm = Math.sqrt(sumSq);

    if (norm === 0) {
      for (const v of nodes) nextEC[v] = 0;
      EC = nextEC;
      break;
    }

    let diff = 0;
    for (const v of nodes) {
      nextEC[v] /= norm;
      diff += Math.abs(nextEC[v] - EC[v]);
    }

    EC = nextEC;
    if (diff < tol) break;
  }

  return EC;
}

// 5. Shortest Path: Standard BFS pathfinder
function shortestPath(nodes, edges, start, target) {
  if (start === target) return [start];

  const adj = buildAdjacencyList(nodes, edges);
  if (!adj[start] || !adj[target]) return [];

  const visited = new Set([start]);
  const queue = [[start]];

  while (queue.length > 0) {
    const path = queue.shift();
    const current = path[path.length - 1];

    if (current === target) {
      return path;
    }

    for (const neighbor of adj[current]) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push([...path, neighbor]);
      }
    }
  }

  return []; // Return empty if no path exists
}

// 6. Community Detection: Label Propagation Algorithm (LPA)
function detectCommunities(nodes, edges) {
  const labels = {};
  // 1. Initialize labels: each node has its own unique label
  for (const v of nodes) {
    labels[v] = v;
  }

  const adj = buildAdjacencyList(nodes, edges);
  let changed = true;
  const maxIter = 15;

  // Shuffle array utility
  const shuffle = (arr) => {
    const array = [...arr];
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  };

  for (let iter = 0; iter < maxIter && changed; iter++) {
    changed = false;
    const shuffledNodes = shuffle(nodes);

    for (const v of shuffledNodes) {
      const neighbors = adj[v];
      if (neighbors.length === 0) continue;

      // Count label frequencies among neighbors
      const counts = {};
      for (const w of neighbors) {
        const lbl = labels[w];
        counts[lbl] = (counts[lbl] || 0) + 1;
      }

      // Find the label with maximum frequency
      let maxCount = -1;
      let bestLabels = [];

      for (const lbl in counts) {
        if (counts[lbl] > maxCount) {
          maxCount = counts[lbl];
          bestLabels = [lbl];
        } else if (counts[lbl] === maxCount) {
          bestLabels.push(lbl);
        }
      }

      // Tie-breaking: choose randomly from the labels with maximum frequency
      const chosenLabel = bestLabels[Math.floor(Math.random() * bestLabels.length)];

      if (labels[v] !== chosenLabel) {
        labels[v] = chosenLabel;
        changed = true;
      }
    }
  }

  // Group nodes by label
  const groups = {};
  for (const v of nodes) {
    const lbl = labels[v];
    if (!groups[lbl]) {
      groups[lbl] = [];
    }
    groups[lbl].push(v);
  }

  return Object.values(groups);
}

module.exports = {
  degreeCentrality,
  closenessCentrality,
  betweennessCentrality,
  eigenvectorCentrality,
  shortestPath,
  detectCommunities
};
