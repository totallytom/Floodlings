// What each villager's power tile does. Plain data and functions, shared by the
// match-3 game, the Library and the balance simulator.
// Indexed by roster position (animals.js, which never reorders).
//   glyph/motion are how it looks on the board (see components/AbilityFX.js).
export const ABILITIES = [
  { kind: 'claws', glyph: '🐾', motion: 'slash' }, // tiger
  { kind: 'blast', glyph: '🎋', motion: 'burst' }, // panda
  { kind: 'column', glyph: '🪶', motion: 'rise' }, // flamingo
  { kind: 'fan', glyph: '✨', motion: 'spin' }, // peacock
  { kind: 'plus', glyph: '🦓', motion: 'sweep' }, // zebra
  { kind: 'mimic', glyph: '🌈', motion: 'spin' }, // chameleon
  { kind: 'row', glyph: '⚡', motion: 'sweep' }, // lion
  { kind: 'freeze', glyph: '❄️', motion: 'drop' }, // penguin
  { kind: 'feast', glyph: '🍎', motion: 'drop' }, // pig
  { kind: 'tall', glyph: '🍃', motion: 'drop' }, // giraffe
  { kind: 'shield', glyph: '🛡️', motion: 'burst' }, // koala
  { kind: 'double', glyph: '🌙', motion: 'spin' }, // owl
  { kind: 'stomp', glyph: '💥', motion: 'drop' }, // bear
  { kind: 'drain', glyph: '💧', motion: 'rise' }, // duck
  { kind: 'wave', glyph: '🌊', motion: 'sweep' }, // seal
  { kind: 'corners', glyph: '🍁', motion: 'spin' }, // red panda
  { kind: 'stash', glyph: '🌰', motion: 'burst' }, // hamster
  { kind: 'slow', glyph: '🐢', motion: 'rise' }, // sloth
  { kind: 'checker', glyph: '🗑️', motion: 'burst' }, // raccoon
  { kind: 'dig', glyph: '🦴', motion: 'drop' }, // dog
  { kind: 'iceberg', glyph: '🧊', motion: 'burst' }, // polar bear
  { kind: 'float', glyph: '🫧', motion: 'rise' }, // capybara
  // The newer villagers share a power with an earlier one.
  { kind: 'plus', glyph: '🦓', motion: 'sweep' }, // rabbit
  { kind: 'claws', glyph: '🐾', motion: 'slash' }, // fox
  { kind: 'stomp', glyph: '💥', motion: 'drop' }, // cow
  { kind: 'shield', glyph: '🛡️', motion: 'burst' }, // sheep
  { kind: 'float', glyph: '🫧', motion: 'rise' }, // frog
  { kind: 'tall', glyph: '🍃', motion: 'drop' }, // deer
  { kind: 'stash', glyph: '🌰', motion: 'burst' }, // mouse
  { kind: 'checker', glyph: '🗑️', motion: 'burst' }, // hedgehog
  { kind: 'drain', glyph: '💧', motion: 'rise' }, // elephant
  { kind: 'mimic', glyph: '🌈', motion: 'spin' }, // monkey
  { kind: 'wave', glyph: '🌊', motion: 'sweep' }, // hippo
  { kind: 'row', glyph: '⚡', motion: 'sweep' }, // rhino
  { kind: 'corners', glyph: '🍁', motion: 'spin' }, // crocodile
  { kind: 'blast', glyph: '🎋', motion: 'burst' }, // gorilla
  { kind: 'dig', glyph: '🦴', motion: 'drop' }, // meerkat
  { kind: 'column', glyph: '🪶', motion: 'rise' }, // leopard
  { kind: 'slow', glyph: '🐢', motion: 'rise' }, // camel
];

export const abilityFor = (type) => ABILITIES[type] ?? ABILITIES[1];
export const glyphFor = (kind) => ABILITIES.find(a => a.kind === kind)?.glyph ?? '✨';

// Powers that act on the water or the meter once the move has finished.
const EFFECTS = ['freeze', 'float', 'feast', 'shield', 'drain', 'slow', 'iceberg'];
export const isEffect = (kind) => EFFECTS.includes(kind);

export const STASH_POINTS = 900;
export const FAN_TILES = 6;

// How much each water or meter power does.
export const POWER = {
  charge: 8, // tiles of one animal cleared to give it a power tile
  helperCharge: 4, // ...for a villager who helps with the level's trait
  feastTiles: 30, // pig: tiles added to the reward meter
  drainRows: 1.2, // duck
  shieldRows: 0.6, // koala: drained as the shield goes up
  slowSeconds: 15, // sloth
  slowFactor: 0.33,
  icebergSeconds: 5, // polar bear
};

// What each tier of a villager's level adds (tier 0 to 3, see villagers.js).
// Clearing powers hit one more tile a tier; the others grow as listed.
export const BOOST = {
  freeze: 1, // seconds
  iceberg: 1, // seconds
  float: 0.5, // rows
  feast: 5, // meter tiles
  drain: 0.2, // rows
  slow: 2, // seconds
  shield: 0.2, // rows drained when it blocks
  stash: 200, // points
  double: 0.25, // added to the x3
};
// The cells a fired power clears, as [row, col] pairs (some may be off the
// board). Water and score powers clear none. `random` is swappable for tests.
export function shapeCells(kind, board, r, c, random = Math.random) {
  const rows = board.length;
  const cols = board[0].length;
  const out = [];
  const around = (reach, keep = () => true) => {
    for (let dr = -reach; dr <= reach; dr++) {
      for (let dc = -reach; dc <= reach; dc++) if (keep(dr, dc)) out.push([r + dr, c + dc]);
    }
  };
  if (kind === 'blast' || kind === 'iceberg') around(1);
  else if (kind === 'claws') around(2, (dr, dc) => Math.abs(dr) === Math.abs(dc));
  else if (kind === 'plus') around(3, (dr, dc) => dr === 0 || dc === 0);
  else if (kind === 'wave') around(2, (dr, dc) => Math.abs(dr) + Math.abs(dc) <= 2);
  else if (kind === 'checker') around(2, (dr, dc) => (dr + dc) % 2 === 0);
  else if (kind === 'row') for (let cc = 0; cc < cols; cc++) out.push([r, cc]);
  else if (kind === 'column') for (let rr = 0; rr < rows; rr++) out.push([rr, c]);
  else if (kind === 'stomp') for (let dr = 0; dr <= 2; dr++) for (let dc = -1; dc <= 1; dc++) out.push([r + dr, c + dc]);
  else if (kind === 'dig') for (let rr = r + 1; rr < rows; rr++) for (let dc = -1; dc <= 1; dc++) out.push([rr, c + dc]);
  else if (kind === 'tall') {
    for (let rr = 0; rr < r; rr++) out.push([rr, c]);
    out.push([0, c - 1], [0, c + 1], [1, c - 1], [1, c + 1]);
  } else if (kind === 'corners') {
    for (const rr of [0, rows - 1]) out.push([rr, 0], [rr, 1], [rr, cols - 2], [rr, cols - 1]);
  } else if (kind === 'fan') {
    const all = [];
    for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) if (rr !== r || cc !== c) all.push([rr, cc]);
    while (out.length < FAN_TILES && all.length) out.push(...all.splice(Math.floor(random() * all.length), 1));
  } else if (kind === 'mimic') {
    // Every tile of whichever other animal there's most of.
    const byType = new Map();
    board.forEach((row, rr) => row.forEach((cell, cc) => {
      if (!cell || cell.type === board[r][c].type) return;
      if (!byType.has(cell.type)) byType.set(cell.type, []);
      byType.get(cell.type).push([rr, cc]);
    }));
    out.push(...([...byType.values()].sort((a, b) => b.length - a.length)[0] ?? []));
  }
  return out;
}
