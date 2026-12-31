// Balancing sim for the time-based Rising Flood. Plays many games per level with
// simple bots and prints win rates, so FLOOD (constants.js) and the level
// targets can be tuned without hours of playtesting.
//
//   node scripts/simulate-flood.js                 # Levels + Rescue, levels 1-30
//   node scripts/simulate-flood.js 200 30 stats    # tiles cleared and powers fired per Levels game
//   node scripts/simulate-flood.js 200 40 levels   # 200 games/level, levels 1-40
//   FLOOD='{"risePerSecond":0.09}' node scripts/simulate-flood.js 60 20
//   node scripts/simulate-flood.js 100 30 all --check   # exit 1 if a normal level is out of band
//
// --check: the "aware" bot's win rate on every NORMAL level from CHECK_FROM (default
// 10; the early levels are meant to be easy) must be inside [MIN, MAX] (default
// 25-90 %). Hard levels (every 5th from level 15) are skipped. Override with env:
// CHECK_FROM, MIN, MAX. Use 100+ games per level, or noise will trip it.
//
// Think times are assumptions until there is real data. level_end events carry
// `seconds` and `moves`, so a measured think time is roughly seconds / moves minus
// ANIM; feed it in with THINK='{"casual":5,"aware":3.4,"good":2}'.
//
// Specials: POWERS=mixed (default) gives each animal its own ability (see
// abilities.js), POWERS=blast makes every match-4 a 3x3 blast, POWERS=off
// disables special tiles.
//
// Model: each move costs the bot `think` seconds (the water rises meanwhile) plus
// ANIM seconds of cascade animation (the water is paused, like the real clock).
// Bots: casual = random valid swap, slow; aware = prefers bigger matches, medium;
// good = best real outcome (peeks at refills), fast. Each also fumbles a no-match
// swipe 8% of the time. Buckets are poured when the water gets within 2.5 rows.
// Aim for ~70-85% wins on "aware". Think times are assumptions - playtest them.
import { generateBoard, swapCells, findMatches, resolveBoard, addCharges, addDriftwood, isPinned } from '../src/gameLogic.js';
import { chargeNeed, recommendTeam, traitsFor } from '../src/team.js';
import { withResearch } from '../src/research.js';
import { abilityFor, BOOST, POWER } from '../src/abilities.js';
import { PERKS } from '../src/village/config.js';
import { FLOOD, getLevelConfig, getRescueLevelConfig, RUSH, rushSpeed, surgesOn, driftwoodOn, twistOn } from '../src/constants.js';

if (process.env.FLOOD) Object.assign(FLOOD, JSON.parse(process.env.FLOOD));

const GAMES = Number(process.argv[2]) || 100;
const MAX_LEVEL = Number(process.argv[3]) || 30;
const FUMBLE = 0.08;
const ANIM = 1.4;
const BOTS = { casual: 4.5, aware: 3.0, good: 2.0, ...(process.env.THINK ? JSON.parse(process.env.THINK) : {}) };
const CHECK = process.argv.includes('--check');
const CHECK_FROM = Number(process.env.CHECK_FROM) || 10;
const MIN_WIN = Number(process.env.MIN) || 25;
const MAX_WIN = Number(process.env.MAX) || 90;
const POWERS = process.env.POWERS || 'mixed';
const powerOf = process.env.ONLY ? () => process.env.ONLY : POWERS === 'off' ? () => null : POWERS === 'blast' ? () => 'blast' : (type) => abilityFor(type).kind;
const MAX_SECONDS = 600;
// RESEARCH=0..3 gives every Library track that level.
const R = Number(process.env.RESEARCH) || 0;
// PERKS=0..3 gives that many Tea Houses and Boat Docks.
const N = Number(process.env.PERKS) || 0;
const perk = { water: 1 - N * PERKS.teaSlow, bucketRows: N * PERKS.dockRows, buckets: N >= PERKS.docksForBucket ? 1 : 0 };
// TIER=0..3 plays with every villager at that power tier.
const TIER = Number(process.env.TIER) || 0;
// TEAM=starter (the six level animals, the default), weak, good (the suggested team
// with everyone unlocked) or random. CHARGE=off leaves only match-4 powers.
const TEAM = process.env.TEAM || 'starter';
const CHARGE = process.env.CHARGE !== 'off' && POWERS !== 'off';
if (Number(process.env.CHARGE)) POWER.charge = Number(process.env.CHARGE);
if (Number(process.env.HELPER)) POWER.helperCharge = Number(process.env.HELPER);
const teamFor = (size, level) => {
  if (TEAM === 'good') return recommendTeam({ size, rescued: 22, traits: traitsFor(level) });
  if (TEAM === 'random') {
    const all = Array.from({ length: 22 }, (_, i) => i);
    return Array.from({ length: size }, () => all.splice(Math.floor(Math.random() * all.length), 1)[0]);
  }
  if (TEAM === 'weak') return [8, 9, 6, 10, 1, 17].slice(0, size); // the six weakest powers
  return Array.from({ length: size }, (_, i) => i);
};
const only = process.env.TRACKS?.split(',');
const research = Object.fromEntries(['blast', 'bucket', 'row', 'freeze', 'float'].map(id => [id, !only || only.includes(id) ? R : 0]));

function validSwaps(board) {
  const out = [];
  const R = board.length, C = board[0].length;
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < C; c++) {
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const b = { row: r + dr, col: c + dc };
        if (b.row >= R || b.col >= C) continue;
        const a = { row: r, col: c };
        if (isPinned(board, a, b)) continue;
        if (findMatches(swapCells(board, a, b)).matchedSet.size > 0) out.push([a, b]);
      }
    }
  }
  return out;
}

function resolveWith(board, a, b, types, water) {
  const opts = { swap: { a, b }, waterRows: Math.floor(water), powerOf, research, tierOf: () => TIER };
  return resolveBoard(swapCells(board, a, b), types, opts);
}

function pickMove(bot, board, types, objective, water) {
  const swaps = validSwaps(board);
  if (bot === 'casual') {
    const [a, b] = swaps[Math.floor(Math.random() * swaps.length)];
    return resolveWith(board, a, b, types, water);
  }
  if (bot === 'aware') {
    // Visible size of the first match only, ties random.
    let best = -1, choices = [];
    for (const [a, b] of swaps) {
      const { matchedSet } = findMatches(swapCells(board, a, b));
      if (matchedSet.size > best) { best = matchedSet.size; choices = [[a, b]]; }
      else if (matchedSet.size === best) choices.push([a, b]);
    }
    const [a, b] = choices[Math.floor(Math.random() * choices.length)];
    return resolveWith(board, a, b, types, water);
  }
  let best = null;
  for (const [a, b] of swaps) {
    const res = resolveWith(board, a, b, types, water);
    const gain = objective.gain(res);
    if (!best || gain > best.gain) best = { gain, res };
  }
  return best.res;
}

// Share of surge waves each bot manages to block with a great move.
const BLOCKS = { casual: 0.25, aware: 0.45, good: 0.7 };

function playGame(cfg, types, objective, bot, level) {
  const think = BOTS[bot];
  let board = generateBoard(cfg.rows, cfg.cols, types);
  let water = FLOOD.startRows, lastChance = false, lcLeft = 0, frozen = 0, floatSave = false, shield = false, slow = 0;
  let buckets = FLOOD.startBuckets + perk.buckets, progress = 0, t = 0;
  const rate = FLOOD.risePerSecond * cfg.riseScale * perk.water;
  let play = 0, surgeIn = RUSH.surge.everySeconds, chain = 0, driftIn = RUSH.driftwood.everySeconds; // intensity rules
  const twistIn = { ice: RUSH.ice.everySeconds, rock: RUSH.rock.everySeconds };
  let charges = {};
  const trigger = FLOOD.animalRow - 1;

  // Advances the clock by `sec` of player time. Returns true if the animal drowned.
  const floats = () => {
    if (!floatSave) return false;
    floatSave = false; lastChance = false;
    water = Math.max(FLOOD.floorRows, trigger - withResearch('float', FLOOD.floatDrainRows, research) - BOOST.float * TIER);
    return true;
  };
  const elapse = (sec) => {
    t += sec;
    if (frozen > 0) { frozen = Math.max(0, frozen - sec); return false; }
    if (lastChance) { lcLeft -= sec; return lcLeft <= 0 && !floats(); }
    play += sec;
    water += rate * rushSpeed('levels', level, play).mult * sec * (slow > 0 ? POWER.slowFactor : 1);
    slow = Math.max(0, slow - sec);
    if (driftwoodOn('levels', level, play)) {
      driftIn -= sec;
      if (driftIn <= 0) {
        driftIn = RUSH.driftwood.everySeconds;
        board = addDriftwood(board, Math.floor(water), RUSH.driftwood.max) ?? board;
      }
    }
    for (const kind of ['ice', 'rock']) {
      if (process.env.TWISTS === 'off' || !twistOn(kind, cfg.mission ? 'rescue' : 'levels', level)) continue;
      twistIn[kind] -= sec;
      if (twistIn[kind] > 0) continue;
      twistIn[kind] = RUSH[kind].everySeconds;
      board = addDriftwood(board, Math.floor(water), RUSH[kind].max, kind) ?? board;
    }
    if (surgesOn('levels', level, play)) {
      surgeIn -= sec;
      if (surgeIn <= 0) {
        surgeIn = RUSH.surge.everySeconds + RUSH.surge.warnSeconds;
        if (Math.random() >= (BLOCKS[bot] ?? 0.4)) water += RUSH.surge.rows;
      }
    }
    if (water >= trigger) { water = trigger; lastChance = true; lcLeft = FLOOD.lastChanceSeconds; }
    return false;
  };
  const pour = () => {
    if (buckets > 0 && !cfg.noBucket) {
      buckets--;
      water = Math.max(FLOOD.floorRows, water - withResearch('bucket', FLOOD.bucketDrainRows, research) - perk.bucketRows);
      lastChance = false;
    }
  };

  let fired = 0;
  while (t < MAX_SECONDS) {
    if (buckets > 0 && (lastChance || FLOOD.animalRow - water <= 2.5)) pour();
    if (elapse(think)) return false;
    if (Math.random() < FUMBLE) {
      chain = 0;
      if (lastChance) { if (floats()) { t += 1; continue; } return false; }
      if (shield) { shield = false; t += 1; continue; }
      water += FLOOD.badSwipeRows;
      if (water >= trigger) { water = trigger; lastChance = true; lcLeft = FLOOD.lastChanceSeconds; }
      t += 1;
      continue;
    }
    const res = pickMove(bot, board, types, objective, water);
    board = res.finalBoard;
    tally.tiles += Object.values(res.totalTypeCounts).reduce((a, b) => a + b, 0);
    tally.fires += res.steps.reduce((n, st) => n + st.fired.length, 0);
    if (CHARGE) ({ board, charges } = addCharges(board, charges, res.totalTypeCounts, { powerOf, need: chargeNeed(level), waterRows: Math.floor(water) }));
    progress += objective.gain(res);
    fired += res.steps.reduce((n, st) => n + st.fired.length, 0);
    t += ANIM;
    for (const st of res.steps) {
      if (st.effects.includes('freeze')) frozen = withResearch('freeze', FLOOD.freezeSeconds, research) + BOOST.freeze * TIER;
      if (st.effects.includes('float')) floatSave = true;
      if (st.effects.includes('shield')) { shield = true; water = Math.max(FLOOD.floorRows, water - POWER.shieldRows); }
      if (st.effects.includes('slow')) slow = POWER.slowSeconds + BOOST.slow * TIER;
      if (st.effects.includes('iceberg')) frozen = Math.max(frozen, POWER.icebergSeconds + BOOST.iceberg * TIER);
      if (st.effects.includes('drain')) { water = Math.max(FLOOD.floorRows, water - POWER.drainRows - BOOST.drain * TIER); lastChance = false; }
    }
    if (progress >= objective.target && fired >= (cfg.blasts ?? 0)) return true;
    chain = think <= RUSH.combo.windowSeconds ? chain + 1 : 1;
  }
  return false;
}

// What a game leaves behind, filled by playGame for the `stats` mode.
export const tally = { tiles: 0, fires: 0 };

const violations = [];

function run(label, cfgFor, objectiveFor) {
  console.log(`\n${label}  (${GAMES} games/level, ${FLOOD.cols}x${FLOOD.rows}, water ${FLOOD.startRows}->${FLOOD.animalRow}, ${FLOOD.risePerSecond} rows/s)`);
  console.log('level  target  casual   aware    good');
  for (let lvl = Number(process.env.FROM) || 1; lvl <= MAX_LEVEL; lvl++) {
    const cfg = cfgFor(lvl);
    let target;
    const row = Object.keys(BOTS).map(bot => {
      let wins = 0;
      for (let g = 0; g < GAMES; g++) {
        const types = teamFor(cfg.numTypes, lvl);
        const objective = objectiveFor(cfg, types);
        target = objective.target;
        if (playGame(cfg, types, objective, bot, lvl)) wins++;
      }
      const pct = Math.round((wins / GAMES) * 100);
      const hard = lvl >= 15 && lvl % 5 === 0;
      if (CHECK && bot === 'aware' && lvl >= CHECK_FROM && !hard && (pct < MIN_WIN || pct > MAX_WIN)) {
        violations.push(`${label} level ${lvl}: aware wins ${pct}% (allowed ${MIN_WIN}-${MAX_WIN}%)`);
      }
      return `${pct}%`.padStart(6);
    });
    console.log(`${String(lvl).padStart(5)}  ${String(target).padStart(6)}  ${row.join('  ')}`);
  }
}

// Rescue missions (village).
async function runMissions() {
  const { VILLAGE } = await import('../src/village/config.js');
  console.log('\nMISSIONS\nanimal  casual  aware   good');
  for (const [i, m] of VILLAGE.missions.entries()) {
    const base = getRescueLevelConfig(m.board);
    const cfg = { ...base, riseScale: base.riseScale * (m.rise ?? 1) * FLOOD.missionEase, blasts: m.blasts, noBucket: m.noBucket, mission: true };
    const types = Array.from({ length: cfg.numTypes }, (_, k) => k);
    const objective = { target: m.target, gain: res => res.totalTypeCounts[0] || 0 };
    const row = Object.keys(BOTS).map(bot => {
      let wins = 0;
      for (let g = 0; g < GAMES; g++) if (playGame(cfg, types, objective, bot, m.board)) wins++;
      return `${Math.round((wins / GAMES) * 100)}%`.padStart(6);
    });
    console.log(`${String(i + 7).padStart(6)}  ${row.join('  ')}`);
  }
}

// Averages per game, win or lose, at each level.
export function levelStats(lvl, bot, games) {
  const cfg = getLevelConfig(lvl);
  const sum = { won: { n: 0, tiles: 0, fires: 0 }, lost: { n: 0, tiles: 0, fires: 0 } };
  for (let g = 0; g < games; g++) {
    tally.tiles = 0; tally.fires = 0;
    const types = teamFor(cfg.numTypes, lvl);
    const to = sum[playGame(cfg, types, { target: cfg.targetScore, gain: res => res.totalScore }, bot, lvl) ? 'won' : 'lost'];
    to.n += 1; to.tiles += tally.tiles; to.fires += tally.fires;
  }
  return sum;
}

const mode = process.argv[4] === 'all' ? undefined : process.argv[4];
if (mode === 'stats') {
  console.log('bot     levels  win%  tiles/win  fires/win  tiles/loss  fires/loss');
  for (const bot of Object.keys(BOTS)) {
    for (const [from, to] of [[1, 12], [13, MAX_LEVEL]]) {
      const all = { won: { n: 0, tiles: 0, fires: 0 }, lost: { n: 0, tiles: 0, fires: 0 } };
      for (let lvl = from; lvl <= to; lvl++) {
        const one = levelStats(lvl, bot, Math.max(1, Math.round(GAMES / (to - from + 1))));
        for (const k of ['won', 'lost']) for (const f of ['n', 'tiles', 'fires']) all[k][f] += one[k][f];
      }
      const avg = (k, f) => (all[k].n ? (all[k][f] / all[k].n).toFixed(1) : '-');
      console.log(`${bot.padEnd(7)} ${`${from}-${to}`.padEnd(7)} ${String(Math.round(100 * all.won.n / (all.won.n + all.lost.n))).padStart(3)}%  ${avg('won', 'tiles').padStart(9)}  ${avg('won', 'fires').padStart(9)}  ${avg('lost', 'tiles').padStart(10)}  ${avg('lost', 'fires').padStart(10)}`);
    }
  }
}
if (mode === 'missions') await runMissions();
if (!mode || mode === 'levels') {
  run('LEVELS', getLevelConfig, cfg => ({ target: cfg.targetScore, gain: res => res.totalScore }));
}
if (!mode || mode === 'rescue') {
  run('RESCUE', lvl => ({ ...getRescueLevelConfig(lvl), mission: true }), (cfg, types) => {
    const targetType = types[cfg.targetSlot];
    return { target: cfg.targetCount, gain: res => res.totalTypeCounts[targetType] || 0 };
  });
}

if (CHECK) {
  if (violations.length) {
    console.log(`
FAIL - ${violations.length} normal level(s) out of band:`);
    violations.forEach(v => console.log('  ' + v));
    process.exit(1);
  }
  console.log(`
OK - every normal level from ${CHECK_FROM} is inside ${MIN_WIN}-${MAX_WIN}% for the aware bot.`);
}
