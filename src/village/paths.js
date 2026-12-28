// The paths a player lays: one grid square each, saved as "i,j" strings. Plain
// functions, so they run under Node.
import { canPave, inField, itemFor } from './grid.js';
import { cityLevel, limits } from './logic.js';

export const pathKey = ([i, j]) => `${i},${j}`;
export const pathCell = (key) => key.split(',').map(Number);

// Which neighbours a square joins, as bits: 1 up-left, 2 up-right,
// 4 down-right, 8 down-left. It picks the square's picture.
export function pathMask(paths, [i, j]) {
  return [[i - 1, j], [i, j - 1], [i + 1, j], [i, j + 1]]
    .reduce((mask, cell, k) => mask + (paths.has(pathKey(cell)) ? 1 << k : 0), 0);
}

// The squares from one cell to another, each sharing an edge with the next, so a
// quick drag leaves no gaps. Includes both ends.
export function between([i, j], [toI, toJ]) {
  const out = [[i, j]];
  while (i !== toI || j !== toJ) {
    if (Math.abs(toI - i) >= Math.abs(toJ - j)) i += Math.sign(toI - i);
    else j += Math.sign(toJ - j);
    out.push([i, j]);
  }
  return out;
}

// Lays or erases one stroke of squares. Squares off the land are skipped, and
// laying stops at City Hall's limit. Returns the same village if nothing changed.
export function drawPaths(village, cells, erase = false) {
  const paths = new Set(village.paths);
  const before = paths.size;
  const { pathMax } = limits(village);
  const level = cityLevel(village);
  for (const cell of cells) {
    if (erase) paths.delete(pathKey(cell));
    else if (paths.size < pathMax && canPave(cell, level)) paths.add(pathKey(cell));
  }
  return paths.size === before ? village : { ...village, paths: [...paths] };
}

// The shortest way between two squares that goes round every footprint, or null.
function route(from, to, blocked, level) {
  const start = pathKey(from);
  const goal = pathKey(to);
  const came = new Map([[start, null]]);
  const queue = [from];
  for (let head = 0; head < queue.length && head < 5000; head++) {
    const [i, j] = queue[head];
    const here = pathKey([i, j]);
    if (here === goal) {
      const out = [];
      for (let k = goal; k; k = came.get(k)) out.push(k);
      return out.reverse();
    }
    for (const next of [[i + 1, j], [i, j + 1], [i - 1, j], [i, j - 1]]) {
      const key = pathKey(next);
      if (came.has(key) || blocked.has(key) || !inField(next, 1, level)) continue;
      came.set(key, here);
      queue.push(next);
    }
  }
  return null;
}

// A new village's first street: City Hall to the Library to the Store, going
// round everything standing in `positions`.
export function starterPath(positions, level = 1) {
  const blocked = new Set();
  for (const [id, [i, j]] of Object.entries(positions)) {
    const n = itemFor(id).cells;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) blocked.add(pathKey([i + a, j + b]));
  }
  // The square just in front of a building's door.
  const door = (id) => {
    const [i, j] = positions[id];
    const n = itemFor(id).cells;
    return [i + n, j + n];
  };
  const stops = ['city_hall', 'library', 'store'].filter(id => positions[id]);
  const out = new Set();
  for (let k = 1; k < stops.length; k++) {
    for (const key of route(door(stops[k - 1]), door(stops[k]), blocked, level) ?? []) out.add(key);
  }
  return [...out];
}
