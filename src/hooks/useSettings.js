import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SOUND_KEY = 'cf_sound';
const PUZZLE_KEY = 'cf_puzzle_only';

export function useSettings() {
  const [soundEnabled, setSoundEnabled] = useState(true);

  // null until read, so the village never flashes up for a puzzle-only player.
  const [puzzleOnly, setPuzzleOnly] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem(PUZZLE_KEY).then(val => setPuzzleOnly(val === 'true'), () => setPuzzleOnly(false));
    AsyncStorage.getItem(SOUND_KEY).then(val => {
      if (val !== null) setSoundEnabled(val === 'true');
    });
  }, []);

  function toggleSound() {
    setSoundEnabled(v => {
      const next = !v;
      AsyncStorage.setItem(SOUND_KEY, String(next));
      return next;
    });
  }

  function togglePuzzleOnly() {
    setPuzzleOnly(v => {
      const next = !v;
      AsyncStorage.setItem(PUZZLE_KEY, String(next));
      return next;
    });
  }

  return { soundEnabled, toggleSound, puzzleOnly, togglePuzzleOnly };
}
