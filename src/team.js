// The team: which villagers are on the board. What makes a level tricky, who
// helps with it, and the team to suggest. Plain data and functions.
// Animals are roster numbers (animals.js, which never reorders).
import { POWER } from './abilities.js';
import { isHardLevel, RUSH } from './constants.js';
import { statOf } from './villagers.js';

const HARD_FROM = 16; // LEVELS_RHYTHM_FROM in constants.js

// Who helps with each trait, best first.
export const HELPERS = {
  fast: [7, 17, 13, 20], // penguin, sloth, duck, polar bear
  drift: [0, 4, 2], // tiger, zebra, flamingo: wide clears break logs
  score: [11, 16, 5], // owl, hamster, chameleon
};

// Up to two things that make this Levels mode level what it is, worst first.
export function traitsFor(level) {
  const traits = [];
  if (isHardLevel(level, HARD_FROM)) traits.push('score');
  if (level >= RUSH.driftwood.fromLevel) traits.push('drift');
  if (level >= RUSH.speed.fromLevel) traits.push('fast');
  return traits.slice(0, 2);
}

// Tiles each animal needs for a power tile on this level: helpers charge twice
// as fast. `level` is null outside Levels mode.
export function chargeNeed(level) {
  const helpers = level == null ? [] : traitsFor(level).flatMap(trait => HELPERS[trait]);
  return (type) => (helpers.includes(type) ? POWER.helperCharge : POWER.charge);
}

// `size` villagers from the `rescued` ones: a helper for each trait first, then
// the last team, today's star and the most used.
export function recommendTeam({ size, rescued, traits = [], saved = [], featured = null, villagers }) {
  const owned = Array.from({ length: rescued }, (_, i) => i);
  const used = [...owned].sort((a, b) => statOf(villagers, b).xp - statOf(villagers, a).xp || b - a);
  const helpers = traits.map(trait => HELPERS[trait].find(i => i < rescued));
  const rest = traits.flatMap(trait => HELPERS[trait]);
  const wanted = [...helpers, ...(saved ?? []), featured, ...rest, ...used];
  const team = [...new Set(wanted.filter(i => Number.isInteger(i) && i >= 0 && i < rescued))];
  return team.slice(0, size).sort((a, b) => a - b);
}

// The board's animals when the player has a team: `required` (a rescue target)
// always, then the team, filled from the usual palette if it's short.
export function teamTypes(team, size, rescued, palette, required = []) {
  const picked = (team ?? []).filter(i => Number.isInteger(i) && i >= 0 && i < rescued);
  if (!picked.length) return null;
  return [...new Set([...required, ...picked, ...palette])].slice(0, size).sort((a, b) => a - b);
}
