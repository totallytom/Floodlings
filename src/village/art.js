// All village art, by name. To use final art, replace the PNG in
// assets/village/ with one of the same name - no code changes needed.
import { VILLAGE } from './config';

export const ART = {
  village_bg: require('../../assets/village/village_bg.png'),
  water_tile: require('../../assets/village/water_tile.png'),
  plot_empty: require('../../assets/village/plot_empty.png'),
  bakery_1: require('../../assets/village/bakery_1.png'),
  bakery_3: require('../../assets/village/bakery_3.png'),
  bakery_5: require('../../assets/village/bakery_5.png'),
  teahouse_1: require('../../assets/village/teahouse_1.png'),
  teahouse_3: require('../../assets/village/teahouse_3.png'),
  teahouse_5: require('../../assets/village/teahouse_5.png'),
  dock_1: require('../../assets/village/dock_1.png'),
  dock_3: require('../../assets/village/dock_3.png'),
  dock_5: require('../../assets/village/dock_5.png'),
  floodling_baker: require('../../assets/village/floodling_baker.png'),
  floodling_tea: require('../../assets/village/floodling_tea.png'),
  floodling_boat: require('../../assets/village/floodling_boat.png'),
  icon_leaf: require('../../assets/village/icon_leaf.png'),
  icon_coin: require('../../assets/village/icon_coin.png'),
  icon_waterdrop: require('../../assets/village/icon_waterdrop.png'),
  tree: require('../../assets/village/tree.png'),
  lantern: require('../../assets/village/lantern.png'),
  flowers: require('../../assets/village/flowers.png'),
  lantern_a: require('../../assets/village/lantern_a.png'),
  lantern_b: require('../../assets/village/lantern_b.png'),
  flowerbed_a: require('../../assets/village/flowerbed_a.png'),
  flowerbed_b: require('../../assets/village/flowerbed_b.png'),
  bench_a: require('../../assets/village/bench_a.png'),
  bench_b: require('../../assets/village/bench_b.png'),
  mailbox_a: require('../../assets/village/mailbox_a.png'),
  mailbox_b: require('../../assets/village/mailbox_b.png'),
  fountain_a: require('../../assets/village/fountain_a.png'),
  fountain_b: require('../../assets/village/fountain_b.png'),
  picnic_a: require('../../assets/village/picnic_a.png'),
  picnic_b: require('../../assets/village/picnic_b.png'),
  villager_1: require('../../assets/village/villager_1.png'),
  villager_2: require('../../assets/village/villager_2.png'),
  villager_3: require('../../assets/village/villager_3.png'),
  villager_4: require('../../assets/village/villager_4.png'),
  villager_5: require('../../assets/village/villager_5.png'),
  villager_6: require('../../assets/village/villager_6.png'),
};

// Where things sit on village_bg, in that picture's own pixels (756 x 1344).
// A shop picture is square: `x` is its centre, `base` the ground it stands on,
// and `sign` the left edge and middle of its name-and-button panel.
export const SCENE = {
  width: 756,
  height: 1344,
  grass: '#8DA656', // behind and around the picture
  shopSize: 420,
  signWidth: 300,
  shops: {
    bakery: { x: 262, base: 345, sign: { left: 444, y: 265 } },
    teahouse: { x: 505, base: 690, sign: { left: 12, y: 605 } },
    dock: { x: 265, base: 1075, sign: { left: 444, y: 955 } },
  },
  decor: [
    { art: 'tree', x: 700, y: 715, size: 120 },
    { art: 'icon_waterdrop', x: 130, y: 1262, size: 44 },
    { art: 'icon_waterdrop', x: 705, y: 1200, size: 36 },
  ],
  // Where each wished-for item stands (centre of its square picture).
  wishes: {
    lantern: { x: 165, y: 455, size: 120 },
    flowerbed: { x: 625, y: 770, size: 120 },
    bench: { x: 380, y: 1170, size: 120 },
    mailbox: { x: 80, y: 770, size: 100 },
    fountain: { x: 640, y: 450, size: 130 },
    picnic: { x: 645, y: 1125, size: 130 },
  },
  // Points along the painted river, where the water glints.
  river: [[55, 1288], [215, 1262], [330, 1222], [450, 1188], [545, 1122], [690, 1072]],
};

// Where each shop picture's smoke rises from, as a fraction of its width and
// height. Adjust when swapping in art; a picture with no entry gets no smoke.
export const CHIMNEYS = {
  bakery_1: { x: 0.62, y: 0.17 },
  bakery_3: { x: 0.62, y: 0.17 },
  bakery_5: { x: 0.60, y: 0.08 },
  teahouse_1: { x: 0.20, y: 0.33 },
  teahouse_3: { x: 0.20, y: 0.33 },
  teahouse_5: { x: 0.20, y: 0.33 },
};

// Which villager makes each wish: villager_1 for the first on the list, and so on.
export function villagerArt(wishId) {
  return `villager_${VILLAGE.wishes.list.findIndex(w => w.id === wishId) + 1}`;
}
