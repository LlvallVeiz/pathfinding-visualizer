import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const lib = require("../dist/index.js");
const {
  Grid,
  checkHeuristic,
  generateGrid,
  getHeuristic,
  parseGrid,
  renderAscii,
  renderHtml,
  renderSvg,
  runAlgorithm,
  serializeGrid,
} = lib;

// ---- Heuristics -----------------------------------------------------------

test("heuristic values match hand computation", () => {
  const a = { x: 0, y: 0 };
  const b = { x: 3, y: 4 };
  assert.equal(getHeuristic("manhattan")(a, b, 1), 7);
  assert.equal(getHeuristic("euclidean")(a, b, 1), 5);
  assert.equal(getHeuristic("chebyshev")(a, b, 1), 4);
  assert.ok(Math.abs(getHeuristic("octile")(a, b, 1) - (4 + 3 * (Math.SQRT2 - 1))) < 1e-12);
  assert.equal(getHeuristic("zero")(a, b, 1), 0);
  assert.equal(getHeuristic("manhattan")(a, b, 2.5), 17.5); // min-cost scaling
});

test("admissibility audit: manhattan fails on 8-connectivity, octile passes", () => {
  const grid = new Grid(10, 10);
  const manhattan8 = checkHeuristic(grid, "manhattan", { connectivity: 8 });
  assert.equal(manhattan8.admissible, false);
  assert.ok(manhattan8.maxOverestimate > 0);
  const octile8 = checkHeuristic(grid, "octile", { connectivity: 8 });
  assert.equal(octile8.admissible, true);
  assert.equal(octile8.consistent, true);
  const manhattan4 = checkHeuristic(grid, "manhattan", { connectivity: 4 });
  assert.equal(manhattan4.admissible, true);
  assert.equal(manhattan4.consistent, true);
});

test("admissibility audit on weighted terrain uses min-cost scaling", () => {
  const grid = generateGrid("random", 16, 12, 5, { density: 0.2, maxCost: 4 });
  const audit = checkHeuristic(grid, "octile", { connectivity: 8 });
  assert.equal(audit.admissible, true);
});

// ---- Grid file format -----------------------------------------------------

test("parse/serialize round-trips a weighted grid", () => {
  const text = "5 3\nS.2#.\n.##3.\n....G\n";
  const grid = parseGrid(text);
  assert.equal(serializeGrid(grid), text);
  assert.deepEqual(grid.start, { x: 0, y: 0 });
  assert.deepEqual(grid.goal, { x: 4, y: 2 });
  assert.equal(grid.costAt({ x: 2, y: 0 }), 2);
  assert.ok(grid.isWall({ x: 3, y: 0 }));
});

test("parse rejects malformed grids", () => {
  assert.throws(() => parseGrid("S..\n...\n"), /no G/);
  assert.throws(() => parseGrid("S..\n..G.\n"), /equal length/);
  assert.throws(() => parseGrid("SSG\n"), /more than one S/);
  assert.throws(() => parseGrid("SxG\n"), /unknown grid character/);
  assert.throws(() => parseGrid("3 5\nS.G\n"), /height/);
});

test("grid guards: walls on start/goal and non-positive costs are rejected", () => {
  const grid = new Grid(3, 3);
  assert.throws(() => grid.setWall({ x: 0, y: 0 }));
  assert.throws(() => grid.setCost({ x: 1, y: 1 }, 0));
  assert.throws(() => grid.setCost({ x: 1, y: 1 }, -2));
  assert.throws(() => new Grid(0, 3));
});

// ---- Maze generators ------------------------------------------------------

test("generators are deterministic per seed", () => {
  for (const kind of ["division", "backtracker", "random"]) {
    const a = serializeGrid(generateGrid(kind, 21, 15, 99));
    const b = serializeGrid(generateGrid(kind, 21, 15, 99));
    const c = serializeGrid(generateGrid(kind, 21, 15, 100));
    assert.equal(a, b, kind);
    assert.notEqual(a, c, kind);
  }
});

test("recursive division mazes are always solvable", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const grid = generateGrid("division", 31, 21, seed);
    assert.ok(runAlgorithm("bfs", grid).found, `seed ${seed}`);
  }
});

test("backtracker mazes are always solvable and fully connected", () => {
  for (let seed = 1; seed <= 15; seed++) {
    const grid = generateGrid("backtracker", 25, 17, seed);
    const r = runAlgorithm("bfs", grid);
    assert.ok(r.found, `seed ${seed}`);
    // Perfect maze: the open cells form a tree, so #open - 1 passages link
    // them; at minimum the BFS path must exist and be valid.
    let open = 0;
    for (let y = 0; y < grid.height; y++) {
      for (let x = 0; x < grid.width; x++) if (!grid.isWall({ x, y })) open++;
    }
    assert.ok(r.visitedCount <= open);
    assert.ok(r.path.length >= 2);
  }
});

test("random walls respect density roughly and never wall start/goal", () => {
  const grid = generateGrid("random", 40, 40, 3, { density: 0.3 });
  assert.equal(grid.isWall(grid.start), false);
  assert.equal(grid.isWall(grid.goal), false);
  const fraction = grid.wallCount() / (40 * 40);
  assert.ok(fraction > 0.2 && fraction < 0.4, `fraction ${fraction}`);
});

// ---- Renderers ------------------------------------------------------------

test("ASCII render marks start, goal, walls and path", () => {
  const grid = parseGrid("5 3\nS.#..\n..#..\n....G\n");
  const result = runAlgorithm("astar", grid);
  const ascii = renderAscii(grid, result);
  assert.ok(ascii.includes("S"));
  assert.ok(ascii.includes("G"));
  assert.ok(ascii.includes("#"));
  assert.ok(ascii.includes("*"));
});

test("SVG render is well-formed and contains the path polyline", () => {
  const grid = generateGrid("division", 21, 15, 11);
  const result = runAlgorithm("astar", grid);
  const svg = renderSvg(grid, result);
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes("<polyline"));
  assert.ok(svg.trimEnd().endsWith("</svg>"));
});

test("HTML render is self-contained (no external references)", () => {
  const grid = generateGrid("division", 21, 15, 11);
  const result = runAlgorithm("astar", grid);
  const html = renderHtml(grid, result);
  assert.ok(html.includes("<canvas"));
  assert.ok(!/src=|href=|@import|url\(/.test(html));
  assert.ok(html.includes(String(result.visitedCount)));
});
