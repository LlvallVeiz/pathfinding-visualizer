import { Grid } from "../grid";
import { Coord, SearchResult } from "../types";

/**
 * Render a grid (and optionally a search result) as ASCII art.
 *
 * Legend: `S` start, `G` goal, `#` wall, `*` path cell, `:` expanded
 * (visited) cell that is not on the path, digits `2`-`9` terrain cost,
 * `.` open cell with cost 1.
 */
export function renderAscii(grid: Grid, result?: SearchResult): string {
  const pathSet = new Set<string>();
  const visitedSet = new Set<string>();
  if (result) {
    for (const c of result.path) pathSet.add(key(c));
    for (const c of result.visited) visitedSet.add(key(c));
  }
  const lines: string[] = [];
  for (let y = 0; y < grid.height; y++) {
    let row = "";
    for (let x = 0; x < grid.width; x++) {
      const c = { x, y };
      if (x === grid.start.x && y === grid.start.y) row += "S";
      else if (x === grid.goal.x && y === grid.goal.y) row += "G";
      else if (grid.isWall(c)) row += "#";
      else if (pathSet.has(key(c))) row += "*";
      else if (visitedSet.has(key(c))) row += ":";
      else {
        const cost = grid.costAt(c);
        row += cost === 1 ? "." : String(Math.min(9, Math.round(cost)));
      }
    }
    lines.push(row);
  }
  return lines.join("\n");
}

function key(c: Coord): string {
  return `${c.x},${c.y}`;
}
