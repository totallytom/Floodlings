// The town after dark, shown in dark mode: a blue shade over the whole map,
// warm light at the windows and lanterns, and fireflies.
import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';

const FIREFLIES = 26;
const chance = (n, salt) => {
  const v = Math.sin(n * 91.7 + salt * 47.3) * 24634.6345;
  return v - Math.floor(v);
};

// Soft light: rings that brighten toward the middle.
function Glow({ x, y, radius }) {
  return [1, 0.66, 0.36].map(share => {
    const r = radius * share;
    return <View key={share} style={[styles.glow, { left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r }]} />;
  });
}

// `lights` is a list of { id, x, y, radius } in world units.
function Night({ width, height, lights }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={styles.shade} />
      {lights.map(({ id, ...light }) => <Glow key={id} {...light} />)}
      {Array.from({ length: FIREFLIES }, (_, i) => (
        <View key={i} style={[styles.firefly, { left: 40 + chance(i, 1) * (width - 80), top: 140 + chance(i, 2) * (height - 200) }]} />
      ))}
    </View>
  );
}

export default memo(Night);

const styles = StyleSheet.create({
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(16, 26, 74, 0.55)' },
  glow: { position: 'absolute', backgroundColor: 'rgba(255, 198, 92, 0.13)' },
  firefly: { position: 'absolute', width: 9, height: 9, borderRadius: 5, backgroundColor: '#F6FF9C', shadowColor: '#F6FF9C', shadowOpacity: 1, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
});
