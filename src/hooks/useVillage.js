import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { accrue, assignFloodling, buyNext, collectPending, comeBack, isVillageUnlocked, startBoost } from '../village/logic';
import { loadVillage, VILLAGE_KEY } from '../village/store';

// The village's state and save. `completedLevels` is null until the level
// progress has been read; loading waits for it so veterans' starting coins are
// worked out from their real progress and not from a fresh-install default.
export function useVillage({ completedLevels }) {
  const [village, setVillage] = useState(null);
  const [failed, setFailed] = useState(false);
  const ref = useRef(null);
  const writable = useRef(false);
  const started = useRef(false);
  // Writes run one after another so an older one can't land on top of a newer.
  const writes = useRef(Promise.resolve());

  // `change` gets the current village and returns the next one.
  const update = useCallback((change) => {
    if (!ref.current || !writable.current) return;
    const next = change(ref.current);
    if (next === ref.current) return;
    ref.current = next;
    setVillage(next);
    const json = JSON.stringify(next);
    writes.current = writes.current
      .then(() => AsyncStorage.setItem(VILLAGE_KEY, json))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (completedLevels == null || started.current) return;
    started.current = true;
    loadVillage(AsyncStorage, completedLevels).then((result) => {
      writable.current = result.writable;
      ref.current = result.village;
      setVillage(result.village);
      setFailed(!result.village);
      // Whatever was earned while the app was closed.
      update(v => comeBack(v, Date.now()));
    });
  }, [completedLevels, update]);

  // Bank on the way to the background, and count the time away on return. iOS
  // also reports 'inactive' for things like the notification shade, which
  // don't count as leaving.
  const wasAway = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        wasAway.current = true;
        update(v => accrue(v, Date.now()));
      } else if (state === 'active' && wasAway.current) {
        wasAway.current = false;
        update(v => comeBack(v, Date.now()));
      }
    });
    return () => sub.remove();
  }, [update]);

  const markOpened = useCallback(() => {
    update(v => (v.opened ? v : { ...v, opened: true }));
  }, [update]);

  // Banks the income earned so far.
  const collect = useCallback(() => {
    update(v => accrue(v, Date.now()));
  }, [update]);

  const addLeaves = useCallback((n) => {
    update(v => ({ ...v, leaves: v.leaves + n }));
  }, [update]);

  // Unlocks or upgrades a shop. Says whether it was bought, the shop's level
  // afterwards and the boosters that level gives, if any.
  const buy = useCallback((shopId) => {
    let level = 0;
    let reward = null;
    let bought = false;
    update(v => {
      const result = buyNext(v, shopId, Date.now());
      reward = result.reward;
      bought = result.bought;
      level = result.village.shops[shopId].level;
      return result.bought ? result.village : v;
    });
    return { bought, level, reward };
  }, [update]);

  const assign = useCallback((floodlingId, shopId) => {
    update(v => assignFloodling(v, floodlingId, shopId, Date.now()));
  }, [update]);

  // Returns the coins collected (0 if there was nothing left to collect).
  const claimPending = useCallback((multiplier = 1) => {
    let amount = 0;
    update(v => {
      amount = Math.floor(v.pending * multiplier);
      return collectPending(v, multiplier);
    });
    return amount;
  }, [update]);

  const boost = useCallback(() => {
    update(v => startBoost(v, Date.now()));
  }, [update]);

  // Development builds only: a shortcut for trying the shops.
  const devGrant = useCallback(() => {
    if (!__DEV__) return;
    update(v => ({ ...v, leaves: v.leaves + 100, coins: v.coins + 1000 }));
  }, [update]);

  // Once opened it stays open, even after "Start over".
  const unlocked = village?.opened === true || isVillageUnlocked(completedLevels);

  return { village, failed, unlocked, markOpened, collect, buy, addLeaves, assign, claimPending, boost, devGrant };
}
