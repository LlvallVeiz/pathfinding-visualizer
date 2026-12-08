import { ALL_ALGORITHMS, runAlgorithm } from "./algorithms/index";
import { Grid } from "./grid";
import { BinaryHeap } from "./heap";
import { defaultHeuristic, getHeuristic } from "./heuristics";
import { neighbors, predecessors } from "./neighbors";
import { checkPath } from "./pathUtils";
import { HeuristicName, SearchOptions } from "./types";

const EPS = 1e-9;

/**
 * Exact optimal cost from every cell to the goal, computed with Dijkstra
 * over reversed edges starting at the goal. This is the ground truth the
 * admissibility check compares heuristics against.
 */
export function trueDistancesToGoal(
  grid: Grid,
  options: SearchOptions = {},
): Float64Array {
  const connectivity = options.connectivity ?? 4;
  const allowCornerCutting = options.allowCornerCutting ?? false;
  const n = grid.width * grid.height;
  const dist = new Float64Array(n).fill(Infinity);
  const closed = new Uint8Array(n);
  const heap = new BinaryHeap<{ idx: number; g: number }>((a, b) => a.g - b.g);
  const goalIdx = grid.index(grid.goal.x, grid.goal.y);
  dist[goalIdx] = 0;
  heap.push({ idx: goalIdx, g: 0 });
  while (!heap.isEmpty) {
    const cur = heap.pop() as { idx: number; g: number };
    if (closed[cur.idx] === 1 || cur.g > dist[cur.idx]) continue;
    closed[cur.idx] = 1;
    for (const move of predecessors(grid, grid.coord(cur.idx), connectivity, allowCornerCutting)) {
      const pIdx = grid.index(move.to.x, move.to.y);
      const ng = cur.g + move.cost;
      if (ng < dist[pIdx]) {
        dist[pIdx] = ng;
        heap.push({ idx: pIdx, g: ng });
      }
    }
  }
  return dist;
}

/** Result of an admissibility/consistency audit of one heuristic. */
export interface AdmissibilityReport {
  heuristic: HeuristicName;
  admissible: boolean;
  consistent: boolean;
  /** Largest h(v) - h*(v) over reachable cells; <= 0 when admissible. */
  maxOverestimate: number;
  /** Largest h(u) - (w(u,v) + h(v)) over all edges; <= 0 when consistent. */
  maxConsistencyViolation: number;
}

/**
 * Audit a heuristic against exact distances: admissible means h(v) <= h*(v)
 * for every cell; consistent means h(u) <= w(u,v) + h(v) for every edge.
 * Manhattan on an 8-connected grid, for example, fails admissibility.
 */
export function checkHeuristic(
  grid: Grid,
  heuristicName: HeuristicName,
  options: SearchOptions = {},
): AdmissibilityReport {
  const connectivity = options.connectivity ?? 4;
  const allowCornerCutting = options.allowCornerCutting ?? false;
  const h = getHeuristic(heuristicName);
  const minCost = grid.minCost();
  const truth = trueDistancesToGoal(grid, options);
  let maxOver = -Infinity;
  let maxViolation = -Infinity;
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const c = { x, y };
      if (grid.isWall(c)) continue;
      const idx = grid.index(x, y);
      if (truth[idx] !== Infinity) {
        maxOver = Math.max(maxOver, h(c, grid.goal, minCost) - truth[idx]);
      }
      for (const move of neighbors(grid, c, connectivity, allowCornerCutting)) {
        const violation =
          h(c, grid.goal, minCost) - (move.cost + h(move.to, grid.goal, minCost));
        maxViolation = Math.max(maxViolation, violation);
      }
    }
  }
  return {
    heuristic: heuristicName,
    admissible: maxOver <= EPS,
    consistent: maxViolation <= EPS,
    maxOverestimate: maxOver === -Infinity ? 0 : maxOver,
    maxConsistencyViolation: maxViolation === -Infinity ? 0 : maxViolation,
  };
}

/** One named validation check with its outcome. */
export interface ValidationCheck {
  name: string;
  ok: boolean;
  detail: string;
}

/** Full validation report for one grid. */
export interface ValidationReport {
  optimalCost: number;
  checks: ValidationCheck[];
  allOk: boolean;
}

/**
 * Cross-check every algorithm on one grid:
 * - A*, bidirectional Dijkstra and bidirectional A* must match Dijkstra's
 *   cost exactly (optimality),
 * - weighted A* must respect its w-times-optimal bound,
 * - every returned path must pass the independent path checker,
 * - the default heuristic must be admissible and consistent.
 */
export function validateGrid(grid: Grid, options: SearchOptions = {}): ValidationReport {
  const connectivity = options.connectivity ?? 4;
  const allowCornerCutting = options.allowCornerCutting ?? false;
  const weight = options.weight ?? 1.5;
  const checks: ValidationCheck[] = [];

  const reference = runAlgorithm("dijkstra", grid, options);
  const optimal = reference.cost;

  for (const name of ["astar", "bidirectional-dijkstra", "bidirectional-astar"] as const) {
    const r = runAlgorithm(name, grid, options);
    const sameFound = r.found === reference.found;
    const sameCost =
      !reference.found || Math.abs(r.cost - optimal) <= 1e-9 * Math.max(1, optimal);
    checks.push({
      name: `${name} matches Dijkstra cost`,
      ok: sameFound && sameCost,
      detail: `cost ${fmt(r.cost)} vs optimal ${fmt(optimal)}`,
    });
  }

  const weighted = runAlgorithm("weighted-astar", grid, { ...options, weight });
  const boundOk =
    !reference.found ||
    (weighted.found && weighted.cost <= weight * optimal + 1e-9 * Math.max(1, optimal));
  checks.push({
    name: `weighted-astar within ${weight}x optimal bound`,
    ok: boundOk,
    detail: `cost ${fmt(weighted.cost)} vs bound ${fmt(weight * optimal)}`,
  });

  for (const name of ALL_ALGORITHMS) {
    const r = runAlgorithm(name, grid, options);
    if (!r.found) {
      // Every algorithm here is complete, so reporting "no path" is only
      // acceptable when Dijkstra also finds none.
      checks.push({
        name: `${name} path validity`,
        ok: !reference.found,
        detail: reference.found
          ? "reported no path but Dijkstra found one"
          : "correctly reports no path",
      });
      continue;
    }
    const check = checkPath(grid, r.path, connectivity, allowCornerCutting);
    const costOk = Math.abs(check.cost - r.cost) <= 1e-9 * Math.max(1, r.cost);
    checks.push({
      name: `${name} path validity`,
      ok: check.valid && costOk,
      detail: check.valid
        ? `path of ${r.path.length} cells, recomputed cost ${fmt(check.cost)}`
        : check.problems.join("; "),
    });
  }

  const audit = checkHeuristic(
    grid,
    options.heuristic ?? defaultHeuristic(connectivity),
    options,
  );
  checks.push({
    name: `heuristic ${audit.heuristic} admissible`,
    ok: audit.admissible,
    detail: `max overestimate ${audit.maxOverestimate.toExponential(2)}`,
  });
  checks.push({
    name: `heuristic ${audit.heuristic} consistent`,
    ok: audit.consistent,
    detail: `max consistency violation ${audit.maxConsistencyViolation.toExponential(2)}`,
  });

  return { optimalCost: optimal, checks, allOk: checks.every((c) => c.ok) };
}

function fmt(v: number): string {
  return Number.isFinite(v) ? v.toFixed(4) : "Infinity";
}
