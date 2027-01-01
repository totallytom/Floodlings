import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useAudioPlayer } from 'expo-audio';

const MUSIC_VOLUME = 0.06;   // music sits under the sound effects
const FADE_MS = 600;

// Looping background music: one track on the home screen, another while a game
// is being played. The game's stops dead when a level is cleared, leaving the
// level-complete chime to itself, and starts over with the next level. The result
// screen after a game is quiet too.
// `volume` is the player's setting (0 is off). Pauses while the app is in the
// background.
//   screen: 'home' | 'game' | 'gameover'     phase: see useGame
export function useBackgroundMusic({ volume: gain, screen, phase, panic = false }) {
  const theme = useAudioPlayer(require('../../assets/audio/music_theme.mp3'), { keepAudioSessionActive: true });
  const play = useAudioPlayer(require('../../assets/audio/music_play.mp3'), { keepAudioSessionActive: true });
  const appActive = useRef(AppState.currentState === 'active');
  const wanted = useRef({ track: null, volume: 0 });
  const fade = useRef(null);

  // `loop = true` alone can fail to stick (notably on Android, where it may be set
  // before the file has loaded), leaving the track to stop at its end - so also
  // restart by hand whenever a track reports it finished while it is still wanted.
  useEffect(() => {
    // Silent to begin with, so the first fade comes up from nothing.
    try { theme.loop = true; play.loop = true; theme.volume = 0; play.volume = 0; } catch {}
    const restart = (name, p) => (status) => {
      if (!status?.didJustFinish) return;
      if (wanted.current.track !== name || !appActive.current) return;
      try { p.loop = true; p.seekTo(0); p.play(); } catch {}
    };
    const subs = [
      theme.addListener('playbackStatusUpdate', restart('theme', theme)),
      play.addListener('playbackStatusUpdate', restart('play', play)),
    ];
    return () => subs.forEach(sub => { try { sub.remove(); } catch {} });
  }, [theme, play]);

  function apply() {
    const { track, volume } = wanted.current;
    const active = appActive.current;
    for (const [name, p] of [['theme', theme], ['play', play]]) {
      try {
        // Turned down to nothing, a track that's already going stays going, so
        // it's still there when turned back up.
        if (active && track === name && (volume > 0 || p.playing)) {
          try { p.loop = true; } catch {}
          if (!p.playing) p.play();
        } else if (p.playing) {
          p.pause();
        }
      } catch {}
    }
    if (fade.current) clearInterval(fade.current);
    const cur = track === 'theme' ? theme : track === 'play' ? play : null;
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
    const over = screen === 'gameover' || (screen === 'game' && (phase === 'celebrate' || phase === 'cleared'));
    const track = over ? null : screen === 'game' ? 'play' : 'theme';
    // A new round hears the game's track from the top.
    if (track === 'play' && wanted.current.track !== 'play') {
      try { play.volume = 0; play.seekTo(0); } catch {}
    }
    wanted.current = { track, volume: Math.min(1, MUSIC_VOLUME * gain) };
    apply();
  }, [gain, screen, phase === 'celebrate' || phase === 'cleared']);

  // Panic mode: the music races while the water is near the animal.
  useEffect(() => {
    try { play.setPlaybackRate(panic ? 1.25 : 1); } catch {}
  }, [panic, play]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      appActive.current = s === 'active';
      apply();
    });
    return () => { sub.remove(); if (fade.current) clearInterval(fade.current); };
  }, []);
}
