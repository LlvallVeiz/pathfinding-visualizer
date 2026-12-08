import { Coord } from "./types";

/**
 * A weighted 2D grid.
 *
 * Every cell is either a wall (impassable) or has a positive terrain cost.
 * The cost of moving into a cell is `stepLength * terrainCost(cell)`, where
 * stepLength is 1 for orthogonal moves and sqrt(2) for diagonal moves.
 * The start cell itself is never charged.
 */
export class Grid {
  readonly width: number;
  readonly height: number;
  start: Coord;
  goal: Coord;
  private readonly walls: Uint8Array;
  private readonly costs: Float64Array;

  /**
   * @param width number of columns (>= 1)
   * @param height number of rows (>= 1)
   * @param start start cell (default top-left corner)
   * @param goal goal cell (default bottom-right corner)
   */
  constructor(
    width: number,
    height: number,
    start: Coord = { x: 0, y: 0 },
    goal: Coord = { x: width - 1, y: height - 1 },
  ) {
    if (!Number.isInteger(width) || width < 1) {
      throw new Error(`width must be a positive integer, got ${width}`);
    }
    if (!Number.isInteger(height) || height < 1) {
      throw new Error(`height must be a positive integer, got ${height}`);
    }
    this.width = width;
    this.height = height;
    this.walls = new Uint8Array(width * height);
    this.costs = new Float64Array(width * height).fill(1);
    this.start = { ...start };
    this.goal = { ...goal };
    if (!this.inBounds(this.start)) throw new Error("start is out of bounds");
    if (!this.inBounds(this.goal)) throw new Error("goal is out of bounds");
  }

  /** Flat array index of a cell. */
  index(x: number, y: number): number {
    return y * this.width + x;
  }

  /** Coordinate of a flat array index. */
  coord(index: number): Coord {
    return { x: index % this.width, y: Math.floor(index / this.width) };
  }

  /** True when (x, y) lies inside the grid. */
  inBounds(c: Coord): boolean {
    return c.x >= 0 && c.x < this.width && c.y >= 0 && c.y < this.height;
  }

  /** True when the cell is a wall. Out-of-bounds cells count as walls. */
  isWall(c: Coord): boolean {
    if (!this.inBounds(c)) return true;
    return this.walls[this.index(c.x, c.y)] === 1;
  }

  /** Terrain cost of a cell (always > 0 for passable cells). */
  costAt(c: Coord): number {
    return this.costs[this.index(c.x, c.y)];
  }

  /** Mark or clear a wall. Start and goal cells can never become walls. */
  setWall(c: Coord, wall = true): void {
    if (!this.inBounds(c)) throw new Error(`cell out of bounds: (${c.x},${c.y})`);
    if (wall && (sameCell(c, this.start) || sameCell(c, this.goal))) {
      throw new Error("start and goal cells cannot be walls");
    }
    this.walls[this.index(c.x, c.y)] = wall ? 1 : 0;
  }

  /** Set the terrain cost of a passable cell; cost must be positive. */
  setCost(c: Coord, cost: number): void {
    if (!this.inBounds(c)) throw new Error(`cell out of bounds: (${c.x},${c.y})`);
    if (!(cost > 0) || !Number.isFinite(cost)) {
      throw new Error(`terrain cost must be a positive finite number, got ${cost}`);
    }
    this.costs[this.index(c.x, c.y)] = cost;
  }

  /** Smallest terrain cost among passable cells; scales the heuristics. */
  minCost(): number {
    let min = Infinity;
    for (let i = 0; i < this.costs.length; i++) {
      if (this.walls[i] === 0 && this.costs[i] < min) min = this.costs[i];
    }
    return min === Infinity ? 1 : min;
  }

  /** Number of wall cells. */
  wallCount(): number {
    let n = 0;
    for (const w of this.walls) n += w;
    return n;
  }

  /** Deep copy of this grid. */
  clone(): Grid {
    const g = new Grid(this.width, this.height, this.start, this.goal);
    g.walls.set(this.walls);
    g.costs.set(this.costs);
    return g;
  }
}

/** True when two coordinates denote the same cell. */
export function sameCell(a: Coord, b: Coord): boolean {
  return a.x === b.x && a.y === b.y;
}
