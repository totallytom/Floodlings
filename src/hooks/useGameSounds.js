import { useRef, useEffect } from 'react';
import { AppState } from 'react-native';
import { useAudioPlayer } from 'expo-audio';

// Water ambience volume range: quiet when the flood is low, a bit louder when it is high.
const AMBIENCE_MIN = 0.05;
const AMBIENCE_MAX = 0.2;

export function useGameSounds(soundEnabled) {
  const soundEnabledRef = useRef(soundEnabled);
  const ambienceRef = useRef({ on: false, intensity: 0 });

  const swap     = useAudioPlayer(require('../../assets/audio/match.mp3'));
  const combo    = useAudioPlayer(require('../../assets/sounds/correct.mp3'));
  const clear    = useAudioPlayer(require('../../assets/sounds/levelup.mp3'));
  const failed   = useAudioPlayer(require('../../assets/sounds/timeup.mp3'));
  const correct  = useAudioPlayer(require('../../assets/sounds/correct.mp3'));
  const wrong    = useAudioPlayer(require('../../assets/sounds/wrong.mp3'));
  const zen      = useAudioPlayer(require('../../assets/sounds/zen.mp3'));
  const lowMoves = useAudioPlayer(require('../../assets/sounds/tick.mp3'));
  const rise     = useAudioPlayer(require('../../assets/audio/water_rise.mp3'));
  const drain    = useAudioPlayer(require('../../assets/audio/water_drain.mp3'));
  const alarm    = useAudioPlayer(require('../../assets/audio/water_alarm.mp3'));
  const heartbeat = useAudioPlayer(require('../../assets/audio/heartbeat.mp3'));
  const ambience = useAudioPlayer(require('../../assets/audio/water_ambience.mp3'));

  useEffect(() => {
    try { ambience.loop = true; } catch {}
    // Same safety net as the music: restart by hand if the loop flag didn't stick.
    const sub = ambience.addListener('playbackStatusUpdate', (status) => {
      if (!status?.didJustFinish || !ambienceRef.current.on) return;
      try { ambience.seekTo(0); ambience.play(); } catch {}
    });
    return () => { try { sub.remove(); } catch {} };
  }, [ambience]);

  // Plays or stops the ambience loop from the latest requested state, honouring the
  // sound setting and the app being in the background.
  function syncAmbience() {
    const { on, intensity } = ambienceRef.current;
    const shouldPlay = on && soundEnabledRef.current && AppState.currentState === 'active';
    try {
      if (shouldPlay) {
        const k = Math.max(0, Math.min(1, intensity));
        ambience.volume = AMBIENCE_MIN + (AMBIENCE_MAX - AMBIENCE_MIN) * k;
        if (!ambience.playing) ambience.play();
      } else if (ambience.playing) {
        ambience.pause();
      }
    } catch {}
  }

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    syncAmbience();
  }, [soundEnabled]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', syncAmbience);
    return () => { sub.remove(); try { ambience.pause(); } catch {} };
  }, []);

  function fire(player) {
    if (!soundEnabledRef.current) return;
    try { player.seekTo(0); player.play(); } catch {}
  }

  return {
    playSwap:     () => fire(swap),
    playCombo:    () => fire(combo),
    playClear:    () => fire(clear),
    playFailed:   () => fire(failed),
    playWrong:    () => fire(wrong),
    playZen:      () => fire(zen),
    playCorrect:  () => fire(correct),
    playLowMoves: () => fire(lowMoves),
    // Water / flood
    playWaterRise:  () => fire(rise),
    playDrain:      () => fire(drain),
    playLastChance: () => fire(alarm),
    playHeartbeat:  () => fire(heartbeat),
    // setWaterAmbience(true, 0.4): loop the water bed at a volume scaled by intensity
    // (0 = flood just started, 1 = nearly at the animal). setWaterAmbience(false) stops it.
    setWaterAmbience: (on, intensity = 0) => {
      ambienceRef.current = { on: !!on, intensity };
      syncAmbience();
    },
  };
}
