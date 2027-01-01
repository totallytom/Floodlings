import { wearMap } from '../village/maps';
import { collectBrews, startBrews } from '../village/brewing';
import { collectVoyage, speedVoyage, startVoyage } from '../village/voyages';
import { addUse } from '../villagers';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { accrue, buyMap, repairCastle, buyCity, buyLibrary, buyResearch, researchLevel, collectPending, comeBack, welcomeHome, isVillageUnlocked, setJob, startBoost, unlockSpecial, jobOf, swapVillager, creditLeaves, countGame, tally, payPlay, buyItem, buyRoad, upgradeHouse } from '../village/logic';
import { buyShop, buyDecor, buyHouse, moveItem, presentItems, storeDecor, unstoreDecor, buyExtra } from '../village/grid';
import { collectLessons, collectPlanks, sellFood, setStudent } from '../village/workshops';
import { slotOf } from '../village/homes';
import { dayNumber } from './useRewards';
import { claimGoal, openMission, recordClears, settleMission, claimLevelUp, setAvatar, finishGuide } from '../village/account';
import { collectBake, speedBake, startBake } from '../village/baking';
import { claimMilestone } from '../village/milestones';
import { claimRequest, rollRequests } from '../village/requests';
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
    // Any change is also the moment to notice a new week's requests.
    const changed = rollRequests(change(ref.current), dayNumber());
    if (changed === ref.current) return;
    const next = tally(ref.current, changed);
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

  // The zoo is saved apart from here. An unlocked animal moves in by itself (a
  // bigger City Hall makes room for more houses), and a won mission closes.
  useEffect(() => {
    if (loaded && rescued != null) update(v => welcomeHome(settleMission(v, rescued), rescued));
  }, [loaded, rescued, village?.cityLevel, village?.account.mission, update]);

  const startRescue = useCallback((count) => {
    let done = false;
    update(v => {
      const next = openMission(v, count);
      done = next !== v;
      return next;
    });
    return done;
  }, [update]);

  const unlockFriend = useCallback((id) => {
    let done = false;
    update(v => {
      const next = unlockSpecial(v, id);
      done = next !== v;
      return next;
    });
    return done;
  }, [update]);

  // The team last taken into a level.
  const pickTeam = useCallback((team) => {
    update(v => ({ ...v, team }));
  }, [update]);

  // One move's tiles and fired powers, for the villagers' levels.
  const useVillagers = useCallback((tiles, fired) => {
    update(v => ({ ...v, villagers: addUse(v.villagers, tiles, fired) }));
  }, [update]);

  // Says how many leaves it paid.
  const rewardPlay = useCallback((fills, endless) => {
    let leaves = 0;
    update(v => {
      const next = payPlay(v, fills, endless);
      leaves = next.leaves - v.leaves;
      return next;
    });
    return leaves;
  }, [update]);

  // Says whether it was paid for; the caller then adds the item.
  const payItem = useCallback((id) => {
    let done = false;
    update(v => {
      const next = buyItem(v, id);
      done = next !== v;
      return next;
    });
    return done;
  }, [update]);

  const takeMilestone = useCallback((id, rescued) => {
    update(v => claimMilestone(v, id, rescued));
  }, [update]);

  const takeRequest = useCallback((id) => {
    update(v => claimRequest(v, id));
  }, [update]);

  // Debug builds: see the requests before every villager is home.
  const previewRequests = useCallback(() => {
    update(v => rollRequests(v, dayNumber(), true));
  }, [update]);

  const takeLevelUp = useCallback(() => {
    update(claimLevelUp);
  }, [update]);

  const pickAvatar = useCallback((id) => {
    update(v => setAvatar(v, id));
  }, [update]);

  const endGuide = useCallback(() => {
    update(finishGuide);
  }, [update]);

  const upgradeRoad = useCallback(() => {
    let done = false;
    update(v => {
      const next = buyRoad(v, Date.now());
      done = next.roadLevel !== v.roadLevel;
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

  // Bought leaves. False if there's no village to put them in yet.
  const addBought = useCallback((order, n) => {
    let ready = false;
    update(v => { ready = true; return creditLeaves(v, order, n); });
    return ready;
  }, [update]);

  const swap = useCallback((slot, type, rescued) => update(v => swapVillager(v, slot, type, rescued, Date.now())), [update]);

  const playedGame = useCallback(() => update(countGame), [update]);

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

  // The Tea House's kettles (see brewing.js).
  const brew = useCallback(() => changeOvens(v => startBrews(v, Date.now())), [changeOvens]);
  const takeBrew = useCallback(() => changeOvens(v => collectBrews(v, Date.now())), [changeOvens]);

  // The docks' boats (see voyages.js).
  const sail = useCallback((dockId, id) => changeOvens(v => startVoyage(v, dockId, id, Date.now())), [changeOvens]);
  const takeVoyage = useCallback((dockId) => changeOvens(v => collectVoyage(v, dockId, Date.now())), [changeOvens]);
  const takePlanks = useCallback(() => changeOvens(v => collectPlanks(v, Date.now())), [changeOvens]);
  const sell = useCallback((itemId) => changeOvens(v => sellFood(v, itemId, dayNumber())), [changeOvens]);
  const takeLessons = useCallback(() => changeOvens(v => collectLessons(v, Date.now())), [changeOvens]);
  const study = useCallback((student) => changeOvens(v => {
    const id = student == null ? null : slotOf(v, student);
    const free = id && jobOf(v, id) ? setJob(v, id, null, Date.now()) : v;
    return setStudent(free, student, Date.now());
  }), [changeOvens]);
  const skipVoyage = useCallback((dockId) => changeOvens(v => speedVoyage(v, dockId, Date.now())), [changeOvens]);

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
      const result = buyShop(v, shopId, Date.now());
      reward = result.reward;
      bought = result.bought;
      level = result.village.shops[shopId]?.level ?? 0;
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

  // Buys a map with coins or leaves. Returns true if it was bought.
  const purchaseMap = useCallback((id) => {
    let bought = false;
    update(v => {
      const next = buyMap(v, id, Date.now());
      bought = next !== v;
      return next;
    });
    return bought;
  }, [update]);

  const chooseMap = useCallback((id, packs) => {
    update(v => wearMap(v, id, packs));
  }, [update]);

  // Pays for the castle's next repair. Returns true if it was done.
  const fixCastle = useCallback(() => {
    let done = false;
    update(v => {
      const next = repairCastle(v, Date.now());
      done = next !== v;
      return next;
    });
    return done;
  }, [update]);

  // Spends leaves on an extra coin fountain or vault. Returns true if it was
  // bought.
  const addExtra = useCallback((base) => {
    let bought = false;
    update(v => {
      const result = buyExtra(v, base, Date.now());
      bought = result.bought;
      return result.bought ? result.village : v;
    });
    return bought;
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

  const assign = useCallback((workerId, shopId, replacing) => {
    update(v => setJob(v, workerId, shopId, Date.now(), replacing));
  }, [update]);

  // Spends leaves to bring the next resident home.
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

  const betterHouse = useCallback((residentId) => changeOvens(v => upgradeHouse(v, residentId, Date.now())), [changeOvens]);

  // Puts a shop or decoration on another spot.
  const move = useCallback((id, cell) => {
    update(v => moveItem(v, presentItems(v), id, cell));
  }, [update]);

  // Lays or erases one stroke of path. Returns the paths as they were, for
  // undo, or null if nothing changed.
  const paint = useCallback((cells, erase, tile) => {
    let before = null;
    update(v => {
      const next = drawPaths(v, cells, erase, tile);
      if (next !== v) before = { paths: v.paths, pathStyles: v.pathStyles };
      return next;
    });
    return before;
  }, [update]);

  const restorePaths = useCallback((before) => {
    update(v => ({ ...v, ...before }));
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

  // Once opened it stays open, even after "Start over".
  const unlocked = village?.opened === true || isVillageUnlocked(completedLevels);

  return { village, failed, purchaseMap, chooseMap, fixCastle, addExtra, unlocked, swap, addBought, playedGame, upgradeCity, research, upgradeLibrary, markOpened, collect, buy, addLeaves, earn, takeGoal, startRescue, unlockFriend, takeMilestone, takeRequest, previewRequests, takeLevelUp, pickAvatar, endGuide, upgradeRoad, rewardPlay, useVillagers, pickTeam, payItem, bake, takeBake, skipBake, brew, takeBrew, sail, takeVoyage, takePlanks, sell, takeLessons, study, skipVoyage, betterHouse, assign, claimPending, boost, move, house, buyDecoration, paint, restorePaths, takeOut, putAway };
}
