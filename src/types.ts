/**
 * Shared types for the pathfinding-visualizer library.
 *
 * Coordinates use screen convention: `x` grows to the right (column),
 * `y` grows downward (row). A grid cell is addressed as (x, y) with
 * 0 <= x < width and 0 <= y < height.
 */

/** A cell coordinate on the grid. */
export interface Coord {
  x: number;
  y: number;
}

/** Number of neighbours a cell may move to: 4 (orthogonal) or 8 (+ diagonals). */
export type Connectivity = 4 | 8;

/** Names of the heuristic functions implemented in `heuristics.ts`. */
export type HeuristicName =
  | "manhattan"
  | "euclidean"
  | "octile"
  | "chebyshev"
  | "zero";

/** Names of the search algorithms implemented in `algorithms/`. */
export type AlgorithmName =
  | "dijkstra"
  | "astar"
  | "weighted-astar"
  | "bfs"
  | "dfs"
  | "greedy"
  | "bidirectional-dijkstra"
  | "bidirectional-astar";

/** Options accepted by every search algorithm. */
export interface SearchOptions {
  /** 4- or 8-connectivity. Default: 4. */
  connectivity?: Connectivity;
  /**
   * Heuristic for informed searches. Default: "manhattan" for 4-connectivity,
   * "octile" for 8-connectivity (both admissible and consistent).
   */
  heuristic?: HeuristicName;
  /** Heuristic inflation factor for weighted A* (must be >= 1). Default: 1.5. */
  weight?: number;
  /**
   * When false (default), a diagonal move is forbidden if either orthogonal
   * neighbour it cuts across is a wall ("no corner cutting").
   */
  allowCornerCutting?: boolean;
}

/** Result returned by every search algorithm. */
export interface SearchResult {
  /** Algorithm that produced this result. */
  algorithm: AlgorithmName;
  /** True when a path from start to goal exists. */
  found: boolean;
  /** Path cells from start to goal inclusive; empty when not found. */
  path: Coord[];
  /**
   * Total path cost under the grid cost model (sum of step length x terrain
   * cost of the entered cell). Infinity when no path exists.
   */
  cost: number;
  /** Cells in the order they were expanded (closed), for visualisation. */
  visited: Coord[];
  /** Number of expanded cells; equals visited.length. */
  visitedCount: number;
  /** Number of cells ever pushed to the frontier. */
  frontierPushes: number;
}
