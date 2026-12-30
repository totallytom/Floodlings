// The numbers each building's description (village.shops.about.<type>) quotes,
// by level, from config so they stay true.
import { VILLAGE } from '../../village/config';

export const each = (list) => list.map(n => n.toLocaleString()).join(' / ');
const percents = (list) => each(list.map(n => Math.round(n * 100)));

export const ABOUT = {
  bakery: () => ({}),
  teahouse: () => ({ h: VILLAGE.brewing.hours }),
  dock: () => ({}),
  garden: () => ({ n: percents(VILLAGE.garden.cut) }),
  market: () => ({ n: each(VILLAGE.market.perHour), sales: each(VILLAGE.market.daily) }),
  carpenter: () => ({ n: each(VILLAGE.carpenter.hours), hold: VILLAGE.carpenter.hold }),
  lifeguard: () => ({ n: percents(VILLAGE.lifeguard.slow) }),
  school: () => ({ n: each(VILLAGE.school.xp), hold: VILLAGE.school.hold }),
};
