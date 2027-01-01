// Small sounds that any screen can play (taps, villager voices) and the outdoor
// loop behind the village. Taps and voices follow the sound effects setting, the
// outdoor loop follows the music one.
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { createAudioPlayer, useAudioPlayer } from 'expo-audio';

const SOUNDS = {
  tap: { source: require('../assets/sounds/tap.mp3'), volume: 0.25 },
  building: { source: require('../assets/sounds/building.mp3'), volume: 0.35 },
  villager_1: { source: require('../assets/sounds/villager_1.mp3'), volume: 0.35 },
  villager_2: { source: require('../assets/sounds/villager_2.mp3'), volume: 0.35 },
  villager_3: { source: require('../assets/sounds/villager_3.mp3'), volume: 0.35 },
};
const VOICES = ['villager_1', 'villager_2', 'villager_3'];
const AMBIENCE_VOLUME = 0.025;
const MURMUR_VOLUME = 0.025; // villagers chattering as they roam
const MURMUR_MS = [5000, 11000];

// 0 is off; 1 is the default loudness.
let music = 0;
let sfx = 0;
const listeners = new Set();
const players = {};
const COPIES = 3;

export function setGains(musicGain, sfxGain) {
  music = musicGain;
  sfx = sfxGain;
  // Loaded ahead, so the very first tap is heard.
  if (sfx) { try { Object.keys(SOUNDS).forEach(voicesOf); } catch {} }
  listeners.forEach(listen => listen());
}

export const sfxGain = () => sfx;

// Calls `listen` whenever a setting changes. Returns how to stop.
export function onSoundChange(listen) {
  listeners.add(listen);
  return () => listeners.delete(listen);
}

// Plays a short sound from its start. Rewinding takes a moment, so it has to
// finish before playing, or the sound is skipped.
export function replay(player) {
  try {
    if (player.currentTime > 0 || player.playing) {
      player.seekTo(0).then(() => player.play()).catch(() => {});
    } else {
      player.play();
    }
  } catch {}
}

// A few copies of each sound, taken in turn, so quick taps don't cut each other
// off.
function voicesOf(name) {
  if (!players[name]) {
    const copies = Array.from({ length: COPIES }, () => {
      const player = createAudioPlayer(SOUNDS[name].source, { keepAudioSessionActive: true });
      // Left ready at the start for next time.
      player.addListener('playbackStatusUpdate', (status) => {
        if (status?.didJustFinish) { try { player.pause(); player.seekTo(0); } catch {} }
      });
      return player;
    });
    players[name] = { copies, next: 0 };
  }
  return players[name];
}

export function play(name, volume) {
  if (!sfx || !SOUNDS[name]) return;
  try {
    const set = voicesOf(name);
    const player = set.copies[set.next];
    set.next = (set.next + 1) % COPIES;
    player.volume = Math.min(1, (volume ?? SOUNDS[name].volume) * sfx);
    replay(player);
  } catch {}
}

export const playVoice = (volume) => play(VOICES[Math.floor(Math.random() * VOICES.length)], volume);

// The outdoor loop, plus a quiet voice now and then from whoever is out
// walking. Plays for as long as the village is on screen.
export function useVillageAmbience(night) {
  const day = useAudioPlayer(require('../assets/sounds/ambience_day.mp3'), { keepAudioSessionActive: true });
  const dark = useAudioPlayer(require('../assets/sounds/ambience_night.mp3'), { keepAudioSessionActive: true });

  useEffect(() => {
    const loop = night ? dark : day;
    let timer = null;
    const sync = () => {
      // Switched off, a loop that's already going is muted rather than paused:
      // pausing it could leave it silent when switched back on.
      try {
        loop.loop = true;
        loop.volume = Math.min(1, AMBIENCE_VOLUME * music);
        if (AppState.currentState !== 'active') loop.pause();
        else if (music && !loop.playing) loop.play();
      } catch {}
    };
    const murmur = () => {
      const [min, max] = MURMUR_MS;
      timer = setTimeout(() => {
        if (AppState.currentState === 'active') playVoice(MURMUR_VOLUME);
        murmur();
      }, min + Math.random() * (max - min));
    };
    // Restarts by hand if the loop flag didn't stick.
    const ended = loop.addListener('playbackStatusUpdate', (status) => {
      if (status?.didJustFinish) { try { loop.seekTo(0); } catch {} sync(); }
    });
    const app = AppState.addEventListener('change', sync);
    const unlisten = onSoundChange(sync);
    sync();
    murmur();
    return () => {
      clearTimeout(timer);
      unlisten();
      app.remove();
      try { ended.remove(); loop.pause(); } catch {}
    };
  }, [night, day, dark]);
}
