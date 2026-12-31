// Boat Dock voyages: send a boat out, come back later for planks. Each dock
// owned has one boat. Plain functions, so they run under Node.
import { VILLAGE } from './config.js';
import { faster, hasSkill } from './work.js';

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));
const isDock = (id) => VILLAGE.shops.some(s => s.id === id && (s.type ?? s.id) === 'dock');

export const voyageLeft = (trip, now) => Math.min(trip.ms, Math.max(0, trip.readyAt - now)); // a clock moved back can't stretch it

export const voyagesReady = (village, now) =>
  Object.values(village?.voyages ?? {}).filter(trip => voyageLeft(trip, now) === 0).length;

export const cleanVoyages = (saved) => Object.fromEntries(Object.entries(saved ?? {})
  .filter(([, t]) => t && Number.isFinite(t.readyAt))
  .map(([id, t]) => [id, { readyAt: t.readyAt, ms: whole(t.ms), planks: whole(t.planks) }]));

// What this dock's workers make of a voyage.
export const voyageMs = (village, dockId, trip) => faster(village, dockId, trip.hours * 3600000);
export const voyagePlanks = (village, dockId, trip) =>
  Math.round(trip.planks * (hasSkill(village, dockId, 'hold') ? 1 + VILLAGE.work.fullHold : 1));

// Sends one dock's boat. The same village if it can't go.
export function startVoyage(village, dockId, voyageId, now) {
  const trip = VILLAGE.voyages.find(v => v.id === voyageId);
  const level = whole(village.shops?.[dockId]?.level);
  if (!trip || !isDock(dockId) || level < trip.fromLevel || village.voyages?.[dockId]) return village;
  const ms = voyageMs(village, dockId, trip);
  return { ...village, voyages: { ...village.voyages, [dockId]: { readyAt: now + ms, ms, planks: voyagePlanks(village, dockId, trip) } } };
}

export function collectVoyage(village, dockId, now) {
  const trip = village.voyages?.[dockId];
  if (!trip || voyageLeft(trip, now) > 0) return village;
  const { [dockId]: _, ...voyages } = village.voyages;
  return { ...village, planks: whole(village.planks) + trip.planks, voyages, totals: { ...village.totals, voyages: whole(village.totals?.voyages) + 1 } };
}

// The rewarded ad's hour off one boat.
export function speedVoyage(village, dockId, now) {
  const trip = village.voyages?.[dockId];
  if (!trip || voyageLeft(trip, now) === 0) return village;
  const readyAt = now + Math.max(0, voyageLeft(trip, now) - VILLAGE.baking.adCutMs);
  return { ...village, voyages: { ...village.voyages, [dockId]: { ...trip, readyAt } } };
}
