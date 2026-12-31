import { abilityFor } from './abilities';
// The zoo roster, in rescue order. A tile's `type` is its index here, so the
// order must never change - only append.
//
// To add an animal: drop a 140x140 PNG in assets/img/zoo/, append an entry
// below, and add its name to the `animals` list in every src/i18n/locales/*.js
// file (same position). It joins the rescue schedule automatically, appears in
// the Zoo as a silhouette, and players who are already past its rescue level
// get it (with its celebration) on their next level clear.
export const ANIMALS = [
  { id: 'tiger', icon: require('../assets/img/zoo/tiger.png'), color: '#94fcee' },
  { id: 'panda', icon: require('../assets/img/zoo/panda.png'), color: '#808486' },
  { id: 'flamingo', icon: require('../assets/img/zoo/flaming.png'), color: '#FF375F' },
  { id: 'peacock', icon: require('../assets/img/zoo/peacock.png'), color: '#d19aff' },
  { id: 'zebra', icon: require('../assets/img/zoo/zebra.png'), color: '#FFD60A' },
  { id: 'chameleon', icon: require('../assets/img/zoo/chameleon.png'), color: '#00C7BE' },
  { id: 'lion', icon: require('../assets/img/zoo/lion.png'), color: '#FF9F0A' },
  { id: 'penguin', icon: require('../assets/img/zoo/penguin.png'), color: '#0A84FF' },
  { id: 'pig', icon: require('../assets/img/zoo/pig.png'), color: '#FF8FB1' },
  { id: 'giraffe', icon: require('../assets/img/zoo/giraffe.png'), color: '#D4A373' },
  { id: 'koala', icon: require('../assets/img/zoo/koala.png'), color: '#A8E05F' },
  { id: 'owl', icon: require('../assets/img/zoo/owl.png'), color: '#5E5CE6' },
  { id: 'bear', icon: require('../assets/img/zoo/bear.png'), color: '#A0522D' },
  { id: 'duck', icon: require('../assets/img/zoo/duck.png'), color: '#34C759' },
  { id: 'seal', icon: require('../assets/img/zoo/seal.png'), color: '#64D2FF' },
  { id: 'redpanda', icon: require('../assets/img/zoo/redpanda.png'), color: '#C0392B' },
  { id: 'hamster', icon: require('../assets/img/zoo/hamster.png'), color: '#FFB37A' },
  { id: 'sloth', icon: require('../assets/img/zoo/sloth.png'), color: '#8E9A5B' },
  { id: 'raccoon', icon: require('../assets/img/zoo/raccoon.png'), color: '#3E5C76' },
  { id: 'dog', icon: require('../assets/img/zoo/dog.png'), color: '#F7E1B5' },
  { id: 'polarbear', icon: require('../assets/img/zoo/polarbear.png'), color: '#B9E6FF' },
  { id: 'capybara', icon: require('../assets/img/zoo/capybara.png'), color: '#E76F51' },
  { id: 'rabbit', icon: require('../assets/img/zoo/rabbit.png'), color: '#F4A6C0' },
  { id: 'fox', icon: require('../assets/img/zoo/fox.png'), color: '#FF7A2F' },
  { id: 'cow', icon: require('../assets/img/zoo/cow.png'), color: '#E8E8EE' },
  { id: 'sheep', icon: require('../assets/img/zoo/sheep.png'), color: '#EADBB8' },
  { id: 'frog', icon: require('../assets/img/zoo/frog.png'), color: '#7CC242' },
  { id: 'deer', icon: require('../assets/img/zoo/deer.png'), color: '#C07A3E' },
  { id: 'mouse', icon: require('../assets/img/zoo/mouse.png'), color: '#9AA3AD' },
  { id: 'hedgehog', icon: require('../assets/img/zoo/hedgehog.png'), color: '#8B5A3C' },
  { id: 'elephant', icon: require('../assets/img/zoo/elephant.png'), color: '#7F93A8' },
  { id: 'monkey', icon: require('../assets/img/zoo/monkey.png'), color: '#A9632F' },
  { id: 'hippo', icon: require('../assets/img/zoo/hippo.png'), color: '#9C7FA8' },
  { id: 'rhino', icon: require('../assets/img/zoo/rhino.png'), color: '#6F7F8F' },
  { id: 'crocodile', icon: require('../assets/img/zoo/crocodile.png'), color: '#4F8F3A' },
  { id: 'gorilla', icon: require('../assets/img/zoo/gorilla.png'), color: '#4A4A55' },
  { id: 'meerkat', icon: require('../assets/img/zoo/meerkat.png'), color: '#D9B07C' },
  { id: 'leopard', icon: require('../assets/img/zoo/leopard.png'), color: '#F5C518' },
  { id: 'camel', icon: require('../assets/img/zoo/camel.png'), color: '#D99A4E' },
];

export function iconForType(type) {
  return ANIMALS[type].icon;
}

// The power a tile of this animal leaves behind after a match of 4+ (see
// resolveBoard and abilities.js).
export function powerFor(type) {
  return abilityFor(type).kind;
}

export function colorForType(type) {
  return ANIMALS[type].color;
}

// Rescue schedule. Players start with STARTING_ANIMALS, then rescue one more on
// clearing level FIRST_RESCUE_LEVEL and every RESCUE_EVERY levels after
// (3, 6, 9, 12, ...). The first rescue comes at 3, not 5, because the boards
// grow from 4 to 5 animals at level 4 and to 6 at level 10 - this schedule
// always has enough rescued animals for the level being played.
export const STARTING_ANIMALS = 4;
const FIRST_RESCUE_LEVEL = 3;
const RESCUE_EVERY = 3;
// Levels bring home the first six, the Bakery's bakers. The rest come from
// rescue missions in the village (see village/account.js).
export const BAKERS = 6;

// How many animals a player has rescued after clearing up to `levelsCleared`.
export function rescuedCountFor(levelsCleared) {
  return Math.min(BAKERS, earnedBeforeMissions(levelsCleared));
}

// What levels alone brought home before there were missions. Players who had
// these keep them.
export function earnedBeforeMissions(levelsCleared) {
  const rescues = levelsCleared >= FIRST_RESCUE_LEVEL
    ? Math.floor((levelsCleared - FIRST_RESCUE_LEVEL) / RESCUE_EVERY) + 1
    : 0;
  return Math.min(ANIMALS.length, STARTING_ANIMALS + rescues);
}

// The level whose clear rescues animal `index` (0 for the starting ones), or
// null for one that only a mission brings home.
export function rescueLevelFor(index) {
  if (index >= BAKERS) return null;
  if (index < STARTING_ANIMALS) return 0;
  return FIRST_RESCUE_LEVEL + (index - STARTING_ANIMALS) * RESCUE_EVERY;
}

// Puzzle-only players have no village to run rescue missions in, so after the
// first six an animal arrives for every RESCUE_EVERY levels cleared.
export const RESCUE_STEP = RESCUE_EVERY;

// The level whose clear brings animal `index` home in puzzle-only play. `level`
// is the one being played and `puzzleAt` the last that brought someone.
export function puzzleLevelFor(index, rescued, level, puzzleAt = 0) {
  if (index < BAKERS) return rescueLevelFor(index);
  if (index < rescued) return null;
  const next = rescued < BAKERS
    ? rescueLevelFor(BAKERS - 1) + RESCUE_EVERY
    : Math.ceil(Math.max(level, puzzleAt + 1) / RESCUE_EVERY) * RESCUE_EVERY;
  return next + (index - Math.max(rescued, BAKERS)) * RESCUE_EVERY;
}

// Small seeded PRNG so a given level always gets the same animals (a retried
// level looks the same; a Rescue level always asks for the same species).
function seededRandom(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Animal of the day: one rescued animal, picked from the local calendar day
// (see dayNumber in hooks/useRewards.js), worth bonus points when matched.
// Never the same animal two days running.
export const FEATURED_BONUS_PER_TILE = 60; // = POINTS_PER_CELL, i.e. double points

// Developer preview: in dev builds ONLY (__DEV__ is always false in release /
// TestFlight / store builds), this animal is treated as rescued in the Zoo and
// is the star animal every day - so it's on every board. Saved progress isn't
// changed. Set to null to turn it off, or to another id to preview that one.
const DEV_PREVIEW_ID = 'capybara';
const IS_DEV = typeof __DEV__ !== 'undefined' && __DEV__;
export const DEV_PREVIEW_INDEX = IS_DEV && DEV_PREVIEW_ID
  ? ANIMALS.findIndex(a => a.id === DEV_PREVIEW_ID)
  : -1;

// Days are grouped into blocks of `rescued` days; each block is a seeded
// shuffle of all rescued animals, so everyone gets a turn before anyone repeats.
// If a block would open with the animal that closed the previous one, its
// first two swap - so no animal is the star two days running.
function blockOrder(block, rescued) {
  const order = Array.from({ length: rescued }, (_, i) => i);
  const rand = seededRandom(block * 7919 + rescued * 104729 + 13);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function featuredAnimalFor(day, rescued) {
  if (DEV_PREVIEW_INDEX >= 0) return DEV_PREVIEW_INDEX;
  if (rescued <= 1) return 0;
  if (rescued === 2) return day % 2;
  const block = Math.floor(day / rescued);
  const order = blockOrder(block, rescued);
  // Only the first two ever swap, so the previous block's last is unaffected.
  if (order[0] === blockOrder(block - 1, rescued)[rescued - 1]) [order[0], order[1]] = [order[1], order[0]];
  return order[day % rescued];
}

// Makes sure today's animal is on the board: if the palette doesn't have it,
// swap it in for one animal that isn't `protect`ed (the newest rescue, a
// Rescue level's target). Deterministic, so a retried level looks the same.
export function withFeatured(types, featured, rescued, protect = []) {
  if (featured == null || types.includes(featured)) return types;
  if (featured >= rescued && featured !== DEV_PREVIEW_INDEX) return types;
  const keep = new Set([...protect, rescued - 1]);
  const swappable = types.filter(t => !keep.has(t));
  if (!swappable.length) return types;
  const out = types.map(t => (t === swappable[swappable.length - 1] ? featured : t));
  return out.sort((a, b) => a - b);
}

// Picks `count` animals (roster indices, ascending) for one board from the
// `rescued` ones: always the newest rescue - so it shows up right away - plus a
// seeded mix of the rest, which is what makes later levels look different from
// early ones. If fewer are rescued than the board needs (only Free/Zen, which
// always use 6), the next animals in rescue order fill in.
export function paletteFor(seed, count, rescued) {
  const available = Math.max(rescued, Math.min(count, ANIMALS.length));
  if (available <= count) return Array.from({ length: available }, (_, i) => i);
  const newest = rescued - 1;
  const rest = Array.from({ length: newest }, (_, i) => i);
  const rand = seededRandom(seed);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [newest, ...rest.slice(0, count - 1)].sort((a, b) => a - b);
}
