import { Grid } from "../grid";
import { BinaryHeap } from "../heap";
import { neighbors } from "../neighbors";
import { reconstructPath } from "../pathUtils";
import { SearchOptions, SearchResult } from "../types";

interface Entry {
  idx: number;
  g: number;
  seq: number;
}

/**
 * Dijkstra's algorithm (1959): optimal shortest path on graphs with
 * non-negative edge weights.
 *
 * The frontier is ordered purely by g, the cost from the start. The first
 * time a cell is extracted from the heap its distance is final, so the
 * search stops as soon as the goal is extracted. Stale heap entries (pushed
 * before a cheaper route to the same cell was found) are skipped on pop
 * ("lazy deletion") instead of being updated in place.
 */
export function dijkstra(grid: Grid, options: SearchOptions = {}): SearchResult {
  const connectivity = options.connectivity ?? 4;
  const allowCornerCutting = options.allowCornerCutting ?? false;
  const n = grid.width * grid.height;
  const dist = new Float64Array(n).fill(Infinity);
  const parent = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const heap = new BinaryHeap<Entry>((a, b) => a.g - b.g || a.seq - b.seq);
  const startIdx = grid.index(grid.start.x, grid.start.y);
  const goalIdx = grid.index(grid.goal.x, grid.goal.y);
  let seq = 0;
  let pushes = 0;
  const visited = [];

  dist[startIdx] = 0;
  heap.push({ idx: startIdx, g: 0, seq: seq++ });
  pushes++;

  while (!heap.isEmpty) {
    const cur = heap.pop() as Entry;
    if (closed[cur.idx] === 1) continue;
    if (cur.g > dist[cur.idx]) continue; // stale entry
    closed[cur.idx] = 1;
    visited.push(grid.coord(cur.idx));
    if (cur.idx === goalIdx) break;
    const curCoord = grid.coord(cur.idx);
    for (const move of neighbors(grid, curCoord, connectivity, allowCornerCutting)) {
      const nIdx = grid.index(move.to.x, move.to.y);
      if (closed[nIdx] === 1) continue;
      const ng = cur.g + move.cost;
      if (ng < dist[nIdx]) {
        dist[nIdx] = ng;
        parent[nIdx] = cur.idx;
        heap.push({ idx: nIdx, g: ng, seq: seq++ });
        pushes++;
      }
    }
  }

  const found = dist[goalIdx] !== Infinity;
  return {
    algorithm: "dijkstra",
    found,
    path: found ? reconstructPath(grid, parent, goalIdx) : [],
    cost: dist[goalIdx],
    visited,
    visitedCount: visited.length,
    frontierPushes: pushes,
  };
}
