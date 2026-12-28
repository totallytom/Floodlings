// Firebase Analytics, kept deliberately small and fail-safe.
//
// - Loaded defensively: a build made before @react-native-firebase was added
//   has no native module, and analytics must never crash the game - every call
//   here silently does nothing if Firebase isn't available.
// - Privacy: no advertising ID is collected and ad signals are off
//   (firebase.json). Analytics storage starts DENIED and is only granted once
//   Google's consent form (UMP, run at launch in App.js) says it's allowed -
//   immediately for players outside the EEA/UK, per their choice inside it.
//
// Event names follow GA4's recommended game events where one exists
// (level_start / level_end), so they show up in the standard reports.

let A = null;
let analytics = null;
try {
  A = require('@react-native-firebase/analytics');
  analytics = A.getAnalytics();
} catch (e) {
  A = null;
  analytics = null;
}

function log(name, params) {
  if (!analytics) return;
  try {
    A.logEvent(analytics, name, params).catch(() => {});
  } catch (e) {}
}

// consentInfo: the result of AdsConsent.gatherConsent(); choices: the result
// of AdsConsent.getUserChoices() when consent was required.
export function applyAnalyticsConsent(consentInfo, choices) {
  if (!analytics) return;
  const required = consentInfo && consentInfo.status !== 'NOT_REQUIRED';
  const allowed = !required || !!choices?.storeAndAccessInformationOnDevice;
  try {
    A.setConsent(analytics, {
      analytics_storage: allowed,
      ad_storage: false,
      ad_user_data: false,
      ad_personalization: false,
    }).catch(() => {});
  } catch (e) {}
}

const levelName = (mode, level) => (level ? `${mode}_${level}` : mode);

export const track = {
  levelStart: (mode, level) => log('level_start', { level_name: levelName(mode, level), mode, level: level || 0 }),
  levelEnd: (mode, level, success, extra = {}) =>
    log('level_end', { level_name: levelName(mode, level), mode, level: level || 0, success: success ? 1 : 0, ...extra }),
  // Free / Zen have no levels - one event per session with the score.
  sessionEnd: (mode, score) => log('session_end', { mode, score }),
  animalRescued: (animal, total) => log('animal_rescued', { animal, total }),
  giftClaim: (day) => log('daily_gift_claim', { day }),
  boosterUse: (booster, mode, level) => log('booster_use', { booster, mode, level: level || 0 }),
  lastChance: (mode, level, extra = {}) => log('last_chance', { level_name: levelName(mode, level), mode, level: level || 0, ...extra }),
  shopOpen: (from) => log('shop_open', { from }),
  purchase: (product) => log('shop_purchase', { product }),
  // Optional rewarded offers: gift_double | start_bucket.
  bonusAd: (placement) => log('bonus_ad', { placement }),
  reviveAd: (mode, level) => log('revive_ad', { mode, level: level || 0 }),
  // Village.
  villageOpened: () => log('village_opened'),
  shopUnlocked: (shop) => log('shop_unlocked', { shop }),
  shopUpgraded: (shop, level) => log('shop_upgraded', { shop, level }),
  decorBought: (item) => log('decor_bought', { item }),
  researched: (track, level) => log('researched', { track, level }),
  residentInvited: (resident) => log('resident_invited', { resident }),
  houseBought: (resident) => log('house_bought', { resident }),
  offlineCollected: (coins, doubled) => log('offline_collected', { coins, doubled: doubled ? 1 : 0 }),
  // Rewarded ads: offline_double | income_boost | revive | revive_gameover.
  adOffered: (placement) => log('ad_offered', { placement }),
  adCompleted: (placement) => log('ad_completed', { placement }),
  reminders: (enabled) => log('reminders_toggle', { enabled: enabled ? 1 : 0 }),
};
