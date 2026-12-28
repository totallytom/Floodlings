// The village field: a diamond grid matching the angle of the building art, and
// where each thing stands on it. Plain functions, so they run under Node.
// Distances are in world units; the screen scales the whole field.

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
  lantern: { kind: 'wish', cells: 1, at: [500, 620], art: 130 },
  flowerbed: { kind: 'wish', cells: 1, at: [780, 940], art: 130 },
  bench: { kind: 'wish', cells: 1, at: [660, 1330], art: 130 },
  mailbox: { kind: 'wish', cells: 1, at: [200, 960], art: 110 },
  fountain: { kind: 'wish', cells: 1, at: [720, 480], art: 150 },
  picnic: { kind: 'wish', cells: 1, at: [600, 1000], art: 140 },
};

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
  const n = ITEMS[id].cells;
  return inField(cell, n)
    && Object.entries(positions).every(([other, at]) => other === id || !overlap(cell, n, at, ITEMS[other].cells));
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

// What's on the field now: the shops and trees always, a wish once its villager
// has arrived.
export function presentItems(village, waiting = []) {
  return Object.keys(ITEMS).filter(id => ITEMS[id].kind !== 'wish' || village.wishes.built[id] || waiting.includes(id));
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
    const { at, cells } = ITEMS[id];
    positions[id] = nearestFree(positions, id, cellNear(at[0], at[1], cells));
  }
  return positions;
}

// Saves a new spot for an item, if it fits there.
export function moveItem(village, ids, id, cell) {
  if (!ids.includes(id) || !fits(placeItems(ids, village.layout), id, cell)) return village;
  return { ...village, layout: { ...village.layout, [id]: cell } };
}
