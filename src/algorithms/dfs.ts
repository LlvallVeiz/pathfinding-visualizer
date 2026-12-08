import { Grid } from "../grid";
import { neighbors } from "../neighbors";
import { computePathCost, reconstructPath } from "../pathUtils";
import { SearchOptions, SearchResult } from "../types";

/**
 * Depth-first search (iterative, explicit stack).
 *
 * DFS dives along one branch as far as it can before backtracking. It finds
 * *a* path quickly on many maps but offers no optimality guarantee at all:
 * the returned path can be far longer than the optimum. It is included as
 * the uninformed baseline that shows why frontier ordering matters.
 * Neighbours are pushed in reverse order so exploration follows the same
 * fixed direction order as the other algorithms.
 */
export function dfs(grid: Grid, options: SearchOptions = {}): SearchResult {
  const connectivity = options.connectivity ?? 4;
  const allowCornerCutting = options.allowCornerCutting ?? false;
  const n = grid.width * grid.height;
  const parent = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  const startIdx = grid.index(grid.start.x, grid.start.y);
  const goalIdx = grid.index(grid.goal.x, grid.goal.y);
  const stack: number[] = [startIdx];
  let pushes = 1;
  const visited = [];
  seen[startIdx] = 1;

  while (stack.length > 0) {
    const curIdx = stack.pop() as number;
    visited.push(grid.coord(curIdx));
    if (curIdx === goalIdx) break;
    const moves = neighbors(grid, grid.coord(curIdx), connectivity, allowCornerCutting);
    for (let i = moves.length - 1; i >= 0; i--) {
      const nIdx = grid.index(moves[i].to.x, moves[i].to.y);
      if (seen[nIdx] === 1) continue;
      seen[nIdx] = 1;
      parent[nIdx] = curIdx;
      stack.push(nIdx);
      pushes++;
    }
  }

  const found = seen[goalIdx] === 1;
  const path = found ? reconstructPath(grid, parent, goalIdx) : [];
  return {
    algorithm: "dfs",
    found,
    path,
    cost: found ? computePathCost(grid, path, connectivity, allowCornerCutting) : Infinity,
    visited,
    visitedCount: visited.length,
    frontierPushes: pushes,
  };
}
