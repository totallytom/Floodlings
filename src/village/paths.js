// The paths a player lays: one grid square each, saved as "i,j" strings. Plain
// functions, so they run under Node.
import { canPave, inField, itemFor } from './grid.js';
import { cityLevel, limits, roadLevel } from './logic.js';

export const pathKey = ([i, j]) => `${i},${j}`;
export const pathCell = (key) => key.split(',').map(Number);

// The tiles a path can be laid with. Moonstone and earth are free; the others
// come with their road upgrade. `art` is the picture's prefix in ART.
export const TILES = [
  { id: 'moon', art: 'path', road: 1, name: 'village.paths.tile.moon' },
  { id: 'earth', art: 'earth', road: 1, name: 'village.paths.tile.earth' },
  { id: 'cobble', art: 'path2', road: 2, name: 'village.roads.2' },
  { id: 'brick', art: 'path3', road: 3, name: 'village.roads.3' },
];

// The tile of the best road bought. Squares laid with it store no tile of their
// own, so the next upgrade carries them along.
export const newestTile = (village) => ['moon', 'cobble', 'brick'][roadLevel(village) - 1] ?? 'moon';

export const ownsTile = (village, id) => TILES.some(t => t.id === id && roadLevel(village) >= t.road);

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
// laying stops at City Hall's limit. Laying over a path changes its tile; no
// tile means the newest one. Returns the same village if nothing changed.
export function drawPaths(village, cells, erase = false, tile = null) {
  const paths = new Set(village.paths);
  const pathStyles = { ...village.pathStyles };
  const own = tile && tile !== newestTile(village) && ownsTile(village, tile) ? tile : null;
  let changed = false;
  const { pathMax } = limits(village);
  const level = cityLevel(village);
  for (const cell of cells) {
    const key = pathKey(cell);
    if (erase) {
      if (paths.delete(key)) { delete pathStyles[key]; changed = true; }
      continue;
    }
    if (!paths.has(key)) {
      if (paths.size >= pathMax || !canPave(cell, level)) continue;
      paths.add(key);
      changed = true;
    }
    if ((pathStyles[key] ?? null) !== own) {
      if (own) pathStyles[key] = own;
      else delete pathStyles[key];
      changed = true;
    }
  }
  return changed ? { ...village, paths: [...paths], pathStyles } : village;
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
