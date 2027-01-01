// The village field: a diamond grid matching the angle of the building art, and
// where each thing stands on it. Plain functions, so they run under Node.
// Distances are in world units; the screen scales the whole field.

import { VILLAGE } from './config.js';
import { buyNext, accrue, cityLevel, limits, buyVault, buyFountain } from './logic.js';

export const WORLD = {
  originX: 500, // where cell [0, 0] is; land added later never moves it
  cellW: 80, // one grid square, corner to corner across
  cellH: 40, // and top to bottom
  riverTop: 2020, // at City Hall level 1; see riverTop()
};

// The river runs further south at each City Hall level, so the town gets taller
// and nothing already placed ends up in the water.
const RIVER_TOPS = [2020, 2420, 2820];
export const riverTop = (level = 1) => RIVER_TOPS[Math.min(3, Math.max(1, level)) - 1];

// The animals' meadow, on the land City Hall level 2 opens to the east.
export const SANCTUARY = { left: 1550, right: 2150, top: 300, bottom: 960 };

// The bridge over the river, there once the town reaches across it. Only paths
// go on it.
export const BRIDGE = { left: 440, right: 560, top: RIVER_TOPS[2], bottom: RIVER_TOPS[2] + 200 };

// The border the mushrooms grow in (see scenery.js): nothing can be put there.
export const BORDER = { side: 150, top: 230, bottom: 130 };

// The land at each City Hall level: the size of the field and the areas things
// can stand in. Each level is taller; level 2 also widens the town and level 3
// crosses the river.
export function land(level = 1) {
  const width = level >= 2 ? 2300 : 1600;
  const left = BORDER.side;
  const right = width - BORDER.side;
  const town = { left, right, top: BORDER.top, bottom: riverTop(level) };
  return level >= 3
    ? { width, height: 3700, areas: [town, { left, right, top: BRIDGE.bottom, bottom: 3700 - BORDER.bottom }] }
    : { width, height: riverTop(level) + 180, areas: [town] };
}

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
  // The town's own buildings: there from the start, movable, never put away.
  city_hall: { kind: 'town', cells: 3, at: [560, 300], art: 390, picture: 'city_hall_1' },
  library: { kind: 'town', cells: 3, at: [350, 760], art: 390, picture: 'library_1' },
  store: { kind: 'town', cells: 3, at: [650, 1100], art: 390, picture: 'store' },
  coin_fountain: { kind: 'town', cells: 2, at: [500, 920], art: 290, picture: 'coin_fountain' },
  coin_vault: { kind: 'town', cells: 2, at: [820, 580], art: 290, picture: 'coin_vault' },
  // Its picture changes with each repair (see Field). `art` and `anchor` put the
  // moat in the pictures exactly on its footprint.
  castle: { kind: 'town', cells: 5, at: [1150, 900], art: 652, anchor: 0.995, picture: 'castle_0' },
  // Extra fountains and vaults: on the field once bought. `base` is what they're
  // a copy of, and `have` the village's count that brings them out.
  coin_fountain2: { kind: 'town', cells: 2, at: [300, 920], art: 290, picture: 'coin_fountain', copy: true, base: 'coin_fountain', have: ['fountains', 1] },
  coin_fountain3: { kind: 'town', cells: 2, at: [900, 920], art: 290, picture: 'coin_fountain', copy: true, base: 'coin_fountain', have: ['fountains', 2] },
  coin_fountain4: { kind: 'town', cells: 2, at: [1000, 700], art: 290, picture: 'coin_fountain', copy: true, base: 'coin_fountain', have: ['fountains', 3] },
  coin_vault2: { kind: 'town', cells: 2, at: [1000, 500], art: 290, picture: 'coin_vault', copy: true, base: 'coin_vault', have: ['vaults', 1] },
  coin_vault3: { kind: 'town', cells: 2, at: [950, 350], art: 290, picture: 'coin_vault', copy: true, base: 'coin_vault', have: ['vaults', 2] },
  coin_vault4: { kind: 'town', cells: 2, at: [200, 600], art: 290, picture: 'coin_vault', copy: true, base: 'coin_vault', have: ['vaults', 3] },
  // Extra shops: on the field only once bought. Listed last, so they never push
  // anything else off its usual spot.
  bakery2: { kind: 'shop', cells: 3, at: [1200, 440], art: 390, copy: true },
  bakery3: { kind: 'shop', cells: 3, at: [1200, 740], art: 390, copy: true },
  teahouse2: { kind: 'shop', cells: 3, at: [1200, 1100], art: 390, copy: true },
  teahouse3: { kind: 'shop', cells: 3, at: [350, 1400], art: 390, copy: true },
  dock2: { kind: 'shop', cells: 3, at: [800, 1400], art: 390, copy: true },
  dock3: { kind: 'shop', cells: 3, at: [1200, 1400], art: 390, copy: true },
  // Job buildings, like the copies: on the field only once bought.
  garden: { kind: 'shop', cells: 3, at: [670, 440], art: 390, copy: true },
  market: { kind: 'shop', cells: 3, at: [670, 1100], art: 390, copy: true },
  carpenter: { kind: 'shop', cells: 3, at: [350, 940], art: 390, copy: true },
  lifeguard: { kind: 'shop', cells: 3, at: [800, 900], art: 390, copy: true },
  school: { kind: 'shop', cells: 3, at: [500, 1400], art: 390, copy: true },
};

export const TOWN = Object.keys(ITEMS).filter(id => ITEMS[id].kind === 'town' && !ITEMS[id].copy);

// Picture size of each decoration the player can buy.
const DECOR_ART = { flowers: 130, fence: 120, tree: 190, lantern: 130, bench: 130, mailbox: 110, picnic: 140, fountain: 150, fridge: 130, tv: 130, banner: 140, well: 150, clock: 190, monument: 200, windmill: 200, swing: 150, arch: 160, pond: 170, snowman: 140, snowpine: 190, sled: 130, igloo: 160 };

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
  if (kind === 'house') return { kind, cells: 2, at: [WORLD.originX, 800], art: 260, resident: `resident_${n}` };
  if (!DECOR_ART[kind]) return null;
  return { kind: 'decor', cells: 1, at: [WORLD.originX, 800], art: DECOR_ART[kind], picture: kind };
}

const halfW = WORLD.cellW / 2;
const halfH = WORLD.cellH / 2;

// A cell is [i, j]: i runs down to the right, j down to the left. An item is
// placed by the top cell of its footprint.
export function footprint([i, j], cells) {
  const x = WORLD.originX + (i - j) * halfW;
  const top = (i + j) * halfH;
  return { x, top, y: top + cells * halfH, bottom: top + cells * WORLD.cellH, width: cells * WORLD.cellW, height: cells * WORLD.cellH };
}

// The cell whose footprint is centred nearest to a world point.
export function cellNear(x, y, cells) {
  const sum = y / halfH - cells;
  const diff = (x - WORLD.originX) / halfW;
  return [Math.round((sum + diff) / 2), Math.round((sum - diff) / 2)];
}

export function inField(cell, cells, level = 1) {
  const { areas } = land(level);
  for (let a = 0; a < cells; a++) {
    for (let b = 0; b < cells; b++) {
      const { x, y } = footprint([cell[0] + a, cell[1] + b], 1);
      if (!areas.some(r => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) return false;
    }
  }
  return true;
}

// Whether a square can have path on it: open land, or the bridge.
export function canPave(cell, level = 1) {
  if (inField(cell, 1, level)) return true;
  if (level < 3) return false;
  const { x, y } = footprint(cell, 1);
  return x >= BRIDGE.left && x <= BRIDGE.right && y > BRIDGE.top && y < BRIDGE.bottom;
}

const overlap = (a, n, b, m) => a[0] < b[0] + m && b[0] < a[0] + n && a[1] < b[1] + m && b[1] < a[1] + n;

// Whether `id` can stand at `cell` among the already placed `positions`.
export function fits(positions, id, cell, level = 1) {
  const n = itemFor(id).cells;
  return inField(cell, n, level)
    && Object.entries(positions).every(([other, at]) => other === id || !overlap(cell, n, at, itemFor(other).cells));
}

// The free cell closest to `want`.
function nearestFree(positions, id, want, level) {
  for (let r = 0; r < 60; r++) {
    for (let a = -r; a <= r; a++) {
      for (let b = -r; b <= r; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
        const cell = [want[0] + a, want[1] + b];
        if (fits(positions, id, cell, level)) return cell;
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

// What's on the field now: the shops, decorations that aren't put away, and the
// residents' houses. Animals without one just stroll (see walk.js).
export function presentItems(village) {
  const bought = Object.keys(DECOR_ART).flatMap(kind => ownedDecor(village, kind).filter(id => !ITEMS[id]));
  const houses = Array.from({ length: village.residents.arrived }, (_, i) => i + 1)
    .filter(n => village.residents.housed.includes(`resident_${n}`))
    .map(n => `house_${n}`);
  const owns = ({ have }, id) => (have ? (village[have[0]] ?? 0) >= have[1] : village.shops?.[id]?.level > 0);
  const fixed = Object.keys(ITEMS).filter(id => !ITEMS[id].copy || owns(ITEMS[id], id));
  return [...fixed, ...bought, ...houses].filter(id => !village.decor.stored.includes(id));
}

const isCell = (c) => Array.isArray(c) && c.length === 2 && c.every(Number.isInteger);

// Where everything in `ids` stands: saved spots first, so a later arrival can
// never push aside something the player placed.
export function placeItems(ids, saved = {}, level = 1) {
  const positions = {};
  const rest = [];
  for (const id of ids) {
    if (isCell(saved[id]) && fits(positions, id, saved[id], level)) positions[id] = saved[id];
    else rest.push(id);
  }
  for (const id of rest) {
    const { at, cells } = itemFor(id);
    // Near where it was saved, if it was; otherwise near its usual spot.
    positions[id] = nearestFree(positions, id, isCell(saved[id]) ? saved[id] : cellNear(at[0], at[1], cells), level);
  }
  return positions;
}

// Gives each town building a saved spot, on open ground. A village that was
// arranged before they existed keeps everything where it was; only if there's no
// room at all do decorations go to storage until there is.
export function settleTown(village) {
  let next = village;
  for (const id of TOWN) {
    if (isCell(next.layout[id])) continue;
    const { at, cells } = itemFor(id);
    for (;;) {
      const ids = presentItems(next).filter(x => !TOWN.includes(x) || isCell(next.layout[x]));
      const level = cityLevel(next);
      const positions = placeItems(ids, next.layout, level);
      const cell = nearestFree(positions, id, cellNear(at[0], at[1], cells), level);
      const spare = ids.filter(canStore).pop();
      if (fits(positions, id, cell, level) || !spare) {
        next = { ...next, layout: { ...next.layout, [id]: cell } };
        break;
      }
      next = storeDecor(next, spare);
    }
  }
  return clearBorder(next);
}

// Things saved in the mushroom border (or otherwise off the field) move to the
// closest open spot, and stay there.
function clearBorder(village) {
  const level = cityLevel(village);
  const ids = presentItems(village);
  const out = ids.filter(id => isCell(village.layout[id]) && !inField(village.layout[id], itemFor(id).cells, level));
  if (!out.length) return village;
  const positions = placeItems(ids, village.layout, level);
  return { ...village, layout: { ...village.layout, ...Object.fromEntries(out.map(id => [id, positions[id]])) } };
}

// Saves a new spot for an item, if it fits there.
export function moveItem(village, ids, id, cell) {
  const level = cityLevel(village);
  if (!ids.includes(id) || !fits(placeItems(ids, village.layout, level), id, cell, level)) return village;
  return { ...village, layout: { ...village.layout, [id]: cell } };
}

// Stands `id` on the free spot nearest to the world point `near`, or returns
// null if the field has no room.
export function setDown(village, id, near) {
  const level = cityLevel(village);
  const positions = placeItems(presentItems(village).filter(x => x !== id), village.layout, level);
  const { cells } = itemFor(id);
  const cell = nearestFree(positions, id, cellNear(near[0], near[1], cells), level);
  return fits(positions, id, cell, level) ? { ...village, layout: { ...village.layout, [id]: cell } } : null;
}

// Buys a shop's next level, giving a newly bought copy its place on the field.
// With no room for it, nothing is bought and `full` says so.
export function buyShop(village, id, now) {
  const result = buyNext(village, id, now);
  if (!result.bought || !ITEMS[id]?.copy || result.village.shops[id].level > 1) return result;
  const placed = setDown(result.village, id, ITEMS[id].at);
  return placed ? { ...result, village: placed } : { village, bought: false, reward: null, full: true };
}

// Buys an extra coin fountain or vault and gives it a place. With no room for
// it, nothing is bought and `full` says so.
export function buyExtra(village, base, now) {
  const next = (base === 'coin_vault' ? buyVault : buyFountain)(village, now);
  if (next === village) return { village, bought: false };
  const key = base === 'coin_vault' ? 'vaults' : 'fountains';
  const id = `${base}${next[key] + 1}`;
  const placed = setDown(next, id, ITEMS[id].at);
  return placed ? { village: placed, bought: true } : { village, bought: false, full: true };
}

// Buys a decoration and stands it near `near`. `id` is null if it wasn't bought.
export function buyDecor(village, kind, near, now) {
  const paid = accrue(village, now);
  const cost = VILLAGE.decorations.list.find(d => d.id === kind)?.cost; // unset if not for sale
  if (cost == null || paid.coins < cost || ownedDecor(paid, kind).length >= limits(paid).decorMax) return { village: paid, id: null };
  const n = (paid.decor.bought[kind] ?? 0) + 1;
  const id = `${kind}_${n}`;
  const next = { ...paid, coins: paid.coins - cost, decor: { ...paid.decor, bought: { ...paid.decor.bought, [kind]: n } } };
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
