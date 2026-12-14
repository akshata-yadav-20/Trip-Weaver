import { MinHeap } from './heap.js';

/**
 * Build an adjacency map from a list of edges.
 * Edge: { from, to, weight?, cost?, ...meta }
 */
export function buildGraph(edges) {
  const graph = new Map();
  for (const edge of edges) {
    if (!graph.has(edge.from)) graph.set(edge.from, []);
    graph.get(edge.from).push(edge);
    if (!graph.has(edge.to)) graph.set(edge.to, []);
  }
  return graph;
}

export function edgeWeight(edge, options = {}) {
  if (typeof options.weight === 'function') return options.weight(edge);
  if (typeof options.weight === 'string') return Number(edge[options.weight] ?? 1);
  return Number(edge.weight ?? edge.cost ?? 1);
}

/**
 * Dijkstra shortest path. Weighted, non-negative edges.
 * Returns { path, edges, cost } or null when unreachable.
 */
export function dijkstra(graph, start, goal, options = {}) {
  const weight = (edge) => {
    const w = edgeWeight(edge, options);
    if (!Number.isFinite(w) || w < 0) throw new Error('Dijkstra requires finite non-negative edge weights');
    return w;
  };
  const bannedNodes = options.bannedNodes || new Set();
  const bannedEdges = options.bannedEdges || new Set();
  if (bannedNodes.has(start) || bannedNodes.has(goal)) return null;

  const distances = new Map([[start, 0]]);
  const previous = new Map();
  const prevEdge = new Map();
  const visited = new Set();
  const heap = new MinHeap();
  heap.push({ node: start, priority: 0 });

  while (heap.size) {
    const { node, priority } = heap.pop();
    if (visited.has(node)) continue;
    visited.add(node);
    if (node === goal) break;

    for (const edge of graph.get(node) || []) {
      if (bannedEdges.has(`${edge.from}->${edge.to}`) || bannedNodes.has(edge.to)) continue;
      const tentative = priority + weight(edge);
      if (tentative < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to, tentative);
        previous.set(edge.to, node);
        prevEdge.set(edge.to, edge);
        heap.push({ node: edge.to, priority: tentative });
      }
    }
  }

  if (!distances.has(goal)) return null;
  const path = [goal];
  const edges = [];
  let cursor = goal;
  while (cursor !== start) {
    const prev = previous.get(cursor);
    if (prev === undefined) return null;
    edges.unshift(prevEdge.get(cursor));
    path.unshift(prev);
    cursor = prev;
  }
  return { path, edges, cost: distances.get(goal) };
}

/**
 * A* search with a caller-supplied admissible heuristic.
 * Returns the same shape as dijkstra().
 */
export function aStar(graph, start, goal, heuristic, options = {}) {
  if (typeof heuristic !== 'function') throw new Error('aStar requires a heuristic function');
  const bannedEdges = options.bannedEdges || new Set();
  const bannedNodes = options.bannedNodes || new Set();
  if (bannedNodes.has(start) || bannedNodes.has(goal)) return null;

  const gScore = new Map([[start, 0]]);
  const previous = new Map();
  const prevEdge = new Map();
  const closed = new Set();
  const heap = new MinHeap();
  heap.push({ node: start, priority: heuristic(start), g: 0 });

  while (heap.size) {
    const current = heap.pop();
    if (closed.has(current.node)) continue;
    closed.add(current.node);
    if (current.node === goal) {
      const path = [goal];
      const edges = [];
      let cursor = goal;
      while (cursor !== start) {
        const prev = previous.get(cursor);
        if (prev === undefined) return null;
        edges.unshift(prevEdge.get(cursor));
        path.unshift(prev);
        cursor = prev;
      }
      return { path, edges, cost: gScore.get(goal) };
    }
    for (const edge of graph.get(current.node) || []) {
      if (bannedEdges.has(`${edge.from}->${edge.to}`) || bannedNodes.has(edge.to)) continue;
      const tentative = current.g + edgeWeight(edge, options);
      if (tentative < (gScore.get(edge.to) ?? Infinity)) {
        gScore.set(edge.to, tentative);
        previous.set(edge.to, current.node);
        prevEdge.set(edge.to, edge);
        heap.push({ node: edge.to, g: tentative, priority: tentative + heuristic(edge.to) });
      }
    }
  }
  return null;
}

/**
 * Yen's K-shortest loopless paths.
 * Returns up to k distinct paths, cheapest first, each { path, cost }.
 */
export function yenKShortestPaths(graph, start, goal, k = 3, options = {}) {
  if (!Number.isInteger(k) || k < 1) throw new Error('k must be a positive integer');
  const weight = (edge) => edgeWeight(edge, options);
  const first = dijkstra(graph, start, goal, options);
  if (!first) return [];
  const accepted = [{ path: first.path, cost: first.cost }];
  const candidates = new MinHeap();
  const candidateKeys = new Set();

  const pushCandidate = (path, cost) => {
    const key = path.join('>');
    if (candidateKeys.has(key)) return;
    candidateKeys.add(key);
    candidates.push({ path, cost });
  };

  for (let kth = 1; kth < k; kth += 1) {
    const previousPath = accepted[kth - 1].path;
    for (let i = 0; i < previousPath.length - 1; i += 1) {
      const spurNode = previousPath[i];
      const rootPath = previousPath.slice(0, i + 1);
      const bannedEdges = new Set();
      const bannedNodes = new Set();
      for (const candidate of accepted) {
        if (candidate.path.length > i && candidate.path.slice(0, i + 1).join('>') === rootPath.join('>')) {
          bannedEdges.add(`${candidate.path[i]}->${candidate.path[i + 1]}`);
        }
      }
      for (const node of rootPath.slice(0, -1)) bannedNodes.add(node);

      const spur = dijkstra(graph, spurNode, goal, {
        ...options,
        bannedEdges: new Set([...(options.bannedEdges || []), ...bannedEdges]),
        bannedNodes: new Set([...(options.bannedNodes || []), ...bannedNodes])
      });
      if (!spur) continue;
      const path = [...rootPath.slice(0, -1), ...spur.path];
      let cost = 0;
      for (let j = 0; j < path.length - 1; j += 1) {
        const edge = (graph.get(path[j]) || []).find((e) => e.to === path[j + 1]);
        if (!edge) {
          cost = NaN;
          break;
        }
        cost += weight(edge);
      }
      if (Number.isFinite(cost)) pushCandidate(path, cost);
    }
    if (!candidates.size) break;
    const next = candidates.pop();
    accepted.push({ path: next.path, cost: next.cost });
  }
  return accepted;
}
