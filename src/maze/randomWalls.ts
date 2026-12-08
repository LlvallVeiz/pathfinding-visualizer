import { Grid } from "../grid";
import { Rng } from "../rng";

/**
 * Random-walls grid: every cell independently becomes a wall with
 * probability `density` (start and goal excepted).
 *
 * Unlike the maze generators this does not guarantee that a path exists —
 * at high densities the goal is often sealed off. That makes it useful for
 * testing the "no path" behaviour of the searches and for batch statistics
 * (fraction of solvable grids at a given density). Optionally assigns
 * random terrain costs in [1, maxCost] to the open cells.
 */
export function randomWalls(
  width: number,
  height: number,
  seed: number,
  density = 0.25,
  maxCost = 1,
): Grid {
  if (!(density >= 0 && density < 1)) {
    throw new Error(`density must be in [0, 1), got ${density}`);
  }
  if (!(maxCost >= 1)) throw new Error(`maxCost must be >= 1, got ${maxCost}`);
  const grid = new Grid(width, height);
  const rng = new Rng(seed);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = { x, y };
      if ((x === grid.start.x && y === grid.start.y) || (x === grid.goal.x && y === grid.goal.y)) {
        continue;
      }
      if (rng.chance(density)) {
        grid.setWall(c);
      } else if (maxCost > 1) {
        grid.setCost(c, rng.range(1, maxCost));
      }
    }
  }
  return grid;
}
