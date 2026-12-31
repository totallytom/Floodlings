// The account level: XP, what it gates and the village goals. Plain functions,
// so they run under Node. Not the map level: this one never goes down.
import { VILLAGE } from './config.js';
import { TRACKS } from '../research.js';
import { statOf } from '../villagers.js';

// The animals that come from levels, before the first mission (see animals.js,
// which loads pictures and so can't be read from here under Node).
const BAKERS = 6;

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));
const { maxLevel, firstLevelXp, stepXp, clearXp, goals: GOALS, goalsShown } = VILLAGE.account;

// XP needed in total to reach a level.
export const xpFor = (level) => firstLevelXp * (level - 1) + (stepXp * (level - 1) * (level - 2)) / 2;

// The saved account, repaired. `cleared` is the most levels ever counted in
// each mode, so restarting a mode neither takes XP away nor pays it twice.
export function cleanAccount(saved) {
  return {
    ...saved,
    xp: whole(saved?.xp),
    avatar: typeof saved?.avatar === 'string' ? saved.avatar : null, // profile picture
    guideDone: saved?.guideDone === true, // the first-time guide
    levelPaid: Math.max(1, whole(saved?.levelPaid)), // the last level rewarded
    cleared: saved?.cleared ? { levels: whole(saved.cleared.levels), rescue: whole(saved.cleared.rescue) } : null,
    mission: Number.isInteger(saved?.mission) ? saved.mission : null, // the open one's animal
    goals: Array.isArray(saved?.goals) ? [...new Set(saved.goals.filter(x => typeof x === 'string'))] : [],
  };
}

export const totalXp = (village) => {
  const { xp, cleared } = village.account;
  return xp + clearXp * ((cleared?.levels ?? 0) + (cleared?.rescue ?? 0));
};

export function accountLevel(village) {
  const xp = totalXp(village);
  let level = 1;
  while (level < maxLevel && xp >= xpFor(level + 1)) level++;
  return level;
}

// Counts newly cleared levels. The first count also lifts a village that
// already owns upgrades to at least the level they ask for.
export function recordClears(village, { levels, rescue }) {
  const account = village.account;
  const before = account.cleared;
  const cleared = {
    levels: Math.max(before?.levels ?? 0, whole(levels)),
    rescue: Math.max(before?.rescue ?? 0, whole(rescue)),
  };
  if (before && cleared.levels === before.levels && cleared.rescue === before.rescue) return village;
  let { xp } = account;
  if (!before) {
    const owned = Math.max(
      VILLAGE.cityLevels[(village.cityLevel || 1) - 1]?.account ?? 1,
      VILLAGE.libraryLevels[(village.libraryLevel || 1) - 1]?.account ?? 1,
    );
    xp += Math.max(0, xpFor(owned) - xp - clearXp * (cleared.levels + cleared.rescue));
  }
  return { ...village, account: { ...account, xp, cleared } };
}

// How far along a goal is.
export function goalProgress(village, goal) {
  const made = village.baking.made ?? {};
  switch (goal.kind) {
    case 'decor': return Object.values(village.decor.bought).reduce((a, b) => a + b, 0) - village.decor.stored.length;
    case 'house': return village.residents.housed.length;
    case 'skilled': return Object.keys(village.villagers ?? {}).filter(type => statOf(village.villagers, type).level >= goal.at).length;
    case 'research': return TRACKS.reduce((sum, track) => sum + (village.research?.[track.id] ?? 0), 0);
    case 'workshops': return VILLAGE.shops.filter(s => s.workshop && village.shops[s.id]?.level > 0).length;
    case 'path': return village.paths.length;
    case 'job': return Object.values(village.floodlings).filter(Boolean).length + Object.keys(village.residents.jobs).length;
    case 'bake': return made[goal.item] ?? 0;
    case 'baked': return Object.values(made).reduce((a, b) => a + b, 0);
    case 'shop': return village.shops[goal.shop]?.level ?? 0;
    case 'shops': return Math.min(...VILLAGE.shops.filter(s => !s.type && !s.workshop).map(s => village.shops[s.id]?.level ?? 0));
    default: return 0;
  }
}

// The goals on show: the first ones not yet claimed that the level has opened.
// With none open, the next one shows early, so there's always something to do.
export function activeGoals(village) {
  const level = accountLevel(village);
  const left = GOALS.filter(g => !village.account.goals.includes(g.id));
  const open = left.filter(g => g.level <= level);
  return (open.length ? open : left.slice(0, 1))
    .slice(0, goalsShown)
    .map(g => {
      const have = Math.max(0, Math.min(g.target, goalProgress(village, g)));
      return { ...g, have, met: have >= g.target };
    });
}

export function claimGoal(village, id) {
  const goal = activeGoals(village).find(g => g.id === id);
  if (!goal?.met) return village;
  const { account } = village;
  return { ...village, leaves: village.leaves + (goal.leaves ?? 0), account: { ...account, xp: account.xp + goal.xp, goals: [...account.goals, id] } };
}

// Rescue missions. `rescued` counts the zoo, so it's also the next animal.

// The next mission and what stands in its way, or null when everyone is home.
export function nextMission(village, rescued) {
  const animal = Math.max(BAKERS, rescued);
  const mission = VILLAGE.missions[animal - BAKERS];
  if (!mission) return null;
  const open = village.account.mission === animal;
  const items = Object.entries(mission.items).map(([id, need]) => ({ id, need, have: village.baking.pantry[id] ?? 0 }));
  const needBakers = rescued < BAKERS;
  const needLevel = accountLevel(village) < mission.level;
  const needShops = (mission.shops ?? []).filter(id => !(village.shops[id]?.level > 0));
  const ready = !open && !needBakers && !needLevel && !needShops.length && items.every(i => i.have >= i.need);
  return { ...mission, animal, items, open, needBakers, needLevel, needShops, ready };
}

// Spends the items. The mission then stays open until it's won.
export function openMission(village, rescued) {
  const next = nextMission(village, rescued);
  if (!next?.ready) return village;
  const pantry = { ...village.baking.pantry };
  for (const { id, need } of next.items) pantry[id] -= need;
  return { ...village, baking: { ...village.baking, pantry }, account: { ...village.account, mission: next.animal } };
}

// Once the animal is in the zoo, closes its mission and pays the XP.
export function settleMission(village, rescued) {
  const { account } = village;
  if (account.mission == null || rescued <= account.mission) return village;
  return { ...village, account: { ...account, mission: null, xp: account.xp + VILLAGE.missionXp } };
}

// The reward waiting for levels reached and not yet collected, or null.
export function levelUpReward(village) {
  const { levelPaid = 1, cleared } = village.account;
  const level = accountLevel(village);
  // Not before the cleared levels are counted: the level isn't known yet.
  if (!cleared || level <= levelPaid) return null;
  let sum = 0;
  for (let n = levelPaid + 1; n <= level; n++) sum += n;
  return { level, levels: level - levelPaid, leaves: sum * VILLAGE.levelUp.leaves, coins: sum * VILLAGE.levelUp.coins };
}

export function claimLevelUp(village) {
  const reward = levelUpReward(village);
  if (!reward) return village;
  return {
    ...village,
    leaves: village.leaves + reward.leaves,
    coins: village.coins + reward.coins,
    account: { ...village.account, levelPaid: reward.level },
  };
}

export const setAvatar = (village, avatar) => (village.account.avatar === avatar
  ? village
  : { ...village, account: { ...village.account, avatar } });

export const finishGuide = (village) => (village.account.guideDone
  ? village
  : { ...village, account: { ...village.account, guideDone: true } });

// What a won level moved, from the XP and zoo count before it.
export function resultOf(village, before, rescued) {
  const level = accountLevel(village);
  const top = level >= VILLAGE.account.maxLevel;
  return {
    level,
    top,
    xp: Math.max(0, totalXp(village) - before.xp),
    have: totalXp(village) - xpFor(level),
    need: top ? 1 : xpFor(level + 1) - xpFor(level),
    animal: rescued > before.rescued ? rescued - 1 : null,
    ready: activeGoals(village).filter(g => g.met),
  };
}
