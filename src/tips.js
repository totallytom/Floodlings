// First-time tips: which ones there are and which a player has already earned
// the right to skip. Plain data and functions, so they run under Node.
import { VILLAGE } from './village/config.js';

export const TIPS = ['puzzle', 'charge', 'bakery', 'teahouse', 'voyage', 'job', 'house', 'workshop', 'rescue'];

export const cleanTips = (saved) => (Array.isArray(saved) ? saved.filter(id => TIPS.includes(id)) : []);

// Features a player used before tips existed, so an update doesn't explain them.
export function knownTips(completedLevels, village) {
  const some = (list) => Object.values(list ?? {}).some(n => n > 0);
  const used = {
    puzzle: completedLevels > 0,
    charge: completedLevels > 0,
    bakery: village?.baking?.quickDone || village?.baking?.ovens?.length > 0 || some(village?.baking?.made),
    teahouse: village?.spheres > 0 || village?.brews?.length > 0 || some(village?.research),
    voyage: village?.planks > 0 || Object.keys(village?.voyages ?? {}).length > 0,
    job: village?.residents?.housed?.length > 0,
    house: Object.keys(village?.residents?.levels ?? {}).length > 0,
    workshop: VILLAGE.shops.some(s => s.workshop && village?.shops?.[s.id]?.level > 0),
    rescue: !!village?.account?.mission || village?.residents?.arrived > VILLAGE.baking.items.length,
  };
  return TIPS.filter(id => used[id]);
}
