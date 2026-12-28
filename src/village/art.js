// All village art, by name. To use final art, replace the PNG in
// assets/village/ with one of the same name - no code changes needed.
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
    { art: 'lantern', x: 165, y: 455, size: 120 },
    { art: 'flowers', x: 610, y: 850, size: 130 },
    { art: 'tree', x: 690, y: 1110, size: 150 },
    { art: 'icon_waterdrop', x: 130, y: 1262, size: 44 },
    { art: 'icon_waterdrop', x: 600, y: 1122, size: 36 },
  ],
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
