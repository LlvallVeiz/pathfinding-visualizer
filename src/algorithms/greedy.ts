import { Grid } from "../grid";
import { BinaryHeap } from "../heap";
import { defaultHeuristic, getHeuristic } from "../heuristics";
import { neighbors } from "../neighbors";
import { computePathCost, reconstructPath } from "../pathUtils";
import { SearchOptions, SearchResult } from "../types";

interface Entry {
  idx: number;
  h: number;
  seq: number;
}

/**
 * Greedy best-first search: orders the frontier by h alone, ignoring the
 * cost already spent (g).
 *
 * It rushes toward the goal and often expands very few cells, but because
 * it never looks back at g it can be lured into expensive detours and its
 * path is not optimal. Each cell is expanded at most once (first visit
 * wins), which is the classic graph-search form of greedy best-first.
 */
export function greedy(grid: Grid, options: SearchOptions = {}): SearchResult {
  const connectivity = options.connectivity ?? 4;
  const allowCornerCutting = options.allowCornerCutting ?? false;
  const heuristic = getHeuristic(options.heuristic ?? defaultHeuristic(connectivity));
  const minCost = grid.minCost();
  const n = grid.width * grid.height;
  const parent = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const heap = new BinaryHeap<Entry>((a, b) => a.h - b.h || a.seq - b.seq);
  const startIdx = grid.index(grid.start.x, grid.start.y);
  const goalIdx = grid.index(grid.goal.x, grid.goal.y);
  let seq = 0;
  let pushes = 0;
  const visited = [];

  seen[startIdx] = 1;
  heap.push({ idx: startIdx, h: heuristic(grid.start, grid.goal, minCost), seq: seq++ });
  pushes++;

  while (!heap.isEmpty) {
    const cur = heap.pop() as Entry;
    visited.push(grid.coord(cur.idx));
    if (cur.idx === goalIdx) break;
    for (const move of neighbors(grid, grid.coord(cur.idx), connectivity, allowCornerCutting)) {
      const nIdx = grid.index(move.to.x, move.to.y);
      if (seen[nIdx] === 1) continue;
      seen[nIdx] = 1;
      parent[nIdx] = cur.idx;
      heap.push({ idx: nIdx, h: heuristic(move.to, grid.goal, minCost), seq: seq++ });
      pushes++;
    }
  }

  const found = seen[goalIdx] === 1;
  const path = found ? reconstructPath(grid, parent, goalIdx) : [];
  return {
    algorithm: "greedy",
    found,
    path,
    cost: found ? computePathCost(grid, path, connectivity, allowCornerCutting) : Infinity,
    visited,
    visitedCount: visited.length,
    frontierPushes: pushes,
  };
}
