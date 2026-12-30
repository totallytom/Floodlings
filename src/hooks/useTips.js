// Which first-time tips have been shown, saved apart from the village: the
// puzzle tips come before there is one.
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cleanTips, knownTips, TIPS } from '../tips';

export const TIPS_KEY = 'cf_tips';

export function useTips({ completedLevels, village, villageFailed }) {
  // null until read, so nothing shows before we know what has been seen.
  const [seen, setSeen] = useState(null);
  const [stored, setStored] = useState(undefined);

  useEffect(() => {
    AsyncStorage.getItem(TIPS_KEY).then(json => setStored(json ?? null)).catch(() => {});
  }, []);

  const save = useCallback((list) => {
    AsyncStorage.setItem(TIPS_KEY, JSON.stringify(list)).catch(() => {});
    return list;
  }, []);

  const ready = completedLevels != null && (!!village || villageFailed);
  useEffect(() => {
    if (seen || stored === undefined) return;
    if (stored !== null) {
      let list = [];
      try { list = cleanTips(JSON.parse(stored)); } catch {}
      setSeen(list);
    } else if (ready) {
      setSeen(save(knownTips(completedLevels, village)));
    }
  }, [seen, stored, ready, save]);

  const done = useCallback((id) => {
    setSeen(list => (!list || list.includes(id) ? list : save([...list, id])));
  }, [save]);
  const skipAll = useCallback(() => setSeen(save([...TIPS])), [save]);
  const replay = useCallback(() => setSeen(save([])), [save]);
  const wants = useCallback((id) => !!seen && !seen.includes(id), [seen]);

  return { wants, done, skipAll, replay };
}
