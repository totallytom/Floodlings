import { nextVault, buyVault, coinCapacity, setJob as staff, workersAt as staffOf } from '../src/village/logic.js';
import { swapVillager } from '../src/village/logic.js';
import { slotOf, typeIn } from '../src/village/homes.js';
import { readFileSync } from 'node:fs';
import { buyRoad, nextRoad } from '../src/village/logic.js';
import { finishGuide } from '../src/village/account.js';
import { setAvatar } from '../src/village/account.js';
import { cleanAccount } from '../src/village/account.js';
// Village rule and save tests:  npm run test:village
import { levelUpReward, claimLevelUp, resultOf } from '../src/village/account.js';
import { scenery } from '../src/village/scenery.js';
import { cleanTips, knownTips, TIPS } from '../src/tips.js';
import { collectVoyage, speedVoyage, startVoyage, voyagesReady } from '../src/village/voyages.js';
import { houseLevel, nextHouse, upgradeHouse } from '../src/village/logic.js';
import { shopRate } from '../src/village/logic.js';
import { shopSpeed, skillsOf, speedOf } from '../src/village/work.js';
import { carpentryAt, collectPlanks } from '../src/village/workshops.js';
import { marketPrice, marketToday, sellFood } from '../src/village/workshops.js';
import { collectLessons, schoolAt, setStudent } from '../src/village/workshops.js';
import { shopPerks } from '../src/village/logic.js';
import { creditLeaves } from '../src/village/logic.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { VILLAGE } from '../src/village/config.js';
import { payPlay, buyItem, specialFriends, countGame, tally, unlockSpecial, buyLibrary, buyResearch, libraryLevel, nextLibrary, nextResearch, researchLevel, buyCity, cityLevel, limits, nextCity, welcomeHome, jobSlots, setJob, workersAt, accrue, boostLeftMs, startBoost, buyNext, cleanVillage, collectPending, comeBack, incomePerMinute, isVillageUnlocked, leavesDue, newVillage, nextPurchase, shopArtName, shopIncome, startingCoins } from '../src/village/logic.js';
import { between, drawPaths, pathCell, pathKey, pathMask, starterPath } from '../src/village/paths.js';
import { nextMission, openMission, settleMission, accountLevel, activeGoals, claimGoal, recordClears, totalXp, xpFor } from '../src/village/account.js';
import { bakeTime, collectBake, ovenCount, readyCount, speedBake, startBake, timeLeft } from '../src/village/baking.js';
import { extraCells, withResearch, TRACKS, RESEARCH_COSTS } from '../src/research.js';
import { resolveBoard } from '../src/gameLogic.js';
import { PLAYERS, PROFILES, playAll, simulate } from './simulate-village.js';
import { canStore, buyHouse, buyDecor, itemFor, ownedDecor, storeDecor, storedDecor, unstoreDecor, ITEMS, WORLD, cellNear, fits, footprint, inField, moveItem, placeItems, presentItems, settleTown, TOWN, land, SANCTUARY } from '../src/village/grid.js';
import { addUse, favourites, statOf } from '../src/villagers.js';
import { addCharges } from '../src/gameLogic.js';
import { chargeNeed, recommendTeam, teamTypes, traitsFor } from '../src/team.js';
import { endlessPaid } from '../src/village/logic.js';
import { addRun } from '../src/endless.js';
import { brewLeft, brewMs, collectBrews, startBrews } from '../src/village/brewing.js';
import { buyShop } from '../src/village/grid.js';
import { PERKS } from '../src/village/config.js';
import { BRIDGE, canPave, riverTop } from '../src/village/grid.js';
import { anchorOf, clearPath, nextRoute, nextSpot, pathRoute, startSpot, walkable, walkers, strollers, WALK } from '../src/village/walk.js';
import { loadVillage, VILLAGE_KEY, VILLAGE_BACKUP_KEY } from '../src/village/store.js';

function fakeStorage(initial = {}, { failRead = false, failWrite = false } = {}) {
  const data = { ...initial };
  return {
    data,
    async getItem(key) { if (failRead) throw new Error('read'); return data[key] ?? null; },
    async setItem(key, value) { if (failWrite) throw new Error('write'); data[key] = value; },
  };
}

// The shop tests are about shops alone, so the fountain is switched off here;
// the fountain and vault tests at the end switch it back on.
const FOUNTAIN = VILLAGE.fountain.perMinute;
VILLAGE.fountain.perMinute = [0, 0, 0];

test('opens after clearing level 3', () => {
  assert.equal(isVillageUnlocked(2), false);
  assert.equal(isVillageUnlocked(3), true);
  assert.equal(isVillageUnlocked(null), false);
});

test('starting coins follow completed levels and are capped', () => {
  assert.equal(startingCoins(0), 0);
  assert.equal(startingCoins(10), 50);
  assert.equal(startingCoins(500), VILLAGE.startingCoins.max);
  assert.equal(startingCoins(NaN), 0);
  assert.equal(startingCoins(-4), 0);
});

test('first launch gives the coins once and leaves other saves alone', async () => {
  const storage = fakeStorage({ cf_best_level: '21', cf_daily: '{"inv":{"moves":2}}' });
  const first = await loadVillage(storage, 20);
  assert.equal(first.village.coins, 100);
  // Later launches with more progress must not pay again.
  const second = await loadVillage(storage, 60);
  assert.equal(second.village.coins, 100);
  assert.equal(storage.data.cf_best_level, '21');
  assert.equal(storage.data.cf_daily, '{"inv":{"moves":2}}');
});

test('a saved village comes back with unknown fields intact', async () => {
  const saved = { version: 1, opened: true, leaves: 42, coins: 7.5, extra: 'keep', shops: { bakery: { level: 3, x: 1 } } };
  const { village, writable } = await loadVillage(fakeStorage({ [VILLAGE_KEY]: JSON.stringify(saved) }), 9);
  assert.equal(writable, true);
  assert.equal(village.coins, 7.5);
  assert.equal(village.leaves, 42);
  assert.equal(village.extra, 'keep');
  assert.deepEqual(village.shops.bakery, { level: 3, x: 1 });
  assert.equal(village.shops.dock.level, 0);
});

test('a read error never writes', async () => {
  const storage = fakeStorage({ [VILLAGE_KEY]: '{"version":1,"coins":999}' }, { failRead: true });
  const result = await loadVillage(storage, 10);
  assert.equal(result.writable, false);
  assert.equal(storage.data[VILLAGE_KEY], '{"version":1,"coins":999}');
});

test('a save from a newer version is left alone', async () => {
  const raw = '{"version":99,"coins":5}';
  const storage = fakeStorage({ [VILLAGE_KEY]: raw });
  assert.equal((await loadVillage(storage, 10)).writable, false);
  assert.equal(storage.data[VILLAGE_KEY], raw);
});

test('an unreadable save is backed up before starting fresh', async () => {
  const storage = fakeStorage({ [VILLAGE_KEY]: '{oops' });
  const { village } = await loadVillage(storage, 4);
  assert.equal(storage.data[VILLAGE_BACKUP_KEY], '{oops');
  assert.equal(village.coins, 20);
});

test('a failed write is not treated as saved', async () => {
  const storage = fakeStorage({}, { failWrite: true });
  assert.equal((await loadVillage(storage, 4)).writable, false);
});

test('every art name exists as a file', () => {
  const names = ['village_bg', 'water_tile', 'plot_empty', 'floodling_baker', 'floodling_tea', 'floodling_boat',
    'icon_leaf', 'icon_coin', 'icon_waterdrop', 'tree', 'lantern', 'flowers'];
  for (const shop of VILLAGE.shops) for (let level = 1; level <= shop.levels.length; level++) names.push(shopArtName(shop.id, level));
  for (const name of names) assert.ok(existsSync(new URL(`../assets/village/${name}.png`, import.meta.url)), name);
  assert.equal(shopArtName('dock', 0), null);
  assert.equal(shopArtName('dock', 4), 'dock_3');
  assert.equal(newVillage().shops.bakery.level, 0);
});

const MIN = 60000;
// An account level high enough for every upgrade.
const grown = (v) => ({ ...v, account: { ...v.account, xp: 20000 } });
const rich = (extra) => grown({ ...newVillage(0), leaves: 1000, coins: 1000, paidUntil: 0, ...extra });

test('shops pay for the time that passed', () => {
  const open = buyNext(rich({ coins: 0 }), 'bakery', 0).village;
  assert.equal(open.leaves, 1000 - VILLAGE.shops[0].unlockLeaves);
  assert.equal(incomePerMinute(open), 10);
  assert.equal(accrue(open, 3 * MIN).coins, 30);
  assert.equal(accrue(accrue(open, MIN), 3 * MIN).coins, 30);
});

test('closed time is capped, and a clock moved backwards pays nothing', () => {
  const open = buyNext(rich({ coins: 0 }), 'bakery', 0).village;
  assert.equal(accrue(open, 24 * 60 * MIN).coins, 10 * 60 * VILLAGE.cityLevels[0].offlineHours);
  const back = accrue({ ...open, paidUntil: 100 * MIN }, 40 * MIN);
  assert.equal(back.coins, 0);
  assert.equal(accrue(back, 41 * MIN).coins, 10);
});

test('an upgrade pays the old rate up to the moment it is bought', () => {
  const open = buyNext(rich({ coins: 0 }), 'bakery', 0).village;
  const { village, bought } = buyNext(open, 'bakery', 2 * MIN); // 20 coins, costs 15
  assert.equal(bought, true);
  assert.equal(village.coins, 5);
  assert.equal(accrue(village, 3 * MIN).coins, 20);
});

test('nothing is bought without enough money or past level 5', () => {
  const poor = buyNext({ ...newVillage(0), leaves: 19 }, 'bakery', 0);
  assert.equal(poor.bought, false);
  assert.equal(poor.village.shops.bakery.level, 0);
  let village = rich({ coins: 1e9 });
  const rewards = [];
  for (let i = 0; i < 7; i++) {
    const result = buyNext(village, 'bakery', 0);
    village = result.village;
    if (result.reward) rewards.push(result.reward);
  }
  assert.equal(village.shops.bakery.level, 5);
  assert.equal(nextPurchase(village, 'bakery'), null);
  assert.deepEqual(rewards, [{ shuffle: 1 }, { moves: 1 }]);
});

test('balance: first upgrade inside 2 minutes, the village takes weeks', () => {
  for (const floodlings of [true, false]) {
    assert.ok(simulate(PROFILES['bakery only'], { floodlings })[2] <= 2 / 60);
  }
  const regular = playAll(PLAYERS['regular (8 wins a day)']);
  assert.ok(regular['all housed'] >= 7 && regular['all housed'] <= 21, `housed on day ${regular['all housed']}`);
  assert.ok(regular['all maxed'] >= 28 && regular['all maxed'] <= 60, `maxed on day ${regular['all maxed']}`);
  assert.ok(regular['town full'] >= 40 && regular['town full'] <= 80, `ten houses on day ${regular['town full']}`);
  const casual = playAll(PLAYERS['casual (3 wins a day)']);
  assert.ok(casual['all housed'] <= 60 && casual['all maxed'] <= 75, 'a casual player still gets the basics in two months');
});

test('a win pays a leaf per tile, a loss 40%, and a continued level never pays twice', () => {
  assert.equal(leavesDue(50, true), 50);
  assert.equal(leavesDue(50, false), 20);
  assert.equal(leavesDue(0, false), 0);
  assert.equal(leavesDue(80, true, 20), 60);
  assert.equal(leavesDue(80, false, 20), 12);
  assert.equal(leavesDue(10, false, 20), 0);
});

const twoShops = () => buyNext(buyNext(rich({ coins: 0 }), 'bakery', 0).village, 'teahouse', 0).village;

test('a Floodling adds 50% to one shop and can be moved or removed', () => {
  let village = setJob(twoShops(), 'tea', 'bakery', 0);
  assert.equal(incomePerMinute(village), 15 + 20);
  village = setJob(village, 'tea', 'teahouse', MIN); // moved: old rate paid first
  assert.equal(village.coins, 35);
  assert.equal(workersAt(village, 'bakery').length, 0);
  assert.equal(incomePerMinute(village), 10 + 30);
  village = setJob(village, 'boat', 'teahouse', MIN); // replaces the tea maker
  assert.equal(village.floodlings.tea, null);
  assert.equal(workersAt(village, 'teahouse').join(), 'boat');
  assert.equal(incomePerMinute(setJob(village, 'boat', null, MIN)), 30);
  assert.equal(setJob(village, 'baker', 'dock', MIN), village); // not owned
});

test('a bad Floodling save is repaired', () => {
  const village = cleanVillage({ ...twoShops(), floodlings: { baker: 'bakery', tea: 'bakery', boat: 'dock' } });
  assert.deepEqual(village.floodlings, { baker: 'bakery', tea: null, boat: null });
});

test('time away waits to be collected, capped, and never for a clock moved back', () => {
  const open = buyNext(rich({ coins: 0 }), 'bakery', 0).village;
  const short = comeBack(open, 2 * MIN);
  assert.deepEqual([short.coins, short.pending], [20, 0]);
  const long = comeBack(open, 60 * MIN);
  assert.deepEqual([long.coins, long.pending], [0, 600]);
  assert.equal(comeBack(open, 100 * 60 * MIN).pending, 10 * 60 * VILLAGE.cityLevels[0].offlineHours);
  // Not collected yet: a second absence adds to it.
  assert.equal(comeBack(long, 120 * MIN).pending, 1200);
  const collected = collectPending(long);
  assert.deepEqual([collected.coins, collected.pending], [600, 0]);
  assert.equal(collectPending(collected), collected);
  const back = comeBack({ ...open, paidUntil: 500 * MIN }, 60 * MIN);
  assert.deepEqual([back.coins, back.pending], [0, 0]);
});

test('the ad boost doubles income for 30 minutes only, and is not stacked', () => {
  const open = buyNext(rich({ coins: 0 }), 'bakery', 0).village;
  const boosted = startBoost(open, 0);
  assert.equal(accrue(boosted, 10 * MIN).coins, 200);
  assert.equal(accrue(boosted, 60 * MIN).coins, 30 * 20 + 30 * 10);
  assert.equal(accrue(accrue(boosted, 45 * MIN), 60 * MIN).coins, 750 + 150);
  assert.equal(startBoost(boosted, 10 * MIN), boosted);
  assert.equal(boostLeftMs(boosted, 29 * MIN), MIN);
  assert.equal(boostLeftMs(boosted, 31 * MIN), 0);
  // Clock moved back a day: no earnings, and no more than a fresh boost left.
  const back = accrue({ ...boosted, paidUntil: 24 * 60 * MIN, boostUntil: 24 * 60 * MIN }, 0);
  assert.equal(back.coins, 0);
  assert.equal(boostLeftMs(back, 0), 30 * MIN);
});

test('the double-earnings reward pays the waiting coins twice, once', () => {
  const away = comeBack(buyNext(rich({ coins: 0 }), 'bakery', 0).village, 60 * MIN);
  const doubled = collectPending(away, 2);
  assert.deepEqual([doubled.coins, doubled.pending], [1200, 0]);
  assert.equal(collectPending(doubled, 2), doubled);
});

test('a version 1 save keeps everything and gains empty residents', async () => {
  const old = { version: 1, opened: true, leaves: 500, coins: 12, pending: 3, floodlings: { baker: 'bakery', tea: null, boat: null }, shops: { bakery: { level: 4 }, teahouse: { level: 1 }, dock: { level: 0 } } };
  const { village, writable } = await loadVillage(fakeStorage({ [VILLAGE_KEY]: JSON.stringify(old) }), 30);
  assert.equal(writable, true);
  assert.equal(village.version, 8);
  for (const key of ['leaves', 'coins', 'pending', 'floodlings', 'shops']) assert.deepEqual(village[key], old[key]);
  assert.deepEqual(village.residents, { arrived: 0, housed: [], jobs: {} });
  assert.deepEqual(Object.keys(village.layout), TOWN);
  assert.deepEqual(village.decor, { bought: {}, stored: [] });
});

const spans = (a, n, b, m) => a[0] < b[0] + m && b[0] < a[0] + n && a[1] < b[1] + m && b[1] < a[1] + n;
const noOverlap = (positions) => Object.entries(positions).every(([a, at]) => Object.entries(positions)
  .every(([b, bt]) => a === b || !spans(at, itemFor(a).cells, bt, itemFor(b).cells)));

test('the town buildings arrive without moving anything already placed', async () => {
  const fresh = settleTown(newVillage(9));
  assert.ok(TOWN.every(id => fresh.layout[id]));
  // An arranged village from before them, with a tree standing where one goes.
  const old = newVillage(9);
  old.layout = { tree1: fresh.layout.library, bakery: fresh.layout.store };
  const before = placeItems(presentItems(old).filter(id => !TOWN.includes(id)), old.layout);
  const storage = fakeStorage({ [VILLAGE_KEY]: JSON.stringify(old) });
  const { village } = await loadVillage(storage, 9);
  const after = placeItems(presentItems(village), village.layout);
  for (const id of Object.keys(before)) assert.deepEqual(after[id], before[id], id);
  assert.ok(noOverlap(after));
  assert.equal(village.decor.stored.length, 0);
  assert.equal(settleTown(village), village);
});

test('a field with no room stores decorations to fit the town buildings', () => {
  // Decorations spread so that no 3 x 3 space is left anywhere.
  const full = newVillage(9);
  const spots = [];
  for (let i = -30; i < 60; i += 3) for (let j = -30; j < 60; j += 3) if (inField([i, j], 1)) spots.push([i, j]);
  const kinds = VILLAGE.decorations.list.map(d => d.id);
  for (let n = 0; n < spots.length; n++) {
    const kind = kinds[n % kinds.length];
    full.decor.bought[kind] = (full.decor.bought[kind] ?? 0) + 1;
    full.layout[`${kind}_${full.decor.bought[kind]}`] = spots[n];
  }
  full.decor.stored = ['tree1', 'tree2', 'tree3'];
  const done = settleTown(full);
  const after = placeItems(presentItems(done), done.layout);
  assert.ok(done.decor.stored.length > 3);
  for (const id of TOWN) assert.ok(fits(after, id, after[id]), id);
});

test('everything starts inside the field without overlapping', () => {
  const all = [...Object.keys(ITEMS), ...[1, 2, 3, 4, 5, 6].map(n => `house_${n}`)];
  const positions = placeItems(all);
  assert.equal(Object.keys(positions).length, all.length);
  assert.ok(noOverlap(positions));
  for (const id of all) assert.ok(inField(positions[id], itemFor(id).cells), id);
});

test('a footprint and the point it was made from agree', () => {
  for (const n of [1, 3]) {
    const cell = cellNear(400, 700, n);
    const f = footprint(cell, n);
    assert.ok(Math.abs(f.x - 400) <= WORLD.cellW / 2 && Math.abs(f.y - 700) <= WORLD.cellH);
    assert.deepEqual(cellNear(f.x, f.y, n), cell);
  }
});

test('items move only to free spots on land', () => {
  const v = newVillage(0);
  const ids = presentItems(v);
  assert.deepEqual(ids, ['bakery', 'teahouse', 'dock', 'tree1', 'tree2', 'tree3', ...TOWN]);
  const free = cellNear(560, 540, 3);
  assert.ok(fits(placeItems(ids), 'bakery', free));
  const moved = moveItem(v, ids, 'bakery', free);
  assert.deepEqual(moved.layout.bakery, free);
  assert.equal(moveItem(moved, ids, 'teahouse', free), moved); // taken
  assert.equal(moveItem(moved, ids, 'dock', cellNear(500, 2100, 3)), moved); // river
  assert.equal(moveItem(moved, ids, 'dock', cellNear(-200, 700, 3)), moved); // off the field
  assert.equal(moveItem(moved, ids, 'guest_1', free), moved); // not there yet
  assert.ok(noOverlap(placeItems(ids, moved.layout)));
});

test('a new arrival never moves what the player placed', () => {
  const v = newVillage(0);
  const spot = placeItems(['guest_1']).guest_1; // where the newcomer would wait
  const moved = moveItem(v, presentItems(v), 'tree1', spot);
  assert.deepEqual(moved.layout.tree1, spot);
  const positions = placeItems(presentItems({ ...moved, residents: { ...moved.residents, arrived: 1 } }), moved.layout);
  assert.deepEqual(positions.tree1, spot);
  assert.notDeepEqual(positions.guest_1, spot);
});

test('saved spots survive a reload, and damaged ones are ignored', () => {
  const v = { ...newVillage(0), layout: { bakery: [12, 4], tree1: 'x', ghost: [1, 1] } };
  const back = cleanVillage(JSON.parse(JSON.stringify(v)));
  assert.deepEqual(back.layout, v.layout);
  assert.ok(noOverlap(placeItems(presentItems(back), back.layout)));
});

const loaded = (coins = 100000) => ({ ...newVillage(0), coins });
const centre = [500, 800];

test('buying a decoration costs coins and stands it on a free spot', () => {
  const first = buyDecor(loaded(1000), 'flowers', centre, 0);
  assert.equal(first.id, 'flowers_1');
  assert.equal(first.village.coins, 800);
  const second = buyDecor(first.village, 'flowers', centre, 0);
  assert.equal(second.id, 'flowers_2');
  const ids = presentItems(second.village);
  assert.ok(ids.includes('flowers_1') && ids.includes('flowers_2'));
  const positions = placeItems(ids, second.village.layout);
  assert.deepEqual(positions.flowers_1, first.village.layout.flowers_1);
  assert.notDeepEqual(positions.flowers_2, positions.flowers_1);
  for (const id of ids) assert.ok(fits(positions, id, positions[id]), id);
});

test('nothing is bought without the coins, past the limit, or unknown', () => {
  const poor = loaded(99);
  assert.equal(buyDecor(poor, 'fence', centre, 0).id, null);
  assert.equal(buyDecor(loaded(), 'castle', centre, 0).id, null);
  let v = loaded();
  for (let i = 0; i < 17; i++) v = buyDecor(v, 'tree', centre, 0).village;
  assert.equal(ownedDecor(v, 'tree').length, VILLAGE.cityLevels[0].decorMax); // 3 free + 17
  const over = buyDecor(v, 'tree', centre, 0);
  assert.equal(over.id, null);
  assert.equal(over.village.coins, v.coins);
});

test('a decoration can be put away and placed again for free', () => {
  const bought = buyDecor(loaded(20000), 'bench', centre, 0).village;
  const away = storeDecor(storeDecor(bought, 'bench_1'), 'tree1');
  assert.deepEqual(storedDecor(away, 'bench'), ['bench_1']);
  assert.deepEqual(storedDecor(away, 'tree'), ['tree1']);
  assert.ok(!presentItems(away).includes('bench_1') && !presentItems(away).includes('tree1'));
  assert.equal(away.layout.bench_1, undefined);
  const back = unstoreDecor(away, 'bench', centre);
  assert.equal(back.id, 'bench_1');
  assert.equal(back.village.coins, away.coins);
  assert.ok(presentItems(back.village).includes('bench_1'));
  assert.equal(unstoreDecor(back.village, 'bench', centre).id, null);
});

test('shops and houses cannot be put away', () => {
  const v = loaded();
  assert.equal(storeDecor(v, 'bakery'), v);
  assert.equal(storeDecor(v, 'house_1'), v);
  assert.equal(storeDecor(v, 'bench_9'), v);
});

test('decorations survive a reload and a damaged save is repaired', () => {
  const v = storeDecor(buyDecor(loaded(), 'fountain', centre, 0).village, 'tree2');
  const back = cleanVillage(JSON.parse(JSON.stringify(v)));
  assert.deepEqual(back.decor, v.decor);
  assert.deepEqual(back.layout, v.layout);
  const bad = cleanVillage({ ...v, decor: { bought: { flowers: 'many' }, stored: 'all' } });
  assert.deepEqual(bad.decor, { bought: { flowers: 0 }, stored: [] });
  for (const { id } of VILLAGE.decorations.list) assert.ok(itemFor(`${id}_1`), id);
});

const stocked = (extra) => ({ ...newVillage(0), leaves: 20000, coins: 2000000, paidUntil: 0, shops: { bakery: { level: 1 }, teahouse: { level: 3 }, dock: { level: 0 } }, ...extra });
const moveIn = (v, n) => {
  for (let i = 1; i <= n; i++) v = buyHouse(welcomeHome(v, i), `resident_${i}`, centre, 0).village;
  return v;
};

test('unlocked animals move in free, with house space as City Hall allows', () => {
  let v = welcomeHome(stocked(), 4);
  assert.equal(v.residents.arrived, 4);
  assert.equal(v.leaves, 20000);
  assert.ok(!presentItems(v).some(id => id.startsWith('guest_')), 'no one waits on the field');
  v = welcomeHome(v, 22);
  assert.equal(v.residents.arrived, VILLAGE.cityLevels[0].residents);
  assert.equal(welcomeHome({ ...v, cityLevel: 2 }, 22).residents.arrived, VILLAGE.cityLevels[1].residents);
  assert.equal(welcomeHome(v, 2), v, 'nobody leaves');
});

test('unlocked animals without a house stroll the town, then the sanctuary', () => {
  const v = moveIn(welcomeHome(stocked(), 8), 1);
  const town = strollers(v, 8);
  assert.deepEqual(town, { town: [7, 6, 5, 4, 3, 2, 1], meadow: [] });
  const all = strollers(v, 22, 2);
  assert.equal(all.town.length, 11);
  assert.equal(all.meadow.length, 8);
  assert.ok(!all.town.includes(0) && !all.meadow.includes(0) && !all.town.some(i => all.meadow.includes(i)));
});

test('coins buy a house, and the resident moves into it', () => {
  const v = welcomeHome(stocked({ coins: 700 }), 1);
  assert.equal(buyHouse(v, 'resident_2', centre, 0).id, null); // not here yet
  assert.equal(buyHouse({ ...v, coins: 499 }, 'resident_1', centre, 0).id, null);
  const home = buyHouse(v, 'resident_1', centre, 0);
  assert.equal(home.id, 'house_1');
  assert.equal(home.village.coins, 200);
  assert.ok(presentItems(home.village).includes('house_1'));
  assert.equal(buyHouse(home.village, 'resident_1', centre, 0).id, null);
  const positions = placeItems(presentItems(home.village), home.village.layout);
  for (const id of Object.keys(positions)) assert.ok(fits(positions, id, positions[id]), id);
});

test('a shop has more jobs at higher levels', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(jobSlots), [0, 1, 1, 2, 2, 3]);
  let v = moveIn(stocked(), 2);
  assert.equal(setJob(v, 'resident_3', 'teahouse', 0), v); // no house
  v = setJob(setJob(v, 'resident_1', 'teahouse', 0), 'resident_2', 'teahouse', 0);
  assert.deepEqual(workersAt(v, 'teahouse'), ['resident_1', 'resident_2']);
  assert.equal(incomePerMinute(v), 10 + shopIncome('teahouse', 3) * 1.75);
  assert.equal(setJob(v, 'baker', 'teahouse', 0), v); // full
  v = setJob(v, 'resident_1', 'bakery', 0);
  assert.deepEqual(workersAt(v, 'bakery'), ['resident_1']);
  assert.equal(incomePerMinute(v), 15 + shopIncome('teahouse', 3) * 1.5);
});

test('residents and their jobs survive a reload, and bad ones are dropped', () => {
  const v = setJob(moveIn(stocked(), 2), 'resident_2', 'bakery', 0);
  assert.deepEqual(cleanVillage(JSON.parse(JSON.stringify(v))).residents, v.residents);
  const bad = cleanVillage({ ...v, floodlings: { baker: 'bakery', tea: null, boat: null },
    residents: { arrived: 99, housed: ['resident_1', 'nobody'], jobs: { resident_1: 'bakery', resident_2: 'teahouse' } } });
  assert.deepEqual(bad.residents, { arrived: VILLAGE.residents.length, housed: ['resident_1'], jobs: {} });
});

test('a granted wish becomes a decoration on the same spot', () => {
  const old = { ...newVillage(0), version: 2, leaves: 70, layout: { flowerbed: [20, 8] },
    wishes: { arrived: 3, lastDay: 1, built: { flowerbed: { style: 'a', owned: ['a'] }, bench: { style: 'b', owned: ['b'] } } } };
  const v = cleanVillage(old);
  assert.equal(v.wishes, undefined);
  assert.equal(v.leaves, 70);
  assert.deepEqual(v.decor.bought, { flowers: 1, bench: 1 });
  assert.deepEqual(v.layout, { flowers_1: [20, 8] });
  assert.ok(presentItems(v).includes('bench_1'));
  assert.deepEqual(cleanVillage(v).decor, v.decor); // only once
});

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test('walkers stay near their shop when working, else their home', () => {
  let v = moveIn(stocked(), 2);
  v = setJob(v, 'resident_2', 'bakery', 0);
  const positions = placeItems(presentItems(v), v.layout);
  const near = Object.fromEntries(walkers(v, positions).map(w => [w.id, w.near]));
  assert.deepEqual(near, { baker: 'bakery', tea: 'teahouse', boat: 'dock', resident_1: 'house_1', resident_2: 'bakery' });
});

test('a stroll stays on open ground and near home', () => {
  const v = moveIn(stocked(), 6);
  const positions = placeItems(presentItems(v), v.layout);
  const random = seeded();
  walkers(v, positions).forEach((w, index) => {
    const anchor = anchorOf(positions, w.near);
    let at = startSpot(positions, anchor, index);
    assert.ok(walkable(positions, at), w.id);
    let moved = 0;
    for (let i = 0; i < 40; i++) {
      const to = nextSpot(positions, at, anchor, random);
      if (to === at) continue;
      assert.ok(clearPath(positions, at, to) && walkable(positions, to), w.id);
      assert.ok(Math.abs(to.x - anchor.x) <= WALK.rangeX && Math.abs(to.y - anchor.y) <= WALK.rangeY);
      at = to;
      moved++;
    }
    assert.ok(moved > 5, `${w.id} only moved ${moved} times`);
  });
});

test('buildings and the river are not walkable', () => {
  const positions = placeItems(['bakery']);
  const f = footprint(positions.bakery, 3);
  assert.equal(walkable(positions, { x: f.x, y: f.y }), false);
  assert.equal(walkable(positions, { x: f.x, y: f.bottom + 20 }), true);
  assert.equal(walkable(positions, { x: 500, y: WORLD.riverTop + 10 }), false);
  assert.equal(clearPath(positions, { x: f.x - 200, y: f.y }, { x: f.x + 200, y: f.y }), false);
});

test('City Hall is bought with coins, in order, and never past level 3', () => {
  let v = grown({ ...newVillage(0), coins: 50000000, paidUntil: 0 });
  assert.equal(cityLevel(v), 1);
  assert.equal(buyCity({ ...v, coins: 10 }, 0).bought, false);
  v = buyCity(v, 0).village;
  assert.equal(v.cityLevel, 2);
  assert.equal(v.coins, 50000000 - VILLAGE.cityLevels[1].cost);
  v = buyCity(v, 0).village;
  assert.equal(v.cityLevel, 3);
  assert.equal(nextCity(v), null);
  assert.equal(buyCity(v, 0).bought, false);
});

test('each level raises the limits and takes nothing away', () => {
  assert.deepEqual([limits({}).residents, limits({}).decorMax, limits({}).offlineHours], [6, 20, 8]);
  for (let i = 1; i < VILLAGE.cityLevels.length; i++) {
    for (const key of ['residents', 'decorMax', 'offlineHours']) assert.ok(VILLAGE.cityLevels[i][key] > VILLAGE.cityLevels[i - 1][key], key);
  }
  const full = { ...newVillage(0), leaves: 1e9, residents: { arrived: 6, housed: [], jobs: {} } };
  assert.equal(welcomeHome(full, 22), full);
  assert.equal(welcomeHome({ ...full, cityLevel: 2 }, 7).residents.arrived, 7);
});

test('new land opens with City Hall and leaves the old village where it was', () => {
  const spot = cellNear(1900, 1100, 1);
  assert.ok(!inField(spot, 1, 1) && inField(spot, 1, 2) && inField(spot, 1, 3));
  const south = cellNear(500, 3300, 3);
  assert.ok(!inField(south, 3, 2) && inField(south, 3, 3));
  assert.ok(!inField(cellNear(500, 2920, 1), 1, 3), 'not in the river');

  const v = settleTown(newVillage(0));
  const before = placeItems(presentItems(v), v.layout, 1);
  for (const level of [2, 3]) assert.deepEqual(placeItems(presentItems(v), v.layout, level), before);
  const town = { ...v, cityLevel: 3 };
  const moved = moveItem(town, presentItems(town), 'bakery', south);
  assert.deepEqual(moved.layout.bakery, south);
  assert.deepEqual(placeItems(presentItems(moved), moved.layout, 3).bakery, south);
});

test('City Hall level and the new land survive a reload', async () => {
  const v = { ...settleTown(newVillage(0)), cityLevel: 3 };
  v.layout.bakery = cellNear(1900, 1100, 3);
  const { village } = await loadVillage(fakeStorage({ [VILLAGE_KEY]: JSON.stringify(v) }), 9);
  assert.equal(village.cityLevel, 3);
  assert.deepEqual(village.layout, v.layout);
  assert.equal(cleanVillage({ ...v, cityLevel: 99 }).cityLevel, 3);
});

test('animals have open ground to stroll on in the sanctuary', () => {
  const positions = placeItems(presentItems(newVillage(0)), {}, 2);
  const at = startSpot(positions, { x: SANCTUARY.left + 120, y: SANCTUARY.top + 130 }, 0, [SANCTUARY]);
  assert.ok(walkable(positions, at, [SANCTUARY]));
  assert.ok(!walkable(positions, at, land(1).areas));
});

test('research costs leaves, and each Library level opens the next', () => {
  let v = grown(rich({ leaves: 100000, spheres: 10 }));
  for (const level of [1, 2, 3]) {
    const before = v.leaves;
    v = buyResearch(v, 'blast', 4);
    assert.equal(researchLevel(v, 'blast'), level);
    assert.equal(v.leaves, before - RESEARCH_COSTS[level - 1]);
    assert.equal(v.spheres, [9, 6, 0][level - 1]);
    if (level === 3) break;
    assert.equal(nextResearch(v, 'blast', 4).lock, 'library');
    assert.equal(buyResearch(v, 'blast', 4), v);
    v = buyLibrary({ ...v, coins: VILLAGE.libraryLevels[level].cost }, 0).village;
    assert.equal(libraryLevel(v), level + 1);
    assert.equal(v.coins, 0);
  }
  assert.equal(nextLibrary(v), null);
  assert.equal(nextResearch(v, 'blast', 4), null);
});

test('an animal track waits for the animal, and nothing is bought without enough', () => {
  const v = rich({ leaves: 100000, spheres: 10 });
  assert.equal(buyResearch(rich({ leaves: 100000 }), 'bucket', 4).research.bucket, 0, 'no spheres');
  assert.equal(nextResearch(v, 'row', 6).lock, 'animal');
  assert.equal(buyResearch(v, 'row', 6), v);
  assert.equal(researchLevel(buyResearch(v, 'row', 7), 'row'), 1);
  const poor = rich({ leaves: RESEARCH_COSTS[0] - 1, coins: 0 });
  assert.equal(buyResearch(poor, 'bucket', 4), poor);
  assert.equal(buyLibrary(poor, 0).bought, false);
});

test('a save from before research gains it, and damaged levels are repaired', () => {
  const old = rich({ leaves: 77 });
  delete old.research;
  delete old.libraryLevel;
  const v = cleanVillage({ ...old, version: 4 });
  assert.equal(v.leaves, 77);
  assert.equal(v.libraryLevel, 1);
  assert.deepEqual(v.research, Object.fromEntries(TRACKS.map(x => [x.id, 0])));
  const bad = cleanVillage({ ...old, libraryLevel: 9, research: { blast: 7, bucket: -1, later: 2 } });
  assert.equal(bad.libraryLevel, 3);
  assert.deepEqual([bad.research.blast, bad.research.bucket, bad.research.later], [3, 0, 2]);
});

test('research adds to the game numbers only once bought', () => {
  assert.equal(withResearch('bucket', 2, null), 2);
  assert.equal(withResearch('bucket', 2, { bucket: 3 }), 2.3);
  assert.equal(withResearch('freeze', 6, { freeze: 2 }), 8);
  assert.equal(withResearch('float', 3, { float: 1 }), 3.5);
  assert.deepEqual(extraCells('blast', null, 4, 3, 9, 7), []);
  assert.equal(extraCells('blast', { blast: 3 }, 4, 3, 9, 7).length, 6);
  assert.equal(extraCells('row', { row: 3 }, 0, 3, 9, 7).every(([r]) => r === 1), true);
});

test('a researched blast clears further on the board', () => {
  const types = [0, 1, 2, 3, 4, 5];
  // No ready-made matches, then a row of three with a blast tile in it.
  const board = Array.from({ length: 9 }, (_, r) => Array.from({ length: 7 }, (_, c) => ({ id: r * 7 + c, type: (c + 2 * r) % 6 })));
  for (const c of [2, 3, 4]) board[4][c] = { ...board[4][c], type: 0 };
  board[4][3].special = 'blast';
  const cleared = (research) => resolveBoard(board, types, { research }).steps[0].matchedCells.map(String);
  assert.equal(cleared(null).includes('4,1'), false);
  assert.equal(cleared(null).includes('4,5'), false);
  assert.equal(cleared({ blast: 3 }).includes('4,1'), true);
  assert.equal(cleared(null).includes('4,0'), false);
  assert.equal(cleared({ blast: 3 }).includes('4,0'), true);
  assert.equal(cleared({ blast: 3 }).includes('4,6'), true);
});

test('pack items are free with the pack, not for sale without it, and limited', () => {
  const near = [500, 800];
  const v = rich({ coins: 0 });
  assert.equal(buyDecor(v, 'snowman', near, 0).id, null);
  const owned = ['winter_pack_v1'];
  let next = v;
  for (let i = 0; i < limits(v).decorMax; i++) {
    const result = buyDecor(next, 'snowman', near, 0, owned);
    assert.equal(result.id, `snowman_${i + 1}`);
    next = result.village;
  }
  assert.equal(next.coins, 0);
  assert.equal(buyDecor(next, 'snowman', near, 0, owned).id, null);
  // Placed items stay, can be put away, and survive a reload.
  assert.ok(presentItems(next).includes('snowman_1'));
  const stored = cleanVillage(storeDecor(next, 'snowman_1'));
  assert.equal(unstoreDecor(stored, 'snowman', near).id, 'snowman_1');
  // Owning the pack doesn't make coin decorations free.
  assert.equal(buyDecor(v, 'bench', near, 0, owned).id, null);
});

test('a stroke has no gaps', () => {
  const cells = between([0, 0], [3, -2]);
  assert.deepEqual(cells[0], [0, 0]);
  assert.deepEqual(cells[cells.length - 1], [3, -2]);
  for (let k = 1; k < cells.length; k++) {
    assert.equal(Math.abs(cells[k][0] - cells[k - 1][0]) + Math.abs(cells[k][1] - cells[k - 1][1]), 1);
  }
});

test('paths are laid and erased on land only, up to the limit', () => {
  const v = rich({ paths: [] });
  const here = cellNear(500, 700, 1);
  const laid = drawPaths(v, [here, here, cellNear(500, 2120, 1), cellNear(-200, 700, 1)]);
  assert.deepEqual(laid.paths, [pathKey(here)]);
  assert.equal(drawPaths(laid, [here]), laid);
  assert.deepEqual(drawPaths(laid, [here], true).paths, []);
  const many = [];
  for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) many.push([i, j]);
  const full = drawPaths(v, many);
  assert.equal(full.paths.length, limits(v).pathMax);
  assert.equal(drawPaths({ ...full, cityLevel: 2 }, many).paths.length, VILLAGE.cityLevels[1].pathMax);
});

test('paths survive a reload, and damaged ones are dropped', () => {
  const v = cleanVillage(rich({ paths: ['3,4', '3,4', 'x', 7, null, '-2,9'] }));
  assert.deepEqual(v.paths, ['3,4', '-2,9']);
  const old = rich();
  delete old.paths;
  assert.deepEqual(cleanVillage({ ...old, version: 5 }).paths, []);
});

test('only a new village gets a starter path, clear of every building', async () => {
  const storage = fakeStorage();
  const { village } = await loadVillage(storage, 0);
  assert.ok(village.paths.length > 10 && village.paths.length <= limits(village).pathMax, `${village.paths.length} squares`);
  const positions = placeItems(presentItems(village), village.layout);
  for (const key of village.paths) {
    const [i, j] = pathCell(key);
    assert.ok(inField([i, j], 1), key);
    for (const [id, [ci, cj]] of Object.entries(positions)) {
      const n = itemFor(id).cells;
      assert.ok(i < ci || i >= ci + n || j < cj || j >= cj + n, `${key} under ${id}`);
    }
  }
  const older = fakeStorage({ [VILLAGE_KEY]: JSON.stringify({ ...rich(), paths: undefined, version: 5 }) });
  assert.deepEqual((await loadVillage(older, 0)).village.paths, []);
});

// A street along one row of squares, with a turn at the end.
const street = () => {
  const start = cellNear(500, 800, 1);
  const cells = between(start, [start[0] + 4, start[1]]).concat(between([start[0] + 4, start[1] + 1], [start[0] + 4, start[1] + 3]));
  const centre = (cell) => { const f = footprint(cell, 1); return { x: f.x, y: f.top + WORLD.cellH / 2 }; };
  return { cells, paths: cells.map(pathKey), centre };
};

test('characters follow a path, turning at its corners', () => {
  const { cells, paths, centre } = street();
  const from = centre(cells[0]);
  const route = pathRoute({}, paths, from, from, () => 0.999);
  assert.deepEqual(route, [centre(cells[4]), centre(cells[cells.length - 1])]);
  // From beside the path they first step onto it.
  const beside = { x: from.x - 60, y: from.y - 30 };
  assert.deepEqual(pathRoute({}, paths, beside, from, () => 0.999)[0], from);
});

test('without a path to take, characters stroll as before', () => {
  const { cells, paths, centre } = street();
  const from = centre(cells[0]);
  const far = { x: from.x, y: from.y + 700 };
  assert.equal(pathRoute({}, [], from, from), null);
  assert.equal(pathRoute({}, paths, far, far), null);
  assert.equal(pathRoute({}, paths.slice(0, 1), from, from), null);
  let n = 0;
  const route = nextRoute({}, [], from, from, () => [0.9, 0.5][n++ % 2]);
  assert.equal(route.length, 1);
});

test('a path under a building is not walked through', () => {
  const { cells, paths, centre } = street();
  const from = centre(cells[0]);
  const positions = { flowers_1: cells[2] };
  const route = pathRoute(positions, paths, from, from, () => 0.999);
  assert.ok(route === null || route.every(p => p.x <= centre(cells[1]).x + 1), 'stops short of it');
});

test('a path square is shaped by the neighbours it joins', () => {
  const laid = new Set(['5,5', '4,5', '6,5', '5,6']);
  assert.equal(pathMask(laid, [5, 5]), 1 + 4 + 8);
  assert.equal(pathMask(laid, [4, 5]), 4);
  assert.equal(pathMask(laid, [9, 9]), 0);
});

// Straight down the screen from the town, over the bridge, to the far bank.
const crossing = () => between(cellNear(500, 2700, 1), cellNear(500, 3100, 1));

test('paths cross the bridge once the town reaches over the river', () => {
  const cells = crossing();
  assert.ok(cells.every(cell => canPave(cell, 3)));
  assert.ok(!cells.every(cell => canPave(cell, 2)));
  assert.ok(!canPave(cellNear(300, 2920, 1), 3), 'not over open water');
  const v = rich({ paths: [], cityLevel: 3 });
  assert.equal(drawPaths(v, cells).paths.length, cells.length);
});

test('characters walk the bridge along a path, and back', () => {
  const cells = crossing();
  const paths = cells.map(pathKey);
  const centre = (cell) => { const f = footprint(cell, 1); return { x: f.x, y: f.top + WORLD.cellH / 2 }; };
  const home = centre(cells[0]);
  const { areas } = land(3);
  const over = pathRoute({}, paths, home, home, () => 0.999, areas);
  const far = over[over.length - 1];
  assert.ok(far.y > BRIDGE.bottom, `reached ${far.y}`);
  const back = pathRoute({}, paths, far, home, () => 0.999, areas);
  assert.ok(back[back.length - 1].y < BRIDGE.top);
  // Stopped half way over, they can still carry on.
  assert.ok(pathRoute({}, paths, centre(cells[cells.length >> 1]), home, Math.random, areas));
});

const HOUR = 3600000;
const baker = (level = 1, extra = {}) => cleanVillage(rich({ shops: { bakery: { level }, teahouse: { level: 0 }, dock: { level: 0 } }, ...extra }));

test('ovens come with the Bakery and limit what bakes at once', () => {
  assert.equal(ovenCount(baker(0)), 0);
  assert.equal(ovenCount(baker(5)), 6);
  const none = baker(0);
  assert.equal(startBake(none, 'roll', 6, 0), none);
  let v = startBake(startBake(baker(1), 'bun', 6, 0), 'bun', 6, 0);
  assert.equal(v.baking.ovens.length, 2);
  assert.equal(startBake(v, 'bun', 6, 0), v, 'full');
});

test('only a baker who has joined can bake', () => {
  const v = baker(1);
  assert.equal(startBake(v, 'cake', 4, 0), v);
  assert.equal(startBake(v, 'cake', 5, 0).baking.ovens.length, 1);
});

test('the first cinnamon roll is quick, the next takes an hour', () => {
  const v = startBake(baker(2), 'roll', 4, 0);
  assert.equal(v.baking.ovens[0].ms, 60000);
  assert.equal(bakeTime(v, 'roll'), HOUR);
});

test('items are collected only when done, and go to the pantry', () => {
  let v = startBake(baker(1), 'bun', 4, 1000);
  assert.equal(collectBake(v, 0, 1000 + 2 * HOUR - 1), v);
  assert.equal(readyCount(v, 1000 + 2 * HOUR), 1);
  v = collectBake(v, 0, 1000 + 2 * HOUR);
  assert.deepEqual(v.baking.pantry, { bun: 1 });
  assert.equal(v.baking.ovens.length, 0);
});

test('a clock moved back cannot stretch a bake, and the ad takes an hour off', () => {
  const v = startBake(baker(1), 'bun', 4, 10 * HOUR);
  assert.equal(timeLeft(v.baking.ovens[0], 0), 2 * HOUR);
  const faster = speedBake(v, 0, 10 * HOUR);
  assert.equal(timeLeft(faster.baking.ovens[0], 10 * HOUR), HOUR);
  assert.equal(timeLeft(speedBake(faster, 0, 10 * HOUR).baking.ovens[0], 10 * HOUR), 0);
});

test('baking survives a reload and an older save gains empty ovens', () => {
  const v = startBake(baker(1), 'tart', 4, 5);
  assert.deepEqual(cleanVillage(JSON.parse(JSON.stringify(v))).baking, v.baking);
  const old = rich({ version: 6 });
  delete old.baking;
  assert.deepEqual(cleanVillage(old).baking, { ovens: [], pantry: {}, made: {}, quickDone: false });
});

test('the level curve is as planned', () => {
  assert.equal(xpFor(2), 50);
  assert.equal(xpFor(3), 125);
  assert.equal(xpFor(30), 11600);
});

// A village still at account level 1.
// animals.js loads pictures, so the roster is counted from its text.
const ANIMALS = { length: (readFileSync(new URL('../src/animals.js', import.meta.url), 'utf8').match(/^  \{ id: '/gm) ?? []).length };
const plain = (extra) => ({ ...rich(extra), account: newVillage().account });

test('cleared levels pay XP once, even after a restart', () => {
  let v = recordClears(cleanVillage(plain()), { levels: 5, rescue: 2 });
  assert.equal(totalXp(v), 70);
  assert.equal(accountLevel(v), 2);
  assert.equal(recordClears(v, { levels: 1, rescue: 0 }), v);
  assert.equal(totalXp(recordClears(v, { levels: 6, rescue: 2 })), 80);
});

test('a village that already owns upgrades keeps them and starts at their level', () => {
  const v = recordClears(cleanVillage(plain({ version: 7, cityLevel: 2, libraryLevel: 2 })), { levels: 3, rescue: 0 });
  assert.equal(accountLevel(v), 8);
  assert.equal(v.cityLevel, 2);
});

test('upgrades wait for the account level as well as coins', () => {
  const low = cleanVillage({ ...plain({ coins: 1e7 }) });
  assert.equal(nextCity(low).locked, true);
  assert.equal(buyCity(low, 0).bought, false);
  assert.equal(buyLibrary(low, 0).bought, false);
  const high = { ...low, account: { ...low.account, xp: xpFor(8) } };
  assert.equal(buyCity(high, 0).bought, true);
  assert.equal(buyLibrary(high, 0).bought, true);
});

test('goals come three at a time, pay once and are replaced', () => {
  let v = cleanVillage(plain({ paths: Array.from({ length: 40 }, (_, i) => `${i},0`) }));
  assert.deepEqual(activeGoals(v).map(g => g.id), ['decor_3', 'house_1', 'bun_3']);
  assert.equal(claimGoal(v, 'decor_3'), v, 'not met');
  v = { ...v, decor: { ...v.decor, bought: { flowers: 3 } } };
  v = claimGoal(v, 'decor_3');
  assert.equal(totalXp(v), 30);
  assert.equal(claimGoal(v, 'decor_3'), v);
  const path = activeGoals(v).find(g => g.id === 'path_40');
  assert.ok(path.met, 'already met counts at once');
});

test('collecting a bake pays XP by its hours and counts for goals', () => {
  let v = startBake({ ...baker(1), account: newVillage().account }, 'tart', 4, 0);
  v = collectBake(v, 0, 4 * HOUR);
  assert.equal(totalXp(v), 4 * VILLAGE.account.bakeXpPerHour);
  assert.equal(v.baking.made.tart, 1);
});

test('there is a mission for every animal after the six bakers', () => {
  assert.equal(VILLAGE.missions.length, ANIMALS.length - 6);
  const levels = VILLAGE.missions.map(m => m.level);
  assert.deepEqual(levels, [...levels].sort((a, b) => a - b));
  for (const m of VILLAGE.missions) for (const id of Object.keys(m.items)) assert.ok(VILLAGE.baking.items.some(i => i.id === id), id);
});

test('a mission needs the bakers, the account level and the items', () => {
  const stocked = (v) => ({ ...v, baking: { ...v.baking, pantry: { roll: 2, bun: 1 } } });
  const v = stocked(cleanVillage(plain()));
  assert.equal(nextMission(v, 4).needBakers, true);
  assert.equal(nextMission(v, 6).needLevel, true);
  assert.equal(openMission(v, 6), v);
  const high = { ...v, account: { ...v.account, xp: xpFor(3) } };
  assert.equal(nextMission({ ...high, baking: { ...high.baking, pantry: {} } }, 6).ready, false);
  const open = openMission(high, 6);
  assert.equal(open.account.mission, 6);
  assert.deepEqual(open.baking.pantry, { roll: 0, bun: 0 });
  assert.equal(openMission(open, 6), open, 'items are spent once');
  assert.equal(nextMission(open, 6).open, true);
  assert.deepEqual(cleanVillage(JSON.parse(JSON.stringify(open))).account, open.account);
});

test('a won mission closes and pays XP once; veterans start from their next animal', () => {
  const v = cleanVillage(plain());
  const open = { ...v, account: { ...v.account, mission: 6 } };
  assert.equal(settleMission(open, 6), open);
  const done = settleMission(open, 7);
  assert.equal(done.account.mission, null);
  assert.equal(totalXp(done), totalXp(open) + VILLAGE.missionXp);
  assert.equal(settleMission(done, 7), done);
  assert.equal(nextMission(v, 12).animal, 12);
  assert.equal(nextMission(v, 22).animal, 22); // a village that had everyone gets the newcomers
  assert.equal(nextMission(v, ANIMALS.length), null);
});

test('shop levels wait for the account level, and only unlocked animals move in', () => {
  const low = { ...newVillage(0), leaves: 1e6, coins: 1e7 };
  assert.equal(nextPurchase(low, 'teahouse').locked, true);
  assert.equal(buyNext(low, 'teahouse', 0).bought, false);
  assert.equal(buyNext(low, 'bakery', 0).bought, true);
  const full = { ...low, residents: { ...low.residents, arrived: 4 } };
  assert.equal(welcomeHome(full, 4), full);
  assert.equal(welcomeHome(full, 5).residents.arrived, 5);
});

test('the town grows taller with City Hall and the river stays south of it', () => {
  assert.ok(land(2).height > land(1).height && land(3).height > land(2).height);
  for (const level of [1, 2, 3]) assert.equal(land(level).areas[0].bottom, riverTop(level));
});

test('each special friend is earned by its own goal, once', () => {
  assert.deepEqual(VILLAGE.specials.map(f => f.id), ['uyu', 'kkami', 'louie', 'dooyoo']);
  const v = cleanVillage(plain());
  assert.ok(specialFriends(v).every(f => !f.met && f.have === 0));
  assert.equal(unlockSpecial(v, 'uyu'), v);
  const played = { ...v, totals: { ...v.totals, games: 499 } };
  assert.equal(specialFriends(countGame(played))[0].met, true);
  const got = unlockSpecial(countGame(played), 'uyu');
  assert.deepEqual(got.specials, ['uyu']);
  assert.equal(unlockSpecial(got, 'uyu'), got);
  assert.deepEqual(cleanVillage(JSON.parse(JSON.stringify(got))).specials, ['uyu']);
  assert.equal(cleanVillage(JSON.parse(JSON.stringify(got))).totals.games, 500);
  const stars = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i, { tiles: 6000, fired: 0 }]));
  assert.equal(specialFriends({ ...v, villagers: stars })[3].met, true);
});

test('totals count what is earned, not what is spent or bought', () => {
  const v = cleanVillage(plain({ coins: 100, leaves: 100 }));
  const earned = tally(v, { ...v, coins: 150, leaves: 120 });
  assert.deepEqual(earned.totals, { coins: 50, leaves: 20, games: 0 });
  const spent = { ...earned, coins: 10, leaves: 0 };
  assert.equal(tally(earned, spent), spent);
  assert.equal(tally(v, creditLeaves(v, 'leaves_500@1', 500)).totals.leaves, 0);
});

test('a Dooyoo bought before there were four is still there', () => {
  const old = { ...JSON.parse(JSON.stringify(plain())), special: true };
  delete old.specials;
  assert.deepEqual(cleanVillage(old).specials, ['dooyoo']);
});

test('the sloth and polar bear missions wait for the tea house and the dock', () => {
  const ready = (shops) => {
    const v = cleanVillage(rich({ shops }));
    return { ...v, baking: { ...v.baking, pantry: { roll: 99, bun: 99, macaron: 99, tart: 99, cake: 99, cookie: 99 } } };
  };
  const none = { bakery: { level: 1 }, teahouse: { level: 1 }, dock: { level: 0 } };
  for (const animal of [17, 20]) {
    assert.deepEqual(nextMission(ready(none), animal).needShops, ['dock']);
    assert.equal(openMission(ready(none), animal).account.mission, null);
    const built = ready({ ...none, dock: { level: 1 } });
    assert.equal(openMission(built, animal).account.mission, animal);
  }
});

test('a full reward meter pays XP, coins and leaves, never items', () => {
  const v = plain({ coins: 5, leaves: 5 });
  const paid = payPlay(v, 3);
  assert.equal(paid.coins, 5 + 3 * VILLAGE.play.coins);
  assert.equal(paid.leaves, 5 + 3 * VILLAGE.play.leaves);
  assert.equal(paid.account.xp, v.account.xp + 3 * VILLAGE.play.xp);
  assert.equal(payPlay(v, 0), v);
});

test('the item shop sells buckets for leaves and shuffles for coins', () => {
  const [bucket, shuffle] = VILLAGE.items.map(i => i.cost);
  const v = plain({ coins: shuffle, leaves: bucket - 1 });
  assert.equal(buyItem(v, 'moves'), v);
  assert.equal(buyItem(v, 'shuffle').coins, 0);
  assert.equal(buyItem(plain({ leaves: bucket }), 'moves').leaves, 0);
  assert.equal(buyItem(v, 'nothing'), v);
});

test('the greenery stays on dry land inside the map', () => {
  for (const level of [1, 2, 3]) {
    const { width, height } = land(level);
    const river = riverTop(level);
    const { edge, tufts } = scenery(level);
    assert.ok(edge.length > 20 && tufts.length > 20);
    for (const p of [...edge, ...tufts]) {
      assert.ok(p.x > -10 && p.x < width + 10 && p.y > 0 && p.y < height + 20, `level ${level}: ${p.x},${p.y}`);
      assert.ok(p.y < river || p.y > river + 180, `level ${level}: in the river at ${p.y}`);
    }
  }
});

test('each account level pays leaves and coins once', () => {
  const at = (xp, levelPaid) => ({ ...plain({ leaves: 0, coins: 0 }), account: cleanAccount({ xp, levelPaid, cleared: { levels: 0, rescue: 0 } }) });
  assert.equal(levelUpReward(at(0)), null);
  const v = at(xpFor(3), 1);
  const reward = levelUpReward(v);
  assert.deepEqual(reward, { level: 3, levels: 2, leaves: 5 * VILLAGE.levelUp.leaves, coins: 5 * VILLAGE.levelUp.coins });
  const paid = claimLevelUp(v);
  assert.equal(paid.leaves, reward.leaves);
  assert.equal(paid.coins, reward.coins);
  assert.equal(levelUpReward(paid), null);
  assert.equal(claimLevelUp(paid), paid);
  assert.equal(cleanAccount(JSON.parse(JSON.stringify(paid.account))).levelPaid, 3);
  assert.equal(levelUpReward({ ...v, account: { ...v.account, cleared: null } }), null);
});

test('the chosen profile picture is kept', () => {
  const v = setAvatar(plain({}), 'panda');
  assert.equal(cleanAccount(JSON.parse(JSON.stringify(v.account))).avatar, 'panda');
  assert.equal(setAvatar(v, 'panda'), v);
});

test('the first-time guide is shown until finished', () => {
  const v = plain({});
  assert.equal(v.account.guideDone ?? false, false);
  const done = finishGuide(v);
  assert.equal(cleanAccount(JSON.parse(JSON.stringify(done.account))).guideDone, true);
  assert.equal(finishGuide(done), done);
});

test('roads upgrade twice, by account level and coins', () => {
  const at = (xp, coins) => ({ ...plain({ coins }), paidUntil: 0, account: cleanAccount({ xp }) });
  assert.equal(nextRoad(at(0, 1e9)).locked, true);
  assert.equal(buyRoad(at(0, 1e9), 0).roadLevel, 1);
  const [, cobble, brick] = VILLAGE.roads.map(r => r.cost);
  let v = buyRoad(at(100000, cobble + brick), 0);
  assert.equal(v.roadLevel, 2);
  assert.equal(v.coins, brick);
  v = buyRoad(v, 0);
  assert.equal(v.roadLevel, 3);
  assert.equal(v.coins, 0);
  assert.equal(nextRoad(v), null);
  assert.equal(cleanVillage(JSON.parse(JSON.stringify(v))).roadLevel, 3);
});

test('the result says what a win moved', () => {
  const v = { ...plain({ leaves: 0, coins: 0 }), account: cleanAccount({ xp: xpFor(3) + 5, cleared: { levels: 0, rescue: 0 } }) };
  const same = resultOf(v, { xp: xpFor(3) - 5, rescued: 4 }, 4);
  assert.deepEqual([same.level, same.xp, same.have, same.animal], [3, 10, 5, null]);
  assert.equal(resultOf(v, { xp: 0, rescued: 6 }, 7).animal, 6);
});

test('nothing stands in the mushroom border, and what did moves just inside', () => {
  const edge = cellNear(60, 800, 1);
  assert.ok(!inField(edge, 1, 1) && !inField(cellNear(800, 150, 1), 1, 1) && !canPave(edge, 1));
  const v = newVillage(0);
  const moved = settleTown({ ...v, layout: { ...v.layout, tree1: edge } });
  const at = footprint(moved.layout.tree1, 1);
  assert.ok(inField(moved.layout.tree1, 1, 1));
  assert.ok(Math.hypot(at.x - 60, at.y - 800) < 200, 'stays close to where it was');
  assert.equal(settleTown(moved).layout.tree1, moved.layout.tree1);
});

test('extra shops are bought in order, get a spot, and give their perks', () => {
  const v = { ...newVillage(0), leaves: 1e6, coins: 0 };
  v.account = { ...v.account, xp: 1e6 };
  assert.equal(nextPurchase(v, 'teahouse2').first, 'teahouse');
  assert.equal(buyShop(v, 'teahouse2', 0).bought, false);
  let town = v;
  for (const id of ['teahouse', 'teahouse2', 'dock', 'dock2', 'dock3', 'bakery', 'bakery2']) {
    const result = buyShop(town, id, 0);
    assert.ok(result.bought, id);
    town = result.village;
  }
  for (const id of ['teahouse2', 'dock3', 'bakery2']) assert.ok(presentItems(town).includes(id) && town.layout[id], id);
  assert.ok(!presentItems(town).includes('bakery3'));
  assert.deepEqual(shopPerks(town), { water: 1 - 2 * PERKS.teaSlow, bucketRows: 3 * PERKS.dockRows, startBuckets: 1 });
  assert.equal(ovenCount(town), 3);
  assert.equal(cleanVillage(town).shops.dock3.level, 1);
  assert.ok(incomePerMinute(town) > incomePerMinute(newVillage(0)));
});

test('villagers earn XP from tiles and powers, and level into stronger powers', () => {
  assert.deepEqual([statOf(undefined, 0).level, statOf(undefined, 0).tier], [1, 0]);
  let v = addUse(undefined, { 0: 40, 6: 250 }, [{ type: 6 }, { type: 6 }]);
  assert.deepEqual([statOf(v, 6).xp, statOf(v, 6).level, statOf(v, 6).tier], [300, 3, 1]);
  assert.deepEqual(favourites(v).map(f => f.type), [6, 0]);
  v = addUse(v, { 6: 100000 });
  assert.deepEqual([statOf(v, 6).level, statOf(v, 6).tier, statOf(v, 6).next], [10, 3, null]);
  assert.equal(cleanVillage({ ...newVillage(0), villagers: v }).villagers[6].fired, 2);
});

test('a higher tier clears more tiles and scores more', () => {
  const make = () => {
    const b = Array.from({ length: 9 }, (_, r) => Array.from({ length: 7 }, (_, c) => ({ id: r * 7 + c, type: 1 + ((c + 2 * r) % 4) })));
    for (const c of [1, 2, 3]) b[2][c] = { ...b[2][c], type: 0 };
    return b;
  };
  for (const kind of ['blast', 'double']) {
    const b = make();
    b[2][2].special = kind;
    const plain = resolveBoard(b, [1, 2, 3, 4]).steps[0];
    const strong = resolveBoard(b, [1, 2, 3, 4], { tierOf: () => 3 }).steps[0];
    if (kind === 'blast') assert.equal(strong.matchedCells.length, plain.matchedCells.length + 3);
    else assert.ok(strong.scoreGained > plain.scoreGained);
  }
});

test('the suggested team brings a helper for each trait and the board uses it', () => {
  assert.deepEqual(traitsFor(1), []);
  const team = recommendTeam({ size: 4, rescued: 12, traits: ['fast', 'drift'], saved: [3, 5, 6, 8] });
  assert.equal(team.length, 4);
  assert.ok(team.includes(7) && team.includes(0), `${team}`); // penguin and tiger
  assert.equal(recommendTeam({ size: 3, rescued: 3, traits: ['fast'] }).join(), '0,1,2');
  assert.equal(teamTypes(null, 4, 10, [0, 1, 2, 3]), null);
  assert.deepEqual(teamTypes([4, 5, 6, 7], 4, 10, [0, 1, 2, 3]), [4, 5, 6, 7]);
  assert.deepEqual(teamTypes([4, 5], 4, 10, [0, 1, 2, 3], [9]), [0, 4, 5, 9]); // a rescue target always rides along
});

test('clearing enough of an animal turns one of its dry tiles into its power', () => {
  const board = Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) => ({ id: r * 4 + c, type: (r + c) % 2 })));
  const opts = { powerOf: () => 'blast', need: chargeNeed(null), waterRows: 2, random: () => 0.99 };
  let out = addCharges(board, {}, { 0: 7 }, opts);
  assert.equal(out.charged.length, 0);
  out = addCharges(board, out.charges, { 0: 3 }, opts);
  assert.deepEqual([out.charged.length, out.charged[0].type, out.charges[0]], [1, 0, 2]);
  assert.ok(out.charged[0].row < 2, 'never on a flooded tile');
  assert.equal(board.flat().filter(c => c.special).length, 0, 'the given board is untouched');
  // No dry tile: the charge waits, and doesn't pile up.
  out = addCharges(board, {}, { 0: 50 }, { ...opts, waterRows: 4 });
  assert.deepEqual([out.charged.length, out.charges[0]], [0, 8]);
  assert.equal(chargeNeed(10)(7), 4); // penguin helps with fast water
  assert.equal(chargeNeed(10)(0), 8);
});

test('Endless Flood pays more the longer it lasts, up to a daily cap', () => {
  const start = newVillage(0);
  const early = payPlay(start, 1, { seconds: 20, day: 5 });
  assert.equal(early.leaves - start.leaves, 10);
  const late = payPlay(early, 2, { seconds: 400, day: 5 });
  assert.equal(late.leaves - early.leaves, 40);
  const full = payPlay(late, 100, { seconds: 400, day: 5 });
  assert.equal(endlessPaid(full, 5), 600);
  assert.equal(full.leaves - start.leaves, 600);
  const after = payPlay(full, 1, { seconds: 400, day: 5 });
  assert.deepEqual([after.leaves, after.coins - full.coins], [full.leaves, 20]); // coins and XP keep coming
  assert.equal(payPlay(after, 1, { seconds: 0, day: 6 }).leaves - after.leaves, 10);
  assert.equal(payPlay(after, 1).leaves - after.leaves, 5); // other modes aren't capped
});

test('Endless Flood keeps the best runs, ranked', () => {
  let saved = addRun({ score: 500, seconds: 90 }, { id: 100, score: 900, seconds: 60 });
  assert.deepEqual(saved.runs.map(r => r.score), [900, 500]); // the old best is kept
  assert.deepEqual([saved.score, saved.seconds], [900, 90]);
  saved = addRun(saved, { id: 100, score: 1200, seconds: 80 }); // continued after an ad
  assert.deepEqual(saved.runs.map(r => r.score), [1200, 500]);
  for (let i = 1; i <= 15; i++) saved = addRun(saved, { id: 100 + i, score: i, seconds: 1 });
  assert.equal(saved.runs.length, 10);
  assert.equal(saved.runs[0].score, 1200);
  assert.equal(addRun(saved, { id: 999, score: 0, seconds: 3 }).runs.length, 10);
});

test('each Tea House brews one sphere at a time', () => {
  assert.equal(startBrews(rich(), 0).brews.length, 0);
  let v = buyNext(rich({ leaves: 100000 }), 'teahouse', 0).village;
  v = startBrews(v, 0);
  assert.equal(v.brews.length, 1);
  assert.equal(startBrews(v, 0), v);
  assert.equal(collectBrews(v, brewMs() - 1), v);
  v = collectBrews(v, brewMs());
  assert.deepEqual([v.spheres, v.brews.length], [1, 0]);
  assert.equal(cleanVillage({ ...v, spheres: -3, brews: [{ readyAt: 'x' }] }).spheres, 0);
  assert.equal(brewLeft({ readyAt: 10 * brewMs() }, 0), brewMs()); // clock moved back
});

test('tips skip what a player already used', () => {
  assert.deepEqual(knownTips(0, newVillage(0)), []);
  assert.deepEqual(knownTips(5, newVillage(5)), ['puzzle', 'charge']);
  const v = buyNext(rich({ leaves: 100000 }), 'teahouse', 0).village;
  assert.ok(!knownTips(0, startBrews(v, 0)).includes('voyage'));
  assert.ok(knownTips(0, startBrews(v, 0)).includes('teahouse'));
  assert.ok(knownTips(9, null).every(id => TIPS.includes(id)));
  assert.deepEqual(cleanTips(['voyage', 'dock']), ['voyage']);
  assert.deepEqual(cleanTips('x'), []);
});

test('a dock boat brings planks home', () => {
  const none = rich();
  assert.equal(startVoyage(none, 'dock', 'hop', 0), none); // no dock
  const at = (level) => ({ ...none, shops: { ...none.shops, dock: { level } } });
  assert.equal(startVoyage(at(1), 'dock', 'river', 0).voyages.dock, undefined);
  assert.equal(startVoyage(at(1), 'bakery', 'hop', 0).voyages.bakery, undefined);
  let v = startVoyage(at(5), 'dock', 'sail', 0);
  assert.equal(startVoyage(v, 'dock', 'hop', 0), v); // one boat
  assert.equal(collectVoyage(v, 'dock', 1), v);
  v = speedVoyage(v, 'dock', 0);
  assert.equal(v.voyages.dock.readyAt, 7 * 3600000);
  assert.equal(voyagesReady(v, 7 * 3600000), 1);
  v = collectVoyage(v, 'dock', 7 * 3600000);
  assert.deepEqual([v.planks, v.voyages], [11, {}]);
  assert.deepEqual(cleanVillage({ ...v, planks: -1, voyages: { dock: { readyAt: 'x' } } }).voyages, {});
});

test('a house upgrades with planks and coins', () => {
  const start = rich({ coins: 10000, planks: 120 });
  assert.equal(nextHouse(start, 'resident_1'), null); // no house yet
  let v = { ...start, residents: { ...start.residents, arrived: 1, housed: ['resident_1'] } };
  assert.equal(houseLevel(v, 'resident_1'), 1);
  v = upgradeHouse(v, 'resident_1', 0);
  assert.deepEqual([houseLevel(v, 'resident_1'), v.planks, v.coins], [2, 100, 9850]);
  v = upgradeHouse(v, 'resident_1', 0);
  assert.deepEqual([houseLevel(v, 'resident_1'), v.planks, nextHouse(v, 'resident_1')], [3, 10, null]);
  assert.equal(upgradeHouse(v, 'resident_1', 0), v);
  assert.equal(houseLevel(cleanVillage(v), 'resident_1'), 3);
  assert.deepEqual(cleanVillage({ ...v, residents: { ...v.residents, levels: { resident_1: 9, resident_9: 3 } } }).residents.levels, { resident_1: 3 });
});

test('better houses and played villagers work faster and learn skills', () => {
  const base = rich({ coins: 0 });
  const make = (ids, jobs, extra = {}) => ({ ...base, ...extra, residents: { ...base.residents, arrived: 10, housed: ids, jobs } });
  // Panda (resident 2) in a level 2 house, villager level 6, at the Bakery.
  const v = make(['resident_2'], { resident_2: 'bakery' }, { villagers: { 1: { tiles: 1500 } } });
  const better = { ...v, residents: { ...v.residents, levels: { resident_2: 2 } } };
  assert.equal(speedOf(better, 'resident_2'), 0.2);
  assert.deepEqual(skillsOf(better, 'resident_2'), ['batch', 'cheer']);
  assert.deepEqual(skillsOf(v, 'resident_2'), ['batch']);
  assert.equal(speedOf(make([], {}), 'resident_2'), 0);
  const oven = { ...better, shops: { ...better.shops, bakery: { level: 5 } } };
  assert.equal(bakeTime(oven, 'bun'), 2 * HOUR * 0.8);
  assert.equal(shopRate(oven, 'bakery'), shopIncome('bakery', 5, 1) * 1.1);
  let baked = oven;
  for (let i = 0; i < 5; i++) baked = startBake(baked, 'bun', 6, 0);
  assert.deepEqual(baked.baking.ovens.map(o => !!o.extra), [false, false, false, false, true]);
  assert.equal(collectBake(cleanVillage(baked), 4, 3 * HOUR).baking.pantry.bun, 2);
  // Never more than 40% off.
  const all = ['resident_1', 'resident_2', 'resident_3'];
  const crowd = make(all, Object.fromEntries(all.map(id => [id, 'bakery'])), { villagers: { 0: { tiles: 6000 }, 1: { tiles: 6000 }, 2: { tiles: 6000 } } });
  assert.equal(shopSpeed(crowd, 'bakery'), 0.4);
  // Penguin at the dock: quicker boat, more planks.
  const dock = make(['resident_8'], { resident_8: 'dock' }, { villagers: { 7: { tiles: 1000 } }, shops: { ...base.shops, dock: { level: 1 } } });
  const trip = startVoyage(dock, 'dock', 'hop', 0).voyages.dock;
  assert.deepEqual([trip.planks, trip.ms], [3, 0.95 * HOUR]);
  // Peacock at the Tea House: a sped brew keeps its own length, and can give two.
  let tea = make(['resident_4'], { resident_4: 'teahouse' }, { villagers: { 3: { tiles: 1000 } }, shops: { ...base.shops, teahouse: { level: 1 } }, batches: { brew: 4 } });
  tea = startBrews(tea, 0);
  assert.equal(tea.brews[0].ms, 4 * HOUR * 0.95);
  assert.equal(collectBrews(cleanVillage(tea), 4 * HOUR).spheres, 2);
});

test('job buildings: leaves and an account level buy one, a worker can take it, no coins come of it', () => {
  const locked = { ...rich({ coins: 1e9 }), account: cleanAccount({ xp: 0 }) };
  assert.equal(nextPurchase(locked, 'school').locked, true);
  let v = { ...locked, account: cleanAccount({ xp: 1e6 }) };
  const before = v.leaves;
  const bought = buyNext(v, 'garden', 0);
  v = bought.village;
  assert.equal(v.leaves, before - 500);
  assert.equal(jobSlots(v.shops.garden.level), 1);
  const staffed = setJob(v, 'baker', 'garden', 0);
  assert.equal(workersAt(staffed, 'garden').join(), 'baker');
  assert.equal(incomePerMinute(staffed), incomePerMinute(v));
  const two = buyNext(staffed, 'garden', 0);
  const three = buyNext(two.village, 'garden', 0);
  assert.equal(three.village.shops.garden.level, 3);
  assert.deepEqual([two.reward, three.reward], [null, null]);
  assert.equal(jobSlots(3), 2);
  assert.equal(nextPurchase(three.village, 'garden'), null);
  const back = cleanVillage(JSON.parse(JSON.stringify(three.village)));
  assert.equal(back.shops.garden.level, 3);
  assert.equal(workersAt(back, 'garden').join(), 'baker');
  assert.equal(cleanVillage(newVillage(0)).shops.garden, undefined);
});

const withWorkshops = () => {
  let v = { ...rich({ coins: 1e9 }), leaves: 1e6, account: cleanAccount({ xp: 1e6 }), paidUntil: 0 };
  for (const id of ['bakery', 'garden', 'carpenter']) v = buyNext(v, id, 0).village;
  return v;
};

test('the Garden speeds up bakes only while someone works there, within the cap', () => {
  const v = withWorkshops();
  const plain = bakeTime(v, 'cake');
  const worked = setJob(v, 'baker', 'garden', 0);
  assert.equal(bakeTime(worked, 'cake'), Math.round(plain * 0.9));
  assert.equal(bakeTime(buyNext(worked, 'garden', 0).village, 'cake'), Math.round(plain * 0.85));
  assert.equal(bakeTime(setJob(worked, 'baker', null, 0), 'cake'), plain);
});

test('the Carpenter makes planks while staffed, keeps at most 8 and remembers a half-made one', () => {
  const HOUR = 3600000;
  let v = withWorkshops();
  const planks = v.planks ?? 0;
  assert.equal(carpentryAt(v, 100 * HOUR).held, 0, 'nobody working');
  v = setJob(v, 'baker', 'carpenter', 0);
  assert.equal(carpentryAt(v, 4 * HOUR - 1).held, 0);
  assert.equal(carpentryAt(v, 9 * HOUR).held, 2);
  assert.equal(carpentryAt(v, 1000 * HOUR).held, 8);
  // Sent home an hour into the third plank: three hours are left when work resumes.
  v = setJob(v, 'baker', null, 9 * HOUR);
  assert.equal(carpentryAt(v, 50 * HOUR).held, 2);
  v = setJob(v, 'tea', 'carpenter', 50 * HOUR);
  assert.equal(carpentryAt(v, 53 * HOUR - 1).held, 2);
  assert.equal(carpentryAt(v, 53 * HOUR).held, 3);
  const got = collectPlanks(v, 53 * HOUR);
  assert.equal(got.planks, planks + 3);
  assert.equal(got.carpentry.held, 0);
  assert.equal(collectPlanks(got, 53 * HOUR), got);
  // A full store waits for a collect, then starts afresh.
  const full = collectPlanks(got, 200 * HOUR);
  assert.equal(full.planks, planks + 11);
  assert.equal(carpentryAt(full, 204 * HOUR).held, 1);
  // It survives a reload, and faster work counts from the next plank.
  const back = cleanVillage(JSON.parse(JSON.stringify(v)));
  assert.deepEqual(back.carpentry, v.carpentry);
  const better = buyNext(v, 'carpenter', 50 * HOUR).village;
  assert.equal(carpentryAt(better, 53 * HOUR).held, 3);
  assert.equal(carpentryAt(better, 56 * HOUR).held, 4);
});

test('the Market Stall sells pantry food while staffed, up to its limit each day', () => {
  let v = { ...rich({ coins: 1e9 }), leaves: 1e6, account: cleanAccount({ xp: 1e6 }), paidUntil: 0 };
  v = buyNext(v, 'market', 0).village;
  v = { ...v, coins: 0, baking: { ...v.baking, pantry: { cake: 30 } } };
  assert.equal(sellFood(v, 'cake', 5), v, 'nobody working');
  v = setJob(v, 'baker', 'market', 0);
  assert.equal(marketPrice(v, 'cake'), 6000);
  assert.equal(sellFood(v, 'roll', 5), v, 'none in the pantry');
  for (let i = 0; i < 12; i++) v = sellFood(v, 'cake', 5);
  assert.deepEqual([v.coins, v.baking.pantry.cake, marketToday(v, 5).left], [60000, 20, 0]);
  assert.equal(marketToday(v, 6).left, 10, 'a new day');
  assert.equal(sellFood(v, 'cake', 6).market.sold, 1);
  assert.deepEqual(cleanVillage(JSON.parse(JSON.stringify(v))).market, { day: 5, sold: 10 });
  const better = buyNext({ ...v, coins: 1e9 }, 'market', 0).village;
  assert.equal(marketPrice(better, 'cake'), 9000);
  assert.equal(marketToday(better, 5).left, 5, 'a bigger stall sells more the same day');
});

test('the Lifeguard slows the water only while someone is on watch', () => {
  let v = { ...rich({ coins: 1e9 }), leaves: 1e6, account: cleanAccount({ xp: 1e6 }), paidUntil: 0 };
  v = buyNext(v, 'lifeguard', 0).village;
  assert.equal(shopPerks(v).water, 1);
  const watched = setJob(v, 'baker', 'lifeguard', 0);
  assert.equal(shopPerks(watched).water, 0.97);
  assert.equal(shopPerks(buyNext(watched, 'lifeguard', 0).village).water, 0.95);
});

test('the School teaches one villager while staffed; study and a job never overlap', () => {
  const HOUR = 3600000;
  let v = { ...rich({ coins: 1e9 }), leaves: 1e6, account: cleanAccount({ xp: 1e6 }), paidUntil: 0, villagers: {} };
  v = buyNext(v, 'school', 0).village;
  v = setJob(v, 'baker', 'school', 0);
  assert.equal(schoolAt(v, 100 * HOUR).held, 0, 'no student');
  v = setStudent(v, 12, 0);
  assert.equal(schoolAt(v, 3 * HOUR).held, 3);
  assert.equal(schoolAt(v, 1000 * HOUR).held, 8);
  v = collectLessons(v, 3 * HOUR);
  assert.equal(v.villagers[12].tiles, 15);
  assert.equal(v.school.held, 0);
  assert.equal(schoolAt(setJob(v, 'baker', null, 4 * HOUR), 100 * HOUR).held, 1, 'no teacher, no new lessons');
  // Changing student keeps what the first one learned.
  const swapped = setStudent(v, 3, 5 * HOUR);
  assert.equal(swapped.villagers[12].tiles, 25);
  assert.equal(swapped.school.student, 3);
  assert.deepEqual(cleanVillage(JSON.parse(JSON.stringify(swapped))).school, swapped.school);
  // Giving a studying villager a job ends the lessons.
  let housed = { ...swapped, residents: { ...swapped.residents, arrived: 6, housed: ['resident_4'] } };
  housed = setJob(housed, 'resident_4', 'school', 7 * HOUR);
  assert.equal(housed.school.student, null, 'the new teacher stops studying');
});

test('bought leaves are added once per order and survive a reload', () => {
  const v = plain({ leaves: 10 });
  const got = creditLeaves(v, 'leaves_500@1', 500);
  assert.equal(got.leaves, 510);
  assert.equal(creditLeaves(got, 'leaves_500@1', 500), got);
  assert.equal(creditLeaves(got, 'leaves_500@2', 500).leaves, 1010);
  const back = cleanVillage(JSON.parse(JSON.stringify(got)));
  assert.equal(creditLeaves(back, 'leaves_500@1', 500), back);
});

test('a home can take another villager, and the two swap', () => {
  const v = cleanVillage(plain());
  const lived = { ...v, residents: { ...v.residents, arrived: 6, housed: ['resident_1', 'resident_2'], jobs: { resident_1: 'bakery' } } };
  const now = lived.paidUntil ?? 0;
  const got = swapVillager(lived, 'resident_1', 1, 8, now);
  assert.equal(typeIn(got, 'resident_1'), 1);
  assert.equal(typeIn(got, 'resident_2'), 0);
  assert.equal(got.residents.jobs.resident_1, 'bakery'); // the job stays with the home
  const out = swapVillager(got, 'resident_1', 7, 8, now);
  assert.equal(slotOf(out, 7), 'resident_1');
  assert.equal(slotOf(out, 1), 'resident_8');
  assert.equal(swapVillager(out, 'resident_1', 9, 8, now), out); // not rescued yet
  assert.deepEqual(cleanVillage(JSON.parse(JSON.stringify(out))).residents.who, out.residents.who);
  const shared = { ...out, residents: { ...out.residents, who: { resident_1: 4 } } };
  assert.equal(cleanVillage(JSON.parse(JSON.stringify(shared))).residents.who, undefined);
});

test('a tapped worker in a full shop is swapped for the newcomer', () => {
  const v = cleanVillage(plain());
  const full = { ...v, shops: { ...v.shops, bakery: { level: 3 } }, residents: { ...v.residents, arrived: 3, housed: ['resident_1', 'resident_2', 'resident_3'], jobs: { resident_1: 'bakery', resident_2: 'bakery' } } };
  const now = full.paidUntil ?? 0;
  assert.equal(staff(full, 'resident_3', 'bakery', now), full);
  const got = staff(full, 'resident_3', 'bakery', now, 'resident_2');
  assert.deepEqual(staffOf(got, 'bakery').sort(), ['resident_1', 'resident_3']);
});

import { applyProgressRequest, askProgress, HOLD_KEY } from '../src/progressHold.js';

const holdStorage = (start) => {
  const data = { ...start };
  return {
    data,
    getItem: async k => data[k] ?? null,
    setItem: async (k, v) => { data[k] = v; },
    removeItem: async k => { delete data[k]; },
    getAllKeys: async () => Object.keys(data),
    multiGet: async keys => keys.map(k => [k, data[k] ?? null]),
    multiSet: async pairs => pairs.forEach(([k, v]) => { data[k] = v; }),
    multiRemove: async keys => keys.forEach(k => delete data[k]),
  };
};

test('a beginner run sets the save aside and gives it back untouched', async () => {
  const mine = { cf_village: '{"coins":5}', cf_zoo: 'zoo', cf_language: 'ko', other: 'x' };
  const s = holdStorage(mine);
  await askProgress(s, 'start');
  await applyProgressRequest(s);
  assert.equal(s.data.cf_village, undefined);
  assert.equal(s.data.cf_language, 'ko');
  // Asking again while held must not replace the real save with the new one.
  s.data.cf_village = 'beginner';
  s.data.cf_tips = 'beginner';
  await askProgress(s, 'start');
  await applyProgressRequest(s);
  s.data.cf_tips = 'beginner';
  s.data.cf_language = 'ja';
  await askProgress(s, 'restore');
  await applyProgressRequest(s);
  assert.deepEqual(s.data, { ...mine, cf_language: 'ja' });
});

test('a restore that stops half way finishes at the next launch', async () => {
  const s = holdStorage({ cf_village: 'mine' });
  await askProgress(s, 'start');
  await applyProgressRequest(s);
  const write = s.multiSet;
  s.multiSet = async () => { throw new Error('closed'); };
  await askProgress(s, 'restore');
  await assert.rejects(applyProgressRequest(s));
  assert.ok(s.data[HOLD_KEY]);
  s.multiSet = write;
  await applyProgressRequest(s);
  assert.deepEqual(s.data, { cf_village: 'mine' });
});

test('there is always a goal on offer until the list is done', () => {
  const all = VILLAGE.account.goals;
  let v = cleanVillage(plain({}));
  v = { ...v, account: { ...v.account, goals: all.slice(0, 4).map(g => g.id) } };
  assert.deepEqual(activeGoals(v).map(g => g.id), [all[4].id], 'the next one shows early');
  v = { ...v, account: { ...v.account, goals: all.map(g => g.id) } };
  assert.deepEqual(activeGoals(v), []);
  for (let level = 24; level <= VILLAGE.account.maxLevel; level++) assert.ok(all.some(g => g.level === level), `a goal at ${level}`);
});

test('the long goals count villager levels, research and job buildings, and pay leaves', () => {
  const only = (id, more) => {
    const base = cleanVillage(plain({}));
    return { ...base, ...more, account: { ...base.account, goals: VILLAGE.account.goals.map(g => g.id).filter(x => x !== id) } };
  };
  const at = (xp, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { tiles: xp }]));
  assert.equal(activeGoals(only('skilled5_6', { villagers: at(1000, 5) }))[0].have, 5);
  assert.equal(activeGoals(only('skilled5_6', { villagers: at(999, 6) }))[0].have, 0);
  assert.equal(activeGoals(only('research_15', { research: { blast: 3, bucket: 2 } }))[0].have, 5);
  assert.equal(activeGoals(only('workshops_5', { shops: { garden: { level: 1 } } }))[0].have, 1);
  const done = only('skilled5_6', { villagers: at(1000, 6) });
  assert.equal(claimGoal(done, 'skilled5_6').leaves, done.leaves + 500);
});

import { claimMilestone, metMilestone, nextMilestone } from '../src/village/milestones.js';

test('each milestone pays its decoration once, in turn', () => {
  let v = cleanVillage(plain({}));
  assert.equal(metMilestone(v, 4), null);
  assert.deepEqual([nextMilestone(v, 4).id, nextMilestone(v, 4).have], ['shops', 0]);
  // An old save already past two of them collects both, one at a time.
  v = cleanVillage(plain({ shops: { bakery: { level: 1 }, teahouse: { level: 1 }, dock: { level: 1 } } }));
  for (const id of ['shops', 'friends']) {
    assert.equal(metMilestone(v, 8).id, id);
    v = claimMilestone(v, id, 8);
    assert.equal(claimMilestone(v, id, 8), v, 'only once');
  }
  assert.equal(v.decor.bought.banner, 1);
  assert.ok(presentItems(v).includes('banner_1') || v.decor.stored.includes('banner_1'));
  assert.equal(metMilestone(v, 8), null);
  // Collected ones survive saving and loading.
  assert.deepEqual(cleanVillage(JSON.parse(JSON.stringify(v))).milestones, ['shops', 'friends']);
  assert.equal(VILLAGE.milestones.at(-1).target, ANIMALS.length);
});

import { claimRequest, rollRequests, weekOf, weekRequests } from '../src/village/requests.js';

test('town requests open with the monument, pay once and renew each week', () => {
  let v = cleanVillage(plain({}));
  const monday = 20458; // 5 January 2026
  assert.equal(weekOf(monday), weekOf(monday + 6));
  assert.equal(weekOf(monday - 1), weekOf(monday) - 1);
  assert.equal(rollRequests(v, monday), v, 'not before the last milestone');
  v = rollRequests({ ...v, milestones: ['all'] }, monday);
  assert.equal(weekRequests(v).length, 3);
  assert.equal(rollRequests(v, monday + 6), v, 'same week');
  assert.equal(rollRequests(v, monday - 30), v, 'clock turned back');
  // Do everything the counters measure.
  const busy = x => ({ ...x, baking: { ...x.baking, made: { roll: 99 } }, totals: { ...x.totals, games: 99, voyages: 99, brews: 99 }, account: { ...x.account, cleared: { levels: 99, rescue: 0 } } });
  v = busy(v);
  const [first] = weekRequests(v);
  const once = claimRequest(v, first.id);
  assert.equal(once.leaves, v.leaves + VILLAGE.requests.leaves);
  assert.equal(once.requests.tickets, 1);
  assert.equal(claimRequest(once, first.id), once, 'only once');
  // The rest are paid as the week turns, and six tickets bring a decoration.
  let next = rollRequests(once, monday + 7);
  assert.equal(next.requests.tickets, 3);
  for (const r of next.requests.list) r.base = 0;
  next = rollRequests(next, monday + 14);
  assert.equal(next.requests.tickets, 6);
  assert.equal(next.decor.bought.windmill, 1);
  const loaded = cleanVillage(JSON.parse(JSON.stringify(next)));
  assert.deepEqual(loaded.requests, next.requests);
});

import { findHint, hintCells, findMatches, isPinned } from '../src/gameLogic.js';
import { badgeProgress } from '../src/badges.js';
import { twistOn } from '../src/constants.js';

const rowsOf = (...rows) => rows.map((row, r) => row.map((type, c) => ({ id: r * 10 + c, type })));
const stableBoard = () => rowsOf([1, 2, 3, 1], [2, 3, 1, 2], [0, 0, 0, 3]);

test('ice takes two matches and rocks only break from beside', () => {
  const iced = stableBoard();
  iced[2][1].ice = true;
  const step = resolveBoard(iced, [1, 2, 3, 4, 5]).steps[0];
  assert.equal(step.matchedCells.length, 2, 'the iced tile stays');
  assert.equal(step.typeCounts[0], 2);
  assert.ok(step.boardAfter.flat().some(c => c.id === 21 && !c.ice), 'with its ice gone');

  const rocky = stableBoard();
  rocky[2][3] = { ...rocky[2][3], type: 0, rock: true };
  assert.equal(findMatches(rocky).matchedSet.size, 3, 'a rock is not part of the run');
  assert.ok(isPinned(rocky, { row: 2, col: 3 }, { row: 1, col: 3 }));
  const broke = resolveBoard(rocky, [1, 2, 3, 4, 5]).steps[0];
  assert.equal(broke.matchedCells.length, 4);
  assert.equal(broke.typeCounts[0], 3, 'a rock counts for no animal');
});

test('twists start at levels 25 and 40, in Levels only', () => {
  assert.deepEqual([twistOn('ice', 'levels', 24), twistOn('ice', 'levels', 25), twistOn('rock', 'levels', 39), twistOn('rock', 'levels', 40)], [false, true, false, true]);
  assert.equal(twistOn('rock', 'endless', 99), false);
});

test('a badge every ten levels', () => {
  assert.deepEqual(badgeProgress(9), { have: 0, latest: 0, next: 10 });
  assert.deepEqual(badgeProgress(25), { have: 2, latest: 20, next: 30 });
});

test('the hint is a swipe that matches, biggest first', () => {
  const hint = findHint(rowsOf([1, 1, 2, 1], [3, 4, 1, 2], [2, 3, 4, 3]));
  assert.deepEqual(hint, { a: { row: 0, col: 2 }, b: { row: 1, col: 2 } });
  assert.equal(findHint(rowsOf([1, 2], [3, 4])), null);
  // The blinking tiles are the matching animals where they sit before the swap.
  const blinking = hintCells(rowsOf([1, 1, 2, 1], [3, 4, 1, 2], [2, 3, 4, 3]), hint);
  assert.deepEqual([...blinking].sort(), ['0,0', '0,1', '0,3', '1,2']);
});

test('each power set off adds leaves to the level payment', () => {
  const { perPower, lossShare } = VILLAGE.leaves;
  assert.equal(leavesDue(40, true, 0, 3), 40 + 3 * perPower);
  assert.equal(leavesDue(40, false, 0, 3), Math.floor((40 + 3 * perPower) * lossShare));
  const paid = leavesDue(40, false, 0, 3);
  assert.equal(leavesDue(50, true, paid, 4), 50 + 4 * perPower - paid, 'only the difference after a continue');
});

import { shapeCells, ABILITIES } from '../src/abilities.js';

test('every villager has a power the Library can preview', () => {
  assert.equal(ABILITIES.length, VILLAGE.milestones.at(-1).target);
  const board = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => ({ type: (r + c) % 4 })));
  const effects = ['freeze', 'float', 'feast', 'shield', 'drain', 'slow', 'double', 'stash'];
  for (const { kind } of ABILITIES) {
    assert.ok(effects.includes(kind) || shapeCells(kind, board, 3, 3).length > 0, kind);
  }
});

test('the fountain pays on its own, and both stop when the vault is full', () => {
  VILLAGE.fountain.perMinute = FOUNTAIN;
  try {
    const fresh = { ...newVillage(0), paidUntil: 0 };
    assert.equal(incomePerMinute(fresh), 10);
    assert.equal(incomePerMinute({ ...fresh, cityLevel: 3 }), 50);
    assert.equal(accrue(fresh, 60 * MIN).coins, fresh.coins + 600);
    const nearly = { ...fresh, coins: 1999900 };
    assert.equal(accrue(nearly, 60 * MIN).coins, 2000000);
    // Coins waiting to be collected take up room too.
    assert.equal(accrue({ ...nearly, pending: 100 }, 60 * MIN).coins, 1999900);
    // Rewards and older saves can be above the limit, and keep it.
    assert.equal(accrue({ ...fresh, coins: 5000000 }, 60 * MIN).coins, 5000000);
  } finally {
    VILLAGE.fountain.perMinute = [0, 0, 0];
  }
});

test('extra vaults cost leaves and are limited by City Hall', () => {
  const v = { ...newVillage(0), leaves: 10000 };
  assert.equal(coinCapacity(v), 2000000);
  const one = buyVault(v, 0);
  assert.deepEqual([one.vaults, one.leaves, coinCapacity(one)], [1, 9500, 2500000]);
  assert.equal(nextVault(one).locked, true);
  assert.equal(buyVault(one, 0), one);
  const top = buyVault(buyVault({ ...one, cityLevel: 3 }, 0), 0);
  assert.deepEqual([top.vaults, top.leaves, coinCapacity(top), nextVault(top)], [3, 4000, 35000000, null]);
  const poor = { ...v, leaves: 499 };
  assert.equal(buyVault(poor, 0), poor);
  assert.equal(cleanVillage(one).vaults, 1);
});

test('every coin price fits in a vault the player can have by then', () => {
  // What City Hall allows at a given account level.
  const capAt = (account) => VILLAGE.vault.capacity[VILLAGE.cityLevels.filter(c => c.account <= account).length - 1];
  const prices = [
    ...VILLAGE.shops.flatMap(s => s.levels.map(l => [l.account, l.upgradeCost ?? 0])),
    ...VILLAGE.cityLevels.map((c, i) => [c.account, i ? c.cost : 0]),
    ...VILLAGE.libraryLevels.map(l => [l.account, l.cost]),
  ];
  for (const [account, cost] of prices) assert.ok(cost <= capAt(account), `${cost} at account ${account}`);
  for (const r of VILLAGE.residents) assert.ok(r.house <= VILLAGE.vault.capacity[2]);
});

test('every town gets the fountain and vault, and they cannot be put away', () => {
  const v = settleTown(newVillage(0));
  for (const id of ['coin_fountain', 'coin_vault']) {
    assert.ok(presentItems(v).includes(id));
    assert.ok(v.layout[id]);
    assert.equal(canStore(id), false);
  }
});
