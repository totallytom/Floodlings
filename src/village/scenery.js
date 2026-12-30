// Moonshroom Hollow's plants, only for looks: giant mushrooms, bulb plants,
// crystals and fronds around the edge of the map, and tufts and glow-dots on
// the grass. Nothing here takes up a square, and
// everything the player places is drawn over it. The same every time.

import { land, riverTop } from './grid.js';

// A repeatable 0..1 for the nth thing.
const chance = (n, salt) => {
  const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export function scenery(level = 1) {
  const { width, height } = land(level);
  const river = riverTop(level);
  const dry = (y, margin) => y < river - margin || y > river + 180 + margin;

  const edge = [];
  const plant = (x, y, scale = 1) => {
    const n = edge.length;
    // A mushroom, then something smaller, in turn.
    const kind = n % 2 === 0 ? 'mushroom' : ['bulbs', 'crystal', 'frond'][Math.floor(n / 2) % 3];
    edge.push({
      kind,
      x: x + (chance(n, 1) - 0.5) * 30,
      y: y + (chance(n, 2) - 0.5) * 30, // where its foot is
      size: scale * (kind === 'mushroom' ? 120 + chance(n, 3) * 70 : 80 + chance(n, 3) * 30),
    });
  };
  for (let y = 120; y <= height; y += 105) {
    if (!dry(y, 40)) continue;
    plant(20, y);
    plant(width - 20, y + 45 <= height && dry(y + 45, 40) ? y + 45 : y);
  }
  for (let x = 130; x <= width - 120; x += 105) plant(x, 190, 0.7); // small, so the sky shows over them
  // The far bank, where there is land below the river.
  if (level >= 3) for (let x = 130; x <= width - 120; x += 105) plant(x, height - 5);

  const tufts = [];
  const count = Math.round((width * height) / 26000);
  for (let n = 0; n < count; n++) {
    const x = 60 + chance(n, 4) * (width - 120);
    const y = 120 + chance(n, 5) * (height - 160);
    if (dry(y, 30)) tufts.push({ kind: n % 5 === 0 ? 'flower' : 'tuft', x, y, hue: n % 3 });
  }
  return { edge: edge.sort((a, b) => a.y - b.y), tufts };
}
