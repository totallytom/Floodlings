// Village rules as plain functions: no React, no storage, so they run under
// Node (see scripts/test-village.js).
import { VILLAGE } from './config.js';
import { accountLevel, cleanAccount } from './account.js';
import { cleanBaking } from './baking.js';
import { RESEARCH_COSTS, RESEARCH_MAX, TRACKS } from '../research.js';

// 2 added villager wishes, 3 replaced them with residents, 4 added City Hall
// levels, 5 Library research, 6 paths, 7 baking,
// 8 account. A build that only knows an older version leaves a newer save alone.
export const SAVE_VERSION = 8;

const count = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function isVillageUnlocked(completedLevels) {
  return count(completedLevels) >= VILLAGE.unlockAfterLevel;
}

export function startingCoins(completedLevels) {
  const { perCompletedLevel, max } = VILLAGE.startingCoins;
  return Math.min(max, Math.floor(count(completedLevels)) * perCompletedLevel);
}

// A brand-new village. `completedLevels` is the player's progress at that
// moment: veterans get their starting coins here, exactly once, because this
// only runs when there is no save yet.
export function newVillage(completedLevels = 0) {
  return {
    version: SAVE_VERSION,
    opened: false,
    cityLevel: 1,
    libraryLevel: 1,
    research: cleanResearch(),
    leaves: 0,
    coins: startingCoins(completedLevels),
    paidUntil: null, // time (ms) income has been paid up to
    pending: 0, // coins earned while away, waiting to be collected
    boostUntil: null, // time (ms) the ad's income boost ends
    floodlings: Object.fromEntries(VILLAGE.floodlings.map(f => [f, null])), // shop id or null
    shops: Object.fromEntries(VILLAGE.shops.map(s => [s.id, { level: 0 }])),
    residents: cleanResidents(),
    layout: {}, // where the player has put things: id -> grid cell
    decor: cleanDecor(),
    paths: [], // laid squares, "i,j" (see paths.js)
    baking: cleanBaking(),
    account: cleanAccount(),
  };
}

// City Hall's level, and the limits that come with it.
export const cityLevel = (village) => Math.min(VILLAGE.cityLevels.length, Math.max(1, Math.floor(count(village?.cityLevel))));
export const limits = (village) => VILLAGE.cityLevels[cityLevel(village) - 1];

// The level City Hall could be upgraded to, or null at the top.
export function nextCity(village) {
  const next = VILLAGE.cityLevels[cityLevel(village)];
  if (!next) return null;
  // `locked`: the account level isn't there yet.
  const locked = accountLevel(village) < next.account;
  return { level: cityLevel(village) + 1, ...next, locked, affordable: !locked && village.coins >= next.cost };
}

// Upgrades City Hall if the coins are there. The time before is paid under the
// old level's offline limit.
export function buyCity(village, now) {
  const paid = accrue(village, now);
  const next = nextCity(paid);
  if (!next?.affordable) return { village: paid, bought: false };
  return { village: { ...paid, coins: paid.coins - next.cost, cityLevel: next.level }, bought: true };
}

export const libraryLevel = (village) => Math.min(VILLAGE.libraryLevels.length, Math.max(1, Math.floor(count(village?.libraryLevel))));
export const researchLevel = (village, id) => Math.min(RESEARCH_MAX, Math.floor(count(village?.research?.[id])));

// Tracks this build doesn't know about are carried through.
function cleanResearch(saved) {
  const out = { ...saved };
  for (const { id } of TRACKS) out[id] = researchLevel({ research: saved }, id);
  return out;
}

// The next step of a track, or null if it's fully researched. `lock` says what
// is in the way besides the price: the animal isn't rescued yet ('animal') or
// the Library is too low ('library'). `rescued` counts the rescued animals.
export function nextResearch(village, id, rescued) {
  const track = TRACKS.find(x => x.id === id);
  const level = researchLevel(village, id) + 1;
  if (!track || level > RESEARCH_MAX) return null;
  const cost = RESEARCH_COSTS[level - 1];
  const lock = track.animal != null && !(rescued > track.animal) ? 'animal'
    : level > VILLAGE.libraryLevels[libraryLevel(village) - 1].researchMax ? 'library'
    : null;
  return { level, cost, lock, affordable: !lock && village.leaves >= cost };
}

export function buyResearch(village, id, rescued) {
  const next = nextResearch(village, id, rescued);
  if (!next?.affordable) return village;
  return { ...village, leaves: village.leaves - next.cost, research: { ...village.research, [id]: next.level } };
}

export function nextLibrary(village) {
  const next = VILLAGE.libraryLevels[libraryLevel(village)];
  if (!next) return null;
  const locked = accountLevel(village) < next.account;
  return { level: libraryLevel(village) + 1, ...next, locked, affordable: !locked && village.coins >= next.cost };
}

export function buyLibrary(village, now) {
  const paid = accrue(village, now);
  const next = nextLibrary(paid);
  if (!next?.affordable) return { village: paid, bought: false };
  return { village: { ...paid, coins: paid.coins - next.cost, libraryLevel: next.level }, bought: true };
}

const residentConfig = (id) => VILLAGE.residents.find(r => r.id === id);

// `arrived` counts from the top of the resident list, `housed` lists the ids
// with a house and `jobs` maps a resident to the shop they work at.
function cleanResidents(saved) {
  const arrived = Math.min(VILLAGE.residents.length, Math.floor(count(saved?.arrived)));
  const here = VILLAGE.residents.slice(0, arrived).map(r => r.id);
  const housed = here.filter(id => Array.isArray(saved?.housed) && saved.housed.includes(id));
  return { ...saved, arrived, housed, jobs: { ...saved?.jobs } };
}

// Saves from before residents had villager wishes. A granted one is kept as a
// decoration of the player's own, on the same spot.
function keepWishes(village) {
  const { wishes, ...rest } = village;
  if (!wishes) return village;
  const bought = { ...rest.decor.bought };
  const layout = { ...rest.layout };
  for (const id of Object.keys(wishes.built ?? {})) {
    const kind = id === 'flowerbed' ? 'flowers' : id;
    bought[kind] = (bought[kind] ?? 0) + 1;
    if (layout[id]) layout[`${kind}_${bought[kind]}`] = layout[id];
    delete layout[id];
  }
  return { ...rest, layout, decor: { ...rest.decor, bought } };
}

// `bought` counts decorations by kind, `stored` lists the ones put away.
function cleanDecor(saved) {
  const bought = {};
  for (const [kind, n] of Object.entries(saved?.bought ?? {})) bought[kind] = Math.floor(count(n));
  const stored = Array.isArray(saved?.stored) ? saved.stored.filter(x => typeof x === 'string') : [];
  return { ...saved, bought, stored: [...new Set(stored)] };
}

// Repairs a loaded save without dropping anything: fields this build doesn't
// know about are carried through, and bad numbers become 0.
export function cleanVillage(saved) {
  const shops = { ...saved.shops };
  for (const shop of VILLAGE.shops) {
    const level = Math.floor(count(shops[shop.id]?.level));
    shops[shop.id] = { ...shops[shop.id], level: Math.min(shop.levels.length, level) };
  }
  // Only owned shops have jobs, and only as many as their level gives.
  const residents = cleanResidents(saved.residents);
  const floodlings = { ...saved.floodlings };
  const filled = {};
  const take = (shopId) => {
    const free = (filled[shopId] ?? 0) < jobSlots(shops[shopId]?.level ?? 0);
    if (free) filled[shopId] = (filled[shopId] ?? 0) + 1;
    return free;
  };
  for (const id of VILLAGE.floodlings) floodlings[id] = take(floodlings[id]) ? floodlings[id] : null;
  for (const [id, shopId] of Object.entries(residents.jobs)) {
    if (!residents.housed.includes(id) || !take(shopId)) delete residents.jobs[id];
  }
  return keepWishes({
    ...saved,
    version: SAVE_VERSION,
    opened: saved.opened === true,
    cityLevel: cityLevel(saved),
    libraryLevel: libraryLevel(saved),
    research: cleanResearch(saved.research),
    leaves: Math.floor(count(saved.leaves)),
    coins: count(saved.coins),
    paidUntil: count(saved.paidUntil) || null,
    pending: count(saved.pending),
    boostUntil: count(saved.boostUntil) || null,
    floodlings,
    shops,
    decor: cleanDecor(saved.decor),
    baking: cleanBaking(saved.baking),
    account: cleanAccount(saved.account),
    paths: [...new Set(Array.isArray(saved.paths) ? saved.paths.filter(k => typeof k === 'string' && /^-?\d+,-?\d+$/.test(k)) : [])],
    // Spots are checked when they're drawn (see grid.js).
    layout: saved.layout && typeof saved.layout === 'object' ? { ...saved.layout } : {},
    residents,
  });
}

// Placeholder art for a shop: null while it's still an empty plot, then the
// level 1, 3 or 5 picture.
export function shopArtName(shopId, level) {
  if (level < 1) return null;
  return `${shopId}_${level >= 5 ? 5 : level >= 3 ? 3 : 1}`;
}

const shopConfig = (id) => VILLAGE.shops.find(s => s.id === id);

// `workers` is how many work there.
export function shopIncome(shopId, level, workers = 0) {
  if (level < 1) return 0;
  const base = shopConfig(shopId).levels[level - 1].coinsPerMinute;
  const n = Number(workers);
  return n > 0 ? base * (1 + VILLAGE.floodlingBonus + VILLAGE.extraWorkerBonus * (n - 1)) : base;
}

export function jobSlots(level) {
  return VILLAGE.jobs.find(j => level >= j.fromLevel)?.slots ?? 0;
}

// The shop a Floodling or resident works at, or null.
export function jobOf(village, id) {
  return (VILLAGE.floodlings.includes(id) ? village.floodlings[id] : village.residents.jobs[id]) ?? null;
}

// Everyone who can take a job: the Floodlings, and residents with a house.
export function workerIds(village) {
  return [...VILLAGE.floodlings, ...village.residents.housed];
}

export function workersAt(village, shopId) {
  return workerIds(village).filter(id => jobOf(village, id) === shopId);
}

export function incomePerMinute(village) {
  return VILLAGE.shops.reduce((sum, s) => sum + shopIncome(s.id, village.shops[s.id].level, workersAt(village, s.id).length), 0);
}

// Pays the income earned since the last payment, at the current rate, for at
// most City Hall's offline hours. If the clock moved backwards nothing is paid and the
// count restarts from the new time. Call it before anything changes the rate.
export function accrue(village, now) {
  const since = village.paidUntil ?? now;
  const ms = Math.max(0, Math.min(now - since, limits(village).offlineHours * 3600000));
  // A boost can never have longer left than a fresh one, whatever the clock says.
  const boostUntil = village.boostUntil && Math.min(village.boostUntil, now + boostMs());
  const boosted = boostUntil ? Math.max(0, Math.min(since + ms, boostUntil) - since) : 0;
  const paidMinutes = (ms + boosted * (VILLAGE.incomeBoost.multiplier - 1)) / 60000;
  return { ...village, coins: village.coins + incomePerMinute(village) * paidMinutes, paidUntil: now, boostUntil };
}

const boostMs = () => VILLAGE.incomeBoost.minutes * 60000;

export function boostLeftMs(village, now) {
  return Math.max(0, Math.min(boostMs(), (village.boostUntil ?? 0) - now));
}

// Starts the boost. One that's already running isn't extended.
export function startBoost(village, now) {
  if (boostLeftMs(village, now) > 0) return village;
  return { ...accrue(village, now), boostUntil: now + boostMs() };
}

// What the player can buy next for a shop: unlocking it (paid in leaves), the
// next upgrade (paid in coins), or null when it's at the top level.
export function nextPurchase(village, shopId) {
  const shop = shopConfig(shopId);
  const level = village.shops[shopId].level;
  if (level >= shop.levels.length) return null;
  const next = level + 1;
  const unlock = level === 0;
  const currency = unlock ? 'leaves' : 'coins';
  const cost = unlock ? shop.unlockLeaves : shop.levels[next - 1].upgradeCost;
  const needs = shop.levels[next - 1].account ?? 1;
  const locked = accountLevel(village) < needs;
  return {
    level: next,
    needs,
    locked,
    unlock,
    currency,
    cost,
    reward: VILLAGE.upgradeRewards[next] ?? null,
    affordable: !locked && village[currency] >= cost,
  };
}

// Buys it if the player can pay. `reward` is the boosters to add to the
// inventory, if this level gives any.
export function buyNext(village, shopId, now) {
  const paid = accrue(village, now);
  const next = nextPurchase(paid, shopId);
  if (!next?.affordable) return { village: paid, bought: false, reward: null };
  return {
    village: {
      ...paid,
      [next.currency]: paid[next.currency] - next.cost,
      shops: { ...paid.shops, [shopId]: { ...paid.shops[shopId], level: next.level } },
    },
    bought: true,
    reward: next.reward,
  };
}

// Leaves still owed for one level attempt. A win pays a leaf per tile cleared, a
// loss pays lossShare of that. `alreadyPaid` covers a player who lost, was paid,
// then continued with an ad or booster: they only get the difference.
export function leavesDue(tilesCleared, won, alreadyPaid = 0) {
  const { perTileCleared, lossShare } = VILLAGE.leaves;
  const full = count(tilesCleared) * perTileCleared;
  const total = Math.floor(full * (won ? 1 : lossShare) + 1e-9);
  return Math.max(0, total - count(alreadyPaid));
}

const withJob = (village, id, shopId) => (VILLAGE.floodlings.includes(id)
  ? { ...village, floodlings: { ...village.floodlings, [id]: shopId } }
  : { ...village, residents: { ...village.residents, jobs: { ...village.residents.jobs, [id]: shopId } } });

// Gives a worker a job, moving them from wherever they were; a null shop sends
// them home. A shop with one job swaps its worker; a full bigger one refuses.
export function setJob(village, id, shopId, now) {
  if (!workerIds(village).includes(id) || jobOf(village, id) === shopId) return village;
  const slots = shopId == null ? 0 : jobSlots(village.shops[shopId]?.level ?? 0);
  if (shopId != null && !slots) return village;
  const there = shopId == null ? [] : workersAt(village, shopId);
  if (shopId != null && there.length >= slots && slots > 1) return village;
  let next = accrue(village, now);
  if (shopId != null && there.length >= slots) next = withJob(next, there[0], null);
  return withJob(next, id, shopId);
}

// The next resident who could come home, or null when the town has no more room
// for now.
export function nextResident(village) {
  const { arrived } = village.residents;
  return arrived < limits(village).residents ? VILLAGE.residents[arrived] : null;
}

// An animal has to be in the zoo (`rescued` counts it) before it can move in.
export function inviteResident(village, rescued = Infinity) {
  const next = nextResident(village);
  if (!next || village.residents.arrived >= rescued || village.leaves < next.leaves) return village;
  return { ...village, leaves: village.leaves - next.leaves, residents: { ...village.residents, arrived: village.residents.arrived + 1 } };
}

// Called when the app is opened or returns to the front. Income from a longer
// absence is set aside for the "Welcome back" screen; a short one goes straight
// into the coins. The cap and the clock rule are accrue()'s.
export function comeBack(village, now) {
  const paid = accrue(village, now);
  const away = now - (village.paidUntil ?? now);
  if (away < VILLAGE.welcomeBackAfterMinutes * 60000) return paid;
  return { ...paid, coins: village.coins, pending: village.pending + (paid.coins - village.coins) };
}

// `multiplier` is 2 when the player has earned the double-earnings ad reward.
export function collectPending(village, multiplier = 1) {
  if (!(village.pending > 0)) return village;
  return { ...village, coins: village.coins + village.pending * multiplier, pending: 0 };
}
