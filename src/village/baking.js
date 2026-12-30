// The Bakery's ovens and pantry. Plain functions, so they run under Node.
import { VILLAGE } from './config.js';
import { countBatch } from './work.js';
import { bakeSpeed } from './workshops.js';

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));

export const bakeItem = (id) => VILLAGE.baking.items.find(item => item.id === id);

// The saved baking state, repaired. Items this build doesn't know are kept.
export function cleanBaking(saved) {
  const ovens = Array.isArray(saved?.ovens) ? saved.ovens : [];
  return {
    ovens: ovens
      .filter(o => o && typeof o.item === 'string' && Number.isFinite(o.readyAt))
      .map(o => ({ item: o.item, readyAt: o.readyAt, ms: whole(o.ms), ...(o.extra === true && { extra: true }) })),
    pantry: Object.fromEntries(Object.entries(saved?.pantry ?? {}).map(([id, n]) => [id, whole(n)])),
    // How many of each have ever been collected, for the village goals.
    made: Object.fromEntries(Object.entries(saved?.made ?? {}).map(([id, n]) => [id, whole(n)])),
    quickDone: saved?.quickDone === true, // the quick first roll has been used
  };
}

// None until the Bakery is bought, then one more than its level.
export const ovenCount = (village) => {
  const level = whole(village?.shops?.bakery?.level);
  // Each extra Bakery adds one more.
  const copies = ['bakery2', 'bakery3'].filter(id => village.shops[id]?.level > 0).length;
  return level ? level + 1 + copies : 0;
};

// Time left in an oven. Never more than the bake takes, so a clock moved back
// can't stretch the wait.
export const timeLeft = (oven, now) => Math.min(oven.ms, Math.max(0, oven.readyAt - now));

// When the last oven finishes, or null with nothing left baking.
export const allReadyAt = (village, now) => {
  const waiting = (village?.baking?.ovens ?? []).filter(o => timeLeft(o, now) > 0);
  return waiting.length ? Math.max(...waiting.map(o => Math.min(o.readyAt, now + o.ms))) : null;
};

export const readyCount = (village, now) => (village?.baking?.ovens ?? []).filter(o => timeLeft(o, now) === 0).length;

export const bakeTime = (village, id) => Math.round((id === VILLAGE.baking.quick.item && !village.baking.quickDone
  ? VILLAGE.baking.quick.ms
  : bakeItem(id).hours * 3600000) * (1 - bakeSpeed(village)));

// Starts an item in a free oven. `rescued` is how many animals are in the zoo:
// a baker has to be among them. Returns the same village if it can't.
export function startBake(village, id, rescued, now) {
  const item = bakeItem(id);
  const { baking } = village;
  if (!item || item.animal >= rescued || baking.ovens.length >= ovenCount(village)) return village;
  const ms = bakeTime(village, id);
  const batch = countBatch(village, 'bakery', 'batch');
  return {
    ...batch.village,
    baking: {
      ...baking,
      ovens: [...baking.ovens, { item: id, readyAt: now + ms, ms, ...(batch.extra && { extra: true }) }],
      quickDone: baking.quickDone || id === VILLAGE.baking.quick.item,
    },
  };
}

// Moves a finished item to the pantry.
export function collectBake(village, index, now) {
  const { baking } = village;
  const oven = baking.ovens[index];
  if (!oven || timeLeft(oven, now) > 0) return village;
  const xp = VILLAGE.account.bakeXpPerHour * (bakeItem(oven.item)?.hours ?? 0);
  const got = oven.extra ? 2 : 1;
  return {
    ...village,
    account: { ...village.account, xp: village.account.xp + xp },
    baking: {
      ...baking,
      made: { ...baking.made, [oven.item]: whole(baking.made[oven.item]) + got },
      ovens: baking.ovens.filter((_, i) => i !== index),
      pantry: { ...baking.pantry, [oven.item]: whole(baking.pantry[oven.item]) + got },
    },
  };
}

// The rewarded ad's hour off one oven.
export function speedBake(village, index, now) {
  const { baking } = village;
  const oven = baking.ovens[index];
  if (!oven || timeLeft(oven, now) === 0) return village;
  const readyAt = now + Math.max(0, timeLeft(oven, now) - VILLAGE.baking.adCutMs);
  return { ...village, baking: { ...baking, ovens: baking.ovens.map((o, i) => (i === index ? { ...o, readyAt } : o)) } };
}
