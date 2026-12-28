// Loading and saving the village. `storage` is AsyncStorage in the app and a
// fake in tests. The village has its own key and never touches the cf_* keys
// that hold level progress, boosters and purchases.
import { SAVE_VERSION, cleanVillage, newVillage } from './logic.js';
import { placeItems, presentItems, settleTown } from './grid.js';
import { starterPath } from './paths.js';

export const VILLAGE_KEY = 'cf_village';
export const VILLAGE_BACKUP_KEY = 'cf_village_unreadable';

// Returns { village, writable }. It never overwrites a save it couldn't
// understand: a read error or a save from a newer app version leaves storage
// alone, and an unreadable one is copied aside before starting fresh.
export async function loadVillage(storage, completedLevels) {
  let raw;
  try {
    raw = await storage.getItem(VILLAGE_KEY);
  } catch (e) {
    return { village: null, writable: false };
  }

  if (raw != null) {
    let saved = null;
    try { saved = JSON.parse(raw); } catch (e) {}
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      if (saved.version > SAVE_VERSION) return { village: null, writable: false };
      return { village: settleTown(cleanVillage(saved)), writable: true };
    }
    try {
      await storage.setItem(VILLAGE_BACKUP_KEY, raw);
    } catch (e) {
      return { village: null, writable: false };
    }
  }

  const fresh = settleTown(newVillage(completedLevels));
  // Only a new village gets a path: an existing one is the player's own.
  const village = { ...fresh, paths: starterPath(placeItems(presentItems(fresh), fresh.layout)) };
  // Written straight away, so the starting coins are recorded as given.
  try {
    await storage.setItem(VILLAGE_KEY, JSON.stringify(village));
  } catch (e) {
    return { village: null, writable: false };
  }
  return { village, writable: true };
}
