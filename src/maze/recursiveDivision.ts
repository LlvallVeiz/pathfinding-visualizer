import { Grid } from "../grid";
import { Rng } from "../rng";

/**
 * Recursive-division maze: start from an open chamber, bisect it with a
 * wall that has exactly one passage, then recurse on both halves.
 *
 * The implementation works on a room lattice: rooms sit on odd coordinates,
 * wall lines run along even coordinates, and each dividing wall leaves its
 * single gap at a room row/column. That geometry is what guarantees the
 * maze stays connected — a gap placed at an arbitrary cell can be sealed
 * by a later perpendicular wall, but a gap between two rooms cannot,
 * because rooms are never walled and sub-chamber walls never touch the
 * dividing wall's column. A path therefore always exists from start to
 * goal. Width and height must be odd.
 */
export function recursiveDivision(width: number, height: number, seed: number): Grid {
  if (width < 5 || height < 5 || width % 2 === 0 || height % 2 === 0) {
    throw new Error("recursive division needs odd width/height of at least 5");
  }
  const grid = new Grid(width, height, { x: 1, y: 1 }, { x: width - 2, y: height - 2 });
  const rng = new Rng(seed);

  // Border walls plus interior pillars (even, even) start as walls; rooms
  // and the passages between them start open.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      const pillar = x % 2 === 0 && y % 2 === 0;
      if (border || pillar) {
        if (!(x === 1 && y === 1) && !(x === width - 2 && y === height - 2)) {
          grid.setWall({ x, y });
        }
      }
    }
  }

  const roomsX = (width - 1) / 2;
  const roomsY = (height - 1) / 2;
  divide(grid, rng, 0, 0, roomsX - 1, roomsY - 1);
  return grid;
}

/** Recursively bisect the room chamber (rx0,ry0)..(rx1,ry1) inclusive. */
function divide(
  grid: Grid,
  rng: Rng,
  rx0: number,
  ry0: number,
  rx1: number,
  ry1: number,
): void {
  const w = rx1 - rx0 + 1;
  const h = ry1 - ry0 + 1;
  if (w < 2 && h < 2) return;

  // Split across the longer side; break ties randomly. A chamber one room
  // wide can only be split horizontally and vice versa.
  const vertical = w < 2 ? false : h < 2 ? true : w > h ? true : h > w ? false : rng.chance(0.5);

  if (vertical) {
    const splitRoom = rng.range(rx0, rx1 - 1); // wall between splitRoom and splitRoom+1
    const wx = 2 * splitRoom + 2;
    const gapRoom = rng.range(ry0, ry1);
    for (let ry = ry0; ry <= ry1; ry++) {
      if (ry !== gapRoom) grid.setWall({ x: wx, y: 2 * ry + 1 });
    }
    divide(grid, rng, rx0, ry0, splitRoom, ry1);
    divide(grid, rng, splitRoom + 1, ry0, rx1, ry1);
  } else {
    const splitRoom = rng.range(ry0, ry1 - 1);
    const wy = 2 * splitRoom + 2;
    const gapRoom = rng.range(rx0, rx1);
    for (let rx = rx0; rx <= rx1; rx++) {
      if (rx !== gapRoom) grid.setWall({ x: 2 * rx + 1, y: wy });
    }
    divide(grid, rng, rx0, ry0, rx1, splitRoom);
    divide(grid, rng, rx0, splitRoom + 1, rx1, ry1);
  }
}
