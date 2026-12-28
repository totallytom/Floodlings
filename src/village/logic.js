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
  return {
    ...saved,
    version: SAVE_VERSION,
    opened: saved.opened === true,
    leaves: Math.floor(count(saved.leaves)),
    coins: count(saved.coins),
    shops,
  };
}

// Placeholder art for a shop: null while it's still an empty plot, then the
// level 1, 3 or 5 picture.
export function shopArtName(shopId, level) {
  if (level < 1) return null;
  return `${shopId}_${level >= 5 ? 5 : level >= 3 ? 3 : 1}`;
}
