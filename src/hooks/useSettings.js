import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SOUND_KEY = 'cf_sound';
const PUZZLE_KEY = 'cf_puzzle_only';
const AUDIO_KEYS = { musicOn: 'cf_music_on', sfxOn: 'cf_sfx_on', musicLevel: 'cf_music_level', sfxLevel: 'cf_sfx_level' };
export const VOLUME_STEPS = 5;
const DEFAULTS = { musicOn: true, sfxOn: true, musicLevel: 3, sfxLevel: 5 };

export function useSettings() {
  // Music (with the village's outdoor sounds) and sound effects, each with a
  // switch and a level from 1 to VOLUME_STEPS. Null until read, so nothing
  // plays before the player's choice is known.
  const [audio, setAudio] = useState(null);

  // null until read, so the village never flashes up for a puzzle-only player.
  const [puzzleOnly, setPuzzleOnly] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem(PUZZLE_KEY).then(val => setPuzzleOnly(val === 'true'), () => setPuzzleOnly(false));
    AsyncStorage.multiGet([SOUND_KEY, ...Object.values(AUDIO_KEYS)]).then(pairs => {
      const saved = Object.fromEntries(pairs);
      // The old single sound switch carries over to both.
      const on = (key) => (saved[key] ?? saved[SOUND_KEY]) !== 'false';
      const level = (key, fallback) => Math.min(VOLUME_STEPS, Math.max(1, Number(saved[key]) || fallback));
      setAudio({
        musicOn: on(AUDIO_KEYS.musicOn),
        sfxOn: on(AUDIO_KEYS.sfxOn),
        musicLevel: level(AUDIO_KEYS.musicLevel, DEFAULTS.musicLevel),
        sfxLevel: level(AUDIO_KEYS.sfxLevel, DEFAULTS.sfxLevel),
      });
    }, () => setAudio(DEFAULTS));
  }, []);

  function changeAudio(name, value) {
    setAudio(v => ({ ...(v ?? DEFAULTS), [name]: value }));
    AsyncStorage.setItem(AUDIO_KEYS[name], String(value));
  }

  function togglePuzzleOnly() {
    setPuzzleOnly(v => {
      const next = !v;
      AsyncStorage.setItem(PUZZLE_KEY, String(next));
      return next;
    });
  }

  // How loud to play, against the default music level and full effects.
  const musicGain = audio?.musicOn ? audio.musicLevel / DEFAULTS.musicLevel : 0;
  const sfxGain = audio?.sfxOn ? audio.sfxLevel / DEFAULTS.sfxLevel : 0;

  return { audio: audio ?? DEFAULTS, changeAudio, musicGain, sfxGain, puzzleOnly, togglePuzzleOnly };
}
