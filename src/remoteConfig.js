// Firebase Remote Config for live tuning without a store release.
//
// - Values fetched in one session are ACTIVATED at the next launch, so nothing
//   ever changes mid-level.
// - Only keys on the allow-list below are read, and every number is clamped to a
//   safe range, so a typo in the console can't break the game.
// - Fail-safe like analytics.js: if the native module is missing (an older
//   build) or the network is down, the shipped defaults in constants.js stand.
//
// Console keys -> what they change:
//   rise_per_second, rise_ramp_per_level, max_rise_scale, bad_swipe_rows,
//   last_chance_seconds, bucket_tiles, bucket_drain_rows, max_buckets,
//   start_buckets, freeze_seconds, revive_drain_rows, assist_after_losses,
//   target_scale (multiplies every level/rescue target), interstitial_every_n
//   (level clears between interstitials, default 4), shop_enabled (boolean,
//   default true; false hides the shop).
import { FLOOD, TUNING } from './constants';

let R = null;
let rc = null;
try {
  R = require('@react-native-firebase/remote-config');
  rc = R.getRemoteConfig();
} catch (e) {
  R = null;
  rc = null;
}

// key -> [min, max, apply(value)]
const NUMBERS = {
  rise_per_second: [0.03, 0.4, v => { FLOOD.risePerSecond = v; }],
  rise_ramp_per_level: [0, 0.05, v => { FLOOD.riseRampPerLevel = v; }],
  max_rise_scale: [1, 3, v => { FLOOD.maxRiseScale = v; }],
  bad_swipe_rows: [0, 2, v => { FLOOD.badSwipeRows = v; }],
  last_chance_seconds: [2, 15, v => { FLOOD.lastChanceSeconds = v; }],
  bucket_tiles: [10, 120, v => { FLOOD.bucketTiles = Math.round(v); }],
  bucket_drain_rows: [1, 5, v => { FLOOD.bucketDrainRows = Math.round(v); }],
  max_buckets: [1, 9, v => { FLOOD.maxBuckets = Math.round(v); }],
  start_buckets: [0, 5, v => { FLOOD.startBuckets = Math.round(v); }],
  freeze_seconds: [2, 15, v => { FLOOD.freezeSeconds = v; }],
  revive_drain_rows: [1, 6, v => { FLOOD.reviveDrainRows = Math.round(v); }],
  assist_after_losses: [1, 10, v => { FLOOD.assist.afterLosses = Math.round(v); }],
  target_scale: [0.5, 2, v => { TUNING.targetScale = v; }],
  // Interstitial every Nth level clear - the A/B test knob for ad frequency.
  interstitial_every_n: [2, 10, v => { TUNING.interstitialEvery = Math.round(v); }],
};

export function clampNumber(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, n));
}

// Live feature flags other code can read (set by applyRemoteConfig).
// shopEnabled is ON by default: App Review must be able to find the in-app
// purchases on a first launch. Setting shop_enabled=false in the console is only
// an emergency off switch (it takes effect on the launch after it is fetched).
export const FLAGS = { shopEnabled: true };

let applied = false;

// Call once at launch. Activates what the previous session fetched, applies it,
// then fetches fresh values in the background for next time.
export async function applyRemoteConfig() {
  if (!rc || applied) return;
  applied = true;
  try {
    await R.setConfigSettings(rc, { minimumFetchIntervalMillis: __DEV__ ? 0 : 12 * 60 * 60 * 1000 });
    await R.activate(rc);
    for (const [key, [min, max, apply]] of Object.entries(NUMBERS)) {
      const value = R.getValue(rc, key);
      if (value.getSource() !== 'remote') continue;
      const n = clampNumber(value.asNumber(), min, max);
      if (n != null) apply(n);
    }
    const shop = R.getValue(rc, 'shop_enabled');
    if (shop.getSource() === 'remote') FLAGS.shopEnabled = shop.asBoolean();  } catch (e) {}
  try {
    await R.fetchConfig(rc); // activated at the next launch
  } catch (e) {}
}
