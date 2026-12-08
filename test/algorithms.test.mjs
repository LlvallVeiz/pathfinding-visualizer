import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const lib = require("../dist/index.js");
const {
  Grid,
  ALL_ALGORITHMS,
  checkPath,
  generateGrid,
  parseGrid,
  runAlgorithm,
} = lib;

const EPS = 1e-9;

function assertPathValid(grid, result, options = {}) {
  if (!result.found) return;
  const check = checkPath(
    grid,
    result.path,
    options.connectivity ?? 4,
    options.allowCornerCutting ?? false,
  );
  assert.ok(check.valid, `${result.algorithm}: ${check.problems.join("; ")}`);
  assert.ok(
    Math.abs(check.cost - result.cost) <= 1e-9 * Math.max(1, result.cost),
    `${result.algorithm}: reported ${result.cost}, recomputed ${check.cost}`,
  );
}

// ---- Hand-computed cases -------------------------------------------------

test("open 3x3, 4-connectivity: cost 4 (hand-computed)", () => {
  const grid = new Grid(3, 3);
  for (const name of ["dijkstra", "astar", "bfs", "bidirectional-dijkstra", "bidirectional-astar"]) {
    const r = runAlgorithm(name, grid);
    assert.ok(r.found, name);
    assert.equal(r.cost, 4, name);
    assert.equal(r.path.length, 5, name);
    assertPathValid(grid, r);
  }
});

test("open 3x3, 8-connectivity: cost 2*sqrt(2) (hand-computed)", () => {
  const grid = new Grid(3, 3);
  const opts = { connectivity: 8 };
  for (const name of ["dijkstra", "astar", "bidirectional-dijkstra", "bidirectional-astar"]) {
    const r = runAlgorithm(name, grid, opts);
    assert.ok(Math.abs(r.cost - 2 * Math.SQRT2) < EPS, `${name}: ${r.cost}`);
    assertPathValid(grid, r, opts);
  }
});

test("weighted detour: optimal 5 around cost-9 cells; BFS takes 19 (hand-computed)", () => {
  // S 9 9 G     direct top row: 9 + 9 + 1 = 19 (3 steps)
  // . . . .     detour below:   1 + 1 + 1 + 1 + 1 = 5 (5 steps)
  // . . . .
  const grid = parseGrid("4 3\nS99G\n....\n....\n");
  for (const name of ["dijkstra", "astar", "bidirectional-dijkstra", "bidirectional-astar"]) {
    const r = runAlgorithm(name, grid);
    assert.equal(r.cost, 5, name);
    assertPathValid(grid, r);
  }
  const bfsResult = runAlgorithm("bfs", grid);
  assert.equal(bfsResult.cost, 19); // fewest steps, not cheapest
  assertPathValid(grid, bfsResult);
});

test("corner cutting: diagonal between two walls is forbidden by default", () => {
  const grid = parseGrid("2 2\nS#\n#G\n");
  const blocked = runAlgorithm("astar", grid, { connectivity: 8 });
  assert.equal(blocked.found, false);
  const allowed = runAlgorithm("astar", grid, { connectivity: 8, allowCornerCutting: true });
  assert.ok(allowed.found);
  assert.ok(Math.abs(allowed.cost - Math.SQRT2) < EPS);
});

test("sealed goal: every algorithm reports no path", () => {
  const grid = parseGrid("5 3\nS.#.G\n..#..\n..#..\n");
  for (const name of ALL_ALGORITHMS) {
    const r = runAlgorithm(name, grid);
    assert.equal(r.found, false, name);
    assert.equal(r.cost, Infinity, name);
    assert.deepEqual(r.path, [], name);
  }
});

test("start equals goal: zero-cost single-cell path", () => {
  const grid = new Grid(4, 4, { x: 1, y: 1 }, { x: 1, y: 1 });
  for (const name of ALL_ALGORITHMS) {
    const r = runAlgorithm(name, grid);
    assert.ok(r.found, name);
    assert.equal(r.cost, 0, name);
    assert.equal(r.path.length, 1, name);
  }
});

test("terrain below 1: heuristic scaling keeps A* optimal (hand-computed)", () => {
  const grid = new Grid(3, 3);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) grid.setCost({ x, y }, 0.5);
  const r = runAlgorithm("astar", grid);
  assert.equal(r.cost, 2); // 4 steps x 0.5
  assert.equal(runAlgorithm("dijkstra", grid).cost, 2);
});

test("single corridor: unique path cost equals corridor length", () => {
  const grid = parseGrid("7 3\n#######\nS.....G\n#######\n");
  const r = runAlgorithm("astar", grid);
  assert.equal(r.cost, 6);
  assert.equal(r.path.length, 7);
});

// ---- Cross-algorithm optimality on many seeded grids --------------------

test("A* and bidirectional costs equal Dijkstra on 60 random weighted grids", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const grid = generateGrid("random", 20, 15, seed, { density: 0.25, maxCost: 4 });
    const reference = runAlgorithm("dijkstra", grid);
    for (const name of ["astar", "bidirectional-dijkstra", "bidirectional-astar"]) {
      const r = runAlgorithm(name, grid);
      assert.equal(r.found, reference.found, `${name} seed ${seed}`);
      if (reference.found) {
        assert.ok(
          Math.abs(r.cost - reference.cost) < 1e-9 * Math.max(1, reference.cost),
          `${name} seed ${seed}: ${r.cost} vs ${reference.cost}`,
        );
      }
    }
    for (const name of ALL_ALGORITHMS) assertPathValid(grid, runAlgorithm(name, grid));
  }
});

test("optimality holds with 8-connectivity on 40 random weighted grids", () => {
  const opts = { connectivity: 8 };
  for (let seed = 101; seed <= 140; seed++) {
    const grid = generateGrid("random", 18, 14, seed, { density: 0.22, maxCost: 3 });
    const reference = runAlgorithm("dijkstra", grid, opts);
    for (const name of ["astar", "bidirectional-dijkstra", "bidirectional-astar"]) {
      const r = runAlgorithm(name, grid, opts);
      assert.equal(r.found, reference.found, `${name} seed ${seed}`);
      if (reference.found) {
        assert.ok(Math.abs(r.cost - reference.cost) < 1e-9 * Math.max(1, reference.cost),
          `${name} seed ${seed}: ${r.cost} vs ${reference.cost}`);
      }
    }
    for (const name of ALL_ALGORITHMS) assertPathValid(grid, runAlgorithm(name, grid, opts), opts);
  }
});

test("weighted A* respects the w-times-optimal bound", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const grid = generateGrid("random", 22, 16, seed, { density: 0.25, maxCost: 5 });
    const reference = runAlgorithm("dijkstra", grid);
    const weighted = runAlgorithm("weighted-astar", grid, { weight: 2 });
    assert.equal(weighted.found, reference.found, `seed ${seed}`);
    if (reference.found) {
      assert.ok(weighted.cost <= 2 * reference.cost + EPS, `seed ${seed}`);
      assert.ok(weighted.cost >= reference.cost - EPS, `seed ${seed}`);
    }
  }
});

test("A* with zero heuristic expands exactly like Dijkstra", () => {
  const grid = generateGrid("division", 31, 21, 42);
  const d = runAlgorithm("dijkstra", grid);
  const a = runAlgorithm("astar", grid, { heuristic: "zero" });
  assert.equal(a.cost, d.cost);
  assert.equal(a.visitedCount, d.visitedCount);
});

test("A* expands no more cells than Dijkstra with an admissible heuristic", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const grid = generateGrid("division", 31, 21, seed);
    const d = runAlgorithm("dijkstra", grid);
    const a = runAlgorithm("astar", grid);
    assert.equal(a.cost, d.cost, `seed ${seed}`);
    assert.ok(a.visitedCount <= d.visitedCount, `seed ${seed}`);
  }
});

test("greedy and DFS return valid (not necessarily optimal) paths on mazes", () => {
  for (let seed = 1; seed <= 15; seed++) {
    const grid = generateGrid("backtracker", 21, 15, seed);
    const optimal = runAlgorithm("dijkstra", grid).cost;
    for (const name of ["greedy", "dfs"]) {
      const r = runAlgorithm(name, grid);
      assert.ok(r.found, `${name} seed ${seed}`);
      assert.ok(r.cost >= optimal - EPS, `${name} seed ${seed}`);
      assertPathValid(grid, r);
    }
  }
});

test("validateGrid passes on generated mazes (both connectivities)", () => {
  for (const connectivity of [4, 8]) {
    const grid = generateGrid("division", 31, 21, 7);
    const report = lib.validateGrid(grid, { connectivity });
    assert.ok(report.allOk, JSON.stringify(report.checks.filter((c) => !c.ok)));
  }
});
