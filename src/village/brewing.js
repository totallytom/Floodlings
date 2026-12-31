// Tea House brewing: magic spheres, which Library research costs. Each Tea
// House owned brews one at a time. Plain functions, so they run under Node.
import { VILLAGE } from './config.js';
import { countBatch, faster } from './work.js';

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));

// With the village, what its Tea House workers take off; without, the plain time.
export const brewMs = (village) => faster(village, 'teahouse', VILLAGE.brewing.hours * 3600000);
export const brewSlots = (village) => VILLAGE.shops.filter(s => (s.type ?? s.id) === 'teahouse' && village?.shops?.[s.id]?.level > 0).length;

// Never more than a brew takes, so a clock moved back can't stretch the wait.
export const brewLeft = (brew, now) => Math.min(brew.ms || brewMs(), Math.max(0, brew.readyAt - now));
export const brewsReady = (village, now) => (village?.brews ?? []).filter(b => brewLeft(b, now) === 0).length;

export const cleanBrews = (saved) => (Array.isArray(saved) ? saved : [])
  .filter(b => b && Number.isFinite(b.readyAt))
  .map(b => ({ readyAt: b.readyAt, ...(b.ms > 0 && { ms: b.ms }), ...(b.extra === true && { extra: true }) }));

// Fills every free Tea House. The same village if none is free.
export function startBrews(village, now) {
  const brews = village.brews ?? [];
  const free = brewSlots(village) - brews.length;
  if (free <= 0) return village;
  const ms = brewMs(village);
  let next = village;
  const started = Array.from({ length: free }, () => {
    const batch = countBatch(next, 'teahouse', 'brew');
    next = batch.village;
    return { readyAt: now + ms, ms, ...(batch.extra && { extra: true }) };
  });
  return { ...next, brews: [...brews, ...started] };
}

export const spheresReady = (village, now) => (village?.brews ?? [])
  .filter(b => brewLeft(b, now) === 0).reduce((sum, b) => sum + (b.extra ? 2 : 1), 0);

// Takes every finished sphere.
export function collectBrews(village, now) {
  const ready = spheresReady(village, now);
  if (!ready) return village;
  return { ...village, spheres: whole(village.spheres) + ready, brews: village.brews.filter(b => brewLeft(b, now) > 0), totals: { ...village.totals, brews: whole(village.totals?.brews) + ready } };
}
