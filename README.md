# pathfinding-visualizer

A grid pathfinding laboratory in TypeScript: eight search algorithms on
weighted 2D grids, seeded maze generators, ASCII/SVG/HTML visualisation,
batch comparison, and machine-checked optimality validation.

## Background

Grid pathfinding asks for the cheapest route between two cells when
movement is restricted to neighbouring cells and terrain has varying cost.
The classic algorithms form a family ordered by how much information the
frontier ordering uses:

- **BFS** orders by steps taken — cheapest only when every step costs the same.
- **Dijkstra** (1959) orders by cost so far `g` — always optimal for
  non-negative weights, but explores in all directions equally.
- **A\*** (Hart, Nilsson & Raphael, 1968) orders by `f = g + h`, where `h`
  estimates the remaining cost. With an admissible heuristic (never
  overestimating) A\* is still optimal while expanding far fewer cells.
- **Weighted A\*** inflates `h` by a factor `w >= 1`: faster, with cost
  bounded by `w` times optimal.
- **Greedy best-first** orders by `h` alone: fastest to reach the goal,
  no optimality guarantee.
- **Bidirectional** variants search from both ends and meet in the middle;
  correctness hinges on the *mu* stopping rule (stop when the frontier
  minima sum to the best complete path found, not at first contact).

This project implements all of them on one shared cost model so their
behaviour can be compared honestly, and verifies the optimal ones against
Dijkstra on hundreds of seeded grids. Theory, sources and design rationale
are in [docs/RESEARCH.md](docs/RESEARCH.md).

## Features

- Weighted grids (per-cell terrain cost), 4- and 8-connectivity,
  configurable corner-cutting rule.
- Algorithms: Dijkstra, A\*, weighted A\*, bidirectional Dijkstra,
  bidirectional A\* (balanced potentials), greedy best-first, BFS, DFS.
- Heuristics: Manhattan, Euclidean, octile, Chebyshev, zero — scaled by
  the grid's minimum terrain cost so admissibility survives weighted
  terrain, with an empirical admissibility/consistency audit.
- Binary-heap priority queue implemented from scratch.
- Maze generators: recursive division, recursive backtracker (perfect
  maze), random walls — all seeded and deterministic.
- Visualisation: ASCII art, SVG, and a self-contained HTML page with a
  scrubbable replay of the expansion order.
- CLI: `run`, `compare`, `batch` (CSV/JSON), `validate`, `bench`.
- Text grid format for hand-made maps (see below).

## Quick start

```sh
npm install
npm test            # build + 32 tests
npm run examples    # regenerate examples/RESULTS.md and visualisations
```

Run one search:

```sh
node dist/cli.js run --maze division --seed 42 --width 31 --height 21 --algo astar
```

```
###############################
#S::#.....#.#...#.#...#.#.#...#
#*###.###:#:#:###:#.###.#.#.#.#  (rows trimmed)
...
algorithm=astar found=true cost=66.0000 pathCells=67 visited=149 pushes=167
```

Compare every algorithm on the same grid (real output, seed 42):

| algorithm | found | cost | path cells | visited |
|---|---|---|---|---|
| dijkstra | true | 66.0000 | 67 | 296 |
| astar | true | 66.0000 | 67 | 149 |
| weighted-astar | true | 66.0000 | 67 | 156 |
| bidirectional-dijkstra | true | 66.0000 | 67 | 144 |
| bidirectional-astar | true | 66.0000 | 67 | 138 |
| greedy | true | 66.0000 | 67 | 191 |
| bfs | true | 66.0000 | 67 | 296 |
| dfs | true | 66.0000 | 67 | 187 |

(In a perfect maze the path is unique, so all costs agree; the visited
counts show the search effort. On open weighted grids the costs diverge —
see the batch example below and `examples/RESULTS.md`.)

Validate optimality and heuristic admissibility:

```sh
node dist/cli.js validate --maze division --seed 42 --width 31 --height 21
# optimal cost (Dijkstra): 66.0000
# PASS  astar matches Dijkstra cost — cost 66.0000 vs optimal 66.0000
# ... 14 checks ...
# ALL CHECKS PASSED
```

Batch statistics over many seeds:

```sh
node dist/cli.js batch --maze random --seed-start 1 --count 20 --out batch.csv
# batch: 20 seeds x 8 algorithms on random 31x21
# dijkstra                 solved 12/20  meanCost 50.667  meanVisited 359.4
# astar                    solved 12/20  meanCost 50.667  meanVisited 145.4
# weighted-astar           solved 12/20  meanCost 51.500  meanVisited 119.8
# bidirectional-dijkstra   solved 12/20  meanCost 50.667  meanVisited 221.5
# bidirectional-astar      solved 12/20  meanCost 50.667  meanVisited 197.8
# greedy                   solved 12/20  meanCost 55.833  meanVisited 114.8
# bfs                      solved 12/20  meanCost 50.667  meanVisited 359.4
# dfs                      solved 12/20  meanCost 81.333  meanVisited 201.3
```

Write visualisations (ASCII + SVG + HTML + grid file):

```sh
node dist/cli.js run --maze backtracker --seed 7 --algo astar --connectivity 8 --out-prefix demo
# writes demo.txt, demo.svg, demo.html, demo.grid.txt
```

Benchmark on growing mazes:

```sh
node dist/cli.js bench --sizes 25,51,101,201
```

## Grid file format

```
5 3
S.2#.
.##3.
....G
```

First line (optional): `width height`. Characters: `#` wall, `.` cost 1,
`2`-`9` terrain cost, `S` start, `G` goal. Load with `--grid <file>`.

## Library use

```ts
import { generateGrid, runAlgorithm, validateGrid } from "./dist/index.js";

const grid = generateGrid("division", 31, 21, 42);
const result = runAlgorithm("astar", grid, { connectivity: 8 });
console.log(result.cost, result.visitedCount, result.path.length);
console.log(validateGrid(grid).allOk); // true
```

## Project structure

```
src/
  types.ts            shared types (Coord, SearchOptions, SearchResult)
  grid.ts             weighted grid model
  rng.ts              seeded mulberry32 RNG
  heap.ts             binary-heap priority queue (from scratch)
  heuristics.ts       Manhattan / Euclidean / octile / Chebyshev / zero
  neighbors.ts        move generation, directed edge costs, corner cutting
  pathUtils.ts        path reconstruction + independent path checker
  algorithms/         dijkstra, astar (+weighted), bfs, dfs, greedy,
                      bidirectional (Dijkstra + balanced A*), index
  maze/               recursive division, backtracker, random walls
  io/gridFile.ts      text grid parse/serialize
  render/             ascii, svg, html renderers
  validate.ts         optimality cross-checks + heuristic audit
  benchmark.ts        size-scaling benchmark
  cli.ts              command-line interface
  index.ts            public API
test/                 node:test suites (heap/RNG, algorithms, grid/maze/render)
examples/             run-examples.mjs, RESULTS.md, output/ visualisations
docs/RESEARCH.md      sources and design rationale
```

## Design decisions

- **Directed edge costs.** Entering a cell charges that cell's terrain, so
  `w(a->b) != w(b->a)` on weighted grids. Backward searches therefore
  relax predecessor edges with their true forward cost (`predecessors()`),
  which is the detail most textbook bidirectional implementations on
  undirected graphs never have to face.
- **Heuristic scaling.** Geometric heuristics are multiplied by the grid's
  minimum terrain cost; without it, terrain costs below 1 would make
  Manhattan inadmissible. A test pins this down (uniform 0.5 terrain,
  optimal cost 2 on a 3x3 grid).
- **Mu rule, not first contact.** Bidirectional search updates the best
  complete path on every edge relaxation and stops when
  `topF + topB >= mu`. The balanced-potential A\* variant preserves that
  rule; both are cross-checked against Dijkstra on 100 seeded grids.
- **Room-lattice recursive division.** Walls on even coordinates, gaps at
  room rows/columns. The naive chamber version can seal its own gap with a
  later perpendicular wall (the test-suite caught exactly that); the
  lattice geometry makes disconnection impossible.
- **Determinism.** Fixed neighbour order, sequence-number tie-breaking in
  the heap, and a seeded RNG make every run reproducible bit-for-bit
  (except wall-clock timings).
- **No JPS (yet).** Jump Point Search is optimal only on uniform-cost
  grids; this project's grids are weighted. See docs/RESEARCH.md §6.

## Testing

`npm test` builds the TypeScript and runs 32 `node:test` tests:

- hand-computed optima (open grids, weighted detour, corner cutting,
  sealed goal, start = goal, sub-1 terrain),
- A\*/bidirectional cost equality with Dijkstra on 100 seeded weighted
  grids (both connectivities), weighted-A\* bound checks,
- independent path validation for every algorithm output,
- heuristic admissibility audit (Manhattan correctly flagged inadmissible
  at 8-connectivity),
- generator determinism and solvability, grid-format round-trips and
  error cases, renderer sanity, heap/RNG properties.

## Limitations and future work

- Jump Point Search for uniform-cost grids (see above).
- Anytime/ARA\* and D\* Lite for dynamic replanning are out of scope.
- Paths follow cell centres; no any-angle smoothing (Theta\*) yet.
- The HTML replay is a static snapshot of one search, not an interactive
  editor.
- Benchmark timings are single-machine wall clock; visited counts are the
  portable comparison metric.

## License

MIT — see [LICENSE](LICENSE).
