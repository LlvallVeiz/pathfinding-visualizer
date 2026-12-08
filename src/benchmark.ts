import { ALL_ALGORITHMS, runAlgorithm } from "./algorithms/index";
import { generateGrid } from "./maze/index";
import { AlgorithmName, SearchOptions } from "./types";

/** One benchmark measurement. */
export interface BenchmarkRow {
  size: number;
  algorithm: AlgorithmName;
  found: boolean;
  cost: number;
  visited: number;
  /** Best (minimum) wall-clock time over the repetitions, in milliseconds. */
  ms: number;
}

/**
 * Benchmark every algorithm on recursive-division mazes of increasing size.
 * Each (size, algorithm) pair runs `repeats` times on the same seeded maze
 * and reports the minimum time, which reduces scheduler noise. Times are
 * machine-dependent; visited counts and costs are exact.
 */
export function runBenchmark(
  sizes: number[] = [25, 51, 101, 201],
  seed = 42,
  options: SearchOptions = {},
  repeats = 3,
): BenchmarkRow[] {
  const rows: BenchmarkRow[] = [];
  for (const size of sizes) {
    const grid = generateGrid("division", size, size, seed);
    for (const algorithm of ALL_ALGORITHMS) {
      let best = Infinity;
      let last = runAlgorithm(algorithm, grid, options);
      for (let i = 0; i < repeats; i++) {
        const t0 = performance.now();
        last = runAlgorithm(algorithm, grid, options);
        best = Math.min(best, performance.now() - t0);
      }
      rows.push({
        size,
        algorithm,
        found: last.found,
        cost: last.cost,
        visited: last.visitedCount,
        ms: best,
      });
    }
  }
  return rows;
}

/** Format benchmark rows as a fixed-width text table. */
export function formatBenchmark(rows: BenchmarkRow[]): string {
  const lines = [
    "size  algorithm                 cost        visited     ms",
    "----  ------------------------  ----------  ----------  --------",
  ];
  for (const r of rows) {
    lines.push(
      `${String(r.size).padEnd(4)}  ${r.algorithm.padEnd(24)}  ${
        Number.isFinite(r.cost) ? r.cost.toFixed(3).padStart(10) : "  no path "
      }  ${String(r.visited).padStart(10)}  ${r.ms.toFixed(2).padStart(8)}`,
    );
  }
  return lines.join("\n");
}
