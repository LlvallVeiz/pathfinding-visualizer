import { Grid } from "../grid";
import { Coord, SearchResult } from "../types";

/**
 * Render a grid and search result as a standalone SVG image.
 *
 * Walls are dark, expanded cells are shaded by expansion order (early =
 * pale blue, late = deeper blue), the path is drawn as an orange polyline
 * through cell centres, start is green and goal is red. Terrain cost > 1
 * cells get a light amber tint under any search shading.
 */
export function renderSvg(grid: Grid, result?: SearchResult, cellSize = 18): string {
  const w = grid.width * cellSize;
  const h = grid.height * cellSize;
  const order = new Map<string, number>();
  const pathSet = new Set<string>();
  if (result) {
    result.visited.forEach((c, i) => order.set(key(c), i));
    for (const c of result.path) pathSet.add(key(c));
  }
  const maxOrder = Math.max(1, (result?.visited.length ?? 1) - 1);

  const rects: string[] = [];
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const c = { x, y };
      let fill: string;
      if (grid.isWall(c)) fill = "#263238";
      else if (x === grid.start.x && y === grid.start.y) fill = "#2e7d32";
      else if (x === grid.goal.x && y === grid.goal.y) fill = "#c62828";
      else if (pathSet.has(key(c))) fill = "#ffb300";
      else if (order.has(key(c))) {
        const t = (order.get(key(c)) as number) / maxOrder;
        fill = lerpColor([227, 242, 253], [66, 165, 245], t);
      } else if (grid.costAt(c) > 1) fill = "#ffe0b2";
      else fill = "#fafafa";
      rects.push(
        `<rect x="${x * cellSize}" y="${y * cellSize}" width="${cellSize}" height="${cellSize}" fill="${fill}" stroke="#cfd8dc" stroke-width="0.5"/>`,
      );
    }
  }

  let polyline = "";
  if (result && result.path.length > 1) {
    const points = result.path
      .map((c) => `${c.x * cellSize + cellSize / 2},${c.y * cellSize + cellSize / 2}`)
      .join(" ");
    polyline =
      `<polyline points="${points}" fill="none" stroke="#e65100" stroke-width="${Math.max(2, cellSize / 5)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }

  const title = result
    ? `${result.algorithm}: cost ${formatCost(result.cost)}, visited ${result.visitedCount}`
    : "grid";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">`,
    `<title>${escapeXml(title)}</title>`,
    ...rects,
    polyline,
    "</svg>",
    "",
  ].join("\n");
}

function key(c: Coord): string {
  return `${c.x},${c.y}`;
}

function lerpColor(a: number[], b: number[], t: number): string {
  const ch = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${ch[0]},${ch[1]},${ch[2]})`;
}

function formatCost(cost: number): string {
  return Number.isFinite(cost) ? cost.toFixed(3) : "no path";
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
