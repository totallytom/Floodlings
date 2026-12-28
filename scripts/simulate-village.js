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
import { accrue, incomePerMinute, inviteResident, jobSlots, nextResident, setJob, buyNext, newVillage, nextPurchase, shopIncome, workerIds, workersAt, jobOf } from '../src/village/logic.js';

const HOUR = 3600000;
const CHECK_INS = [8, 13, 21];
const SESSION_MINUTES = 10;

export const PROFILES = {
  'bakery only': { teahouse: Infinity, dock: Infinity },
  'typical (tea day 2, dock day 4)': { teahouse: 24, dock: 72 },
  'all shops from the start': { teahouse: 0, dock: 0 },
};

// Returns hours from the village opening until each bakery level.
// `floodlings` puts a Floodling to work in each shop as soon as it's owned.
export function simulate(profile, { floodlings = true, days = 30 } = {}) {
  const start = 8 * HOUR;
  let village = { ...newVillage(0), leaves: Infinity, paidUntil: start };
  const reached = {};

  for (let day = 0; day < days; day++) {
    for (const hour of CHECK_INS) {
      for (let minute = 0; minute <= SESSION_MINUTES; minute += 0.25) {
        const now = (day * 24 + hour) * HOUR + minute * 60000;
        const hours = (now - start) / HOUR;
        village = accrue(village, now);

        for (const shop of VILLAGE.shops) {
          const open = shop.id === 'bakery' || hours >= profile[shop.id];
          if (open && village.shops[shop.id].level === 0) {
            village = buyNext(village, shop.id, now).village;
            if (floodlings) village = setJob(village, shop.floodling, shop.id, now);
          }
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

// How much of a day's levels each kind of player wins.
export const PLAYERS = { 'casual (3 wins a day)': 3, 'regular (8 wins a day)': 8, 'keen (20 wins a day)': 20 };

// A win pays about 30 leaves at first and about 100 later on.
const winLeaves = (wins) => Math.min(100, 30 + wins * 4);

// Plays the whole village: leaves go on whatever is cheapest (a shop unlock or
// the next resident), coins on the cheapest house or upgrade, and everyone
// takes any free job. Returns the day each milestone happens.
export function playAll(winsPerDay, { days = 120 } = {}) {
  let village = { ...newVillage(0), paidUntil: 8 * HOUR };
  const done = {};
  let wins = 0;
  const mark = (name, day) => { done[name] ??= day; };
  const hire = (now) => {
    for (const id of workerIds(village)) {
      if (jobOf(village, id)) continue;
      const shop = VILLAGE.shops.find(s => workersAt(village, s.id).length < jobSlots(village.shops[s.id].level));
      if (shop) village = setJob(village, id, shop.id, now);
    }
  };

  for (let day = 1; day <= days; day++) {
    for (const [visit, hour] of CHECK_INS.entries()) {
      const now = ((day - 1) * 24 + hour) * HOUR;
      village = accrue(village, now);
      for (let w = visit; w < winsPerDay; w += CHECK_INS.length) village.leaves += winLeaves(wins++);

      for (;;) {
        const locked = VILLAGE.shops.filter(s => village.shops[s.id].level === 0).map(s => ({ id: s.id, cost: s.unlockLeaves }));
        const next = nextResident(village);
        if (next) locked.push({ id: null, cost: next.leaves });
        const pick = locked.sort((a, b) => a.cost - b.cost)[0];
        if (!pick || village.leaves < pick.cost) break;
        village = pick.id ? buyNext(village, pick.id, now).village : inviteResident(village);
      }
      for (;;) {
        hire(now);
        const wanted = VILLAGE.shops
          .filter(s => village.shops[s.id].level > 0 && nextPurchase(village, s.id))
          .map(s => ({ shop: s.id, cost: nextPurchase(village, s.id).cost }));
        const homeless = VILLAGE.residents.slice(0, village.residents.arrived).find(r => !village.residents.housed.includes(r.id));
        if (homeless) wanted.push({ house: homeless.id, cost: homeless.house });
        const pick = wanted.sort((a, b) => a.cost - b.cost)[0];
        if (!pick || village.coins < pick.cost) break;
        village = pick.shop
          ? buyNext(village, pick.shop, now).village
          : { ...village, coins: village.coins - pick.cost, residents: { ...village.residents, housed: [...village.residents.housed, pick.house] } };
      }

      if (village.residents.arrived === VILLAGE.residents.length) mark('all invited', day);
      if (village.residents.housed.length === 3) mark('3 houses', day);
      if (village.residents.housed.length === VILLAGE.residents.length) mark('all housed', day);
      if (VILLAGE.shops.every(s => village.shops[s.id].level > 0)) mark('all shops open', day);
      if (VILLAGE.shops.every(s => village.shops[s.id].level === s.levels.length)) mark('all maxed', day);
    }
  }
  return { ...done, perDay: Math.round(incomePerMinute(village) * 60 * 24) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const show = h => (h == null ? 'never' : h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(0)} h`);
  for (const floodlings of [true, false]) {
    console.log(floodlings ? '\nWith a Floodling in every shop:' : '\nWithout Floodlings:');
    for (const [name, profile] of Object.entries(PROFILES)) {
      const r = simulate(profile, { floodlings });
      console.log(`  ${name.padEnd(34)} L2 ${show(r[2])}  L3 ${show(r[3])}  L4 ${show(r[4])}  L5 ${show(r[5])}`);
    }
  }
  console.log('\nThe whole village (day each thing is done):');
  for (const [name, wins] of Object.entries(PLAYERS)) {
    const r = playAll(wins);
    const day = (k) => (r[k] ? `day ${r[k]}` : 'not in 120 days');
    console.log(`  ${name.padEnd(24)} shops open ${day('all shops open')}, all invited ${day('all invited')}, 3 houses ${day('3 houses')}, all housed ${day('all housed')}, shops maxed ${day('all maxed')}`);
  }
  console.log('\nBakery income per minute by level:', [1, 2, 3, 4, 5].map(l => shopIncome('bakery', l)).join(', '));
}
