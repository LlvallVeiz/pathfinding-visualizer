#!/usr/bin/env node
/**
 * Command-line interface.
 *
 * Commands:
 *   run       solve one grid with one algorithm; print ASCII + summary,
 *             optionally write .txt/.svg/.html visualisations
 *   compare   run every algorithm on the same grid; print a cost/visited/time table
 *   batch     run many seeds; write per-seed results to CSV or JSON
 *   validate  cross-check optimality, path validity and heuristic admissibility
 *   bench     benchmark all algorithms on mazes of increasing size
 *
 * Grid source (run/compare/validate): either --grid <file> or a generator:
 *   --maze division|backtracker|random --seed N --width W --height H
 *   [--density P] [--max-cost C]
 * Search options: --connectivity 4|8 --heuristic NAME --weight W
 *                 --corner-cutting
 */
import { readFileSync, writeFileSync } from "node:fs";
import { ALL_ALGORITHMS, runAlgorithm } from "./algorithms/index";
import { formatBenchmark, runBenchmark } from "./benchmark";
import { Grid } from "./grid";
import { parseGrid, serializeGrid } from "./io/gridFile";
import { generateGrid, MazeKind } from "./maze/index";
import { renderAscii } from "./render/ascii";
import { renderHtml } from "./render/html";
import { renderSvg } from "./render/svg";
import { AlgorithmName, HeuristicName, SearchOptions } from "./types";
import { validateGrid } from "./validate";

type Args = Map<string, string>;

function parseArgs(argv: string[]): { command: string; args: Args } {
  const [command, ...rest] = argv;
  const args: Args = new Map();
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i];
    if (!token.startsWith("--")) throw new Error(`unexpected argument: ${token}`);
    const name = token.slice(2);
    const next = rest[i + 1];
    if (next === undefined || next.startsWith("--")) {
      args.set(name, "true");
    } else {
      args.set(name, next);
      i++;
    }
  }
  return { command: command ?? "help", args };
}

function num(args: Args, name: string, fallback: number): number {
  const v = args.get(name);
  if (v === undefined) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`--${name} must be a number, got ${v}`);
  return n;
}

function searchOptions(args: Args): SearchOptions {
  const connectivity = num(args, "connectivity", 4);
  if (connectivity !== 4 && connectivity !== 8) {
    throw new Error(`--connectivity must be 4 or 8, got ${connectivity}`);
  }
  const opts: SearchOptions = {
    connectivity,
    weight: num(args, "weight", 1.5),
    allowCornerCutting: args.get("corner-cutting") === "true",
  };
  const heuristic = args.get("heuristic");
  if (heuristic !== undefined) opts.heuristic = heuristic as HeuristicName;
  return opts;
}

function loadGrid(args: Args): Grid {
  const file = args.get("grid");
  if (file !== undefined) return parseGrid(readFileSync(file, "utf8"));
  const kind = (args.get("maze") ?? "division") as MazeKind;
  return generateGrid(
    kind,
    num(args, "width", 31),
    num(args, "height", 21),
    num(args, "seed", 42),
    { density: num(args, "density", 0.25), maxCost: num(args, "max-cost", 1) },
  );
}

function fmtCost(cost: number): string {
  return Number.isFinite(cost) ? cost.toFixed(4) : "no path";
}

function cmdRun(args: Args): void {
  const grid = loadGrid(args);
  const algorithm = (args.get("algo") ?? "astar") as AlgorithmName;
  const result = runAlgorithm(algorithm, grid, searchOptions(args));
  console.log(renderAscii(grid, result));
  console.log(
    `\nalgorithm=${result.algorithm} found=${result.found} cost=${fmtCost(result.cost)} ` +
      `pathCells=${result.path.length} visited=${result.visitedCount} pushes=${result.frontierPushes}`,
  );
  const prefix = args.get("out-prefix");
  if (prefix !== undefined) {
    writeFileSync(`${prefix}.txt`, renderAscii(grid, result) + "\n");
    writeFileSync(`${prefix}.svg`, renderSvg(grid, result));
    writeFileSync(`${prefix}.html`, renderHtml(grid, result));
    writeFileSync(`${prefix}.grid.txt`, serializeGrid(grid));
    console.log(`wrote ${prefix}.txt, ${prefix}.svg, ${prefix}.html, ${prefix}.grid.txt`);
  }
}

function cmdCompare(args: Args): void {
  const grid = loadGrid(args);
  const opts = searchOptions(args);
  console.log(
    `grid ${grid.width}x${grid.height} walls=${grid.wallCount()} connectivity=${opts.connectivity}`,
  );
  console.log("algorithm                 found  cost        pathCells  visited     ms");
  console.log("------------------------  -----  ----------  ---------  ----------  --------");
  for (const algorithm of ALL_ALGORITHMS) {
    const t0 = performance.now();
    const r = runAlgorithm(algorithm, grid, opts);
    const ms = performance.now() - t0;
    console.log(
      `${algorithm.padEnd(24)}  ${String(r.found).padEnd(5)}  ${fmtCost(r.cost).padStart(10)}  ` +
        `${String(r.path.length).padStart(9)}  ${String(r.visitedCount).padStart(10)}  ${ms.toFixed(2).padStart(8)}`,
    );
  }
}

function cmdBatch(args: Args): void {
  const kind = (args.get("maze") ?? "random") as MazeKind;
  const start = num(args, "seed-start", 1);
  const count = num(args, "count", 20);
  const width = num(args, "width", 31);
  const height = num(args, "height", 21);
  const opts = searchOptions(args);
  const genOpts = { density: num(args, "density", 0.25), maxCost: num(args, "max-cost", 1) };

  interface Row {
    seed: number;
    algorithm: AlgorithmName;
    found: boolean;
    cost: number | null;
    visited: number;
  }
  const rows: Row[] = [];
  for (let seed = start; seed < start + count; seed++) {
    const grid = generateGrid(kind, width, height, seed, genOpts);
    for (const algorithm of ALL_ALGORITHMS) {
      const r = runAlgorithm(algorithm, grid, opts);
      rows.push({
        seed,
        algorithm,
        found: r.found,
        cost: Number.isFinite(r.cost) ? r.cost : null,
        visited: r.visitedCount,
      });
    }
  }

  const out = args.get("out");
  if (out !== undefined && out.endsWith(".json")) {
    writeFileSync(out, JSON.stringify(rows, null, 2) + "\n");
  } else if (out !== undefined) {
    const csv = ["seed,algorithm,found,cost,visited"];
    for (const r of rows) {
      csv.push(`${r.seed},${r.algorithm},${r.found},${r.cost ?? ""},${r.visited}`);
    }
    writeFileSync(out, csv.join("\n") + "\n");
  }

  console.log(`batch: ${count} seeds x ${ALL_ALGORITHMS.length} algorithms on ${kind} ${width}x${height}`);
  for (const algorithm of ALL_ALGORITHMS) {
    const mine = rows.filter((r) => r.algorithm === algorithm);
    const solved = mine.filter((r) => r.found);
    const meanVisited = mine.reduce((s, r) => s + r.visited, 0) / mine.length;
    const meanCost =
      solved.length > 0
        ? solved.reduce((s, r) => s + (r.cost as number), 0) / solved.length
        : NaN;
    console.log(
      `${algorithm.padEnd(24)} solved ${solved.length}/${mine.length}  meanCost ${
        Number.isFinite(meanCost) ? meanCost.toFixed(3) : "n/a"
      }  meanVisited ${meanVisited.toFixed(1)}`,
    );
  }
  if (out !== undefined) console.log(`wrote ${out}`);
}

function cmdValidate(args: Args): void {
  const grid = loadGrid(args);
  const report = validateGrid(grid, searchOptions(args));
  console.log(`optimal cost (Dijkstra): ${fmtCost(report.optimalCost)}`);
  for (const check of report.checks) {
    console.log(`${check.ok ? "PASS" : "FAIL"}  ${check.name} — ${check.detail}`);
  }
  console.log(report.allOk ? "\nALL CHECKS PASSED" : "\nSOME CHECKS FAILED");
  if (!report.allOk) process.exitCode = 1;
}

function cmdBench(args: Args): void {
  const sizes = (args.get("sizes") ?? "25,51,101,201")
    .split(",")
    .map((s) => Number(s.trim()));
  const rows = runBenchmark(sizes, num(args, "seed", 42), searchOptions(args));
  console.log(formatBenchmark(rows));
}

const HELP = `pathfinding-visualizer — grid pathfinding laboratory

Usage: node dist/cli.js <command> [options]

Commands:
  run       solve one grid (--algo NAME, default astar; --out-prefix P writes .txt/.svg/.html/.grid.txt)
  compare   run all algorithms on one grid and print a comparison table
  batch     many seeds -> summary + optional --out file.csv|file.json
  validate  optimality / path-validity / heuristic-admissibility checks (exit 1 on failure)
  bench     benchmark on division mazes (--sizes 25,51,101,201)

Grid source: --grid <file>  OR  --maze division|backtracker|random
             --seed N --width W --height H [--density P] [--max-cost C]
Search:      --connectivity 4|8 --heuristic manhattan|euclidean|octile|chebyshev|zero
             --weight W --corner-cutting
Algorithms:  ${ALL_ALGORITHMS.join(", ")}
`;

function main(): void {
  const { command, args } = parseArgs(process.argv.slice(2));
  switch (command) {
    case "run":
      cmdRun(args);
      break;
    case "compare":
      cmdCompare(args);
      break;
    case "batch":
      cmdBatch(args);
      break;
    case "validate":
      cmdValidate(args);
      break;
    case "bench":
      cmdBench(args);
      break;
    case "help":
    case "--help":
      console.log(HELP);
      break;
    default:
      console.error(`unknown command: ${command}\n\n${HELP}`);
      process.exitCode = 1;
  }
}

main();
