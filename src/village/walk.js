// Where the Floodlings and residents stroll. Plain functions, so they run under
// Node. Points are their feet, in world units.
import { typeIn } from './homes.js';
import { VILLAGE } from './config.js';
import { jobOf, workerIds } from './logic.js';
import { BRIDGE, WORLD, footprint, itemFor, land } from './grid.js';

export const WALK = {
  speed: 34, // world units a second
  rangeX: 150, // how far from home a stroll goes
  rangeY: 60,
  restMs: [1200, 4500],
  // Along a path: how close one must be to step onto it, and how far from home
  // it may lead. Heights count double, as the field is seen at a slant.
  pathReach: 200,
  pathRangeX: 375,
  pathRangeY: 200,
};

// Who is out walking, and the item each one stays near: their shop if they have
// a job, else their house. A resting Floodling hangs about their own trade.
export function walkers(village, positions) {
  return workerIds(village).map((id) => {
    const floodling = VILLAGE.floodlings.includes(id);
    const near = jobOf(village, id)
      ?? (floodling ? VILLAGE.shops.find(s => s.floodling === id).id : `house_${id.slice(id.lastIndexOf('_') + 1)}`);
    return { id, near };
  }).filter(w => positions[w.near]);
}

// Only so many at once, to keep older phones smooth.
export const STROLLERS = 12; // in town, housed villagers included
export const MEADOW = 8; // in the sanctuary, which opens with City Hall 2

// The unlocked animals with no house, by roster number, newest first: who
// strolls the town, and who is in the sanctuary.
export function strollers(village, rescued, level = 1) {
  const housed = village.residents.housed;
  const indoors = new Set(housed.map(id => typeIn(village, id)));
  const free = Array.from({ length: rescued }, (_, i) => rescued - 1 - i).filter(i => !indoors.has(i));
  const town = free.slice(0, Math.max(0, STROLLERS - housed.length));
  return { town, meadow: level >= 2 ? free.slice(town.length, town.length + MEADOW) : [] };
}

// Just in front of an item.
export function anchorOf(positions, itemId) {
  const f = footprint(positions[itemId], itemFor(itemId).cells);
  return { x: f.x, y: f.bottom + 120 }; // clear of the shop's label
}

// Whether a point is open ground: inside `areas`, and not on anything's
// footprint.
export function walkable(positions, { x, y }, areas = land(1).areas) {
  if (!areas.some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) return false;
  const sum = y / (WORLD.cellH / 2);
  const diff = (x - WORLD.originX) / (WORLD.cellW / 2);
  const i = (sum + diff) / 2;
  const j = (sum - diff) / 2;
  return Object.entries(positions).every(([id, [ci, cj]]) => {
    const n = itemFor(id).cells;
    return i < ci || i > ci + n || j < cj || j > cj + n;
  });
}

export function clearPath(positions, from, to, areas) {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 10) || 1;
  for (let k = 1; k <= steps; k++) {
    const at = { x: from.x + ((to.x - from.x) * k) / steps, y: from.y + ((to.y - from.y) * k) / steps };
    if (!walkable(positions, at, areas)) return false;
  }
  return true;
}

// The open spot closest to the anchor. `index` spreads walkers who share one.
export function startSpot(positions, anchor, index = 0, areas) {
  const side = (index % 2 ? 1 : -1) * Math.ceil(index / 2) * 60;
  const want = { x: anchor.x + side, y: anchor.y };
  for (let r = 0; r <= 600; r += 20) {
    for (let a = 0; a < 16; a++) {
      const turn = (a / 16) * Math.PI * 2 + Math.PI / 2;
      const at = { x: want.x + Math.cos(turn) * r, y: want.y + (Math.sin(turn) * r) / 2 };
      if (walkable(positions, at, areas)) return at;
    }
  }
  return want;
}

// Somewhere near the anchor that can be walked to in a straight line. Stays put
// if nothing turns up.
export function nextSpot(positions, from, anchor, random = Math.random, areas) {
  for (let tries = 0; tries < 12; tries++) {
    const to = { x: anchor.x + (random() * 2 - 1) * WALK.rangeX, y: anchor.y + (random() * 2 - 1) * WALK.rangeY };
    if (Math.hypot(to.x - from.x, to.y - from.y) > 30 && clearPath(positions, from, to, areas)) return to;
  }
  return from;
}

const centre = ([i, j]) => {
  const f = footprint([i, j], 1);
  return { x: f.x, y: f.top + WORLD.cellH / 2 };
};

// The squares of path that can be walked on: not hidden under anything.
function openSquares(positions, paths) {
  const open = new Set(paths);
  for (const [id, [i, j]] of Object.entries(positions)) {
    const n = itemFor(id).cells;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) open.delete(`${i + a},${j + b}`);
  }
  return open;
}

// The points to walk through to get somewhere further along a path near `from`,
// turning only at corners. Null if there's no path to take.
export function pathRoute(positions, paths, from, anchor, random = Math.random, areas) {
  if (!paths?.length) return null;
  // Along a path, the bridge is ground too.
  const ground = [...(areas ?? land(1).areas), BRIDGE];
  // How far down the field, not counting the river, so crossing it doesn't use
  // up the distance from home.
  const inland = (y) => y - Math.min(Math.max(y - BRIDGE.top, 0), BRIDGE.bottom - BRIDGE.top);
  const open = openSquares(positions, paths);
  // Step on at the closest square that can be reached in a straight line.
  const near = [...open]
    .map(key => key.split(',').map(Number))
    .map(cell => ({ cell, far: Math.hypot(centre(cell).x - from.x, (centre(cell).y - from.y) * 2) }))
    .filter(n => n.far <= WALK.pathReach)
    .sort((a, b) => a.far - b.far);
  const entry = near.find(n => clearPath(positions, from, centre(n.cell), ground))?.cell;
  if (!entry) return null;

  // Every square joined to it that's still near home.
  const came = new Map([[entry.join(), null]]);
  const queue = [{ cell: entry, steps: 0 }];
  const goals = [];
  for (let head = 0; head < queue.length; head++) {
    const { cell: [i, j], steps } = queue[head];
    if (steps >= 2) goals.push([i, j]);
    for (const next of [[i + 1, j], [i, j + 1], [i - 1, j], [i, j - 1]]) {
      const key = next.join();
      if (!open.has(key) || came.has(key)) continue;
      const at = centre(next);
      if (Math.abs(at.x - anchor.x) > WALK.pathRangeX || Math.abs(inland(at.y) - inland(anchor.y)) > WALK.pathRangeY) continue;
      came.set(key, [i, j]);
      queue.push({ cell: next, steps: steps + 1 });
    }
  }
  if (!goals.length) return null;

  const cells = [];
  for (let cell = goals[Math.floor(random() * goals.length)]; cell; cell = came.get(cell.join())) cells.unshift(cell);
  const corners = cells.filter((cell, k) => {
    const before = cells[k - 1];
    const after = cells[k + 1];
    return !before || !after || after[0] - cell[0] !== cell[0] - before[0] || after[1] - cell[1] !== cell[1] - before[1];
  });
  return corners.map(centre).filter((at, k) => k || Math.hypot(at.x - from.x, at.y - from.y) > 1);
}

// Where to go next: along a path if there's one to take, else a stroll over the
// grass. An empty list means stay put.
export function nextRoute(positions, paths, from, anchor, random = Math.random, areas) {
  const along = pathRoute(positions, paths, from, anchor, random, areas);
  if (along) return along;
  const to = nextSpot(positions, from, anchor, random, areas);
  return to === from ? [] : [to];
}
