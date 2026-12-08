import { Grid } from "../grid";
import { Rng } from "../rng";

/**
 * Recursive-backtracker ("depth-first carving") perfect maze.
 *
 * The grid is treated as rooms on odd coordinates separated by walls. A
 * randomised depth-first walk carves a passage to an unvisited room two
 * cells away, backtracking when stuck. The result is a *perfect* maze:
 * exactly one path between any two rooms, no loops, no isolated areas.
 * Width and height must be odd so rooms and walls alternate cleanly.
 */
export function recursiveBacktracker(width: number, height: number, seed: number): Grid {
  if (width < 5 || height < 5 || width % 2 === 0 || height % 2 === 0) {
    throw new Error("recursive backtracker needs odd width/height of at least 5");
  }
  const grid = new Grid(width, height, { x: 1, y: 1 }, { x: width - 2, y: height - 2 });
  const rng = new Rng(seed);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x === 1 && y === 1) continue;
      if (x === width - 2 && y === height - 2) continue;
      grid.setWall({ x, y });
    }
  }

  const visited = new Set<string>(["1,1"]);
  const stack = [{ x: 1, y: 1 }];
  const dirs: ReadonlyArray<readonly [number, number]> = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = dirs
      .map(([dx, dy]) => ({ x: cur.x + dx, y: cur.y + dy }))
      .filter(
        (c) =>
          c.x > 0 && c.x < width - 1 && c.y > 0 && c.y < height - 1 &&
          !visited.has(`${c.x},${c.y}`),
      );
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = rng.pick(options);
    grid.setWall({ x: (cur.x + next.x) / 2, y: (cur.y + next.y) / 2 }, false);
    grid.setWall(next, false);
    visited.add(`${next.x},${next.y}`);
    stack.push(next);
  }
  return grid;
}
