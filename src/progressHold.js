// Debug builds only: set the real save aside, play as a brand new player, then
// bring it back. The swap happens at launch, before anything reads or writes
// the save, so a running game can't leak into the other one.
export const HOLD_KEY = 'hold_progress';
export const ASK_KEY = 'hold_ask'; // 'start' | 'restore', done at next launch

// How the app looks and sounds stays as it is in both.
const KEEP = ['cf_language', 'cf_sound', 'cf_theme_mode', 'cf_reduce_motion'];
const isProgress = key => key.startsWith('cf_') && !KEEP.includes(key);

export const isHeld = async storage => (await storage.getItem(HOLD_KEY)) != null;
export const askProgress = (storage, what) => storage.setItem(ASK_KEY, what);

// Safe to run again if the app closes half way: the set-aside save is never
// overwritten, and is only removed once it has been written back.
export async function applyProgressRequest(storage) {
  const ask = await storage.getItem(ASK_KEY);
  if (!ask) return;
  const current = (await storage.getAllKeys()).filter(isProgress);
  if (ask === 'start') {
    if (!(await isHeld(storage))) {
      await storage.setItem(HOLD_KEY, JSON.stringify(current.length ? await storage.multiGet(current) : []));
    }
    if (current.length) await storage.multiRemove(current);
  } else if (ask === 'restore') {
    const held = await storage.getItem(HOLD_KEY);
    if (held != null) {
      const pairs = JSON.parse(held).filter(([, value]) => value != null);
      if (current.length) await storage.multiRemove(current);
      if (pairs.length) await storage.multiSet(pairs);
      await storage.removeItem(HOLD_KEY);
    }
  }
  await storage.removeItem(ASK_KEY);
}
