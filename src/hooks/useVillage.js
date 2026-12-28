import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isVillageUnlocked } from '../village/logic';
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

  useEffect(() => {
    if (completedLevels == null || started.current) return;
    started.current = true;
    loadVillage(AsyncStorage, completedLevels).then((result) => {
      writable.current = result.writable;
      ref.current = result.village;
      setVillage(result.village);
      setFailed(!result.village);
    });
  }, [completedLevels]);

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

  const markOpened = useCallback(() => {
    update(v => (v.opened ? v : { ...v, opened: true }));
  }, [update]);

  // Once opened it stays open, even after "Start over".
  const unlocked = village?.opened === true || isVillageUnlocked(completedLevels);

  return { village, failed, unlocked, markOpened, update };
}
