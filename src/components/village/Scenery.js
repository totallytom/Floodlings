import React, { memo, useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { scenery } from '../../village/scenery';
import { ART } from '../../village/art';

const DOTS = ['#FFF4C2', '#FFD75E', '#BFE9F2'];
const SKY_HEIGHT = 170;
// Which of a map's four border pictures stands in for each plant.
const SLOT = { mushroom: 0, bulbs: 1, crystal: 2, frond: 3 };

function Scenery({ level, map }) {
  const { edge, tufts } = useMemo(() => scenery(level), [level]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {/* The sky is as wide as the biggest town; a smaller one shows its left part. */}
      <View style={[styles.sky, map.sky && { backgroundColor: map.sky }]}>
        {(map.pictures || !map.sky) && <Image source={ART[map.pictures ? `${map.id}_sky` : 'moon_sky']} style={styles.skyArt} />}
      </View>
      {tufts.map(({ kind, x, y, hue }, i) => (kind === 'flower' ? (
        <View key={i} style={[styles.dot, { left: x, top: y, backgroundColor: DOTS[hue] }]} />
      ) : (
        <View key={i} style={[styles.tuft, { left: x, top: y }]}>
          {[styles.leftBlade, styles.midBlade, styles.rightBlade].map((blade, n) => (
            <View key={n} style={[styles.blade, blade, map.tuft && { backgroundColor: map.tuft }]} />
          ))}
        </View>
      )))}
      {edge.map(({ kind, x, y, size }, i) => (
        <Image key={i} source={ART[map.edge?.[SLOT[kind]] ?? `moon_${kind}`]} style={{ position: 'absolute', left: x - size / 2, top: y - size * 0.9, width: size, height: size }} resizeMode="contain" />
      ))}
    </View>
  );
}

// Redrawn only when the town's size or map changes.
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
