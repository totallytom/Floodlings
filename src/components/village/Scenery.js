import React, { memo, useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { scenery } from '../../village/scenery';
import { ART } from '../../village/art';

const DOTS = ['#FFF4C2', '#FFD75E', '#BFE9F2'];
const SKY_HEIGHT = 170;

function Scenery({ level }) {
  const { edge, tufts } = useMemo(() => scenery(level), [level]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {/* The sky is as wide as the biggest town; a smaller one shows its left part. */}
      <View style={styles.sky}>
        <Image source={ART.moon_sky} style={styles.skyArt} />
      </View>
      {tufts.map(({ kind, x, y, hue }, i) => (kind === 'flower' ? (
        <View key={i} style={[styles.dot, { left: x, top: y, backgroundColor: DOTS[hue] }]} />
      ) : (
        <View key={i} style={[styles.tuft, { left: x, top: y }]}>
          <View style={[styles.blade, styles.leftBlade]} />
          <View style={[styles.blade, styles.midBlade]} />
          <View style={[styles.blade, styles.rightBlade]} />
        </View>
      )))}
      {edge.map(({ kind, x, y, size }, i) => (
        <Image key={i} source={ART[`moon_${kind}`]} style={{ position: 'absolute', left: x - size / 2, top: y - size * 0.9, width: size, height: size }} resizeMode="contain" />
      ))}
    </View>
  );
}

// Redrawn only when the town's size changes.
export default memo(Scenery);

const styles = StyleSheet.create({
  sky: { position: 'absolute', left: 0, right: 0, top: 0, height: SKY_HEIGHT, overflow: 'hidden' },
  skyArt: { width: 2300, height: SKY_HEIGHT },
  dot: { position: 'absolute', width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.7)' },
  tuft: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  blade: { width: 4, borderRadius: 2, backgroundColor: '#8F76C4' },
  leftBlade: { height: 11, transform: [{ rotate: '-24deg' }] },
  midBlade: { height: 16 },
  rightBlade: { height: 11, transform: [{ rotate: '24deg' }] },
});
