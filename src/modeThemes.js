// Per-mode look for the game screen. All four belong to the village (cream,
// timber, one tint each): Levels keeps the plain village surfaces, Species
// Rescue is leaf green, Zen a tea-garden teal, Free a warm brick. Panels carry
// fixed light text, so they stay deep.
const PALETTES = {
  rescue: { background: '#DCE7C2', frame: '#A9BE7C', frameBorder: '#4F6B2E', panel: '#3F5E2C', panelBorder: '#2A401D' },
  zen: { background: '#D3E8E2', frame: '#9CC7BE', frameBorder: '#2F6F68', panel: '#1F5F5A', panelBorder: '#14403C' },
  free: { background: '#F8D9BC', frame: '#E0A074', frameBorder: '#8A3A1C', panel: '#7A3018', panelBorder: '#4E1D0D' },
};

// Backdrop variant (see GameBackdrop) per mode.
export const MODE_BACKDROPS = { levels: 'zoo', rescue: 'jungle', zen: 'garden', free: 'arcade' };

// Shared accents - always used on the dark panel/card fills, so fixed values
// work in both modes.
export const RESCUE_GOLD = '#FFD60A';
export const RESCUE_VINE = '#30D158';
export const ZEN_MIST = '#9FD8E8';
export const FREE_EMBER = '#FF9F0A';

// null for Levels, which keeps the default theme surfaces.
export function modePalette(mode) {
  return PALETTES[mode] ?? null;
}

export function rescuePalette() {
  return modePalette('rescue');
}
