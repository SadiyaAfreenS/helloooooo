const {
  degreeCentrality,
  closenessCentrality,
  betweennessCentrality,
  eigenvectorCentrality,
  shortestPath,
  detectCommunities
} = require('./utils/graphAlgorithms');

// Diamond network: 4 nodes
// 1 - 2
// |   |
// 3 - 4
const nodes = ['1', '2', '3', '4'];
const edges = [
  { from: '1', to: '2' },
  { from: '1', to: '3' },
  { from: '2', to: '4' },
  { from: '3', to: '4' }
];

console.log('--- Testing Graph Algorithms ---');
console.log('Degree Centrality:', degreeCentrality(nodes, edges));
console.log('Closeness Centrality:', closenessCentrality(nodes, edges));
console.log('Betweenness Centrality:', betweennessCentrality(nodes, edges));
console.log('Eigenvector Centrality:', eigenvectorCentrality(nodes, edges));
console.log('Shortest Path from 1 to 4:', shortestPath(nodes, edges, '1', '4'));
console.log('Communities Detected (LPA):', detectCommunities(nodes, edges));
console.log('--------------------------------');
