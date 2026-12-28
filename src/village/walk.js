// Where the Floodlings and residents stroll. Plain functions, so they run under
// Node. Points are their feet, in world units.
import { VILLAGE } from './config.js';
import { jobOf, workerIds } from './logic.js';
import { WORLD, footprint, itemFor } from './grid.js';

export const WALK = {
  speed: 34, // world units a second
  rangeX: 150, // how far from home a stroll goes
  rangeY: 60,
  restMs: [1200, 4500],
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

// Just in front of an item.
export function anchorOf(positions, itemId) {
  const f = footprint(positions[itemId], itemFor(itemId).cells);
  return { x: f.x, y: f.bottom + 120 }; // clear of the shop's label
}

// Whether a point is open ground: on land, and not on anything's footprint.
export function walkable(positions, { x, y }) {
  if (x < WORLD.left || x > WORLD.right || y < WORLD.top || y > WORLD.riverTop) return false;
  const sum = y / (WORLD.cellH / 2);
  const diff = (x - WORLD.width / 2) / (WORLD.cellW / 2);
  const i = (sum + diff) / 2;
  const j = (sum - diff) / 2;
  return Object.entries(positions).every(([id, [ci, cj]]) => {
    const n = itemFor(id).cells;
    return i < ci || i > ci + n || j < cj || j > cj + n;
  });
}

export function clearPath(positions, from, to) {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 10) || 1;
  for (let k = 1; k <= steps; k++) {
    const at = { x: from.x + ((to.x - from.x) * k) / steps, y: from.y + ((to.y - from.y) * k) / steps };
    if (!walkable(positions, at)) return false;
  }
  return true;
}

// The open spot closest to the anchor. `index` spreads walkers who share one.
export function startSpot(positions, anchor, index = 0) {
  const side = (index % 2 ? 1 : -1) * Math.ceil(index / 2) * 60;
  const want = { x: anchor.x + side, y: anchor.y };
  for (let r = 0; r <= 600; r += 20) {
    for (let a = 0; a < 16; a++) {
      const turn = (a / 16) * Math.PI * 2 + Math.PI / 2;
      const at = { x: want.x + Math.cos(turn) * r, y: want.y + (Math.sin(turn) * r) / 2 };
      if (walkable(positions, at)) return at;
    }
  }
  return want;
}

// Somewhere near the anchor that can be walked to in a straight line. Stays put
// if nothing turns up.
export function nextSpot(positions, from, anchor, random = Math.random) {
  for (let tries = 0; tries < 12; tries++) {
    const to = { x: anchor.x + (random() * 2 - 1) * WALK.rangeX, y: anchor.y + (random() * 2 - 1) * WALK.rangeY };
    if (Math.hypot(to.x - from.x, to.y - from.y) > 30 && clearPath(positions, from, to)) return to;
  }
  return from;
}
