// The village's small code effects. All run on the native driver, and all go
// still with Reduce Motion (the device's or the in-game setting).
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { ART, CHIMNEYS, SCENE } from '../../village/art';
import { useReduceMotion } from '../../hooks/useReduceMotion';

// A value running 0 -> 1 over and over, or null while motion is reduced.
function useLoop(duration, delay = 0) {
  const reduceMotion = useReduceMotion();
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    value.setValue(0);
    let loop = null;
    const timer = setTimeout(() => {
      loop = Animated.loop(Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }));
      loop.start();
    }, delay);
    return () => { clearTimeout(timer); loop?.stop(); value.setValue(0); };
  }, [reduceMotion]);
  return reduceMotion ? null : value;
}

function Glint({ left, top, delay }) {
  const swell = useLoop(3200, delay);
  if (!swell) return null;
  return (
    <Animated.View style={[styles.glint, {
      left, top,
      opacity: swell.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [0, 0.85, 0, 0] }),
      transform: [
        { translateX: swell.interpolate({ inputRange: [0, 1], outputRange: [-8, 14] }) },
        { rotate: '-18deg' },
        { scaleX: swell.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.5, 1.2, 0.7] }) },
      ],
    }]} />
  );
}

// Water shimmer: glints that come and go along the river painted on the
// background. `scale` turns that picture's pixels into points.
export function Shimmer({ scale }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {SCENE.river.map(([x, y], i) => (
        <Glint key={i} left={x * scale - 11} top={y * scale} delay={(i * 1300) % 3200} />
      ))}
    </View>
  );
}

function Puff({ left, top, delay }) {
  const rise = useLoop(3000, delay);
  if (!rise) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.puff, {
      left, top,
      opacity: rise.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.75, 0] }),
      transform: [
        { translateX: rise.interpolate({ inputRange: [0, 1], outputRange: [0, 12] }) },
        { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, -34] }) },
        { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.5] }) },
      ],
    }]} />
  );
}

// Three puffs from the chimney of `art`, drawn over a square picture `size` wide.
export function Smoke({ art, size }) {
  const at = CHIMNEYS[art];
  if (!at) return null;
  return [0, 1000, 2000].map(delay => (
    <Puff key={delay} delay={delay} left={at.x * size - 7} top={at.y * size - 14} />
  ));
}

// A coin drifting up from a shop that's earning.
export function FloatingCoin({ delay = 0, size }) {
  const rise = useLoop(3600, delay);
  if (!rise) return null;
  return (
    <Animated.Image source={ART.icon_coin} style={[styles.coin, {
      left: size * 0.16, top: size * 0.5,
      opacity: rise.interpolate({ inputRange: [0, 0.1, 0.45, 0.6, 1], outputRange: [0, 1, 1, 0, 0] }),
      transform: [{ translateY: rise.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, -46, -46] }) }],
    }]} />
  );
}

const styles = StyleSheet.create({
  glint: { position: 'absolute', width: 22, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF' },
  puff: { position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFFFFF' },
  coin: { position: 'absolute', width: 22, height: 22 },
});
