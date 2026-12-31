// The four milestones on the way through the village, and their free
// decorations. Plain functions, so they run under Node.
import { VILLAGE } from './config.js';
import { ITEMS, cellNear, setDown } from './grid.js';
import { cityLevel } from './logic.js';

// The shops the shop milestone counts.
export const MILESTONE_SHOPS = ['bakery', 'teahouse', 'dock'];

export const MILESTONE_REWARDS = VILLAGE.milestones.map(m => m.reward);

export function milestoneProgress(village, rescued, { kind, target }) {
  const have = kind === 'shops' ? MILESTONE_SHOPS.filter(id => village.shops[id]?.level > 0).length
    : kind === 'city' ? cityLevel(village)
    : rescued;
  return { have: Math.min(target, have), target };
}

const left = (village) => VILLAGE.milestones.filter(m => !village.milestones?.includes(m.id));

// The one the village is working towards, or null once all are collected.
export function nextMilestone(village, rescued) {
  const m = left(village)[0];
  return m ? { ...m, ...milestoneProgress(village, rescued, m) } : null;
}

// The first one reached and not yet collected, or null.
export function metMilestone(village, rescued) {
  return left(village).find(m => {
    const { have, target } = milestoneProgress(village, rescued, m);
    return have >= target;
  }) ?? null;
}

// Puts the reward by City Hall, or in storage when there's no room for it.
export function claimMilestone(village, id, rescued) {
  const m = metMilestone(village, rescued);
  if (!m || m.id !== id) return village;
  const n = (village.decor.bought[m.reward] ?? 0) + 1;
  const item = `${m.reward}_${n}`;
  const next = {
    ...village,
    milestones: [...(village.milestones ?? []), m.id],
    decor: { ...village.decor, bought: { ...village.decor.bought, [m.reward]: n } },
  };
  const [x, y] = ITEMS.city_hall.at;
  const [i, j] = village.layout.city_hall ?? cellNear(x, y, ITEMS.city_hall.cells);
  return setDown(next, item, [500 + (i - j) * 40, (i + j) * 20 + 200])
    ?? { ...next, decor: { ...next.decor, stored: [...next.decor.stored, item] } };
}
