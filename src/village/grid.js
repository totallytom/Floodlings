// The village field: a diamond grid matching the angle of the building art, and
// where each thing stands on it. Plain functions, so they run under Node.
// Distances are in world units; the screen scales the whole field.

import { VILLAGE } from './config.js';
import { accrue } from './logic.js';

export const WORLD = {
  width: 1000,
  height: 1600,
  cellW: 80, // one grid square, corner to corner across
  cellH: 40, // and top to bottom
  left: 40, right: 960, top: 100, // cells must sit inside these
  riverTop: 1420,
};

// Everything that can be on the field. `cells` is the side of its square
// footprint, `at` the point (world units) its footprint is centred on until the
// player moves it. `art` is the size of its square picture.
export const ITEMS = {
  bakery: { kind: 'shop', cells: 3, at: [330, 440], art: 390 },
  teahouse: { kind: 'shop', cells: 3, at: [670, 740], art: 390 },
  dock: { kind: 'shop', cells: 3, at: [360, 1140], art: 390 },
  tree1: { kind: 'decor', cells: 1, at: [780, 300], art: 190, picture: 'tree' },
  tree2: { kind: 'decor', cells: 1, at: [180, 780], art: 190, picture: 'tree' },
  tree3: { kind: 'decor', cells: 1, at: [800, 1100], art: 190, picture: 'tree' },
};

// Picture size of each decoration the player can buy.
const DECOR_ART = { flowers: 130, fence: 120, tree: 190, lantern: 130, bench: 130, mailbox: 110, picnic: 140, fountain: 150 };

// Where residents wait until they have a house.
const GUEST_SPOTS = [[500, 620], [780, 940], [660, 1330], [200, 960], [720, 480], [600, 1000]];

// An item's description. Bought decorations are numbered by kind ("bench_2").
export function itemFor(id) {
  if (ITEMS[id]) return ITEMS[id];
  const cut = id.lastIndexOf('_');
  const kind = id.slice(0, cut);
  const n = Number(id.slice(cut + 1));
  // A resident waiting for a house, and the house once bought.
  if (kind === 'guest') return { kind, cells: 1, at: GUEST_SPOTS[(n - 1) % GUEST_SPOTS.length], art: 120, resident: `resident_${n}` };
  if (kind === 'house') return { kind, cells: 2, at: [WORLD.width / 2, WORLD.height / 2], art: 260, resident: `resident_${n}` };
  if (!DECOR_ART[kind]) return null;
  return { kind: 'decor', cells: 1, at: [WORLD.width / 2, WORLD.height / 2], art: DECOR_ART[kind], picture: kind };
}

const halfW = WORLD.cellW / 2;
const halfH = WORLD.cellH / 2;

// A cell is [i, j]: i runs down to the right, j down to the left. An item is
// placed by the top cell of its footprint.
export function footprint([i, j], cells) {
  const x = WORLD.width / 2 + (i - j) * halfW;
  const top = (i + j) * halfH;
  return { x, top, y: top + cells * halfH, bottom: top + cells * WORLD.cellH, width: cells * WORLD.cellW, height: cells * WORLD.cellH };
}

// The cell whose footprint is centred nearest to a world point.
export function cellNear(x, y, cells) {
  const sum = y / halfH - cells;
  const diff = (x - WORLD.width / 2) / halfW;
  return [Math.round((sum + diff) / 2), Math.round((sum - diff) / 2)];
}

export function inField(cell, cells) {
  for (let a = 0; a < cells; a++) {
    for (let b = 0; b < cells; b++) {
      const { x, y } = footprint([cell[0] + a, cell[1] + b], 1);
      if (x < WORLD.left || x > WORLD.right || y < WORLD.top || y > WORLD.riverTop) return false;
    }
  }
  return true;
}

const overlap = (a, n, b, m) => a[0] < b[0] + m && b[0] < a[0] + n && a[1] < b[1] + m && b[1] < a[1] + n;

// Whether `id` can stand at `cell` among the already placed `positions`.
export function fits(positions, id, cell) {
  const n = itemFor(id).cells;
  return inField(cell, n)
    && Object.entries(positions).every(([other, at]) => other === id || !overlap(cell, n, at, itemFor(other).cells));
}

// The free cell closest to `want`.
function nearestFree(positions, id, want) {
  for (let r = 0; r < 60; r++) {
    for (let a = -r; a <= r; a++) {
      for (let b = -r; b <= r; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
        const cell = [want[0] + a, want[1] + b];
        if (fits(positions, id, cell)) return cell;
      }
    }
  }
  return want;
}

// Every decoration of one kind the player owns, the free starting ones included.
export function ownedDecor(village, kind) {
  const starters = Object.keys(ITEMS).filter(id => ITEMS[id].kind === 'decor' && ITEMS[id].picture === kind);
  const bought = Array.from({ length: village.decor.bought[kind] ?? 0 }, (_, i) => `${kind}_${i + 1}`);
  return [...starters, ...bought];
}

export const storedDecor = (village, kind) => ownedDecor(village, kind).filter(id => village.decor.stored.includes(id));

// What's on the field now: the shops, decorations that aren't put away, and for
// each resident either their house or themselves, waiting for one.
export function presentItems(village) {
  const bought = Object.keys(DECOR_ART).flatMap(kind => ownedDecor(village, kind).filter(id => !ITEMS[id]));
  const residents = Array.from({ length: village.residents.arrived }, (_, i) =>
    `${village.residents.housed.includes(`resident_${i + 1}`) ? 'house' : 'guest'}_${i + 1}`);
  return [...Object.keys(ITEMS), ...bought, ...residents].filter(id => !village.decor.stored.includes(id));
}

const isCell = (c) => Array.isArray(c) && c.length === 2 && c.every(Number.isInteger);

// Where everything in `ids` stands: saved spots first, so a later arrival can
// never push aside something the player placed.
export function placeItems(ids, saved = {}) {
  const positions = {};
  const rest = [];
  for (const id of ids) {
    if (isCell(saved[id]) && fits(positions, id, saved[id])) positions[id] = saved[id];
    else rest.push(id);
  }
  for (const id of rest) {
    const { at, cells } = itemFor(id);
    positions[id] = nearestFree(positions, id, cellNear(at[0], at[1], cells));
  }
  return positions;
}

// Saves a new spot for an item, if it fits there.
export function moveItem(village, ids, id, cell) {
  if (!ids.includes(id) || !fits(placeItems(ids, village.layout), id, cell)) return village;
  return { ...village, layout: { ...village.layout, [id]: cell } };
}

// Stands `id` on the free spot nearest to the world point `near`, or returns
// null if the field has no room.
function setDown(village, id, near) {
  const positions = placeItems(presentItems(village).filter(x => x !== id), village.layout);
  const { cells } = itemFor(id);
  const cell = nearestFree(positions, id, cellNear(near[0], near[1], cells));
  return fits(positions, id, cell) ? { ...village, layout: { ...village.layout, [id]: cell } } : null;
}

// Buys a decoration and stands it near `near`. `id` is null if it wasn't bought.
export function buyDecor(village, kind, near, now) {
  const paid = accrue(village, now);
  const item = VILLAGE.decorations.list.find(d => d.id === kind);
  if (!item || paid.coins < item.cost || ownedDecor(paid, kind).length >= VILLAGE.decorations.max) return { village: paid, id: null };
  const n = (paid.decor.bought[kind] ?? 0) + 1;
  const id = `${kind}_${n}`;
  const next = { ...paid, coins: paid.coins - item.cost, decor: { ...paid.decor, bought: { ...paid.decor.bought, [kind]: n } } };
  const placed = setDown(next, id, near);
  return placed ? { village: placed, id } : { village: paid, id: null };
}

// Brings a put-away decoration back, free.
export function unstoreDecor(village, kind, near) {
  const id = storedDecor(village, kind)[0];
  if (!id) return { village, id: null };
  const next = { ...village, decor: { ...village.decor, stored: village.decor.stored.filter(x => x !== id) } };
  const placed = setDown(next, id, near);
  return placed ? { village: placed, id } : { village, id: null };
}

export const canStore = (id) => itemFor(id)?.kind === 'decor';

export function storeDecor(village, id) {
  if (!canStore(id) || !presentItems(village).includes(id)) return village;
  const { [id]: gone, ...layout } = village.layout;
  return { ...village, layout, decor: { ...village.decor, stored: [...village.decor.stored, id] } };
}

// Buys a resident's house and stands it near `near`. `id` is null if it wasn't
// bought.
export function buyHouse(village, residentId, near, now) {
  const paid = accrue(village, now);
  const n = VILLAGE.residents.findIndex(r => r.id === residentId) + 1;
  const { arrived, housed } = paid.residents;
  const price = VILLAGE.residents[n - 1]?.house;
  if (!n || n > arrived || housed.includes(residentId) || paid.coins < price) return { village: paid, id: null };
  const id = `house_${n}`;
  const { [`guest_${n}`]: gone, ...layout } = paid.layout;
  const next = { ...paid, coins: paid.coins - price, layout, residents: { ...paid.residents, housed: [...housed, residentId] } };
  const placed = setDown(next, id, near);
  return placed ? { village: placed, id } : { village: paid, id: null };
}
