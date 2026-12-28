import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useAudioPlayer } from 'expo-audio';

const MUSIC_VOLUME = 0.35;   // music sits under the sound effects
const DUCK_VOLUME = 0.12;    // game-over screen
const FADE_MS = 600;

// Looping background music. Calm track in Zen mode, upbeat track on the home screen
// and every other mode. Stops when sound is off, pauses while the app is in the
// background, and ducks on the game-over screen.
//   screen: 'home' | 'game' | 'gameover'     mode: 'levels' | 'free' | 'zen' | 'rescue'
export function useBackgroundMusic({ soundEnabled, screen, mode, panic = false }) {
  const calm = useAudioPlayer(require('../../assets/audio/music_calm.mp3'));
  const upbeat = useAudioPlayer(require('../../assets/audio/music_upbeat.mp3'));
  const appActive = useRef(AppState.currentState === 'active');
  const wanted = useRef({ track: null, volume: 0 });
  const fade = useRef(null);

  // `loop = true` alone can fail to stick (notably on Android, where it may be set
  // before the file has loaded), leaving the track to stop at its end - so also
  // restart by hand whenever a track reports it finished while it is still wanted.
  useEffect(() => {
    try { calm.loop = true; upbeat.loop = true; } catch {}
    const restart = (name, p) => (status) => {
      if (!status?.didJustFinish) return;
      if (wanted.current.track !== name || !appActive.current) return;
      try { p.loop = true; p.seekTo(0); p.play(); } catch {}
    };
    const subs = [
      calm.addListener('playbackStatusUpdate', restart('calm', calm)),
      upbeat.addListener('playbackStatusUpdate', restart('upbeat', upbeat)),
    ];
    return () => subs.forEach(sub => { try { sub.remove(); } catch {} });
  }, [calm, upbeat]);

  function apply() {
    const { track, volume } = wanted.current;
    const active = appActive.current;
    for (const [name, p] of [['calm', calm], ['upbeat', upbeat]]) {
      try {
        if (active && track === name) {
          try { p.loop = true; } catch {}
          if (!p.playing) p.play();
        } else if (p.playing) {
          p.pause();
        }
      } catch {}
    }
    if (fade.current) clearInterval(fade.current);
    const cur = track === 'calm' ? calm : track === 'upbeat' ? upbeat : null;
    if (!cur) return;
    // Fade toward the target volume so ducking and track changes aren't abrupt.
    const steps = 12;
    let i = 0;
    let from = 0;
    try { from = cur.volume; } catch {}
    fade.current = setInterval(() => {
      i++;
      try { cur.volume = from + (volume - from) * (i / steps); } catch {}
      if (i >= steps) { clearInterval(fade.current); fade.current = null; }
    }, FADE_MS / steps);
  }

  useEffect(() => {
    const track = !soundEnabled ? null : (screen === 'game' && mode === 'zen') ? 'calm' : 'upbeat';
    wanted.current = { track, volume: screen === 'gameover' ? DUCK_VOLUME : MUSIC_VOLUME };
    apply();
  }, [soundEnabled, screen, mode]);

  // Panic mode: the music races while the water is near the animal.
  useEffect(() => {
    try { upbeat.setPlaybackRate(panic ? 1.25 : 1); } catch {}
  }, [panic, upbeat]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      appActive.current = s === 'active';
      apply();
    });
    return () => { sub.remove(); if (fade.current) clearInterval(fade.current); };
  }, []);
}
