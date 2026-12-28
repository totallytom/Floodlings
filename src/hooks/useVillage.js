import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { accrue, buyNext, collectPending, comeBack, inviteResident, isVillageUnlocked, setJob, startBoost } from '../village/logic';
import { buyDecor, buyHouse, moveItem, presentItems, storeDecor, unstoreDecor } from '../village/grid';
import { loadVillage, VILLAGE_KEY } from '../village/store';

// Income since the last visit.
const returned = (village) => comeBack(village, Date.now());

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
      update(returned);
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
        update(returned);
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

  const assign = useCallback((workerId, shopId) => {
    update(v => setJob(v, workerId, shopId, Date.now()));
  }, [update]);

  // Spends leaves to bring the next resident home.
  const invite = useCallback(() => {
    let id = null;
    update(v => {
      const next = inviteResident(v);
      if (next !== v) id = `resident_${next.residents.arrived}`;
      return next;
    });
    return id;
  }, [update]);

  // Buys a resident's house and stands it near a point on the field. Returns
  // the house's id on the field, or null if it wasn't bought.
  const house = useCallback((residentId, near) => {
    let id = null;
    update(v => {
      const result = buyHouse(v, residentId, near, Date.now());
      id = result.id;
      return id ? result.village : v;
    });
    return id;
  }, [update]);

  // Puts a shop or decoration on another spot.
  const move = useCallback((id, cell) => {
    update(v => moveItem(v, presentItems(v), id, cell));
  }, [update]);

  // Buys a decoration and stands it near a point on the field. Returns the new
  // item's id, or null if it wasn't bought.
  const buyDecoration = useCallback((kind, near) => {
    let id = null;
    update(v => {
      const result = buyDecor(v, kind, near, Date.now());
      id = result.id;
      return id ? result.village : v;
    });
    return id;
  }, [update]);

  const takeOut = useCallback((kind, near) => {
    let id = null;
    update(v => {
      const result = unstoreDecor(v, kind, near);
      id = result.id;
      return result.village;
    });
    return id;
  }, [update]);

  const putAway = useCallback((id) => {
    update(v => storeDecor(v, id));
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

  return { village, failed, unlocked, markOpened, collect, buy, addLeaves, assign, claimPending, boost, devGrant, move, invite, house, buyDecoration, takeOut, putAway };
}
