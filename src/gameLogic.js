import { extraCells } from './research.js';
import { BOOST, isEffect, shapeCells, STASH_POINTS } from './abilities.js';

// Seeded from the clock, not 0 - a Fast Refresh reload during development
// re-runs this module and would otherwise reset the counter to 0 while tiles
// from before the reload (with those same low ids) are still sitting in
// React state, colliding on key and making a tile vanish/misplace. Time only
// moves forward, so a fresh reload's ids start safely past anything still alive
// from before it - this has no effect on a real (non-hot-reloading) build.
let _nextId = Date.now() * 1000;
function allocId() {
  return _nextId++;
}

function makeCell(type) {
  return { id: allocId(), type };
}

export function isAdjacent(a, b) {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function swapCells(board, a, b) {
  const newBoard = board.map(row => row.slice());
  const tmp = newBoard[a.row][a.col];
  newBoard[a.row][a.col] = newBoard[b.row][b.col];
  newBoard[b.row][b.col] = tmp;
  return newBoard;
}

export function findMatches(board) {
  const rows = board.length;
  const cols = board[0].length;
  const runs = [];
  // A rock matches nothing (NaN is never equal, even to itself).
  const kind = (cell) => (cell.rock ? NaN : cell.type);

  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const type = kind(board[r][c]);
      let end = c;
      while (end + 1 < cols && kind(board[r][end + 1]) === type) end++;
      const length = end - c + 1;
      if (length >= 3) {
        const cells = [];
        for (let cc = c; cc <= end; cc++) cells.push([r, cc]);
        runs.push({ length, cells, orientation: 'row' });
      }
      c = end + 1;
    }
  }

  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const type = kind(board[r][c]);
      let end = r;
      while (end + 1 < rows && kind(board[end + 1][c]) === type) end++;
      const length = end - r + 1;
      if (length >= 3) {
        const cells = [];
        for (let rr = r; rr <= end; rr++) cells.push([rr, c]);
        runs.push({ length, cells, orientation: 'col' });
      }
      r = end + 1;
    }
  }

  const matchedSet = new Set();
  for (const run of runs) {
    for (const [r, c] of run.cells) matchedSet.add(`${r},${c}`);
  }

  return { matchedSet, runs };
}

export function wouldMatch(board, a, b) {
  return findMatches(swapCells(board, a, b)).matchedSet.size > 0;
}

// A move to point out to a player who is stuck: the swap with the biggest
// match, or null if there is none.
export function findHint(board) {
  let best = null;
  let most = 0;
  board.forEach((row, r) => row.forEach((_, c) => {
    const a = { row: r, col: c };
    for (const b of [{ row: r, col: c + 1 }, { row: r + 1, col: c }]) {
      if (!board[b.row]?.[b.col] || isPinned(board, a, b)) continue;
      const size = findMatches(swapCells(board, a, b)).matchedSet.size;
      if (size > most) { most = size; best = { a, b }; }
    }
  }));
  return best;
}

// The tiles to blink for a hint: the animals that will line up, where they are
// now (the one being moved hasn't got there yet). Keys are "row,col".
export function hintCells(board, { a, b }) {
  const at = (cell) => `${cell.row},${cell.col}`;
  const from = { [at(a)]: at(b), [at(b)]: at(a) };
  return new Set([...findMatches(swapCells(board, a, b)).matchedSet].map(key => from[key] ?? key));
}

// Driftwood pins a tile: it can't be swiped (but can still be part of a match).
// A rock can't be swiped either.
export function isPinned(board, a, b) {
  return [board[a.row][a.col], board[b.row][b.col]].some(cell => cell.log || cell.rock);
}

export function hasValidMove(board) {
  const rows = board.length;
  const cols = board[0].length;
  const ok = (a, b) => !isPinned(board, a, b) && wouldMatch(board, a, b);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c + 1 < cols && ok({ row: r, col: c }, { row: r, col: c + 1 })) return true;
      if (r + 1 < rows && ok({ row: r, col: c }, { row: r + 1, col: c })) return true;
    }
  }
  return false;
}

// `types` is the list of animals (roster indices from animals.js) this board
// draws from - see paletteFor.
function randomType(types) {
  return types[Math.floor(Math.random() * types.length)];
}

export function generateBoard(rows, cols, types, attempt = 0) {
  const board = Array.from({ length: rows }, () => new Array(cols).fill(null));

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bad = new Set();
      if (c >= 2 && board[r][c - 1].type === board[r][c - 2].type) bad.add(board[r][c - 1].type);
      if (r >= 2 && board[r - 1][c].type === board[r - 2][c].type) bad.add(board[r - 1][c].type);

      let type = randomType(types);
      if (bad.size > 0 && bad.size < types.length) {
        let tries = 0;
        while (bad.has(type) && tries < 10) {
          type = randomType(types);
          tries++;
        }
      }
      board[r][c] = makeCell(type);
    }
  }

  if (!hasValidMove(board) && attempt < 20) {
    return generateBoard(rows, cols, types, attempt + 1);
  }
  return board;
}

// Shuffle booster: rearranges the SAME cells (ids kept, so each tile visibly
// slides to its new spot) into a layout with no ready-made matches and at least
// one valid move. Falls back to a fresh board if the mix can't satisfy that
// (e.g. a tiny board dominated by one animal).
export function shuffleBoard(board, types) {
  const rows = board.length;
  const cols = board[0].length;
  const cells = board.flat();
  for (let attempt = 0; attempt < 60; attempt++) {
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    const next = Array.from({ length: rows }, (_, r) => cells.slice(r * cols, (r + 1) * cols));
    if (findMatches(next).matchedSet.size === 0 && hasValidMove(next)) return next;
  }
  // generateBoard avoids ready-made matches but can't fully guarantee it, so
  // keep the first fresh board that's clean.
  let fresh = generateBoard(rows, cols, types);
  for (let i = 0; i < 20 && findMatches(fresh).matchedSet.size > 0; i++) {
    fresh = generateBoard(rows, cols, types);
  }
  return fresh;
}

export function applyGravityAndRefill(board, types) {
  const rows = board.length;
  const cols = board[0].length;
  const newBoard = Array.from({ length: rows }, () => new Array(cols).fill(null));
  const fallMoves = [];

  for (let c = 0; c < cols; c++) {
    const existing = [];
    for (let r = 0; r < rows; r++) {
      if (board[r][c]) existing.push({ cell: board[r][c], fromRow: r });
    }
    const emptyCount = rows - existing.length;

    for (let i = 0; i < existing.length; i++) {
      const toRow = emptyCount + i;
      const { cell, fromRow } = existing[i];
      newBoard[toRow][c] = cell;
      if (fromRow !== toRow) {
        fallMoves.push({ col: c, fromRow, toRow, isNew: false });
      }
    }

    for (let i = 0; i < emptyCount; i++) {
      const toRow = i;
      const cell = makeCell(randomType(types));
      newBoard[toRow][c] = cell;
      fallMoves.push({ col: c, fromRow: i - emptyCount, toRow, isNew: true });
    }
  }

  return { board: newBoard, fallMoves };
}

const POINTS_PER_CELL = 60;
export const CASCADE_MULTIPLIERS = [1, 1.5, 2.5, 4];

function scoreForRuns(runs, cascadeIndex) {
  let base = 0;
  for (const run of runs) {
    base += run.length * POINTS_PER_CELL;
    if (run.length === 4) base += 200;
    else if (run.length >= 5) base += 500;
  }
  const multiplier = CASCADE_MULTIPLIERS[Math.min(cascadeIndex, CASCADE_MULTIPLIERS.length - 1)];
  return Math.round(base * multiplier);
}

// Special tiles: a straight match of 4+ leaves one tile of that animal behind
// with a power (cell.special). The power fires when that tile is cleared in a
// later match - unless it is underwater (flooded tiles stay matchable but their
// powers are dead, so players can still recover). `powerOf(type)` picks the power:
//   'row'    clears the tile's whole row
//   'blast'  clears the 3x3 around it
//   'freeze' freezes the water for a while   (effect, no extra tiles)
//   'float'  a one-time float that saves you  (effect, no extra tiles)
//
// opts: { swap: {a, b} (the swapped cells, to place the new special where the
//         player moved), waterRows (whole rows underwater), powerOf,
//         research (Library levels that widen 'blast' and 'row') }
export function resolveBoard(board, types, opts = {}) {
  const { swap = null, waterRows = 0, powerOf = () => 'blast', research = null, tierOf = () => 0 } = opts;
  const rows = board.length;
  const cols = board[0].length;
  let current = board;
  let cascadeIndex = 0;
  let totalScore = 0;
  const steps = [];
  // Per-type counts of cleared cells, summed across every cascade step - lets
  // Species Rescue tally progress toward its target animal without re-deriving
  // types from matchedCells (which only carries positions, not what was there).
  // Keyed by roster index, since a board's animals needn't be 0..n-1.
  const totalTypeCounts = {};

  while (true) {
    const { matchedSet, runs } = findMatches(current);
    if (matchedSet.size === 0) break;

    // Which tile of each 4+ run survives as a new special.
    const survivors = new Map(); // "r,c" -> special kind
    for (const run of runs) {
      if (run.length < 4) continue;
      let pick = null;
      if (cascadeIndex === 0 && swap) {
        pick = run.cells.find(([r, c]) =>
          (r === swap.a.row && c === swap.a.col) || (r === swap.b.row && c === swap.b.col));
      }
      if (!pick) pick = run.cells[Math.floor(run.cells.length / 2)];
      const key = `${pick[0]},${pick[1]}`;
      const cell = current[pick[0]][pick[1]];
      if (cell.special || survivors.has(key)) continue;
      survivors.set(key, powerOf(cell.type));
    }

    // Everything cleared this step, plus whatever fired specials add.
    const toClear = new Set([...matchedSet].filter(k => !survivors.has(k)));
    const fired = [];
    const effects = [];
    const queue = [...toClear];
    const seen = new Set();
    const addCell = (r, c) => {
      const key = `${r},${c}`;
      if (r < 0 || r >= rows || c < 0 || c >= cols || survivors.has(key) || toClear.has(key)) return;
      toClear.add(key);
      queue.push(key);
    };
    while (queue.length) {
      const key = queue.pop();
      if (seen.has(key)) continue;
      seen.add(key);
      const [r, c] = key.split(',').map(Number);
      const cell = current[r][c];
      if (!cell.special) continue;
      if (r >= rows - waterRows) continue; // flooded: matchable, but no power
      const shape = shapeCells(cell.special, current, r, c);
      // The Library's research widens the row power, and every other power
      // that clears tiles.
      if (shape.length) shape.push(...extraCells(cell.special === 'row' ? 'row' : 'blast', research, r, c, rows, cols));
      const hit = shape.filter(([rr, cc]) => rr >= 0 && rr < rows && cc >= 0 && cc < cols);
      // A higher-level villager's clearing power takes one more tile a tier.
      const tier = tierOf(cell.type);
      if (shape.length) {
        const spare = [];
        for (let rr = 0; rr < rows; rr++) {
          for (let cc = 0; cc < cols; cc++) if ((rr !== r || cc !== c) && !hit.some(([a, b]) => a === rr && b === cc)) spare.push([rr, cc]);
        }
        for (let n = 0; n < tier && spare.length; n++) hit.push(...spare.splice(Math.floor(Math.random() * spare.length), 1));
      }
      fired.push({ row: r, col: c, kind: cell.special, type: cell.type, tier, cells: hit });
      for (const [rr, cc] of hit) addCell(rr, cc);
      if (isEffect(cell.special)) effects.push(cell.special);
    }

    // A rock beside anything cleared breaks too.
    for (const key of [...toClear]) {
      const [r, c] = key.split(',').map(Number);
      if (current[r][c].rock) continue;
      for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
        if (current[rr]?.[cc]?.rock && !survivors.has(`${rr},${cc}`)) toClear.add(`${rr},${cc}`);
      }
    }

    const cleared = current.map(row => row.slice());
    const typeCounts = {};
    const thawed = new Set(); // iced tiles that stay, without their ice
    for (const key of toClear) {
      const [r, c] = key.split(',').map(Number);
      const cell = current[r][c];
      if (cell.ice) {
        cleared[r][c] = { ...cell, ice: false };
        thawed.add(key);
        continue;
      }
      if (!cell.rock) {
        typeCounts[cell.type] = (typeCounts[cell.type] || 0) + 1;
        totalTypeCounts[cell.type] = (totalTypeCounts[cell.type] || 0) + 1;
      }
      cleared[r][c] = null;
    }
    // Driftwood next to anything cleared breaks off.
    for (const key of toClear) {
      const [r, c] = key.split(',').map(Number);
      for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
        if (cleared[rr]?.[cc]?.log) cleared[rr][cc] = { ...cleared[rr][cc], log: false };
      }
    }
    const spawned = [];
    for (const [key, special] of survivors) {
      const [r, c] = key.split(',').map(Number);
      cleared[r][c] = { ...current[r][c], special, log: false, ice: false };
      spawned.push({ row: r, col: c, special });
    }

    // Tiles a power cleared beyond the runs themselves still score.
    const extra = toClear.size - [...matchedSet].filter(k => !survivors.has(k)).length;
    let scoreGained = scoreForRuns(runs, cascadeIndex)
      + Math.round(extra * POINTS_PER_CELL * CASCADE_MULTIPLIERS[Math.min(cascadeIndex, CASCADE_MULTIPLIERS.length - 1)]);
    // Hamster's stash adds points; owl's moon doubles the step.
    for (const f of fired) if (f.kind === 'stash') scoreGained += STASH_POINTS + BOOST.stash * f.tier;
    const moons = fired.filter(f => f.kind === 'double');
    if (moons.length) scoreGained = Math.round(scoreGained * (3 + BOOST.double * Math.max(...moons.map(f => f.tier))));
    const { board: refilled, fallMoves } = applyGravityAndRefill(cleared, types);

    steps.push({
      matchedCells: [...toClear].filter(k => !thawed.has(k)).map(k => k.split(',').map(Number)),
      runs,
      fallMoves,
      scoreGained,
      cascadeIndex,
      boardAfter: refilled,
      typeCounts,
      spawned,
      fired,
      effects,
    });

    totalScore += scoreGained;
    current = refilled;
    cascadeIndex++;
  }

  if (!hasValidMove(current)) {
    current = generateBoard(current.length, current[0].length, types);
  }

  return { finalBoard: current, steps, totalScore, maxCascade: cascadeIndex, totalTypeCounts };
}

// ---- Rising Flood ----
// The board's row 0 is the TOP; the water fills from the bottom, so with
// `waterRows` flooded, row r is underwater when r >= rows - waterRows.
export function isFlooded(row, waterRows, boardRows) {
  return row >= boardRows - waterRows;
}

// Tiles cleared across a resolved move (swap match + every cascade) - what
// fills the bucket meter.
export function tilesCleared(steps) {
  return steps.reduce((n, step) => n + step.matchedCells.length, 0);
}

// Clearing an animal's tiles charges it: at `need`, one of its dry tiles becomes
// its power tile. `need(type)` is how many it takes; `counts` is the move's { type: tiles cleared }. A full charge
// waits if there's no tile for it, and nothing is saved up beyond one.
export function addCharges(board, charges, counts, { powerOf, need, waterRows = 0, random = Math.random }) {
  const next = { ...charges };
  let out = board;
  const charged = [];
  for (const [key, n] of Object.entries(counts)) next[key] = (next[key] ?? 0) + n;
  for (const [key, have] of Object.entries(next)) {
    const type = Number(key);
    const full = need(type);
    if (have < full) continue;
    const spots = [];
    out.forEach((row, r) => row.forEach((cell, c) => {
      if (cell.type === type && !cell.special && !cell.log && !cell.ice && !cell.rock && r < out.length - waterRows) spots.push([r, c]);
    }));
    const kind = powerOf(type);
    if (!spots.length || !kind) {
      next[key] = full;
      continue;
    }
    const [r, c] = spots[Math.floor(random() * spots.length)];
    out = out.map(row => row.slice());
    out[r][c] = { ...out[r][c], special: kind };
    charged.push({ row: r, col: c, type, kind });
    next[key] = Math.min(full, have - full);
  }
  return { board: out, charges: next, charged };
}

// Drops one log onto a dry tile, preferring rows just above the water. Returns
// the new board, or null if there's no room or it would leave no possible move.
// `mark` makes it ice or a rock instead.
export function addDriftwood(board, waterRows, max, mark = 'log') {
  const rows = board.length;
  if (board.flat().filter(c => c[mark]).length >= max) return null;
  const lowestDry = rows - 1 - Math.floor(waterRows);
  if (lowestDry < 0) return null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const r = Math.max(0, lowestDry - Math.floor(Math.random() * 3));
    const c = Math.floor(Math.random() * board[0].length);
    const cell = board[r][c];
    if (cell.log || cell.ice || cell.rock || cell.special) continue;
    const next = board.map(row => row.slice());
    next[r][c] = { ...cell, [mark]: true };
    if (hasValidMove(next)) return next;
  }
  return null;
}
