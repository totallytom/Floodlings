// Rising Flood: water rises from the bottom of the board over time and the level
// is lost when it reaches the trapped animal. Matches never lower it - only
// buckets do. Every playtest knob lives here. Rows are counted FROM THE BOTTOM,
// 1-based: startRows 2 = the bottom two rows begin flooded, and the water
// reaching animalRow (8 of 9) = lost. Water is fractional while it rises.
export const FLOOD = {
  rows: 9,                // board height
  cols: 7,                // board width - fewer columns = bigger tiles
  startRows: 2,           // flooded rows at level start
  animalRow: 8,           // water reaching this row = level lost
  floorRows: 0,           // the water never drops below this
  dangerRows: 2,          // urgent UI + warning sound once rows to the animal <= this
  risePerSecond: 0.15,    // rows the water climbs per second on level 1 (~7s a row)
  // Faster water, so goals are smaller to match: levels are shorter and tenser
  // without being much harder.
  goalEase: 0.8,
  // Rescue missions keep their goals, so their water is held back instead.
  missionEase: 0.86,
  riseRampPerLevel: 0.015, // +1.5% rise speed per level...
  maxRiseScale: 1.5,      // ...capped at 1.5x speed
  badSwipeRows: 0.6,      // extra rows the water jumps after a swipe with no match
  // LAST CHANCE: when the water gets within one row of the animal it slows to a
  // crawl for this long. The player can bucket it away; at 0 the level is lost.
  lastChanceSeconds: 6,
  lastChanceSlowMo: 2.5,  // board animation slow-down while the last chance runs
  // Buckets drain the water. They fill from clearing tiles; a bucket also comes
  // from the daily gift and from the rewarded-ad revive.
  bucketTiles: 40,        // tiles cleared to earn one bucket
  bucketDrainRows: 2,     // rows one bucket lowers the water
  maxBuckets: 3,          // earned buckets you can hold at once
  startBuckets: 1,        // buckets in hand when a level starts
  // Animal powers (left behind by a match of 4+, see resolveBoard / powerFor).
  freezeSeconds: 8,       // penguin: how long the water stops rising
  floatDrainRows: 3,      // capybara: rows drained when its float saves you (once)
  // Quiet help after losing the same level repeatedly: the next attempt gets a
  // slower water and an extra starting bucket. Resets on a clear.
  assist: { afterLosses: 3, riseScale: 0.85, extraBuckets: 1 },
  reviveDrainRows: 3,     // rewarded-ad Continue / gift booster drains this much
};

// Global tuning knobs Remote Config can change (see src/remoteConfig.js).
export const TUNING = { targetScale: 1, interstitialEvery: 4 };

// Rows of water left before it reaches the animal.
export function floodHeadroom(waterRows) {
  return FLOOD.animalRow - waterRows;
}

// Harder levels flood faster, up to FLOOD.maxRiseScale.
export function floodRiseScale(level) {
  return Math.min(FLOOD.maxRiseScale, 1 + Math.max(0, level - 1) * FLOOD.riseRampPerLevel);
}

// maxTarget caps each band's target. Without it, targets kept rising forever while
// the board, moves and scoring stop changing after level 13, so levels became
// mathematically out of reach (a simulated player won ~25% of level 25, ~0% of
// level 40). The caps keep the long tail hard but beatable. Tuned by simulation:
// run many games per level and aim for roughly 70-85% wins on normal levels.
const LEVEL_BANDS = [
  { minLevel: 1, maxLevel: 3, numTypes: 4, baseTarget: 1500 },
  { minLevel: 4, maxLevel: 6, numTypes: 5, baseTarget: 2500 },
  { minLevel: 7, maxLevel: 7, numTypes: 5, baseTarget: 4800 },
  { minLevel: 8, maxLevel: 9, numTypes: 6, baseTarget: 5540 },
  { minLevel: 10, maxLevel: 12, numTypes: 6, baseTarget: 7200 },
  { minLevel: 13, maxLevel: 999, numTypes: 6, baseTarget: 7200, maxTarget: 8200 },
];
const LEVELS_RHYTHM_FROM = 16;

// Difficulty rhythm for the long tail: every 5th level is a tougher "hard" level
// and the one right after it is an easier breather, so the plateau doesn't feel
// flat and a hard level is always followed by a quick win.
const HARD_LEVEL_MULTIPLIER = 1.15;
const BREATHER_LEVEL_MULTIPLIER = 0.85;

export function isHardLevel(level, rhythmFrom) {
  return level >= rhythmFrom && level % 5 === 0;
}

function applyRhythm(level, target, rhythmFrom) {
  if (level < rhythmFrom) return target;
  if (isHardLevel(level, rhythmFrom)) return target * HARD_LEVEL_MULTIPLIER;
  if (isHardLevel(level - 1, rhythmFrom)) return target * BREATHER_LEVEL_MULTIPLIER;
  return target;
}

export function getLevelConfig(level) {
  const band = LEVEL_BANDS.find(b => level >= b.minLevel && level <= b.maxLevel)
    ?? LEVEL_BANDS[LEVEL_BANDS.length - 1];
  const stepsIntoBand = level - band.minLevel;
  const rawTarget = Math.min(band.baseTarget * (1 + stepsIntoBand * 0.15), band.maxTarget ?? Infinity);
  const targetScore = Math.round(applyRhythm(level, rawTarget, LEVELS_RHYTHM_FROM) * FLOOD.goalEase * TUNING.targetScale);
  return { rows: FLOOD.rows, cols: FLOOD.cols, numTypes: band.numTypes, targetScore, riseScale: floodRiseScale(level) };
}

// Free Mode: a fixed timed session instead of move-limited objective levels.
export const FREE_MODE_SECONDS = 210; // 3:30
export const FREE_MODE_URGENT_THRESHOLD = 15;

export function getFreeModeConfig() {
  return { cols: FLOOD.cols, rows: FLOOD.rows, numTypes: 6 }; // same board as Levels
}

// Zen Mode: same board shape as Free Mode, but no clock and no fail state - kept
// as its own function (rather than reusing getFreeModeConfig directly) so the two
// can diverge later without one silently dragging the other along.
export function getZenModeConfig() {
  return { cols: FLOOD.cols, rows: FLOOD.rows, numTypes: 6 };
}

// Species Rescue: same move-limited level structure as Levels, but the objective
// is "rescue N of a specific animal" instead of a score target. targetSlot cycles
// through the level's animals by level number (useGame maps it onto that level's
// palette), so replaying the same level always asks for the same species rather
// than re-rolling on every attempt.
const RESCUE_LEVEL_BANDS = [
  { minLevel: 1, maxLevel: 3, numTypes: 4, baseTarget: 12 },
  { minLevel: 4, maxLevel: 6, numTypes: 5, baseTarget: 16 },
  { minLevel: 7, maxLevel: 9, numTypes: 5, baseTarget: 20 },
  // Capped for the same reason as LEVEL_BANDS: uncapped, a simulated player won
  // ~19% of level 12 and 0% from level 16 on.
  { minLevel: 10, maxLevel: 12, numTypes: 6, baseTarget: 17, maxTarget: 18 },
  { minLevel: 13, maxLevel: 999, numTypes: 6, baseTarget: 18, maxTarget: 20 },
];
const RESCUE_RHYTHM_FROM = 15;

export function getRescueLevelConfig(level) {
  const band = RESCUE_LEVEL_BANDS.find(b => level >= b.minLevel && level <= b.maxLevel)
    ?? RESCUE_LEVEL_BANDS[RESCUE_LEVEL_BANDS.length - 1];
  const stepsIntoBand = level - band.minLevel;
  const rawTarget = Math.min(band.baseTarget * (1 + stepsIntoBand * 0.2), band.maxTarget ?? Infinity);
  const targetCount = Math.max(1, Math.round(applyRhythm(level, rawTarget, RESCUE_RHYTHM_FROM) * FLOOD.goalEase * TUNING.targetScale));
  const targetSlot = (level - 1) % band.numTypes;
  return { rows: FLOOD.rows, cols: FLOOD.cols, numTypes: band.numTypes, targetSlot, targetCount, riseScale: floodRiseScale(level) };
}

export function starsForScore(levelScore, targetScore) {
  if (levelScore >= targetScore * 2) return 3;
  if (levelScore >= targetScore * 1.5) return 2;
  return 1;
}

// Combo tier labels (1-3) and the big center-of-board callout words (indexed
// by cascade step; 0 = the swap's own match, which only gets one for a 4+
// match - see GameScreen) live in i18n as combo.label.N / combo.callout.N.
// One callout color per step:
export const COMBO_CALLOUT_COLORS = ['#30D158', '#64D2FF', '#FFD60A', '#FF9F0A', '#FF2D55', '#BF5AF2'];

// Streak: consecutive "great" moves (any cascade, or a 4+ match). Purely
// cosmetic - it drives the HUD badge and board glow but never changes scoring,
// so level targets stay balanced exactly as before.
export function isGreatMove(steps) {
  if (steps.length >= 2) return true;
  return steps.length > 0 && steps[0].runs.some(r => r.length >= 4);
}

// Zen Mode: every ZEN_BLOOM_POINTS scored grows one flower in the Zen panel - a
// gentle, open-ended goal for a mode that otherwise has none.
export const ZEN_BLOOM_POINTS = 3000;

// "Tetris intensity" rules layered on the flood. Early levels stay gentle; each
// pressure switches on from its own level. Endless Flood uses time instead.
export const RUSH = {
  // The water speeds up by `step` every `everySeconds` of play, up to `max` times.
  speed: { fromLevel: 6, everySeconds: 30, step: 0.06, max: 4 },
  // Matches made within `windowSeconds` of thinking time chain: each link adds
  // `step` to how fast tiles fill the bucket meter.
  combo: { windowSeconds: 5, step: 0.15, maxMultiplier: 1.6 },
  // A warned wave: the water jumps `rows` unless a great move lands in time.
  surge: { fromLevel: 10, everySeconds: 45, warnSeconds: 5, rows: 0.6 },
  // Logs that pin a tile (can't be swiped) until something next to it is matched.
  driftwood: { fromLevel: 14, everySeconds: 18, max: 4 },
  // Iced tiles: the first match only breaks the ice, the second clears them.
  ice: { fromLevel: 25, everySeconds: 14, max: 4 },
  // Rocks match nothing and can't be moved; a match beside one breaks it.
  rock: { fromLevel: 40, everySeconds: 22, max: 3 },
  endless: { numTypes: 5, everySeconds: 20, step: 0.1, max: 30, surgeAfter: 45, driftwoodAfter: 90 },
};

// How many speed-ups have happened, and the resulting rise multiplier.
export function rushSpeed(mode, level, seconds) {
  let n = 0;
  let step = RUSH.speed.step;
  if (mode === 'endless') {
    n = Math.min(RUSH.endless.max, Math.floor(seconds / RUSH.endless.everySeconds));
    step = RUSH.endless.step;
  } else if (level >= RUSH.speed.fromLevel) {
    n = Math.min(RUSH.speed.max, Math.floor(seconds / RUSH.speed.everySeconds));
  }
  return { steps: n, mult: 1 + step * n };
}

export function surgesOn(mode, level, seconds) {
  return mode === 'endless' ? seconds >= RUSH.endless.surgeAfter : level >= RUSH.surge.fromLevel;
}

// Later board twists, in Levels only, so Endless records stay comparable.
export function twistOn(kind, mode, level) {
  return mode === 'levels' && level >= RUSH[kind].fromLevel;
}

export function driftwoodOn(mode, level, seconds) {
  return mode === 'endless' ? seconds >= RUSH.endless.driftwoodAfter : level >= RUSH.driftwood.fromLevel;
}
