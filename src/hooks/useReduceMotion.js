import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Reduce Motion is on if EITHER the device setting (iOS "Reduce Motion" /
// Android "Remove animations") OR the in-game Settings toggle is on. Every
// animation in the game reads useReduceMotion(), so the in-game toggle stills
// the animal sway and the other decorative motion in one place.

const APP_KEY = 'cf_reduce_motion';

// In-game preference, shared across every mounted hook without a context:
// a module-level value plus a set of listeners.
let appValue = false;
const listeners = new Set();
AsyncStorage.getItem(APP_KEY).then(v => {
  if (v === 'true') setAppReduceMotion(true, false);
}).catch(() => {});

export function setAppReduceMotion(next, persist = true) {
  appValue = next;
  if (persist) AsyncStorage.setItem(APP_KEY, String(next)).catch(() => {});
  listeners.forEach(fn => fn(next));
}

// The in-game toggle alone (for the Settings tile).
export function useAppReduceMotion() {
  const [value, setValue] = useState(appValue);
  useEffect(() => {
    setValue(appValue);
    listeners.add(setValue);
    return () => listeners.delete(setValue);
  }, []);
  return value;
}

// The device setting alone. Starts false and flips once the initial check
// resolves, then stays in sync if it's changed while the app is running.
export function useSystemReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (mounted) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}

export function useReduceMotion() {
  const system = useSystemReduceMotion();
  const app = useAppReduceMotion();
  return system || app;
}
