import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { featuredAnimalFor } from '../animals';
import { dayNumber } from './useRewards';
import { t } from '../i18n';
import { track } from '../analytics';

// Daily gift reminder - LOCAL notifications only (no server, no push token).
//
// Every time the app comes to the foreground, all pending reminders are
// cancelled and the next few are scheduled again from "now". So a player who
// opens the app every day never actually receives one; a player who stops gets:
//   tomorrow  - "Your daily gift is ready 🐾" (+ that day's star animal)
//   day 2     - "last chance to keep your streak" (missing a 2nd day resets it)
//   day 3     - one last nudge, then silence - no endless nagging.
// If today's gift is still unclaimed, there's also one for this evening.
// With something in the Bakery, one more says when the last oven is done.

const PREF_KEY = 'cf_reminders';   // 'on' | 'off' | absent (never asked)
const REMIND_HOUR = 19;            // 7 pm local time
const CHANNEL_ID = 'daily-gift';

// Loaded defensively: a build made before expo-notifications was added has no
// native module for it, and a plain import would crash the app on launch.
// There, reminders simply don't exist (`supported` is false).
let Notifications = null;
try {
  Notifications = require('expo-notifications');
  // While the app is open, reminders are pointless - never show them then.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
} catch (e) {
  Notifications = null;
}

function at(daysFromToday) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  d.setHours(REMIND_HOUR, 0, 0, 0);
  return d;
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: t('notif.channel'),
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

async function schedule({ claimedToday, rescued, bakedAt }) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await ensureChannel();
  const today = dayNumber();
  const plan = [];
  if (!claimedToday && new Date() < at(0)) plan.push({ d: 0, body: 'notif.bodyToday' });
  plan.push({ d: 1, body: 'notif.body' }, { d: 2, body: 'notif.bodyStreak' }, { d: 3, body: 'notif.bodyMiss' });

  // Not for a bake that's over in a moment (the first cinnamon roll).
  if (bakedAt && bakedAt - Date.now() > 5 * 60000) {
    await Notifications.scheduleNotificationAsync({
      content: { title: t('notif.title'), body: t('notif.baking'), sound: false },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(bakedAt), channelId: CHANNEL_ID },
    });
  }

  for (const { d, body } of plan) {
    const type = featuredAnimalFor(today + d, rescued);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: t('notif.title'),
        body: t(body, { type }),
        sound: false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at(d),
        channelId: CHANNEL_ID,
      },
    });
  }
}

// `asked` - the player has made a choice (so the gift sheet stops offering it)
// `enabled` - they said yes AND the OS still allows notifications
// `blocked` - the OS refuses and won't show the prompt again (settings only)
export function useReminders({ claimedToday, rescued, language, bakedAt = null }) {
  const [pref, setPref] = useState(undefined); // undefined = loading
  const [perm, setPerm] = useState({ granted: false, canAskAgain: true });
  const latest = useRef({ claimedToday, rescued, bakedAt });
  latest.current = { claimedToday, rescued, bakedAt };
  // One rescheduling at a time, or two quick changes would leave doubles.
  const queue = useRef(Promise.resolve());

  const refreshPermission = useCallback(async () => {
    if (!Notifications) return null;
    try {
      const p = await Notifications.getPermissionsAsync();
      setPerm({ granted: p.granted, canAskAgain: p.canAskAgain });
      return p;
    } catch (e) {
      return null;
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(PREF_KEY).then(v => setPref(v)).catch(() => setPref(null));
    refreshPermission();
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') refreshPermission();
    });
    return () => sub.remove();
  }, []);

  const enabled = pref === 'on' && perm.granted;

  // Reschedule whenever anything the reminders depend on changes - including
  // the language, since the text is baked in when it's scheduled - and on
  // every return to the app (refreshPermission updates `perm`).
  useEffect(() => {
    if (pref === undefined || !Notifications) return;
    if (enabled) {
      queue.current = queue.current.then(() => schedule(latest.current)).catch(() => {});
    } else if (pref === 'off') {
      Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
    }
  }, [enabled, pref, claimedToday, rescued, language, perm, bakedAt]);

  const savePref = useCallback((v) => {
    setPref(v);
    AsyncStorage.setItem(PREF_KEY, v).catch(() => {});
  }, []);

  // Turn on: asks the OS if it can, otherwise sends the player to Settings.
  const enable = useCallback(async () => {
    if (!Notifications) return false;
    let p = await refreshPermission();
    if (p && !p.granted && p.canAskAgain) {
      try {
        p = await Notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowSound: true, allowBadge: false },
        });
        setPerm({ granted: p.granted, canAskAgain: p.canAskAgain });
      } catch (e) {
        return false;
      }
    }
    if (p && p.granted) {
      savePref('on');
      track.reminders(true);
      return true;
    }
    if (p && !p.canAskAgain) Linking.openSettings().catch(() => {});
    savePref('off');
    track.reminders(false);
    return false;
  }, [refreshPermission, savePref]);

  const disable = useCallback(() => {
    savePref('off');
    track.reminders(false);
  }, [savePref]);

  return {
    supported: !!Notifications,
    ready: pref !== undefined,
    asked: pref === 'on' || pref === 'off',
    enabled,
    blocked: !perm.granted && !perm.canAskAgain,
    enable,
    disable,
  };
}
