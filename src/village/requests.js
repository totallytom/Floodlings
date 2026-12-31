// Weekly town requests. Plain functions, so they run under Node. Progress is
// what the village's counters have gained since the week's requests were made.
import { VILLAGE } from './config.js';
import { accountLevel } from './account.js';
import { ITEMS, cellNear, ownedDecor, setDown } from './grid.js';
import { limits } from './logic.js';

const R = VILLAGE.requests;
export const REQUEST_REWARDS = R.rewards;

// Weeks start on Monday; `day` is a local day number (day 0 was a Thursday).
export const weekOf = (day) => Math.floor((day + 3) / 7);

const sum = (o) => Object.values(o ?? {}).reduce((a, b) => a + b, 0);

const COUNTERS = {
  bake: v => sum(v.baking.made),
  clear: v => (v.account.cleared?.levels ?? 0) + (v.account.cleared?.rescue ?? 0),
  play: v => v.totals.games,
  voyages: v => v.totals.voyages ?? 0,
  brews: v => v.totals.brews ?? 0,
};

export const requestsOpen = (village) => !!village.milestones?.includes('all');

export function weekRequests(village) {
  return (village.requests?.list ?? []).map(({ id, base, claimed }) => {
    const { target } = R.list.find(r => r.id === id);
    const have = claimed ? target : Math.max(0, Math.min(target, COUNTERS[id](village) - base));
    return { id, target, have, claimed: !!claimed, met: !claimed && have >= target };
  });
}

export const requestPay = (village) => ({ leaves: R.leaves, coins: R.coins * accountLevel(village) });

// Tickets still to go before the next decoration.
export const ticketsToNext = (village) => R.ticketsEach - ((village.requests?.tickets ?? 0) % R.ticketsEach);

// The ticket, and the decoration it completes: by City Hall, or in storage.
// With that decoration already at its limit, the ticket is just counted.
function ticket(village) {
  const tickets = (village.requests.tickets ?? 0) + 1;
  let next = { ...village, requests: { ...village.requests, tickets } };
  if (tickets % R.ticketsEach) return next;
  const kind = R.rewards[(tickets / R.ticketsEach - 1) % R.rewards.length];
  if (ownedDecor(next, kind).length >= limits(next).decorMax) return next;
  const n = (next.decor.bought[kind] ?? 0) + 1;
  next = { ...next, decor: { ...next.decor, bought: { ...next.decor.bought, [kind]: n } } };
  const [i, j] = next.layout.city_hall ?? cellNear(...ITEMS.city_hall.at, ITEMS.city_hall.cells);
  return setDown(next, `${kind}_${n}`, [500 + (i - j) * 40, (i + j) * 20 + 200])
    ?? { ...next, decor: { ...next.decor, stored: [...next.decor.stored, `${kind}_${n}`] } };
}

export function claimRequest(village, id) {
  if (!weekRequests(village).find(r => r.id === id)?.met) return village;
  const { leaves, coins } = requestPay(village);
  const list = village.requests.list.map(r => (r.id === id ? { ...r, claimed: true } : r));
  return ticket({ ...village, leaves: village.leaves + leaves, coins: village.coins + coins, requests: { ...village.requests, list } });
}

// Starts this week's requests when there are none, or the week has moved on.
// Anything finished but not collected is paid first. Turning the clock back
// changes nothing. `preview` makes them before they're open (debug builds).
export function rollRequests(village, day, preview = false) {
  const week = weekOf(day);
  if ((village.requests?.week ?? -1) >= week) return village;
  if (!village.requests && !preview && !requestsOpen(village)) return village;
  let next = village;
  for (const r of weekRequests(next)) if (r.met) next = claimRequest(next, r.id);
  const able = R.list.filter(r => !r.needs || next.shops[r.needs]?.level > 0);
  // A different three each week.
  const list = Array.from({ length: Math.min(R.count, able.length) }, (_, i) => able[(week + i) % able.length])
    .map(({ id }) => ({ id, base: COUNTERS[id](next), claimed: false }));
  return { ...next, requests: { tickets: next.requests?.tickets ?? 0, week, list } };
}

// A saved set, repaired.
export function cleanRequests(saved) {
  const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));
  return {
    week: whole(saved.week),
    tickets: whole(saved.tickets),
    list: (Array.isArray(saved.list) ? saved.list : []).filter(r => R.list.some(x => x.id === r?.id))
      .map(r => ({ id: r.id, base: whole(r.base), claimed: r.claimed === true })),
  };
}
