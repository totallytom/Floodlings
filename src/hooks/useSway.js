import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing } from 'react-native';

// A gentle side-to-side tilt for animal art, shared by many items.
//
// One looping value (0 -> 1, native driver) drives everything, so a full board
// of tiles is still a single animation. Each item picks one of `phases`
// rotations, offset around the cycle, which turns the shared beat into a
// ripple instead of every animal tilting in lockstep.
//
// Returns an array of `phases` rotate interpolations ('-Ndeg'..'Ndeg'), or
// null with Reduce Motion (or when `enabled` is false) - callers then simply
// don't add the transform.
const STEPS = 16;

export function useSway({ enabled = true, reduceMotion, phases = 4, degrees = 6, period = 2600 }) {
  const t = useRef(new Animated.Value(0)).current;
  const active = enabled && !reduceMotion;

  useEffect(() => {
    if (!active) {
      t.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: period, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [active, period]);

  return useMemo(() => {
    if (!active) return null;
    const inputRange = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
    return Array.from({ length: phases }, (_, p) => t.interpolate({
      inputRange,
      // Sampled sine so the tilt eases at both ends instead of snapping.
      outputRange: inputRange.map(x => `${(Math.sin((x + p / phases) * Math.PI * 2) * degrees).toFixed(2)}deg`),
    }));
  }, [active, phases, degrees]);
}
