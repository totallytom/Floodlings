import { useRef, useEffect } from 'react';
import { AppState } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import { onSoundChange, play, replay, sfxGain } from '../sound';

// Water ambience volume range: quiet when the flood is low, a bit louder when it is high.
const AMBIENCE_MIN = 0.05;
const AMBIENCE_MAX = 0.2;

export function useGameSounds() {
  const ambienceRef = useRef({ on: false, intensity: 0 });

  const swap     = useAudioPlayer(require('../../assets/audio/match.mp3'), { keepAudioSessionActive: true });
  const clear    = useAudioPlayer(require('../../assets/sounds/levelup.mp3'), { keepAudioSessionActive: true });
  const failed   = useAudioPlayer(require('../../assets/sounds/timeup.mp3'), { keepAudioSessionActive: true });
  const wrong    = useAudioPlayer(require('../../assets/sounds/wrong.mp3'), { keepAudioSessionActive: true });
  const zen      = useAudioPlayer(require('../../assets/sounds/zen.mp3'), { keepAudioSessionActive: true });
  const lowMoves = useAudioPlayer(require('../../assets/sounds/tick.mp3'), { keepAudioSessionActive: true });
  const rise     = useAudioPlayer(require('../../assets/audio/water_rise.mp3'), { keepAudioSessionActive: true });
  const drain    = useAudioPlayer(require('../../assets/audio/water_drain.mp3'), { keepAudioSessionActive: true });
  const alarm    = useAudioPlayer(require('../../assets/audio/water_alarm.mp3'), { keepAudioSessionActive: true });
  const heartbeat = useAudioPlayer(require('../../assets/audio/heartbeat.mp3'), { keepAudioSessionActive: true });
  const ambience = useAudioPlayer(require('../../assets/audio/water_ambience.mp3'), { keepAudioSessionActive: true });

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
    const shouldPlay = on && AppState.currentState === 'active' && (sfxGain() > 0 || ambience.playing);
    try {
      if (shouldPlay) {
        const k = Math.max(0, Math.min(1, intensity));
        ambience.volume = Math.min(1, (AMBIENCE_MIN + (AMBIENCE_MAX - AMBIENCE_MIN) * k) * sfxGain());
        if (!ambience.playing) ambience.play();
      } else if (ambience.playing) {
        ambience.pause();
      }
    } catch {}
  }

  useEffect(() => onSoundChange(syncAmbience), []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', syncAmbience);
    return () => { sub.remove(); try { ambience.pause(); } catch {} };
  }, []);

  function fire(player) {
    if (!sfxGain()) return;
    try { player.volume = Math.min(1, sfxGain()); replay(player); } catch {}
  }

  return {
    playSwap:     () => fire(swap),
    playCombo:    () => play('tap'),
    playClear:    () => fire(clear),
    playFailed:   () => fire(failed),
    playWrong:    () => fire(wrong),
    playZen:      () => fire(zen),
    playCorrect:  () => play('tap'), // the same tick as a button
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
