import { Grid, sameCell } from "./grid";
import { edgeCost } from "./neighbors";
import { Connectivity, Coord } from "./types";

/**
 * Rebuild a path by following parent pointers (flat cell indices, -1 = none)
 * from the goal back to the start.
 */
export function reconstructPath(
  grid: Grid,
  parent: Int32Array,
  goalIndex: number,
): Coord[] {
  const path: Coord[] = [];
  let cur = goalIndex;
  while (cur !== -1) {
    path.push(grid.coord(cur));
    cur = parent[cur];
  }
  path.reverse();
  return path;
}

/**
 * Recompute the cost of a path from scratch under the grid cost model.
 * Returns Infinity when any step is illegal.
 */
export function computePathCost(
  grid: Grid,
  path: Coord[],
  connectivity: Connectivity,
  allowCornerCutting: boolean,
): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const c = edgeCost(grid, path[i - 1], path[i], connectivity, allowCornerCutting);
    if (c === Infinity) return Infinity;
    total += c;
  }
  return total;
}

/** Outcome of checking a path against the grid rules. */
export interface PathCheck {
  valid: boolean;
  /** Human-readable reasons; empty when valid. */
  problems: string[];
  /** Recomputed cost (Infinity when a step is illegal). */
  cost: number;
}

/**
 * Independently verify a path: starts at start, ends at goal, every step is
 * a legal move, and no cell is a wall. Used by the validation tooling and
 * the test-suite as a second opinion on every algorithm's output.
 */
export function checkPath(
  grid: Grid,
  path: Coord[],
  connectivity: Connectivity,
  allowCornerCutting: boolean,
): PathCheck {
  const problems: string[] = [];
  if (path.length === 0) {
    return { valid: false, problems: ["path is empty"], cost: Infinity };
  }
  if (!sameCell(path[0], grid.start)) problems.push("path does not start at start");
  if (!sameCell(path[path.length - 1], grid.goal)) {
    problems.push("path does not end at goal");
  }
  for (const c of path) {
    if (!grid.inBounds(c)) problems.push(`cell out of bounds: (${c.x},${c.y})`);
    else if (grid.isWall(c)) problems.push(`path enters a wall at (${c.x},${c.y})`);
  }
  const cost = computePathCost(grid, path, connectivity, allowCornerCutting);
  if (cost === Infinity) problems.push("path contains an illegal step");
  return { valid: problems.length === 0, problems, cost };
}
