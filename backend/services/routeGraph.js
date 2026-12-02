import {
  VERIFIED_INTERCHANGES,
  VERIFIED_LINES,
  getVerifiedStationById,
} from '../data/verifiedPuneMetro.js';

export function makeNodeKey(stationId, lineId) {
  return `${stationId}@${lineId}`;
}

/**
 * Builds a directed metro route graph from verified Pune Metro corridors and interchanges.
 * Nodes are `(stationId, lineId)` pairs so line transfers are modeled explicitly.
 */
export function buildMetroGraph() {
  const adjacency = new Map();

  const ensureNode = (key) => {
    if (!adjacency.has(key)) {
      adjacency.set(key, []);
    }
  };

  // Add bidirectional ride edges along each verified line in sequential station order
  Object.values(VERIFIED_LINES).forEach((line) => {
    const { id: lineId, stationIds, terminals } = line;

    for (let i = 0; i < stationIds.length; i += 1) {
      const currentId = stationIds[i];
      ensureNode(makeNodeKey(currentId, lineId));

      if (i < stationIds.length - 1) {
        const nextId = stationIds[i + 1];
        const fromKey = makeNodeKey(currentId, lineId);
        const toKey = makeNodeKey(nextId, lineId);
        ensureNode(toKey);

        adjacency.get(fromKey).push({
          type: 'ride',
          fromKey,
          toKey,
          fromStationId: currentId,
          toStationId: nextId,
          lineId,
          direction: 'forward',
          terminal: terminals.forward,
          weight: 1,
        });

        adjacency.get(toKey).push({
          type: 'ride',
          fromKey: toKey,
          toKey: fromKey,
          fromStationId: nextId,
          toStationId: currentId,
          lineId,
          direction: 'backward',
          terminal: terminals.backward,
          weight: 1,
        });
      }
    }
  });

  // Add bidirectional transfer edges at verified interchange stations
  VERIFIED_INTERCHANGES.forEach(({ stationId, lines }) => {
    for (let i = 0; i < lines.length; i += 1) {
      for (let j = i + 1; j < lines.length; j += 1) {
        const lineA = lines[i];
        const lineB = lines[j];
        const keyA = makeNodeKey(stationId, lineA);
        const keyB = makeNodeKey(stationId, lineB);
        ensureNode(keyA);
        ensureNode(keyB);

        // Small positive weight breaks ties in favor of staying on the same line when possible
        adjacency.get(keyA).push({
          type: 'interchange',
          fromKey: keyA,
          toKey: keyB,
          stationId,
          fromLineId: lineA,
          toLineId: lineB,
          weight: 2,
        });

        adjacency.get(keyB).push({
          type: 'interchange',
          fromKey: keyB,
          toKey: keyA,
          stationId,
          fromLineId: lineB,
          toLineId: lineA,
          weight: 2,
        });
      }
    }
  });

  return adjacency;
}

/**
 * Finds the shortest path from `(startStationId, startLineId)` to `destinationStationId`
 * across any line using Dijkstra's algorithm on the verified metro graph.
 */
export function findShortestRoute(graph, startStationId, startLineId, destinationStationId) {
  const startKey = makeNodeKey(startStationId, startLineId);
  if (!graph.has(startKey)) {
    return null;
  }

  const distances = new Map([[startKey, 0]]);
  const previousEdge = new Map();
  const visited = new Set();
  const queue = [{ key: startKey, cost: 0 }];

  let targetKey = null;

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift();

    if (visited.has(current.key)) {
      continue;
    }
    visited.add(current.key);

    const [stationId] = current.key.split('@');
    if (stationId === destinationStationId) {
      targetKey = current.key;
      break;
    }

    const edges = graph.get(current.key) || [];
    for (const edge of edges) {
      if (visited.has(edge.toKey)) continue;
      const nextCost = current.cost + edge.weight;
      if (nextCost < (distances.get(edge.toKey) ?? Infinity)) {
        distances.set(edge.toKey, nextCost);
        previousEdge.set(edge.toKey, edge);
        queue.push({ key: edge.toKey, cost: nextCost });
      }
    }
  }

  if (!targetKey) {
    return null;
  }

  const edges = [];
  let cursor = targetKey;
  while (cursor !== startKey) {
    const edge = previousEdge.get(cursor);
    if (!edge) break;
    edges.unshift(edge);
    cursor = edge.fromKey;
  }

  return edges;
}

/**
 * Returns the immediate next station along `lineId` in `direction`, or null at a terminal.
 */
export function getNextStationOnLine(lineId, stationId, direction) {
  const line = VERIFIED_LINES[lineId];
  if (!line) return null;

  const idx = line.stationIds.indexOf(stationId);
  if (idx === -1) return null;

  const nextIdx = direction === 'forward' ? idx + 1 : idx - 1;
  if (nextIdx < 0 || nextIdx >= line.stationIds.length) {
    return null;
  }

  return getVerifiedStationById(line.stationIds[nextIdx]);
}
