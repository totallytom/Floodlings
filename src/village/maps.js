// The looks the town map can wear. Only colours and border scenery change:
// nothing on the field moves. `edge` is the art that stands in for the
// mushroom, bulbs, crystal and frond around the border. A map is bought with
// coins, with leaves, or (the special ones) with real money as a store product.
export const MAPS = [
  { id: 'moonshroom', ground: '#B9A3E3' }, // everyone's first map, with its own art
  { id: 'meadow', coins: 250000, sky: '#BFE6F7', ground: '#A9D47C', water: '#8FD0F2', bank: '#E5D29A', tuft: '#6FA04A', edge: ['tree', 'flowers', 'tree', 'fence'] },
  { id: 'beach', coins: 750000, sky: '#AEE3F5', ground: '#F2DCA6', water: '#4FC3D9', bank: '#FFF1CE', tuft: '#C9A55C', edge: ['moon_frond', 'sled', 'moon_frond', 'picnic'] },
  { id: 'harvest', coins: 1500000, sky: '#FFD9A8', ground: '#E3A857', water: '#7FB8D6', bank: '#B9804A', tuft: '#A85F2A', edge: ['windmill', 'fence', 'picnic', 'lantern'] },
  { id: 'snowfall', leaves: 800, sky: '#CFE3F5', ground: '#EEF5FB', water: '#A9D8EF', bank: '#C9DCEB', tuft: '#A9C3D9', edge: ['snowpine', 'snowman', 'snowpine', 'igloo'] },
  { id: 'blossom', leaves: 2000, sky: '#FFE3EC', ground: '#F6C1D1', water: '#A8DCEB', bank: '#FFF0F4', tuft: '#D9789A', edge: ['moon_bulbs', 'flowers', 'arch', 'flowers'] },
  { id: 'lanternwood', leaves: 3500, sky: '#2F3E6B', ground: '#3F6B62', water: '#2E5C86', bank: '#7A6A4F', tuft: '#9AD1B0', edge: ['tree', 'lantern', 'moon_crystal', 'lantern'] },
  { id: 'crystal', product: 'map_crystal_v1', sky: '#C9C2F5', ground: '#8FD3D0', water: '#6FA8F0', bank: '#E6E0FF', tuft: '#5E9FB5', edge: ['moon_crystal', 'pond', 'moon_crystal', 'moon_bulbs'] },
  { id: 'kingdom', product: 'map_kingdom_v1', sky: '#FFE9A8', ground: '#C9D46A', water: '#72C2E8', bank: '#F4C14A', tuft: '#8C9A35', edge: ['monument', 'banner', 'arch', 'lantern'] },
  { id: 'carnival', product: 'map_carnival_v1', sky: '#FFD1C2', ground: '#F7E08A', water: '#7FD1E0', bank: '#F08A6B', tuft: '#D9704A', edge: ['windmill', 'banner', 'swing', 'clock'] },
];

export const mapOf = (id) => MAPS.find(m => m.id === id) ?? MAPS[0];

// `packs` lists the owned store product ids.
export function ownsMap(village, id, packs = []) {
  const map = MAPS.find(m => m.id === id);
  if (!map) return false;
  if (map.product) return packs.includes(map.product);
  return (!map.coins && !map.leaves) || !!village.maps?.includes(id);
}

// Puts an owned map on. The same village if it isn't owned.
export function wearMap(village, id, packs = []) {
  return village.map !== id && ownsMap(village, id, packs) ? { ...village, map: id } : village;
}
