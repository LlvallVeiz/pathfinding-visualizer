import { Grid } from "../grid";
import { SearchResult } from "../types";

/**
 * Render a self-contained HTML page visualising one search.
 *
 * The page embeds all data as JSON and draws on a <canvas>: walls, terrain,
 * the expansion order as a blue gradient, and the final path. A slider (and
 * play button) scrubs through the expansion order so the search can be
 * replayed step by step. No external assets are referenced, so the file
 * works offline straight from disk.
 */
export function renderHtml(grid: Grid, result: SearchResult): string {
  const data = {
    width: grid.width,
    height: grid.height,
    start: grid.start,
    goal: grid.goal,
    walls: [] as number[][],
    costs: [] as number[][],
    visited: result.visited.map((c) => [c.x, c.y]),
    path: result.path.map((c) => [c.x, c.y]),
    algorithm: result.algorithm,
    found: result.found,
    cost: Number.isFinite(result.cost) ? result.cost : null,
    visitedCount: result.visitedCount,
  };
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const c = { x, y };
      if (grid.isWall(c)) data.walls.push([x, y]);
      else if (grid.costAt(c) > 1) data.costs.push([x, y, grid.costAt(c)]);
    }
  }
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  const costText = Number.isFinite(result.cost) ? result.cost.toFixed(3) : "no path";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>pathfinding-visualizer — ${result.algorithm}</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 2rem; background: #10151c; color: #e8eef4; }
  canvas { border: 1px solid #37474f; background: #fafafa; max-width: 100%; }
  .stats { margin: 1rem 0; font-size: 1.05rem; }
  .controls { display: flex; gap: 1rem; align-items: center; margin-top: 1rem; }
  input[type=range] { flex: 1; }
  .legend span { display: inline-block; width: 1em; height: 1em; margin: 0 .3em 0 1em; vertical-align: -0.15em; border: 1px solid #90a4ae; }
</style>
</head>
<body>
<h1>${result.algorithm} on a ${grid.width}x${grid.height} grid</h1>
<p class="stats">Found: ${result.found} &middot; Path cost: ${costText} &middot; Cells expanded: ${result.visitedCount}</p>
<canvas id="view"></canvas>
<div class="controls">
  <button id="play">Play</button>
  <input id="scrub" type="range" min="0" value="0">
  <span id="step"></span>
</div>
<p class="legend">
  <span style="background:#263238"></span>wall
  <span style="background:#ffe0b2"></span>terrain cost &gt; 1
  <span style="background:#42a5f5"></span>expanded
  <span style="background:#ffb300"></span>path
  <span style="background:#2e7d32"></span>start
  <span style="background:#c62828"></span>goal
</p>
<script>
const D = ${json};
const cell = Math.max(6, Math.min(24, Math.floor(720 / Math.max(D.width, D.height))));
const cv = document.getElementById('view');
cv.width = D.width * cell; cv.height = D.height * cell;
const ctx = cv.getContext('2d');
const wallSet = new Set(D.walls.map(p => p[0] + ',' + p[1]));
const costMap = new Map(D.costs.map(p => [p[0] + ',' + p[1], p[2]]));
const scrub = document.getElementById('scrub');
scrub.max = D.visited.length;
const stepLabel = document.getElementById('step');
function draw(upto) {
  ctx.clearRect(0, 0, cv.width, cv.height);
  for (let y = 0; y < D.height; y++) for (let x = 0; x < D.width; x++) {
    const k = x + ',' + y;
    ctx.fillStyle = wallSet.has(k) ? '#263238' : (costMap.has(k) ? '#ffe0b2' : '#fafafa');
    ctx.fillRect(x * cell, y * cell, cell, cell);
  }
  for (let i = 0; i < upto; i++) {
    const p = D.visited[i];
    const t = D.visited.length > 1 ? i / (D.visited.length - 1) : 0;
    ctx.fillStyle = 'rgb(' + Math.round(227 - 161 * t) + ',' + Math.round(242 - 77 * t) + ',' + Math.round(253 - 8 * t) + ')';
    ctx.fillRect(p[0] * cell, p[1] * cell, cell, cell);
  }
  if (upto >= D.visited.length) {
    ctx.fillStyle = '#ffb300';
    for (const p of D.path) ctx.fillRect(p[0] * cell, p[1] * cell, cell, cell);
  }
  ctx.fillStyle = '#2e7d32'; ctx.fillRect(D.start.x * cell, D.start.y * cell, cell, cell);
  ctx.fillStyle = '#c62828'; ctx.fillRect(D.goal.x * cell, D.goal.y * cell, cell, cell);
  stepLabel.textContent = upto + ' / ' + D.visited.length + ' expanded';
}
scrub.addEventListener('input', () => draw(Number(scrub.value)));
let timer = null;
document.getElementById('play').addEventListener('click', (e) => {
  if (timer) { clearInterval(timer); timer = null; e.target.textContent = 'Play'; return; }
  e.target.textContent = 'Pause';
  timer = setInterval(() => {
    let v = Number(scrub.value) + Math.max(1, Math.floor(D.visited.length / 120));
    if (v >= D.visited.length) { v = D.visited.length; clearInterval(timer); timer = null; e.target.textContent = 'Play'; }
    scrub.value = v; draw(v);
  }, 30);
});
scrub.value = D.visited.length;
draw(D.visited.length);
</script>
</body>
</html>
`;
}
