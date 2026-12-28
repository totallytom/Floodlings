// Village rule and save tests:  npm run test:village
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { VILLAGE } from '../src/village/config.js';
import { arriveWishes, grantWish, restyleCost, restyleWish, waitingWishes, accrue, assignFloodling, boostLeftMs, startBoost, buyNext, cleanVillage, collectPending, comeBack, floodlingAt, incomePerMinute, isVillageUnlocked, leavesDue, newVillage, nextPurchase, shopArtName, startingCoins } from '../src/village/logic.js';
import { PROFILES, simulate } from './simulate-village.js';
import { buyDecor, itemFor, ownedDecor, storeDecor, storedDecor, unstoreDecor, ITEMS, WORLD, cellNear, fits, footprint, inField, moveItem, placeItems, presentItems } from '../src/village/grid.js';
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
const rich = (extra) => ({ ...newVillage(0), leaves: 1000, coins: 1000, paidUntil: 0, ...extra });

test('shops pay for the time that passed', () => {
  const open = buyNext(rich({ coins: 0 }), 'bakery', 0).village;
  assert.equal(open.leaves, 1000 - VILLAGE.shops[0].unlockLeaves);
  assert.equal(incomePerMinute(open), 10);
  assert.equal(accrue(open, 3 * MIN).coins, 30);
  assert.equal(accrue(accrue(open, MIN), 3 * MIN).coins, 30);
});

test('closed time is capped, and a clock moved backwards pays nothing', () => {
  const open = buyNext(rich({ coins: 0 }), 'bakery', 0).village;
  assert.equal(accrue(open, 24 * 60 * MIN).coins, 10 * 60 * VILLAGE.offlineCapHours);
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

test('balance: first upgrade inside 2 minutes, bakery level 5 in about 2 days', () => {
  for (const floodlings of [true, false]) {
    assert.ok(simulate(PROFILES['bakery only'], { floodlings })[2] <= 2 / 60);
  }
  const hours = simulate(PROFILES['typical (tea day 2, dock day 4)'])[5];
  assert.ok(hours >= 36 && hours <= 56, `level 5 after ${hours} h`);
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
  let village = assignFloodling(twoShops(), 'tea', 'bakery', 0);
  assert.equal(incomePerMinute(village), 15 + 20);
  village = assignFloodling(village, 'tea', 'teahouse', MIN); // moved: old rate paid first
  assert.equal(village.coins, 35);
  assert.equal(floodlingAt(village, 'bakery'), null);
  assert.equal(incomePerMinute(village), 10 + 30);
  village = assignFloodling(village, 'boat', 'teahouse', MIN); // replaces the tea maker
  assert.equal(village.floodlings.tea, null);
  assert.equal(floodlingAt(village, 'teahouse'), 'boat');
  assert.equal(incomePerMinute(assignFloodling(village, null, 'teahouse', MIN)), 30);
  assert.equal(assignFloodling(village, 'baker', 'dock', MIN), village); // not owned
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
  assert.equal(comeBack(open, 100 * 60 * MIN).pending, 10 * 60 * VILLAGE.offlineCapHours);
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

const day = (n, hour = 12) => new Date(2026, 11, n, hour).getTime();
const openVillage = (leaves = 0) => {
  const v = newVillage(0);
  return { ...v, leaves, shops: { ...v.shops, bakery: { level: 1 } } };
};
const waiting = (v) => waitingWishes(v).map(w => w.id);

test('wishes wait for the first shop, then arrive one a day', () => {
  assert.deepEqual(waiting(arriveWishes(newVillage(0), day(1))), []);
  let v = arriveWishes(openVillage(), day(1, 23));
  assert.deepEqual(waiting(v), ['lantern']);
  v = arriveWishes(v, day(1, 23));
  assert.deepEqual(waiting(v), ['lantern']);
  v = arriveWishes(v, day(2, 0)); // just past midnight
  assert.deepEqual(waiting(v), ['lantern', 'flowerbed']);
});

test('at most three wishes wait, and days with a full queue are not saved up', () => {
  let v = arriveWishes(openVillage(1000), day(1));
  v = arriveWishes(v, day(20));
  assert.deepEqual(waiting(v), ['lantern', 'flowerbed', 'bench']);
  v = grantWish(v, 'lantern', 'a').village;
  assert.equal(arriveWishes(v, day(20)), v);
  assert.deepEqual(waiting(arriveWishes(v, day(21))), ['flowerbed', 'bench', 'mailbox']);
});

test('a clock moved backwards brings no wish', () => {
  const v = arriveWishes(openVillage(), day(10));
  assert.equal(arriveWishes(v, day(3)), v);
  assert.equal(arriveWishes(v, day(10)), v);
});

test('the list ends', () => {
  let v = openVillage(10000);
  for (let d = 1; d <= 15; d++) {
    v = arriveWishes(v, day(d));
    for (const w of waitingWishes(v)) v = grantWish(v, w.id, 'b').village;
  }
  assert.equal(Object.keys(v.wishes.built).length, VILLAGE.wishes.list.length);
  assert.equal(v.wishes.arrived, VILLAGE.wishes.list.length);
  assert.equal(10000 - v.leaves, 660);
});

test('granting a wish takes leaves once and gives its booster', () => {
  const v = arriveWishes(arriveWishes(openVillage(100), day(1)), day(3));
  assert.equal(grantWish(v, 'mailbox', 'a').granted, false); // not arrived
  assert.equal(grantWish(v, 'lantern', 'z').granted, false);
  const bench = grantWish(v, 'bench', 'a');
  assert.deepEqual(bench.reward, { shuffle: 1 });
  assert.equal(bench.village.leaves, 10);
  assert.equal(grantWish(bench.village, 'bench', 'a').granted, false);
  assert.equal(grantWish(bench.village, 'lantern', 'a').granted, false); // too few leaves
});

test('the second style is paid for once', () => {
  let v = grantWish(arriveWishes(openVillage(100), day(1)), 'lantern', 'a').village;
  assert.equal(restyleCost(v, 'lantern', 'a'), null);
  assert.equal(restyleCost(v, 'lantern', 'b'), 30);
  v = restyleWish(v, 'lantern', 'b');
  assert.equal(v.leaves, 40);
  v = restyleWish(v, 'lantern', 'a');
  v = restyleWish(v, 'lantern', 'b');
  assert.equal(v.leaves, 40);
  assert.equal(v.wishes.built.lantern.style, 'b');
  assert.equal(restyleWish({ ...v, leaves: 0 }, 'bench', 'b').leaves, 0);
});

test('a version 1 save keeps everything and gains empty wishes', async () => {
  const old = { version: 1, opened: true, leaves: 500, coins: 12, pending: 3, floodlings: { baker: 'bakery', tea: null, boat: null }, shops: { bakery: { level: 4 }, teahouse: { level: 1 }, dock: { level: 0 } } };
  const { village, writable } = await loadVillage(fakeStorage({ [VILLAGE_KEY]: JSON.stringify(old) }), 30);
  assert.equal(writable, true);
  assert.equal(village.version, 2);
  for (const key of ['leaves', 'coins', 'pending', 'floodlings', 'shops']) assert.deepEqual(village[key], old[key]);
  assert.deepEqual(village.wishes, { arrived: 0, lastDay: null, built: {} });
  assert.deepEqual(village.layout, {});
  assert.deepEqual(village.decor, { bought: {}, stored: [] });
});

test('saved wishes come back, and damaged ones are repaired', () => {
  const v = grantWish(arriveWishes(openVillage(100), day(1)), 'lantern', 'b').village;
  assert.deepEqual(cleanVillage(JSON.parse(JSON.stringify(v))).wishes, v.wishes);
  const bad = cleanVillage({ ...v, wishes: { arrived: -2, lastDay: 'x', built: { lantern: {} } } });
  assert.deepEqual(bad.wishes, { arrived: 0, lastDay: null, built: { lantern: { style: 'a', owned: ['a'] } } });
});

const spans = (a, n, b, m) => a[0] < b[0] + m && b[0] < a[0] + n && a[1] < b[1] + m && b[1] < a[1] + n;
const noOverlap = (positions) => Object.entries(positions).every(([a, at]) => Object.entries(positions)
  .every(([b, bt]) => a === b || !spans(at, ITEMS[a].cells, bt, ITEMS[b].cells)));

test('everything starts inside the field without overlapping', () => {
  const all = Object.keys(ITEMS);
  const positions = placeItems(all);
  assert.equal(Object.keys(positions).length, all.length);
  assert.ok(noOverlap(positions));
  for (const id of all) assert.ok(inField(positions[id], ITEMS[id].cells), id);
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
  assert.deepEqual(ids, ['bakery', 'teahouse', 'dock', 'tree1', 'tree2', 'tree3']);
  const free = cellNear(600, 300, 3);
  assert.ok(fits(placeItems(ids), 'bakery', free));
  const moved = moveItem(v, ids, 'bakery', free);
  assert.deepEqual(moved.layout.bakery, free);
  assert.equal(moveItem(moved, ids, 'teahouse', free), moved); // taken
  assert.equal(moveItem(moved, ids, 'dock', cellNear(500, 1550, 3)), moved); // river
  assert.equal(moveItem(moved, ids, 'dock', cellNear(-200, 700, 3)), moved); // off the field
  assert.equal(moveItem(moved, ids, 'bench', free), moved); // not there yet
  assert.ok(noOverlap(placeItems(ids, moved.layout)));
});

test('a new arrival never moves what the player placed', () => {
  const v = newVillage(0);
  const spot = placeItems(['lantern']).lantern; // where the lantern would go
  const moved = moveItem(v, presentItems(v), 'tree1', spot);
  assert.deepEqual(moved.layout.tree1, spot);
  const positions = placeItems(presentItems(moved, ['lantern']), moved.layout);
  assert.deepEqual(positions.tree1, spot);
  assert.notDeepEqual(positions.lantern, spot);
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
  const first = buyDecor(loaded(1000), 'flowers', [], centre, 0);
  assert.equal(first.id, 'flowers_1');
  assert.equal(first.village.coins, 800);
  const second = buyDecor(first.village, 'flowers', [], centre, 0);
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
  assert.equal(buyDecor(poor, 'fence', [], centre, 0).id, null);
  assert.equal(buyDecor(loaded(), 'castle', [], centre, 0).id, null);
  let v = loaded();
  for (let i = 0; i < 17; i++) v = buyDecor(v, 'tree', [], centre, 0).village;
  assert.equal(ownedDecor(v, 'tree').length, VILLAGE.decorations.max); // 3 free + 17
  const over = buyDecor(v, 'tree', [], centre, 0);
  assert.equal(over.id, null);
  assert.equal(over.village.coins, v.coins);
});

test('a decoration can be put away and placed again for free', () => {
  const bought = buyDecor(loaded(2000), 'bench', [], centre, 0).village;
  const away = storeDecor(storeDecor(bought, 'bench_1'), 'tree1');
  assert.deepEqual(storedDecor(away, 'bench'), ['bench_1']);
  assert.deepEqual(storedDecor(away, 'tree'), ['tree1']);
  assert.ok(!presentItems(away).includes('bench_1') && !presentItems(away).includes('tree1'));
  assert.equal(away.layout.bench_1, undefined);
  const back = unstoreDecor(away, 'bench', [], centre);
  assert.equal(back.id, 'bench_1');
  assert.equal(back.village.coins, away.coins);
  assert.ok(presentItems(back.village).includes('bench_1'));
  assert.equal(unstoreDecor(back.village, 'bench', [], centre).id, null);
});

test('shops and wishes cannot be put away', () => {
  const v = loaded();
  assert.equal(storeDecor(v, 'bakery'), v);
  assert.equal(storeDecor(v, 'lantern'), v);
  assert.equal(storeDecor(v, 'bench_9'), v);
});

test('decorations survive a reload and a damaged save is repaired', () => {
  const v = storeDecor(buyDecor(loaded(), 'fountain', [], centre, 0).village, 'tree2');
  const back = cleanVillage(JSON.parse(JSON.stringify(v)));
  assert.deepEqual(back.decor, v.decor);
  assert.deepEqual(back.layout, v.layout);
  const bad = cleanVillage({ ...v, decor: { bought: { flowers: 'many' }, stored: 'all' } });
  assert.deepEqual(bad.decor, { bought: { flowers: 0 }, stored: [] });
  for (const { id } of VILLAGE.decorations.list) assert.ok(itemFor(`${id}_1`), id);
});
