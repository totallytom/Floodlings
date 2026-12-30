// Villager levels: each animal grows the more it's used, and a higher level
// makes its power stronger. Plain data and functions, shared by the game, the
// Library, the Zoo and the balance simulator.
//
// Saved as { [roster number]: { tiles, fired } }; XP and level come from those.
export const VILLAGER = {
  xpAt: [0, 100, 300, 600, 1000, 1500, 2400, 3500, 4600, 6000], // total XP for levels 1-10
  fireXp: 25, // each time its power fires (a tile cleared is 1)
  tierAt: [3, 6, 10], // levels where the power gets stronger
};

const whole = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export function statOf(villagers, type) {
  const tiles = whole(villagers?.[type]?.tiles);
  const fired = whole(villagers?.[type]?.fired);
  const xp = tiles + fired * VILLAGER.fireXp;
  let level = 1;
  while (level < VILLAGER.xpAt.length && xp >= VILLAGER.xpAt[level]) level++;
  const tier = VILLAGER.tierAt.filter(at => level >= at).length; // 0 to 3
  return { tiles, fired, xp, level, tier, max: level === VILLAGER.xpAt.length, from: VILLAGER.xpAt[level - 1], next: VILLAGER.xpAt[level] ?? null };
}

export const tierOf = (villagers, type) => statOf(villagers, type).tier;

// Adds one move's play: `tiles` is { type: cleared }, `fired` the powers that
// went off, each with its animal's `type`.
export function addUse(villagers, tiles, fired = []) {
  const out = { ...villagers };
  const add = (type, t, f) => {
    out[type] = { ...out[type], tiles: whole(out[type]?.tiles) + t, fired: whole(out[type]?.fired) + f };
  };
  for (const [type, n] of Object.entries(tiles ?? {})) add(type, whole(n), 0);
  for (const { type } of fired) add(type, 0, 1);
  return out;
}

// The most used villagers, by XP.
export function favourites(villagers, count = 3) {
  return Object.keys(villagers ?? {}).map(Number)
    .map(type => ({ type, ...statOf(villagers, type) }))
    .filter(v => v.xp > 0)
    .sort((a, b) => b.xp - a.xp || a.type - b.type)
    .slice(0, count);
}
