import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { accrue, buyCity, buyLibrary, buyNext, buyResearch, researchLevel, collectPending, comeBack, inviteResident, isVillageUnlocked, setJob, startBoost } from '../village/logic';
import { buyDecor, buyHouse, moveItem, presentItems, storeDecor, unstoreDecor } from '../village/grid';
import { claimGoal, openMission, recordClears, settleMission } from '../village/account';
import { collectBake, speedBake, startBake } from '../village/baking';
import { drawPaths } from '../village/paths';
import { loadVillage, VILLAGE_KEY } from '../village/store';

// Income since the last visit.
const returned = (village) => comeBack(village, Date.now());

// The village's state and save. `completedLevels` is null until the level
// progress has been read; loading waits for it so veterans' starting coins are
// worked out from their real progress and not from a fresh-install default.
export function useVillage({ completedLevels, cleared = null, rescued = null }) {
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

  // Levels cleared earn account XP.
  const loaded = !!village;
  useEffect(() => {
    if (loaded && cleared) update(v => recordClears(v, cleared));
  }, [loaded, cleared?.levels, cleared?.rescue, update]);

  // A won mission's animal is in the zoo, which is saved apart from here.
  useEffect(() => {
    if (loaded && rescued != null) update(v => settleMission(v, rescued));
  }, [loaded, rescued, village?.account.mission, update]);

  const startRescue = useCallback((count) => {
    let done = false;
    update(v => {
      const next = openMission(v, count);
      done = next !== v;
      return next;
    });
    return done;
  }, [update]);

  const takeGoal = useCallback((id) => {
    let done = false;
    update(v => {
      const next = claimGoal(v, id);
      done = next !== v;
      return next;
    });
    return done;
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

  // The ovens (see baking.js). Each says whether anything changed.
  const changeOvens = useCallback((change) => {
    let changed = false;
    update(v => {
      const next = change(v);
      changed = next !== v;
      return next;
    });
    return changed;
  }, [update]);
  const bake = useCallback((id, rescued) => changeOvens(v => startBake(v, id, rescued, Date.now())), [changeOvens]);
  const takeBake = useCallback((index) => changeOvens(v => collectBake(v, index, Date.now())), [changeOvens]);
  const skipBake = useCallback((index) => changeOvens(v => speedBake(v, index, Date.now())), [changeOvens]);

  // Leaves and coins from outside the village (the daily gift).
  const earn = useCallback(({ leaves = 0, coins = 0 }) => {
    if (!leaves && !coins) return;
    update(v => ({ ...v, leaves: v.leaves + leaves, coins: v.coins + coins }));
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

  // Returns City Hall's new level, or null if it wasn't bought.
  const upgradeCity = useCallback(() => {
    let level = null;
    update(v => {
      const result = buyCity(v, Date.now());
      if (!result.bought) return v;
      level = result.village.cityLevel;
      return result.village;
    });
    return level;
  }, [update]);

  // Spends leaves on the next level of a power. Returns the new level, or null.
  const research = useCallback((id, rescued) => {
    let level = null;
    update(v => {
      const next = buyResearch(v, id, rescued);
      if (next !== v) level = researchLevel(next, id);
      return next;
    });
    return level;
  }, [update]);

  // Returns the Library's new level, or null if it wasn't bought.
  const upgradeLibrary = useCallback(() => {
    let level = null;
    update(v => {
      const result = buyLibrary(v, Date.now());
      if (!result.bought) return v;
      level = result.village.libraryLevel;
      return result.village;
    });
    return level;
  }, [update]);

  const assign = useCallback((workerId, shopId) => {
    update(v => setJob(v, workerId, shopId, Date.now()));
  }, [update]);

  // Spends leaves to bring the next resident home.
  const invite = useCallback((rescued) => {
    let id = null;
    update(v => {
      const next = inviteResident(v, rescued);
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

  // Lays or erases one stroke of path. Returns the paths as they were, for
  // undo, or null if nothing changed.
  const paint = useCallback((cells, erase) => {
    let before = null;
    update(v => {
      const next = drawPaths(v, cells, erase);
      if (next !== v) before = v.paths;
      return next;
    });
    return before;
  }, [update]);

  const restorePaths = useCallback((paths) => {
    update(v => ({ ...v, paths }));
  }, [update]);

  // Buys a decoration and stands it near a point on the field. Returns the new
  // item's id, or null if it wasn't bought.
  const buyDecoration = useCallback((kind, near, packs) => {
    let id = null;
    update(v => {
      const result = buyDecor(v, kind, near, Date.now(), packs);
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

  // Once opened it stays open, even after "Start over".
  const unlocked = village?.opened === true || isVillageUnlocked(completedLevels);

  return { village, failed, unlocked, upgradeCity, research, upgradeLibrary, markOpened, collect, buy, addLeaves, earn, takeGoal, startRescue, bake, takeBake, skipBake, assign, claimPending, boost, move, invite, house, buyDecoration, paint, restorePaths, takeOut, putAway };
}
