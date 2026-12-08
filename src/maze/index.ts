import { Grid } from "../grid";
import { recursiveBacktracker } from "./backtracker";
import { randomWalls } from "./randomWalls";
import { recursiveDivision } from "./recursiveDivision";

/** Maze/grid generator names accepted by the CLI and the library. */
export type MazeKind = "division" | "backtracker" | "random";

/** Options for {@link generateGrid}. */
export interface GenerateOptions {
  /** Wall probability for the "random" generator. Default 0.25. */
  density?: number;
  /** Maximum random terrain cost for the "random" generator. Default 1. */
  maxCost?: number;
}

/**
 * Generate a grid with the named generator. All generators are seeded and
 * deterministic: the same (kind, width, height, seed) always yields the
 * same grid. The division and backtracker generators require odd
 * dimensions; even sizes are rounded up to the next odd number.
 */
export function generateGrid(
  kind: MazeKind,
  width: number,
  height: number,
  seed: number,
  options: GenerateOptions = {},
): Grid {
  switch (kind) {
    case "division": {
      const w = width % 2 === 0 ? width + 1 : width;
      const h = height % 2 === 0 ? height + 1 : height;
      return recursiveDivision(w, h, seed);
    }
    case "backtracker": {
      const w = width % 2 === 0 ? width + 1 : width;
      const h = height % 2 === 0 ? height + 1 : height;
      return recursiveBacktracker(w, h, seed);
    }
    case "random":
      return randomWalls(width, height, seed, options.density ?? 0.25, options.maxCost ?? 1);
    default:
      throw new Error(`unknown maze kind: ${kind}`);
  }
}

export { recursiveBacktracker } from "./backtracker";
export { randomWalls } from "./randomWalls";
export { recursiveDivision } from "./recursiveDivision";
