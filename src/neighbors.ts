import { Grid } from "./grid";
import { Connectivity, Coord } from "./types";

/** One legal move: the destination cell and the cost of entering it. */
export interface Move {
  to: Coord;
  /** stepLength x terrain cost of the destination cell. */
  cost: number;
  /** True for diagonal moves. */
  diagonal: boolean;
}

const ORTHOGONAL: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const DIAGONAL: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * Cost of the directed edge from -> to, or Infinity when the move is illegal
 * (not adjacent, target is a wall, or a forbidden corner cut).
 *
 * Edge costs are directed because the terrain cost of the *entered* cell is
 * charged: w(a->b) uses cost(b), w(b->a) uses cost(a). Bidirectional search
 * relies on this function to traverse edges in reverse correctly.
 */
export function edgeCost(
  grid: Grid,
  from: Coord,
  to: Coord,
  connectivity: Connectivity,
  allowCornerCutting: boolean,
): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (adx > 1 || ady > 1 || (adx === 0 && ady === 0)) return Infinity;
  if (grid.isWall(to)) return Infinity;
  const diagonal = adx === 1 && ady === 1;
  if (diagonal) {
    if (connectivity !== 8) return Infinity;
    if (!allowCornerCutting) {
      // No squeezing diagonally past a wall corner.
      if (grid.isWall({ x: from.x + dx, y: from.y })) return Infinity;
      if (grid.isWall({ x: from.x, y: from.y + dy })) return Infinity;
    }
    return Math.SQRT2 * grid.costAt(to);
  }
  return grid.costAt(to);
}

/**
 * All legal moves out of a cell, in a fixed order (east, west, south, north,
 * then diagonals) so searches are deterministic.
 */
export function neighbors(
  grid: Grid,
  from: Coord,
  connectivity: Connectivity,
  allowCornerCutting: boolean,
): Move[] {
  const moves: Move[] = [];
  const dirs = connectivity === 8 ? [...ORTHOGONAL, ...DIAGONAL] : ORTHOGONAL;
  for (const [dx, dy] of dirs) {
    const to = { x: from.x + dx, y: from.y + dy };
    const cost = edgeCost(grid, from, to, connectivity, allowCornerCutting);
    if (cost !== Infinity) {
      moves.push({ to, cost, diagonal: dx !== 0 && dy !== 0 });
    }
  }
  return moves;
}

/**
 * All cells that can legally move *into* `cell` (predecessors), each with the
 * cost of that incoming edge. Used by backward searches.
 */
export function predecessors(
  grid: Grid,
  cell: Coord,
  connectivity: Connectivity,
  allowCornerCutting: boolean,
): Move[] {
  const moves: Move[] = [];
  const dirs = connectivity === 8 ? [...ORTHOGONAL, ...DIAGONAL] : ORTHOGONAL;
  for (const [dx, dy] of dirs) {
    const from = { x: cell.x + dx, y: cell.y + dy };
    if (grid.isWall(from)) continue;
    const cost = edgeCost(grid, from, cell, connectivity, allowCornerCutting);
    if (cost !== Infinity) {
      moves.push({ to: from, cost, diagonal: dx !== 0 && dy !== 0 });
    }
  }
  return moves;
}
