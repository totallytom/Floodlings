// What a building gives the player, as pictures with a number where it helps.
// The full sentences are still read out by screen readers.
import { PERKS, VILLAGE } from '../../village/config';
import { ART } from '../../village/art';
import { BOOSTER_ART } from '../../boosterArt';

const range = (list, sign = '', unit = '') => `${sign}${list[0].toLocaleString()}–${list[list.length - 1].toLocaleString()}${unit}`;
const percent = (list) => range(list.map(n => Math.round(n * 100)), '−', '%');
const FOODS = () => VILLAGE.baking.items.map(item => ({ art: ART[`item_${item.id}`] }));

// Each entry is one tile: `art`, and `value` underneath if a number matters.
export const GIVES = {
  bakery: () => [...FOODS(), { art: ART.icon_fire, value: '+1' }],
  teahouse: () => [
    { art: ART.icon_sphere, value: `${VILLAGE.brewing.hours}h` },
    { art: ART.icon_waterdrop, value: `−${Math.round(PERKS.teaSlow * 100)}%` },
  ],
  dock: () => [
    { art: ART.icon_boat },
    { art: ART.icon_plank },
    { art: BOOSTER_ART.moves, value: `+${PERKS.dockRows}` },
  ],
  garden: () => [{ art: ART.item_bun }, { art: ART.icon_hourglass, value: percent(VILLAGE.garden.cut) }],
  market: () => [...FOODS().slice(0, 3), { art: ART.icon_coin, value: range(VILLAGE.market.perHour, '', '/h') }],
  carpenter: () => [{ art: ART.icon_plank, value: `×${VILLAGE.carpenter.hold}` }, { art: ART.icon_hourglass, value: range(VILLAGE.carpenter.hours, '', 'h') }],
  lifeguard: () => [{ art: ART.icon_waterdrop, value: percent(VILLAGE.lifeguard.slow) }],
  school: () => [{ art: ART.icon_residents }, { art: ART.icon_star, value: range(VILLAGE.school.xp, '+', ' XP') }],
};
