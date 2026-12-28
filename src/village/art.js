// All village art, by name. To use final art, replace the PNG in
// assets/village/ with one of the same name - no code changes needed.
export const ART = {
  ground_grass: require('../../assets/village/ground_grass.png'),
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
  // Placeholders: replace the PNG of the same name with final art.
  fence: require('../../assets/village/fence.png'),
  bench: require('../../assets/village/bench.png'),
  mailbox: require('../../assets/village/mailbox.png'),
  picnic: require('../../assets/village/picnic.png'),
  fountain: require('../../assets/village/fountain.png'),
  // Placeholders: replace the PNG of the same name with final art.
  house_1: require('../../assets/village/house_1.png'),
  house_2: require('../../assets/village/house_2.png'),
  house_3: require('../../assets/village/house_3.png'),
  villager_1: require('../../assets/village/villager_1.png'),
  villager_2: require('../../assets/village/villager_2.png'),
  villager_3: require('../../assets/village/villager_3.png'),
  villager_4: require('../../assets/village/villager_4.png'),
  villager_5: require('../../assets/village/villager_5.png'),
  villager_6: require('../../assets/village/villager_6.png'),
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

// A resident's face: villager_1 for resident_1, and so on.
export function residentArt(id) {
  return `villager_${id.slice(id.lastIndexOf('_') + 1)}`;
}
