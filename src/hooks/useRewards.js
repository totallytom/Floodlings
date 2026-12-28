import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { track } from '../analytics';

// Daily gift calendar + booster inventory.
//
// A 7-day cycle: claim once per calendar day (device local time). Missing ONE
// day keeps the streak - missing two or more starts it over at Day 1. A harsh
// reset makes people quit rather than come back. After Day 7 the cycle repeats.
//
// Boosters:
//   shuffle - rearranges the board, doesn't raise the water (Levels / Rescue)
//   moves   - drains the flood after it reaches the animal, alongside the
//             rewarded ad. Still keyed 'moves' (it used to give +5 moves) so
//             saved inventories carry over.

const KEY = 'cf_daily';

import { FLOOD } from '../constants';

// Rows of water the drain booster removes - same as the rewarded-ad Continue.
export const BOOSTER_DRAIN_ROWS = FLOOD.reviveDrainRows;

// One entry per day of the cycle. Boosters go in this inventory; leaves and
// coins are village money and are handed to the village.
export const GIFTS = [
  { shuffle: 1 },
  { leaves: 30 },
  { moves: 1 },
  { coins: 500 },
  { shuffle: 2 },
  { moves: 2 },
  { shuffle: 2, moves: 2, leaves: 100, coins: 2000 },
];

const CURRENCIES = ['leaves', 'coins'];

// Adds a gift's boosters to an inventory, and returns its village money apart.
export function splitGift(inventory, gift) {
  const inv = { ...inventory };
  const money = {};
  for (const k of Object.keys(gift)) {
    if (CURRENCIES.includes(k)) money[k] = gift[k];
    else inv[k] = (inv[k] || 0) + gift[k];
  }
  return { inv, money };
}

const EMPTY = { day: 0, last: null, inv: { shuffle: 0, moves: 0 } };

// Days since the epoch in LOCAL time, so the gift resets at the player's
// midnight, not UTC's.
export function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

// What the calendar should show today.
//   available - a gift can be claimed now
//   next      - the day (1-7) that's claimable, or that was claimed today
//   claimedUpTo - how many boxes in the current cycle show as claimed
//   reset     - the streak just started over because days were missed
export function giftStatus(data, today = dayNumber()) {
  if (data.last == null) return { available: true, next: 1, claimedUpTo: 0, reset: false };
  const gap = today - data.last;
  // Same day (or the clock moved backwards): already claimed.
  if (gap <= 0) return { available: false, next: data.day, claimedUpTo: data.day, reset: false };
  if (gap <= 2) {
    const next = (data.day % 7) + 1;
    return { available: true, next, claimedUpTo: next - 1, reset: false };
  }
  return { available: true, next: 1, claimedUpTo: 0, reset: data.day > 0 };
}

export function useRewards({ onMoney } = {}) {
  const [data, setData] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState(dayNumber);
  const dataRef = useRef(EMPTY);

  const save = useCallback((next) => {
    dataRef.current = next;
    setData(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => {
      try {
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') {
          const next = {
            day: Number(parsed.day) || 0,
            last: parsed.last ?? null,
            inv: { shuffle: Number(parsed.inv?.shuffle) || 0, moves: Number(parsed.inv?.moves) || 0 },
          };
          dataRef.current = next;
          setData(next);
        }
      } catch (e) {}
      setLoaded(true);
    }).catch(() => setLoaded(true));
  }, []);

  // A new day can start while the app sits in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') setToday(dayNumber());
    });
    return () => sub.remove();
  }, []);

  const status = giftStatus(data, today);

  // Returns the gift that was added, or null if nothing was claimable.
  const claim = useCallback(() => {
    const now = dayNumber();
    const st = giftStatus(dataRef.current, now);
    if (!st.available) return null;
    const gift = GIFTS[st.next - 1];
    const { inv, money } = splitGift(dataRef.current.inv, gift);
    save({ day: st.next, last: now, inv });
    onMoney?.(money);
    track.giftClaim(st.next);
    setToday(now);
    return gift;
  }, [save]);

  // Spends one booster; false if there's none left.
  const spend = useCallback((kind) => {
    const cur = dataRef.current;
    if (!(cur.inv[kind] > 0)) return false;
    save({ ...cur, inv: { ...cur.inv, [kind]: cur.inv[kind] - 1 } });
    return true;
  }, [save]);

  // Adds purchased items, e.g. grant({ moves: 5 }) (buckets). Same inventory the
  // daily gift fills, so everything that spends boosters works with them.
  const grant = useCallback((items) => {
    const cur = dataRef.current;
    const { inv, money } = splitGift(cur.inv, items);
    save({ ...cur, inv });
    onMoney?.(money);
  }, [save]);

  return { loaded, status, inventory: data.inv, claim, spend, grant, today };
}
