// The storybook finish shared by the full screens: a faint pattern, stitched
// card trim, warm shadows and buttons that sink when pressed.
import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { TouchableOpacity } from '../Tap';

export const STROKE = '#6B3E26';
// A hard, warm shadow under a card. Needs a solid background on the same view.
export const LIFT = { shadowColor: '#5C3A21', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 0 };

export function Pattern({ radius = 0 }) {
  return (
    <View style={[styles.fill, { borderRadius: radius }]} pointerEvents="none">
      <Image source={require('../../../assets/village/pattern.png')} style={styles.tile} resizeMode="repeat" accessible={false} />
    </View>
  );
}

// Goes first inside a card, so everything else sits on top of it.
export function Trim({ radius = 18, corners = false }) {
  return (
    <>
      <Pattern radius={radius - 3} />
      <View style={[styles.stitch, { borderRadius: radius - 5 }]} pointerEvents="none" />
      {corners && ['nw', 'ne', 'sw', 'se'].map(at => <View key={at} style={[styles.dot, styles[at]]} pointerEvents="none" />)}
    </>
  );
}

// A button with a thick lower edge and a highlight along the top.
export function Chunky({ style, children, ...props }) {
  const [down, setDown] = useState(false);
  return (
    <TouchableOpacity {...props} activeOpacity={0.92} onPressIn={() => setDown(true)} onPressOut={() => setDown(false)}
      style={[style, styles.chunky, down && styles.down]}>
      <View style={styles.shine} pointerEvents="none" />
      {children}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  tile: { width: '100%', height: '100%' },
  stitch: { position: 'absolute', left: 3, top: 3, right: 3, bottom: 3, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255, 253, 246, 0.6)' },
  dot: { position: 'absolute', width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(107, 62, 38, 0.35)' },
  nw: { left: 8, top: 8 },
  ne: { right: 8, top: 8 },
  sw: { left: 8, bottom: 8 },
  se: { right: 8, bottom: 8 },
  chunky: { borderWidth: 2, borderBottomWidth: 5 },
  down: { borderBottomWidth: 3, transform: [{ translateY: 2 }] },
  shine: { position: 'absolute', left: 10, right: 10, top: 2, height: 3, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.55)' },
});
