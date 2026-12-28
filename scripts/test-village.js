// Village rule and save tests:  npm run test:village
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { VILLAGE } from '../src/village/config.js';
import { inviteResident, jobSlots, nextResident, setJob, workersAt, accrue, boostLeftMs, startBoost, buyNext, cleanVillage, collectPending, comeBack, incomePerMinute, isVillageUnlocked, leavesDue, newVillage, nextPurchase, shopArtName, shopIncome, startingCoins } from '../src/village/logic.js';
import { PLAYERS, PROFILES, playAll, simulate } from './simulate-village.js';
import { buyHouse, buyDecor, itemFor, ownedDecor, storeDecor, storedDecor, unstoreDecor, ITEMS, WORLD, cellNear, fits, footprint, inField, moveItem, placeItems, presentItems } from '../src/village/grid.js';
import { anchorOf, clearPath, nextSpot, startSpot, walkable, walkers, WALK } from '../src/village/walk.js';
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

test('a version 1 save keeps everything and gains empty residents', async () => {
  const old = { version: 1, opened: true, leaves: 500, coins: 12, pending: 3, floodlings: { baker: 'bakery', tea: null, boat: null }, shops: { bakery: { level: 4 }, teahouse: { level: 1 }, dock: { level: 0 } } };
  const { village, writable } = await loadVillage(fakeStorage({ [VILLAGE_KEY]: JSON.stringify(old) }), 30);
  assert.equal(writable, true);
  assert.equal(village.version, 3);
  for (const key of ['leaves', 'coins', 'pending', 'floodlings', 'shops']) assert.deepEqual(village[key], old[key]);
  assert.deepEqual(village.residents, { arrived: 0, housed: [], jobs: {} });
  assert.deepEqual(village.layout, {});
  assert.deepEqual(village.decor, { bought: {}, stored: [] });
});

const spans = (a, n, b, m) => a[0] < b[0] + m && b[0] < a[0] + n && a[1] < b[1] + m && b[1] < a[1] + n;
const noOverlap = (positions) => Object.entries(positions).every(([a, at]) => Object.entries(positions)
  .every(([b, bt]) => a === b || !spans(at, itemFor(a).cells, bt, itemFor(b).cells)));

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
  assert.deepEqual(ids, ['bakery', 'teahouse', 'dock', 'tree1', 'tree2', 'tree3']);
  const free = cellNear(600, 300, 3);
  assert.ok(fits(placeItems(ids), 'bakery', free));
  const moved = moveItem(v, ids, 'bakery', free);
  assert.deepEqual(moved.layout.bakery, free);
  assert.equal(moveItem(moved, ids, 'teahouse', free), moved); // taken
  assert.equal(moveItem(moved, ids, 'dock', cellNear(500, 1550, 3)), moved); // river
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
  assert.equal(ownedDecor(v, 'tree').length, VILLAGE.decorations.max); // 3 free + 17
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
  assert.equal(v.residents.arrived, VILLAGE.residents.length);
  assert.equal(v.leaves, 20000 - VILLAGE.residents.reduce((sum, r) => sum + r.leaves, 0));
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
  assert.deepEqual(bad.residents, { arrived: 6, housed: ['resident_1'], jobs: {} });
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
