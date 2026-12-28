// Village rule and save tests:  npm run test:village
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { VILLAGE } from '../src/village/config.js';
import { isVillageUnlocked, newVillage, shopArtName, startingCoins } from '../src/village/logic.js';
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
