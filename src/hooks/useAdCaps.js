import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dayNumber } from './useRewards';

// Per-day limits on the optional rewarded-ad offers, so they stay a treat and
// never become a grind. Counts reset at the player's local midnight.
export const AD_CAPS = {
  giftDouble: 1,   // double the daily gift
  startBucket: 3,  // +1 bucket at the start of a level
  bakeSkip: 1,     // an hour off one oven
};

const KEY = 'cf_ad_caps';

export function useAdCaps() {
  const [state, setState] = useState({ day: dayNumber(), used: {} });
  const ref = useRef(state);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => {
      try {
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && parsed.day === dayNumber() && parsed.used) {
          ref.current = parsed;
          setState(parsed);
        }
      } catch (e) {}
    }).catch(() => {});
  }, []);

  const current = () => {
    const today = dayNumber();
    return ref.current.day === today ? ref.current : { day: today, used: {} };
  };

  const canUse = useCallback((id) => (current().used[id] || 0) < AD_CAPS[id], [state]);

  const markUsed = useCallback((id) => {
    const cur = current();
    const next = { day: cur.day, used: { ...cur.used, [id]: (cur.used[id] || 0) + 1 } };
    ref.current = next;
    setState(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  return { canUse, markUsed };
}
