import { Grid } from "../grid";
import { AlgorithmName, SearchOptions, SearchResult } from "../types";
import { astar, weightedAstar } from "./astar";
import { bfs } from "./bfs";
import { bidirectionalAstar, bidirectionalDijkstra } from "./bidirectional";
import { dfs } from "./dfs";
import { dijkstra } from "./dijkstra";
import { greedy } from "./greedy";

/** Every algorithm name, in comparison-table order. */
export const ALL_ALGORITHMS: AlgorithmName[] = [
  "dijkstra",
  "astar",
  "weighted-astar",
  "bidirectional-dijkstra",
  "bidirectional-astar",
  "greedy",
  "bfs",
  "dfs",
];

/** Algorithms guaranteed to return an optimal path (with admissible settings). */
export const OPTIMAL_ALGORITHMS: AlgorithmName[] = [
  "dijkstra",
  "astar",
  "bidirectional-dijkstra",
  "bidirectional-astar",
];

const TABLE: Record<AlgorithmName, (g: Grid, o: SearchOptions) => SearchResult> = {
  dijkstra,
  astar,
  "weighted-astar": weightedAstar,
  bfs,
  dfs,
  greedy,
  "bidirectional-dijkstra": bidirectionalDijkstra,
  "bidirectional-astar": bidirectionalAstar,
};

/** Run one algorithm by name. */
export function runAlgorithm(
  name: AlgorithmName,
  grid: Grid,
  options: SearchOptions = {},
): SearchResult {
  const fn = TABLE[name];
  if (!fn) throw new Error(`unknown algorithm: ${name}`);
  return fn(grid, options);
}

export { astar, weightedAstar } from "./astar";
export { bfs } from "./bfs";
export { bidirectionalAstar, bidirectionalDijkstra } from "./bidirectional";
export { dfs } from "./dfs";
export { dijkstra } from "./dijkstra";
export { greedy } from "./greedy";
