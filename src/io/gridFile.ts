import { Grid } from "../grid";

/**
 * Text grid format:
 *
 *   5 4            <- optional first line: width height
 *   S..#.
 *   .##2.
 *   .3..G
 *   .....
 *
 * Characters: `#` wall, `.` terrain cost 1, `2`-`9` terrain cost of that
 * digit, `S` start (cost 1), `G` goal (cost 1). Exactly one S and one G
 * are required; all rows must have equal length.
 */

/** Parse a grid from text in the format described above. */
export function parseGrid(text: string): Grid {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);
  if (lines.length === 0) throw new Error("empty grid text");

  let rows = lines;
  const header = lines[0].trim().split(/\s+/);
  if (header.length === 2 && header.every((h) => /^\d+$/.test(h))) {
    rows = lines.slice(1);
    const w = Number(header[0]);
    const h = Number(header[1]);
    if (rows.length !== h) {
      throw new Error(`header says height ${h} but found ${rows.length} rows`);
    }
    if (rows.some((r) => r.length !== w)) {
      throw new Error(`header says width ${w} but a row has a different length`);
    }
  }
  const height = rows.length;
  const width = rows[0].length;
  if (rows.some((r) => r.length !== width)) {
    throw new Error("all grid rows must have equal length");
  }

  let start: { x: number; y: number } | null = null;
  let goal: { x: number; y: number } | null = null;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = rows[y][x];
      if (ch === "S") {
        if (start) throw new Error("grid has more than one S");
        start = { x, y };
      } else if (ch === "G") {
        if (goal) throw new Error("grid has more than one G");
        goal = { x, y };
      }
    }
  }
  if (!start) throw new Error("grid has no S (start)");
  if (!goal) throw new Error("grid has no G (goal)");

  const grid = new Grid(width, height, start, goal);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ch = rows[y][x];
      const c = { x, y };
      if (ch === "#") grid.setWall(c);
      else if (ch === "." || ch === "S" || ch === "G") grid.setCost(c, 1);
      else if (ch >= "2" && ch <= "9") grid.setCost(c, Number(ch));
      else throw new Error(`unknown grid character '${ch}' at (${x},${y})`);
    }
  }
  return grid;
}

/**
 * Serialise a grid to the text format. Terrain costs above 9 or fractional
 * costs cannot be represented and raise an error instead of being silently
 * rounded.
 */
export function serializeGrid(grid: Grid): string {
  const lines: string[] = [`${grid.width} ${grid.height}`];
  for (let y = 0; y < grid.height; y++) {
    let row = "";
    for (let x = 0; x < grid.width; x++) {
      const c = { x, y };
      if (x === grid.start.x && y === grid.start.y) row += "S";
      else if (x === grid.goal.x && y === grid.goal.y) row += "G";
      else if (grid.isWall(c)) row += "#";
      else {
        const cost = grid.costAt(c);
        if (cost === 1) row += ".";
        else if (Number.isInteger(cost) && cost >= 2 && cost <= 9) row += String(cost);
        else throw new Error(`terrain cost ${cost} at (${x},${y}) cannot be serialised`);
      }
    }
    lines.push(row);
  }
  return lines.join("\n") + "\n";
}
