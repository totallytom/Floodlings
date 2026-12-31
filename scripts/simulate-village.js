// How long the village takes to build, using the numbers in src/village/config.js.
//
//   node scripts/simulate-village.js
//
// Model: the player checks in at 8:00, 13:00 and 21:00, stays 10 minutes, and
// always saves for the cheapest upgrade among the shops they own. Income is paid
// by the real accrue() rules, so the 8 hour cap applies. Leaves aren't modelled;
// each profile just says when the tea house and dock get unlocked.
import { collectBrews, startBrews } from '../src/village/brewing.js';
import { pathToFileURL } from 'node:url';
import { VILLAGE } from '../src/village/config.js';
import { TRACKS } from '../src/research.js';
import { accrue, buyCity, buyLibrary, buyResearch, nextLibrary, nextResearch, nextCity, incomePerMinute, welcomeHome, jobSlots, setJob, nextHouse, upgradeHouse, houseLevel, buyNext, newVillage, nextPurchase, shopIncome, workerIds, workersAt, jobOf, countGame, specialFriends, tally } from '../src/village/logic.js';
import { VILLAGER } from '../src/villagers.js';
import { accountLevel, activeGoals, claimGoal, claimLevelUp, levelUpReward, nextMission, openMission, recordClears, settleMission } from '../src/village/account.js';
import { collectVoyage, startVoyage, voyageMs } from '../src/village/voyages.js';
import { collectBake, ovenCount, startBake } from '../src/village/baking.js';
import { collectPlanks, sellFood } from '../src/village/workshops.js';

// The three shops and their copies; job buildings are WORKSHOPS. The simulator
// staffs each one first, sells spare food at the Market and collects planks.
// The School and Lifeguard change nothing it measures.
const SHOPS = VILLAGE.shops.filter(s => !s.workshop);
const WORKSHOPS = VILLAGE.shops.filter(s => s.workshop);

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

        for (const shop of SHOPS) {
          const open = shop.id === 'bakery' || hours >= profile[shop.id];
          if (open && !village.shops[shop.id]?.level) {
            village = buyNext(village, shop.id, now).village;
            if (floodlings) village = setJob(village, shop.floodling, shop.id, now);
          }
        }
        for (;;) {
          const cheapest = SHOPS
            .filter(s => village.shops[s.id]?.level > 0)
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

// What a game really does, from `node scripts/simulate-flood.js 1800 30 stats`
// (the "aware" bot): tiles cleared and powers fired, early levels then late.
const MEASURED = {
  early: { winRate: 0.88, win: [44, 0.7], loss: [57, 0.4] }, // wins 1 to 12
  late: { winRate: 0.61, win: [77, 2.8], loss: [56, 0.8] },
};
const METER_TILES = 40; // FLOOD.bucketTiles
const GIFT = { leaves: 130 / 7, coins: 2500 / 7 }; // a day of the gift week

// One win and the losses that come with it.
function measuredWin(wins) {
  const m = wins < 12 ? MEASURED.early : MEASURED.late;
  const losses = 1 / m.winRate - 1;
  const tiles = m.win[0] + losses * m.loss[0];
  const fills = tiles / METER_TILES;
  return {
    games: 1 + losses,
    leaves: m.win[0] * VILLAGE.leaves.perTileCleared + m.win[1] * VILLAGE.leaves.perPower
      + losses * (m.loss[0] * VILLAGE.leaves.perTileCleared + m.loss[1] * VILLAGE.leaves.perPower) * VILLAGE.leaves.lossShare
      + fills * VILLAGE.play.leaves,
    coins: fills * VILLAGE.play.coins,
    xp: tiles + (m.win[1] + losses * m.loss[1]) * VILLAGER.fireXp,
  };
}

// Plays the whole village: leaves go on whatever is cheapest (a shop unlock or
// the next resident), and on research once nobody is waiting to move in
// (`researchFirst` lets research compete; every animal counts as rescued), coins on the cheapest house or upgrade, and everyone
// takes any free job. Returns the day each milestone happens.
// `measured` plays with MEASURED income instead of the round figures, pays gifts
// and level-ups, and records when each special friend's goal is met (`pet x`).
// `endless` is extra Endless Flood leaves a day.
export function playAll(winsPerDay, { days = 120, researchFirst = false, measured = false, endless = 0 } = {}) {
  let village = { ...newVillage(0), paidUntil: 8 * HOUR };
  const done = {};
  let wins = 0;
  let games = 0;
  let xp = 0;
  const mark = (name, day) => { done[name] ??= day; };
  const marketByDay = [];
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
    // Food the next mission doesn't need goes to the Market.
    const before = village.coins;
    for (const item of [...VILLAGE.baking.items].reverse()) {
      const keep = next?.items.find(x => x.id === item.id)?.need ?? 0;
      while ((village.baking.pantry[item.id] ?? 0) > keep) {
        const sold = sellFood(village, item.id, day);
        if (sold === village) break;
        village = sold;
      }
    }
    marketByDay[day] = (marketByDay[day] ?? 0) + village.coins - before;
    village = collectPlanks(village, now);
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
    if (measured) while (levelUpReward(village)) village = claimLevelUp(village);
  };
  const hire = (now) => {
    // Each job building gets one worker, taken from a shop if nobody is free.
    for (const { id } of WORKSHOPS) {
      if (!village.shops[id]?.level || workersAt(village, id).length) continue;
      const free = workerIds(village).find(w => !jobOf(village, w))
        ?? workerIds(village).find(w => workersAt(village, jobOf(village, w)).length > 1);
      if (free) village = setJob(village, free, id, now);
    }
    for (const id of workerIds(village)) {
      if (jobOf(village, id)) continue;
      const shop = SHOPS.find(s => workersAt(village, s.id).length < jobSlots(village.shops[s.id]?.level));
      if (shop) village = setJob(village, id, shop.id, now);
    }
  };

  const emptyDays = [];
  for (let day = 1; day <= days; day++) {
    for (const [visit, hour] of CHECK_INS.entries()) {
      const now = ((day - 1) * 24 + hour) * HOUR;
      const start = village;
      village = accrue(village, now);
      for (let w = visit; w < winsPerDay; w += CHECK_INS.length) {
        if (!measured) { village.leaves += winLeaves(wins++); continue; }
        const win = measuredWin(wins++);
        village = { ...village, leaves: village.leaves + win.leaves, coins: village.coins + win.coins };
        xp += win.xp;
        for (let n = Math.floor(games + win.games) - Math.floor(games); n > 0; n--) village = countGame(village);
        games += win.games;
      }
      if (measured && visit === 0) {
        village = { ...village, leaves: village.leaves + GIFT.leaves + endless, coins: village.coins + GIFT.coins };
      }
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
      village = startBrews(collectBrews(village, now), now);
      // Each dock's boat takes the longest voyage that's back by the next visit.
      const gap = ((CHECK_INS[visit + 1] ?? CHECK_INS[0] + 24) - hour) * HOUR;
      for (const { id } of SHOPS.filter(s => s.id.startsWith('dock') && village.shops[s.id]?.level > 0)) {
        village = collectVoyage(village, id, now);
        for (const trip of [...VILLAGE.voyages].reverse()) {
          if (voyageMs(village, id, trip) <= gap) village = startVoyage(village, id, trip.id, now);
        }
      }
      // Playing levels also grows the villagers: about 6 tiles each a win, or
      // the measured XP shared evenly over ten.
      village = { ...village, villagers: Object.fromEntries(VILLAGE.residents.slice(0, measured ? 10 : rescued).map((_, i) => [i, { tiles: measured ? xp / 10 : wins * 6 }])) };

      if (measured) {
        village = tally(start, village);
        // Villager XP spread well: the team is swapped as each one maxes.
        const maxed = Math.min(10, Math.floor(xp / VILLAGER.xpAt.at(-1)));
        for (const f of specialFriends(village)) {
          if ((f.kind === 'maxed' ? maxed : village.totals[f.kind]) >= f.target) mark(`pet ${f.id}`, day);
        }
      }

      for (;;) {
        const locked = VILLAGE.shops.filter(s => !village.shops[s.id]?.level && !nextPurchase(village, s.id).locked).map(s => ({ id: s.id, cost: s.unlockLeaves }));
        village = welcomeHome(village, rescued);
        for (const track of researchFirst || !locked.length ? TRACKS : []) {
          const step = nextResearch(village, track.id, 99);
          if (step && !step.lock && village.spheres >= step.spheres) locked.push({ track: track.id, cost: step.cost });
        }
        const pick = locked.sort((a, b) => a.cost - b.cost)[0];
        if (!pick || village.leaves < pick.cost) break;
        if (pick.track) { village = buyResearch(village, pick.track, 99); continue; }
        village = buyNext(village, pick.id, now).village;
      }
      for (;;) {
        hire(now);
        const wanted = VILLAGE.shops
          .filter(s => village.shops[s.id]?.level > 0 && nextPurchase(village, s.id) && !nextPurchase(village, s.id).locked)
          .map(s => ({ shop: s.id, cost: nextPurchase(village, s.id).cost }));
        const homeless = VILLAGE.residents.slice(0, village.residents.arrived).find(r => !village.residents.housed.includes(r.id));
        if (homeless) wanted.push({ house: homeless.id, cost: homeless.house });
        const city = nextCity(village);
        if (city && !city.locked) wanted.push({ city: true, cost: city.cost });
        const library = nextLibrary(village);
        if (library && !library.locked) wanted.push({ library: true, cost: library.cost });
        for (const id of village.residents.housed) {
          const up = nextHouse(village, id);
          if (up && village.planks >= up.planks) wanted.push({ upgrade: id, cost: up.coins });
        }
        const pick = wanted.sort((a, b) => a.cost - b.cost)[0];
        if (!pick || village.coins < pick.cost) break;
        if (pick.upgrade) { village = upgradeHouse(village, pick.upgrade, now); continue; }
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
      const levels = village.residents.housed.map(id => houseLevel(village, id));
      if (levels.some(l => l >= 2)) mark('first upgrade', day);
      if (levels.filter(l => l >= 2).length === VILLAGE.residents.length) mark('all houses 2', day);
      if (levels.filter(l => l >= 3).length === VILLAGE.residents.length) mark('all houses 3', day);
      if (village.residents.housed.length >= VILLAGE.cityLevels[0].residents) mark('all housed', day);
      if (WORKSHOPS.every(s => village.shops[s.id]?.level > 0)) mark('all workshops', day);
      if (WORKSHOPS.every(s => village.shops[s.id]?.level === s.levels.length)) mark('workshops maxed', day);
      if (SHOPS.filter(s => !s.type).every(s => village.shops[s.id]?.level > 0)) mark('all shops open', day);
      if (SHOPS.filter(s => !s.type).every(s => village.shops[s.id]?.level === s.levels.length)) mark('all maxed', day);
    }
    // Days with nothing left on the goal list.
    if (!activeGoals(village).length) emptyDays.push(day);
  }
  // Coins a day over the last week: what the Market paid, against the shops' rate.
  const market = Math.round(marketByDay.slice(-7).reduce((a, b) => a + (b ?? 0), 0) / 7);
  return { ...done, emptyDays, market, perDay: Math.round(incomePerMinute(village) * 60 * 24) };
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
    console.log(`  ${name.padEnd(24)} shops open ${day('all shops open')}, all invited ${day('all invited')}, 3 houses ${day('3 houses')}, all housed ${day('all housed')}, shops maxed ${day('all maxed')}, City Hall 2 ${day('city 2')}, City Hall 3 ${day('city 3')}, all 10 housed ${day('town full')}, Library 2 ${day('library 2')}, Library 3 ${day('library 3')}, all researched ${day('all researched')}, first house upgrade ${day('first upgrade')}, all houses level 2 ${day('all houses 2')}, all level 3 ${day('all houses 3')}, all job buildings ${day('all workshops')}, job buildings maxed ${day('workshops maxed')}. Last week, coins a day: Market ${r.market.toLocaleString()}, shops ${r.perDay.toLocaleString()} if always collected`);
  }
  console.log('\nSpecial friends and milestones with measured game income, to day 720:');
  for (const [name, wins] of Object.entries(PLAYERS)) for (const [mode, endless] of [['no Endless', 0], ['Endless cap daily', VILLAGE.endless.dailyCap]]) {
    const r = playAll(wins, { days: 720, measured: true, endless });
    const day = (k) => r[k] ?? 'not by 720';
    console.log(`  ${`${name}, ${mode}`.padEnd(46)} ${VILLAGE.specials.map(f => `${f.name} ${day(`pet ${f.id}`)}`).join(', ')} | shops ${day('all shops open')}, City Hall 2 ${day('city 2')}, all 39 home ${day(`animal ${VILLAGE.missions.length + 6}`)}, level 30 ${day('account 30')}, job buildings ${day('all workshops')}, first day with no goal ${r.emptyDays[0] ?? 'never'}`);
  }
  console.log('\nBakery income per minute by level:', [1, 2, 3, 4, 5].map(l => shopIncome('bakery', l)).join(', '));
}
