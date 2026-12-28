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
import { TRACKS } from '../src/research.js';
import { accrue, buyCity, buyLibrary, buyResearch, nextLibrary, nextResearch, nextCity, incomePerMinute, inviteResident, jobSlots, nextResident, setJob, buyNext, newVillage, nextPurchase, shopIncome, workerIds, workersAt, jobOf } from '../src/village/logic.js';
import { accountLevel, activeGoals, claimGoal, nextMission, openMission, recordClears, settleMission } from '../src/village/account.js';
import { collectBake, ovenCount, startBake } from '../src/village/baking.js';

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
// the next resident), and on research once nobody is waiting to move in
// (`researchFirst` lets research compete; every animal counts as rescued), coins on the cheapest house or upgrade, and everyone
// takes any free job. Returns the day each milestone happens.
export function playAll(winsPerDay, { days = 120, researchFirst = false } = {}) {
  let village = { ...newVillage(0), paidUntil: 8 * HOUR };
  const done = {};
  let wins = 0;
  const mark = (name, day) => { done[name] ??= day; };
  let rescued = 4; // the animals in the zoo
  // Collects, claims, plays a mission that's ready (taken as won), then fills
  // the ovens with what the next mission is shortest of.
  const tend = (now, day) => {
    rescued = Math.max(rescued, wins >= 6 ? 6 : wins >= 3 ? 5 : 4);
    for (let i = village.baking.ovens.length - 1; i >= 0; i--) village = collectBake(village, i, now);
    for (const goal of activeGoals(village)) village = claimGoal(village, goal.id);
    for (let next = nextMission(village, rescued); next?.ready; next = nextMission(village, rescued)) {
      village = openMission(village, rescued);
      rescued += 1;
      village = settleMission(village, rescued);
      mark(`animal ${rescued}`, day);
    }
    const next = nextMission(village, Math.max(rescued, 6));
    const planned = {};
    while (village.baking.ovens.length < ovenCount(village)) {
      const short = VILLAGE.baking.items
        .filter(item => item.animal < rescued)
        .map(item => {
          const need = next?.items.find(x => x.id === item.id)?.need ?? 0;
          const have = (village.baking.pantry[item.id] ?? 0) + (planned[item.id] ?? 0);
          return { item, missing: need - have };
        })
        .sort((a, b) => b.missing - a.missing || b.item.hours - a.item.hours)[0].item;
      planned[short.id] = (planned[short.id] ?? 0) + 1;
      village = startBake(village, short.id, rescued, now);
    }
    for (let n = 2; n <= accountLevel(village); n++) mark(`account ${n}`, day);
  };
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
      // Account XP from new levels alone: baking and goals would only speed it up.
      village = recordClears(village, { levels: wins, rescue: 0 });
      // A player decorates and lays a little path most days.
      if (visit === 0) {
        village = {
          ...village,
          decor: { ...village.decor, bought: { flowers: Math.min(40, day) } },
          paths: Array.from({ length: Math.min(200, day * 8) }, (_, i) => `${i},0`),
        };
      }
      tend(now, day);

      for (;;) {
        const locked = VILLAGE.shops.filter(s => village.shops[s.id].level === 0 && !nextPurchase(village, s.id).locked).map(s => ({ id: s.id, cost: s.unlockLeaves }));
        const next = nextResident(village);
        if (next) locked.push({ id: null, cost: next.leaves });
        for (const track of researchFirst || !next ? TRACKS : []) {
          const step = nextResearch(village, track.id, 99);
          if (step && !step.lock) locked.push({ track: track.id, cost: step.cost });
        }
        const pick = locked.sort((a, b) => a.cost - b.cost)[0];
        if (!pick || village.leaves < pick.cost) break;
        if (pick.track) { village = buyResearch(village, pick.track, 99); continue; }
        if (pick.id) village = buyNext(village, pick.id, now).village;
        else if (village.residents.arrived < rescued) village = inviteResident(village, rescued);
        else break;
      }
      for (;;) {
        hire(now);
        const wanted = VILLAGE.shops
          .filter(s => village.shops[s.id].level > 0 && nextPurchase(village, s.id) && !nextPurchase(village, s.id).locked)
          .map(s => ({ shop: s.id, cost: nextPurchase(village, s.id).cost }));
        const homeless = VILLAGE.residents.slice(0, village.residents.arrived).find(r => !village.residents.housed.includes(r.id));
        if (homeless) wanted.push({ house: homeless.id, cost: homeless.house });
        const city = nextCity(village);
        if (city && !city.locked) wanted.push({ city: true, cost: city.cost });
        const library = nextLibrary(village);
        if (library && !library.locked) wanted.push({ library: true, cost: library.cost });
        const pick = wanted.sort((a, b) => a.cost - b.cost)[0];
        if (!pick || village.coins < pick.cost) break;
        if (pick.library) { village = buyLibrary(village, now).village; continue; }
        if (pick.city) { village = buyCity(village, now).village; continue; }
        village = pick.shop
          ? buyNext(village, pick.shop, now).village
          : { ...village, coins: village.coins - pick.cost, residents: { ...village.residents, housed: [...village.residents.housed, pick.house] } };
      }

      if (village.residents.arrived === VILLAGE.cityLevels[0].residents) mark('all invited', day);
      if (village.libraryLevel >= 2) mark('library 2', day);
      if (village.libraryLevel >= 3) mark('library 3', day);
      if (TRACKS.every(x => village.research[x.id] === 3)) mark('all researched', day);
      if (village.cityLevel >= 2) mark('city 2', day);
      if (village.cityLevel >= 3) mark('city 3', day);
      if (village.residents.housed.length === VILLAGE.residents.length) mark('town full', day);
      if (village.residents.housed.length === 3) mark('3 houses', day);
      if (village.residents.housed.length >= VILLAGE.cityLevels[0].residents) mark('all housed', day);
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
  console.log('\nAnimals and account level (day reached):');
  for (const [name, wins] of Object.entries(PLAYERS)) {
    const r = playAll(wins);
    const animals = VILLAGE.missions.map((_, i) => r[`animal ${i + 7}`] ?? '-').join(' ');
    const levels = [5, 10, 15, 20, 30].map(n => `L${n} ${r[`account ${n}`] ?? '-'}`).join(', ');
    console.log(`  ${name}\n    animals 7 to 22: ${animals}\n    ${levels}`);
  }
  console.log('\nThe whole village (day each thing is done):');
  for (const researchFirst of [false, true]) for (const [name, wins] of Object.entries(PLAYERS)) {
    if (name === Object.keys(PLAYERS)[0]) console.log(researchFirst ? ' Buying research as soon as it is cheapest:' : ' Residents before research:');
    const r = playAll(wins, { researchFirst });
    const day = (k) => (r[k] ? `day ${r[k]}` : 'not in 120 days');
    console.log(`  ${name.padEnd(24)} shops open ${day('all shops open')}, all invited ${day('all invited')}, 3 houses ${day('3 houses')}, all housed ${day('all housed')}, shops maxed ${day('all maxed')}, City Hall 2 ${day('city 2')}, City Hall 3 ${day('city 3')}, all 10 housed ${day('town full')}, Library 2 ${day('library 2')}, Library 3 ${day('library 3')}, all researched ${day('all researched')}`);
  }
  console.log('\nBakery income per minute by level:', [1, 2, 3, 4, 5].map(l => shopIncome('bakery', l)).join(', '));
}
