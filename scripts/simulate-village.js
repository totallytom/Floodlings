// How long the village takes to build, using the numbers in src/village/config.js.
//
//   node scripts/simulate-village.js
//
// Model: the player checks in at 8:00, 13:00 and 21:00, stays 10 minutes, and
// always saves for the cheapest upgrade among the shops they own. Income is paid
// by the real accrue() rules, so the 8 hour cap applies. Leaves aren't modelled;
// each profile just says when the tea house and dock get unlocked.
import { pathToFileURL } from 'node:url';
import { VILLAGE } from '../src/village/config.js';
import { accrue, buyNext, newVillage, nextPurchase, shopIncome } from '../src/village/logic.js';

const HOUR = 3600000;
const CHECK_INS = [8, 13, 21];
const SESSION_MINUTES = 10;

export const PROFILES = {
  'bakery only': { teahouse: Infinity, dock: Infinity },
  'typical (tea day 2, dock day 4)': { teahouse: 24, dock: 72 },
  'all shops from the start': { teahouse: 0, dock: 0 },
};

// Returns hours from the village opening until each bakery level.
// `floodlings` adds the assignment bonus (stage 4) to every owned shop.
export function simulate(profile, { floodlings = true, days = 30 } = {}) {
  const start = 8 * HOUR;
  const bonus = floodlings ? 1 + VILLAGE.floodlingBonus : 1;
  let village = { ...newVillage(0), leaves: Infinity, paidUntil: start };
  const reached = {};

  for (let day = 0; day < days; day++) {
    for (const hour of CHECK_INS) {
      for (let minute = 0; minute <= SESSION_MINUTES; minute += 0.25) {
        const now = (day * 24 + hour) * HOUR + minute * 60000;
        const hours = (now - start) / HOUR;
        // accrue() pays the base rate; the Floodling bonus is added on top.
        const before = village.coins;
        village = accrue(village, now);
        village.coins += (village.coins - before) * (bonus - 1);

        for (const shop of VILLAGE.shops) {
          const open = shop.id === 'bakery' || hours >= profile[shop.id];
          if (open && village.shops[shop.id].level === 0) village = buyNext(village, shop.id, now).village;
        }
        for (;;) {
          const cheapest = VILLAGE.shops
            .filter(s => village.shops[s.id].level > 0)
            .map(s => ({ id: s.id, next: nextPurchase(village, s.id) }))
            .filter(s => s.next)
            .sort((a, b) => a.next.cost - b.next.cost)[0];
          if (!cheapest?.next.affordable) break;
          village = buyNext(village, cheapest.id, now).village;
          if (cheapest.id === 'bakery') reached[cheapest.next.level] = hours;
        }
      }
    }
  }
  return reached;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const show = h => (h == null ? 'never' : h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(0)} h`);
  for (const floodlings of [true, false]) {
    console.log(floodlings ? '\nWith Floodlings assigned (stage 4):' : '\nWithout Floodlings (what stage 2 plays like):');
    for (const [name, profile] of Object.entries(PROFILES)) {
      const r = simulate(profile, { floodlings });
      console.log(`  ${name.padEnd(34)} L2 ${show(r[2])}  L3 ${show(r[3])}  L4 ${show(r[4])}  L5 ${show(r[5])}`);
    }
  }
  console.log('\nBakery income per minute by level:', [1, 2, 3, 4, 5].map(l => shopIncome('bakery', l)).join(', '));
}
