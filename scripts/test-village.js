// Village rule and save tests:  npm run test:village
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { VILLAGE } from '../src/village/config.js';
import { buyLibrary, buyResearch, libraryLevel, nextLibrary, nextResearch, researchLevel, buyCity, cityLevel, limits, nextCity, inviteResident, jobSlots, nextResident, setJob, workersAt, accrue, boostLeftMs, startBoost, buyNext, cleanVillage, collectPending, comeBack, incomePerMinute, isVillageUnlocked, leavesDue, newVillage, nextPurchase, shopArtName, shopIncome, startingCoins } from '../src/village/logic.js';
import { between, drawPaths, pathCell, pathKey, pathMask, starterPath } from '../src/village/paths.js';
import { nextMission, openMission, settleMission, accountLevel, activeGoals, claimGoal, recordClears, totalXp, xpFor } from '../src/village/account.js';
import { bakeTime, collectBake, ovenCount, readyCount, speedBake, startBake, timeLeft } from '../src/village/baking.js';
import { extraCells, withResearch, TRACKS, RESEARCH_COSTS } from '../src/research.js';
import { resolveBoard } from '../src/gameLogic.js';
import { PLAYERS, PROFILES, playAll, simulate } from './simulate-village.js';
import { buyHouse, buyDecor, itemFor, ownedDecor, storeDecor, storedDecor, unstoreDecor, ITEMS, WORLD, cellNear, fits, footprint, inField, moveItem, placeItems, presentItems, settleTown, TOWN, land, SANCTUARY } from '../src/village/grid.js';
import { BRIDGE, canPave, riverTop } from '../src/village/grid.js';
import { anchorOf, clearPath, nextRoute, nextSpot, pathRoute, startSpot, walkable, walkers, WALK } from '../src/village/walk.js';
import { loadVillage, VILLAGE_KEY, VILLAGE_BACKUP_KEY } from '../src/village/store.js';

function fakeStorage(initial = {}, { failRead = false, failWrite = false } = {}) {
  const data = { ...initial };
  return {
    data,
    async getItem(key) { if (failRead) throw new Error('read'); return data[key] ?? null; },
    async setItem(key, value) { if (failWrite) throw new Error('write'); data[key] = value; },
  };
}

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
  assert.ok(regular['all housed'] >= 10 && regular['all housed'] <= 21, `housed on day ${regular['all housed']}`);
  assert.ok(regular['all maxed'] >= 14 && regular['all maxed'] <= 30, `maxed on day ${regular['all maxed']}`);
  const casual = playAll(PLAYERS['casual (3 wins a day)']);
  assert.ok(casual['all housed'] <= 60 && casual['all maxed'] <= 60, 'a casual player can finish in two months');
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
  const bought = buyDecor(loaded(2000), 'bench', centre, 0).village;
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
  for (let i = 1; i <= n; i++) v = buyHouse(inviteResident(v), `resident_${i}`, centre, 0).village;
  return v;
};

test('leaves bring residents home one at a time, in order', () => {
  assert.equal(inviteResident(stocked({ leaves: 39 })).residents.arrived, 0);
  let v = inviteResident(stocked());
  assert.equal(v.leaves, 20000 - VILLAGE.residents[0].leaves);
  assert.ok(presentItems(v).includes('guest_1'));
  for (let i = 0; i < 10; i++) v = inviteResident(v);
  assert.equal(v.residents.arrived, VILLAGE.cityLevels[0].residents);
  assert.equal(v.leaves, 20000 - VILLAGE.residents.slice(0, 6).reduce((sum, r) => sum + r.leaves, 0));
  assert.equal(nextResident(v), null);
});

test('coins buy a house, and the resident moves into it', () => {
  const v = inviteResident(stocked({ coins: 700 }));
  assert.equal(buyHouse(v, 'resident_2', centre, 0).id, null); // not here yet
  assert.equal(buyHouse({ ...v, coins: 499 }, 'resident_1', centre, 0).id, null);
  const home = buyHouse(v, 'resident_1', centre, 0);
  assert.equal(home.id, 'house_1');
  assert.equal(home.village.coins, 200);
  assert.ok(presentItems(home.village).includes('house_1') && !presentItems(home.village).includes('guest_1'));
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
  let v = grown({ ...newVillage(0), coins: 5000000, paidUntil: 0 });
  assert.equal(cityLevel(v), 1);
  assert.equal(buyCity({ ...v, coins: 10 }, 0).bought, false);
  v = buyCity(v, 0).village;
  assert.equal(v.cityLevel, 2);
  assert.equal(v.coins, 5000000 - VILLAGE.cityLevels[1].cost);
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
  assert.equal(nextResident(full), null);
  assert.equal(inviteResident(full), full);
  assert.equal(nextResident({ ...full, cityLevel: 2 }).id, 'resident_7');
});

test('new land opens with City Hall and leaves the old village where it was', () => {
  const spot = cellNear(1300, 1100, 1);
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
  v.layout.bakery = cellNear(1300, 1100, 3);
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
  let v = grown(rich({ leaves: 100000 }));
  for (const level of [1, 2, 3]) {
    const before = v.leaves;
    v = buyResearch(v, 'blast', 4);
    assert.equal(researchLevel(v, 'blast'), level);
    assert.equal(v.leaves, before - RESEARCH_COSTS[level - 1]);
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
  const v = rich({ leaves: 100000 });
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
  assert.equal(VILLAGE.missions.length, 16);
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
  assert.equal(nextMission(v, 22), null);
});

test('shop levels wait for the account level, and only invited animals are ones rescued', () => {
  const low = { ...newVillage(0), leaves: 1e6, coins: 1e7 };
  assert.equal(nextPurchase(low, 'teahouse').locked, true);
  assert.equal(buyNext(low, 'teahouse', 0).bought, false);
  assert.equal(buyNext(low, 'bakery', 0).bought, true);
  const full = { ...low, residents: { ...low.residents, arrived: 4 } };
  assert.equal(inviteResident(full, 4), full);
  assert.equal(inviteResident(full, 5).residents.arrived, 5);
});

test('the town grows taller with City Hall and the river stays south of it', () => {
  assert.ok(land(2).height > land(1).height && land(3).height > land(2).height);
  for (const level of [1, 2, 3]) assert.equal(land(level).areas[0].bottom, riverTop(level));
});
