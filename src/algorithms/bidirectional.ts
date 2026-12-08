import { Grid, sameCell } from "../grid";
import { BinaryHeap } from "../heap";
import { defaultHeuristic, getHeuristic, HeuristicFn } from "../heuristics";
import { neighbors, predecessors } from "../neighbors";
import { AlgorithmName, Coord, SearchOptions, SearchResult } from "../types";

interface Entry {
  idx: number;
  g: number;
  key: number;
  seq: number;
}

/**
 * Bidirectional Dijkstra: run Dijkstra forward from the start and backward
 * from the goal (over reversed edges) at the same time.
 *
 * Two details decide correctness, and both are classic traps:
 * 1. mu, the best complete start-goal cost seen so far, must be updated on
 *    *every edge relaxation* that touches the other search's labels — the
 *    optimal path may cross between the two frontiers on an edge whose
 *    endpoints are each settled by only one side.
 * 2. The search stops when the sum of the two frontier minima reaches mu,
 *    not when the frontiers first touch. Stopping at first contact can
 *    return a path that is almost, but not quite, optimal.
 *
 * Edge costs are directed (terrain of the entered cell), so the backward
 * search relaxes predecessor edges with their true forward cost.
 */
export function bidirectionalDijkstra(
  grid: Grid,
  options: SearchOptions = {},
): SearchResult {
  return runBidirectional(grid, options, null, "bidirectional-dijkstra");
}

/**
 * Balanced bidirectional A*: like bidirectional Dijkstra, but each frontier
 * is ordered by g plus a balanced potential derived from the heuristic:
 *   forward key  = g_f(v) + (h(v, goal) - h(v, start)) / 2
 *   backward key = g_b(v) + (h(v, start) - h(v, goal)) / 2
 * With a consistent heuristic these potentials keep both searches
 * goal-directed while preserving the mu stopping rule (topF + topB >= mu)
 * and therefore optimality. The test-suite verifies cost equality with
 * Dijkstra on hundreds of seeded grids.
 */
export function bidirectionalAstar(
  grid: Grid,
  options: SearchOptions = {},
): SearchResult {
  const connectivity = options.connectivity ?? 4;
  const heuristic = getHeuristic(options.heuristic ?? defaultHeuristic(connectivity));
  return runBidirectional(grid, options, heuristic, "bidirectional-astar");
}

function runBidirectional(
  grid: Grid,
  options: SearchOptions,
  heuristic: HeuristicFn | null,
  name: AlgorithmName,
): SearchResult {
  const connectivity = options.connectivity ?? 4;
  const allowCornerCutting = options.allowCornerCutting ?? false;
  const minCost = grid.minCost();
  const n = grid.width * grid.height;
  const startIdx = grid.index(grid.start.x, grid.start.y);
  const goalIdx = grid.index(grid.goal.x, grid.goal.y);

  if (sameCell(grid.start, grid.goal)) {
    return {
      algorithm: name,
      found: true,
      path: [{ ...grid.start }],
      cost: 0,
      visited: [{ ...grid.start }],
      visitedCount: 1,
      frontierPushes: 0,
    };
  }

  const potentialF = (idx: number): number => {
    if (!heuristic) return 0;
    const c = grid.coord(idx);
    return (heuristic(c, grid.goal, minCost) - heuristic(c, grid.start, minCost)) / 2;
  };
  const potentialB = (idx: number): number => -potentialF(idx);

  const distF = new Float64Array(n).fill(Infinity);
  const distB = new Float64Array(n).fill(Infinity);
  const parentF = new Int32Array(n).fill(-1); // toward start
  const parentB = new Int32Array(n).fill(-1); // toward goal
  const closedF = new Uint8Array(n);
  const closedB = new Uint8Array(n);
  const heapF = new BinaryHeap<Entry>((a, b) => a.key - b.key || a.seq - b.seq);
  const heapB = new BinaryHeap<Entry>((a, b) => a.key - b.key || a.seq - b.seq);
  let seq = 0;
  let pushes = 0;
  let mu = Infinity;
  let meetF = -1; // last cell of the forward half
  let meetB = -1; // first cell of the backward half
  const visited: Coord[] = [];

  distF[startIdx] = 0;
  heapF.push({ idx: startIdx, g: 0, key: potentialF(startIdx), seq: seq++ });
  pushes++;
  distB[goalIdx] = 0;
  heapB.push({ idx: goalIdx, g: 0, key: potentialB(goalIdx), seq: seq++ });
  pushes++;

  /** Discard stale/closed entries sitting on a heap top; return the true top key. */
  const cleanTop = (
    heap: BinaryHeap<Entry>,
    dist: Float64Array,
    closed: Uint8Array,
  ): number => {
    for (;;) {
      const top = heap.peek();
      if (!top) return Infinity;
      if (closed[top.idx] === 1 || top.g > dist[top.idx]) {
        heap.pop();
        continue;
      }
      return top.key;
    }
  };

  const consider = (cand: number, f: number, b: number): void => {
    if (cand < mu) {
      mu = cand;
      meetF = f;
      meetB = b;
    }
  };

  while (!heapF.isEmpty && !heapB.isEmpty) {
    const topF = cleanTop(heapF, distF, closedF);
    const topB = cleanTop(heapB, distB, closedB);
    if (topF + topB >= mu) break;

    if (topF <= topB) {
      // Expand forward.
      const cur = heapF.pop() as Entry;
      closedF[cur.idx] = 1;
      visited.push(grid.coord(cur.idx));
      if (distB[cur.idx] !== Infinity) {
        consider(distF[cur.idx] + distB[cur.idx], cur.idx, cur.idx);
      }
      for (const move of neighbors(grid, grid.coord(cur.idx), connectivity, allowCornerCutting)) {
        const nIdx = grid.index(move.to.x, move.to.y);
        if (distB[nIdx] !== Infinity) {
          consider(distF[cur.idx] + move.cost + distB[nIdx], cur.idx, nIdx);
        }
        if (closedF[nIdx] === 1) continue;
        const ng = distF[cur.idx] + move.cost;
        if (ng < distF[nIdx]) {
          distF[nIdx] = ng;
          parentF[nIdx] = cur.idx;
          heapF.push({ idx: nIdx, g: ng, key: ng + potentialF(nIdx), seq: seq++ });
          pushes++;
        }
      }
    } else {
      // Expand backward over reversed edges.
      const cur = heapB.pop() as Entry;
      closedB[cur.idx] = 1;
      visited.push(grid.coord(cur.idx));
      if (distF[cur.idx] !== Infinity) {
        consider(distF[cur.idx] + distB[cur.idx], cur.idx, cur.idx);
      }
      for (const move of predecessors(grid, grid.coord(cur.idx), connectivity, allowCornerCutting)) {
        const pIdx = grid.index(move.to.x, move.to.y);
        if (distF[pIdx] !== Infinity) {
          consider(distF[pIdx] + move.cost + distB[cur.idx], pIdx, cur.idx);
        }
        if (closedB[pIdx] === 1) continue;
        const ng = distB[cur.idx] + move.cost;
        if (ng < distB[pIdx]) {
          distB[pIdx] = ng;
          parentB[pIdx] = cur.idx;
          heapB.push({ idx: pIdx, g: ng, key: ng + potentialB(pIdx), seq: seq++ });
          pushes++;
        }
      }
    }
  }

  if (mu === Infinity || meetF === -1) {
    return {
      algorithm: name,
      found: false,
      path: [],
      cost: Infinity,
      visited,
      visitedCount: visited.length,
      frontierPushes: pushes,
    };
  }

  // Forward half: start .. meetF. Backward half: meetB .. goal.
  const forward: Coord[] = [];
  let cur = meetF;
  while (cur !== -1) {
    forward.push(grid.coord(cur));
    cur = parentF[cur];
  }
  forward.reverse();
  const backward: Coord[] = [];
  cur = meetB;
  while (cur !== -1) {
    backward.push(grid.coord(cur));
    cur = parentB[cur];
  }
  const path = meetF === meetB ? [...forward, ...backward.slice(1)] : [...forward, ...backward];

  return {
    algorithm: name,
    found: true,
    path,
    cost: mu,
    visited,
    visitedCount: visited.length,
    frontierPushes: pushes,
  };
}
