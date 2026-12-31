// Who lives in which home. A home's id (resident_1 to resident_10) stays put,
// with its price, spot, level and job; the villager in it can be changed.
import { VILLAGE } from './config.js';

const SLOTS = VILLAGE.residents.map(r => r.id);
const ownType = (id) => Number(id.split('_')[1]) - 1;

// The roster number of the villager in home `id`.
export const typeIn = (village, id) => village?.residents?.who?.[id] ?? ownType(id);

// The home `type` is down for, or null.
export const slotOf = (village, type) => SLOTS.find(id => typeIn(village, id) === type) ?? null;

// `who` with `type` in `slot`, its old villager taking the newcomer's home.
export function moved(village, slot, type) {
  const who = { ...village.residents.who, [slot]: type };
  const other = slotOf(village, type);
  if (other) who[other] = typeIn(village, slot);
  return who;
}

// A save's choices, or none of them if any home would be shared.
export function cleanWho(saved) {
  const roster = 6 + VILLAGE.missions.length;
  const who = Object.fromEntries(SLOTS
    .filter(id => Number.isInteger(saved?.[id]) && saved[id] >= 0 && saved[id] < roster)
    .map(id => [id, saved[id]]));
  const taken = new Set(SLOTS.map(id => who[id] ?? ownType(id)));
  return taken.size === SLOTS.length ? who : {};
}
