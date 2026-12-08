import { Grid } from "../grid";
import { neighbors } from "../neighbors";
import { computePathCost, reconstructPath } from "../pathUtils";
import { SearchOptions, SearchResult } from "../types";

/**
 * Breadth-first search: expands cells in order of step count.
 *
 * BFS finds the path with the fewest *steps*. That is also the cheapest
 * path only when every step costs the same (uniform terrain, 4-connectivity).
 * On weighted terrain or with sqrt(2) diagonals BFS can return a path whose
 * cost exceeds the optimum; the reported cost is always recomputed under
 * the true cost model so comparisons stay honest.
 */
export function bfs(grid: Grid, options: SearchOptions = {}): SearchResult {
  const connectivity = options.connectivity ?? 4;
  const allowCornerCutting = options.allowCornerCutting ?? false;
  const n = grid.width * grid.height;
  const parent = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const startIdx = grid.index(grid.start.x, grid.start.y);
  const goalIdx = grid.index(grid.goal.x, grid.goal.y);
  const queue: number[] = [startIdx];
  let head = 0;
  let pushes = 1;
  const visited = [];
  seen[startIdx] = 1;

  while (head < queue.length) {
    const curIdx = queue[head++];
    visited.push(grid.coord(curIdx));
    if (curIdx === goalIdx) break;
    for (const move of neighbors(grid, grid.coord(curIdx), connectivity, allowCornerCutting)) {
      const nIdx = grid.index(move.to.x, move.to.y);
      if (seen[nIdx] === 1) continue;
      seen[nIdx] = 1;
      parent[nIdx] = curIdx;
      queue.push(nIdx);
      pushes++;
    }
  }

  const found = seen[goalIdx] === 1;
  const path = found ? reconstructPath(grid, parent, goalIdx) : [];
  return {
    algorithm: "bfs",
    found,
    path,
    cost: found ? computePathCost(grid, path, connectivity, allowCornerCutting) : Infinity,
    visited,
    visitedCount: visited.length,
    frontierPushes: pushes,
  };
}
