// Village rules as plain functions: no React, no storage, so they run under
// Node (see scripts/test-village.js).
import { VILLAGE } from './config.js';

export const SAVE_VERSION = 1;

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
    leaves: 0,
    coins: startingCoins(completedLevels),
    paidUntil: null, // time (ms) income has been paid up to
    pending: 0, // coins earned while away, waiting to be collected
    boostUntil: null, // time (ms) the ad's income boost ends
    floodlings: Object.fromEntries(VILLAGE.floodlings.map(f => [f, null])), // shop id or null
    shops: Object.fromEntries(VILLAGE.shops.map(s => [s.id, { level: 0 }])),
  };
}

// Repairs a loaded save without dropping anything: fields this build doesn't
// know about are carried through, and bad numbers become 0.
export function cleanVillage(saved) {
  const shops = { ...saved.shops };
  for (const shop of VILLAGE.shops) {
    const level = Math.floor(count(shops[shop.id]?.level));
    shops[shop.id] = { ...shops[shop.id], level: Math.min(shop.levels.length, level) };
  }
  // A Floodling can only work in an owned shop, one per shop.
  const floodlings = { ...saved.floodlings };
  const taken = new Set();
  for (const id of VILLAGE.floodlings) {
    const at = floodlings[id];
    const valid = shops[at]?.level > 0 && !taken.has(at);
    floodlings[id] = valid ? at : null;
    if (valid) taken.add(at);
  }
  return {
    ...saved,
    version: SAVE_VERSION,
    opened: saved.opened === true,
    leaves: Math.floor(count(saved.leaves)),
    coins: count(saved.coins),
    paidUntil: count(saved.paidUntil) || null,
    pending: count(saved.pending),
    boostUntil: count(saved.boostUntil) || null,
    floodlings,
    shops,
  };
}

// Placeholder art for a shop: null while it's still an empty plot, then the
// level 1, 3 or 5 picture.
export function shopArtName(shopId, level) {
  if (level < 1) return null;
  return `${shopId}_${level >= 5 ? 5 : level >= 3 ? 3 : 1}`;
}

const shopConfig = (id) => VILLAGE.shops.find(s => s.id === id);

export function shopIncome(shopId, level, staffed = false) {
  if (level < 1) return 0;
  const base = shopConfig(shopId).levels[level - 1].coinsPerMinute;
  return staffed ? base * (1 + VILLAGE.floodlingBonus) : base;
}

// Which Floodling works in a shop, or null.
export function floodlingAt(village, shopId) {
  return VILLAGE.floodlings.find(f => village.floodlings[f] === shopId) ?? null;
}

export function incomePerMinute(village) {
  return VILLAGE.shops.reduce((sum, s) => sum + shopIncome(s.id, village.shops[s.id].level, !!floodlingAt(village, s.id)), 0);
}

// Pays the income earned since the last payment, at the current rate, for at
// most offlineCapHours. If the clock moved backwards nothing is paid and the
// count restarts from the new time. Call it before anything changes the rate.
export function accrue(village, now) {
  const since = village.paidUntil ?? now;
  const ms = Math.max(0, Math.min(now - since, VILLAGE.offlineCapHours * 3600000));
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
  return {
    level: next,
    unlock,
    currency,
    cost,
    reward: VILLAGE.upgradeRewards[next] ?? null,
    affordable: village[currency] >= cost,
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

// Puts a Floodling to work in a shop, moving them from wherever they were and
// freeing whoever was there. A null floodlingId just empties the shop.
export function assignFloodling(village, floodlingId, shopId, now) {
  if (!(village.shops[shopId]?.level > 0)) return village;
  const paid = accrue(village, now);
  const floodlings = { ...paid.floodlings };
  for (const id of VILLAGE.floodlings) {
    if (floodlings[id] === shopId) floodlings[id] = null;
  }
  if (VILLAGE.floodlings.includes(floodlingId)) floodlings[floodlingId] = shopId;
  return { ...paid, floodlings };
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
