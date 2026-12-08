import { Coord, HeuristicName } from "./types";

/**
 * Heuristic functions h(a, b): estimates of the remaining cost from a to b.
 *
 * A heuristic is *admissible* when it never overestimates the true remaining
 * cost; A* with an admissible (and consistent) heuristic returns an optimal
 * path. Every heuristic here is scaled by the grid's minimum terrain cost,
 * because the cheapest possible step costs `minCost` per unit length:
 * without that scaling a geometric distance could overestimate on grids
 * whose terrain costs are all below 1.
 *
 * Admissibility by connectivity (unit terrain cost):
 * - manhattan: 4-connectivity only (overestimates when diagonals cost sqrt2)
 * - octile:    exact open-space cost for 8-connectivity with sqrt2 diagonals
 * - chebyshev: 8-connectivity when diagonals cost 1; admissible (weaker than
 *              octile) when diagonals cost sqrt2
 * - euclidean: admissible for both, weaker than manhattan/octile
 * - zero:      always admissible; A* degenerates to Dijkstra
 */
export type HeuristicFn = (a: Coord, b: Coord, minCost: number) => number;

const SQRT2 = Math.SQRT2;

/** Manhattan distance |dx| + |dy|, scaled by minCost. */
export const manhattan: HeuristicFn = (a, b, minCost) =>
  (Math.abs(a.x - b.x) + Math.abs(a.y - b.y)) * minCost;

/** Straight-line Euclidean distance, scaled by minCost. */
export const euclidean: HeuristicFn = (a, b, minCost) =>
  Math.hypot(a.x - b.x, a.y - b.y) * minCost;

/** Octile distance: exact cost of the best 8-connected route on open ground. */
export const octile: HeuristicFn = (a, b, minCost) => {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return (Math.max(dx, dy) + (SQRT2 - 1) * Math.min(dx, dy)) * minCost;
};

/** Chebyshev distance max(|dx|, |dy|), scaled by minCost. */
export const chebyshev: HeuristicFn = (a, b, minCost) =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * minCost;

/** Zero heuristic: turns A* into Dijkstra's algorithm. */
export const zero: HeuristicFn = () => 0;

const TABLE: Record<HeuristicName, HeuristicFn> = {
  manhattan,
  euclidean,
  octile,
  chebyshev,
  zero,
};

/** Look up a heuristic by name. */
export function getHeuristic(name: HeuristicName): HeuristicFn {
  const fn = TABLE[name];
  if (!fn) throw new Error(`unknown heuristic: ${name}`);
  return fn;
}

/** Default admissible heuristic for a connectivity setting. */
export function defaultHeuristic(connectivity: 4 | 8): HeuristicName {
  return connectivity === 8 ? "octile" : "manhattan";
}
