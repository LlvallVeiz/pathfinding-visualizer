/**
 * pathfinding-visualizer — public library API.
 *
 * Grid pathfinding laboratory: Dijkstra, A*, weighted A*, BFS, DFS, greedy
 * best-first and bidirectional search on weighted grids, with seeded maze
 * generators, ASCII/SVG/HTML visualisation, batch comparison and optimality
 * validation. See README.md and docs/RESEARCH.md.
 */
export { Grid, sameCell } from "./grid";
export { BinaryHeap } from "./heap";
export { Rng } from "./rng";
export {
  chebyshev,
  defaultHeuristic,
  euclidean,
  getHeuristic,
  manhattan,
  octile,
  zero,
} from "./heuristics";
export type { HeuristicFn } from "./heuristics";
export { edgeCost, neighbors, predecessors } from "./neighbors";
export type { Move } from "./neighbors";
export { checkPath, computePathCost, reconstructPath } from "./pathUtils";
export type { PathCheck } from "./pathUtils";
export {
  ALL_ALGORITHMS,
  OPTIMAL_ALGORITHMS,
  astar,
  bfs,
  bidirectionalAstar,
  bidirectionalDijkstra,
  dfs,
  dijkstra,
  greedy,
  runAlgorithm,
  weightedAstar,
} from "./algorithms/index";
export { generateGrid, randomWalls, recursiveBacktracker, recursiveDivision } from "./maze/index";
export type { GenerateOptions, MazeKind } from "./maze/index";
export { parseGrid, serializeGrid } from "./io/gridFile";
export { renderAscii } from "./render/ascii";
export { renderHtml } from "./render/html";
export { renderSvg } from "./render/svg";
export { checkHeuristic, trueDistancesToGoal, validateGrid } from "./validate";
export type { AdmissibilityReport, ValidationCheck, ValidationReport } from "./validate";
export { formatBenchmark, runBenchmark } from "./benchmark";
export type { BenchmarkRow } from "./benchmark";
export type {
  AlgorithmName,
  Connectivity,
  Coord,
  HeuristicName,
  SearchOptions,
  SearchResult,
} from "./types";
