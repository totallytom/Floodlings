// What villagers bring to their jobs: a better house and more puzzle play make
// them work faster, and they learn job skills. Plain functions, for Node too.
// Only villagers with houses count; the three starting workers have neither.
import { VILLAGE } from './config.js';
import { statOf } from '../villagers.js';

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));
const typeOf = (shopId) => shopId.replace(/\d+$/, '');
const rosterOf = (residentId) => Number(residentId.split('_')[1]) - 1;
const houseOf = (village, id) => Math.max(1, whole(village.residents.levels?.[id]));
const puzzleLevel = (village, id) => statOf(village.villagers, rosterOf(id)).level;

// The share of time this villager takes off a timer.
export function speedOf(village, id) {
  if (!village?.residents?.housed.includes(id)) return 0;
  const { house, level } = VILLAGE.work;
  const reached = level.find(([from]) => puzzleLevel(village, id) >= from);
  return (house[Math.min(house.length, houseOf(village, id)) - 1] ?? 0) + (reached?.[1] ?? 0);
}

// Their job skills: their own once they've played enough, and Cheerful as a
// second one in a better house.
export function skillsOf(village, id) {
  if (!village?.residents?.housed.includes(id)) return [];
  const skills = [];
  if (puzzleLevel(village, id) >= VILLAGE.work.skillLevel) {
    const own = Object.entries(VILLAGE.work.specialists).find(([, who]) => who.includes(rosterOf(id)));
    skills.push(own ? own[0] : 'cheer');
  }
  if (houseOf(village, id) >= 2) skills.push('cheer');
  return skills;
}

// Villagers working at `where`: a shop id, or a kind of shop ('bakery').
const at = (village, where) => Object.entries(village?.residents?.jobs ?? {})
  .filter(([id, shop]) => village.residents.housed.includes(id) && (shop === where || typeOf(shop ?? '') === where))
  .map(([id]) => id);

export const shopSpeed = (village, where) =>
  Math.min(VILLAGE.work.maxSpeed, at(village, where).reduce((sum, id) => sum + speedOf(village, id), 0));

export const faster = (village, where, ms) => Math.round(ms * (1 - shopSpeed(village, where)));

// Each skill only works in its own building; Cheerful works anywhere.
export const hasSkill = (village, where, skill) => at(village, where).some(id => skillsOf(village, id).includes(skill));

export const cheerBonus = (village, shopId) => at(village, shopId)
  .reduce((sum, id) => sum + skillsOf(village, id).filter(s => s === 'cheer').length, 0) * VILLAGE.work.cheer;

// Counts one bake or brew made with the skill; every few gives two.
export function countBatch(village, kind, skill) {
  if (!hasSkill(village, kind, skill)) return { village, extra: false };
  const n = whole(village.batches?.[skill]) + 1;
  return { village: { ...village, batches: { ...village.batches, [skill]: n } }, extra: n % VILLAGE.work.batchEvery === 0 };
}
