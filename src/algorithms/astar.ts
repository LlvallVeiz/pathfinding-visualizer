import { Grid } from "../grid";
import { BinaryHeap } from "../heap";
import { defaultHeuristic, getHeuristic } from "../heuristics";
import { neighbors } from "../neighbors";
import { reconstructPath } from "../pathUtils";
import { SearchOptions, SearchResult } from "../types";

interface Entry {
  idx: number;
  g: number;
  f: number;
  seq: number;
}

/**
 * A* search (Hart, Nilsson & Raphael, 1968) and its weighted variant.
 *
 * A* orders the frontier by f = g + w * h, where g is the known cost from
 * the start and h estimates the remaining cost to the goal. With w = 1 and
 * an admissible, consistent heuristic the returned path is optimal. With
 * w > 1 (weighted A*) the search expands fewer cells but the path may be
 * suboptimal; for an admissible base heuristic its cost is at most w times
 * the optimal cost.
 *
 * Ties on f are broken toward the larger g (deeper node), which typically
 * reduces expansions; the sequence number keeps the order deterministic.
 */
export function astar(grid: Grid, options: SearchOptions = {}): SearchResult {
  return runAstar(grid, options, 1, "astar");
}

/** Weighted A*: A* with the heuristic inflated by `options.weight` (>= 1). */
export function weightedAstar(grid: Grid, options: SearchOptions = {}): SearchResult {
  const weight = options.weight ?? 1.5;
  if (!(weight >= 1)) throw new Error(`weight must be >= 1, got ${weight}`);
  return runAstar(grid, options, weight, "weighted-astar");
}

function runAstar(
  grid: Grid,
  options: SearchOptions,
  weight: number,
  name: "astar" | "weighted-astar",
): SearchResult {
  const connectivity = options.connectivity ?? 4;
  const allowCornerCutting = options.allowCornerCutting ?? false;
  const heuristic = getHeuristic(options.heuristic ?? defaultHeuristic(connectivity));
  const minCost = grid.minCost();
  const n = grid.width * grid.height;
  const dist = new Float64Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const heap = new BinaryHeap<Entry>(
    (a, b) => a.f - b.f || b.g - a.g || a.seq - b.seq,
  );
  const startIdx = grid.index(grid.start.x, grid.start.y);
  const goalIdx = grid.index(grid.goal.x, grid.goal.y);
  let seq = 0;
  let pushes = 0;
  const visited = [];

  dist[startIdx] = 0;
  heap.push({
    idx: startIdx,
    g: 0,
    f: weight * heuristic(grid.start, grid.goal, minCost),
    seq: seq++,
  });
  pushes++;

  while (!heap.isEmpty) {
    const cur = heap.pop() as Entry;
    if (closed[cur.idx] === 1) continue;
    if (cur.g > dist[cur.idx]) continue; // stale entry
    closed[cur.idx] = 1;
    visited.push(grid.coord(cur.idx));
    if (cur.idx === goalIdx) break;
    const curCoord = grid.coord(cur.idx);
    for (const move of neighbors(grid, curCoord, connectivity, allowCornerCutting)) {
      const nIdx = grid.index(move.to.x, move.to.y);
      if (closed[nIdx] === 1) continue;
      const ng = cur.g + move.cost;
      if (ng < dist[nIdx]) {
        dist[nIdx] = ng;
        parent[nIdx] = cur.idx;
        heap.push({
          idx: nIdx,
          g: ng,
          f: ng + weight * heuristic(move.to, grid.goal, minCost),
          seq: seq++,
        });
        pushes++;
      }
    }
  }

  const found = dist[goalIdx] !== Infinity;
  return {
    algorithm: name,
    found,
    path: found ? reconstructPath(grid, parent, goalIdx) : [],
    cost: dist[goalIdx],
    visited,
    visitedCount: visited.length,
    frontierPushes: pushes,
  };
}
