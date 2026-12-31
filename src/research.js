// Library research: what each level of each power does. Plain data and
// functions, shared by the village, the match-3 game and the balance simulator.
export const RESEARCH_MAX = 3;
export const RESEARCH_COSTS = [150, 500, 1500]; // leaves, per level
export const RESEARCH_SPHERES = [1, 3, 6]; // and Tea House spheres

// `animal` is the roster index (animals.js, which never reorders) that has to be
// rescued before the track opens.
export const TRACKS = [
  { id: 'blast' },
  { id: 'bucket' },
  { id: 'row', animal: 6 }, // lion
  { id: 'freeze', animal: 7 }, // penguin
  { id: 'float', animal: 21 }, // capybara
];

// Added on top of FLOOD's own numbers, by level.
const BONUS = {
  bucket: [0, 0.1, 0.2, 0.3], // rows
  freeze: [0, 1, 2, 3], // seconds
  float: [0, 0.5, 1, 1.5], // rows
};

const levelOf = (research, id) => Math.min(RESEARCH_MAX, Math.max(0, Math.floor(Number(research?.[id]) || 0)));

// `research` maps a track id to its level; null or missing means none.
export function withResearch(id, base, research) {
  return Math.round((base + BONUS[id][levelOf(research, id)]) * 10) / 10;
}

// Cells a fired blast or row power clears beyond its usual ones, as
// [row, col] pairs. Some may be off the board.
export function extraCells(kind, research, r, c, rows, cols) {
  const level = levelOf(research, kind);
  if (!level) return [];
  if (kind === 'blast') {
    const out = [[r, c - 2], [r, c + 2]];
    if (level >= 2) out.push([r - 2, c], [r + 2, c]);
    if (level >= 3) out.push([r, c - 3], [r, c + 3]);
    return out;
  }
  if (level === 1) return [[r - 1, c], [r + 1, c]];
  if (level === 2) return [[r - 1, c], [r + 1, c], [r - 2, c], [r + 2, c]];
  // A second full row: the one above, or below from the top row.
  const other = r > 0 ? r - 1 : r + 1;
  return Array.from({ length: cols }, (_, col) => [other, col]);
}

// How many extra tiles a blast or lion level adds (lion level 3 is a whole row
// instead).
export const extraTiles = (level) => level * 2;
