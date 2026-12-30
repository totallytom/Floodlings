// Painted trimmings for the village's cards: a wooden name board and a little
// scene for a picture to stand on.
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { ART } from '../../village/art';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export function Board({ children, size = 22 }) {
  return (
    <View style={styles.board}>
      <Image source={ART.icon_sprig} style={styles.sprig} accessible={false} />
      <Text style={[styles.words, { fontSize: size, lineHeight: lineHeightFor(size) }]} accessibilityRole="header">{children}</Text>
      <Image source={ART.icon_sprig} style={[styles.sprig, styles.flip]} accessible={false} />
    </View>
  );
}

// Sky, sun and a grassy rise behind `source`, with flowers at its feet.
export function Scene({ source, height = 150 }) {
  return (
    <View style={[styles.scene, { height }]}>
      <View style={styles.sun} />
      <View style={[styles.cloud, styles.cloudLeft]} />
      <View style={[styles.cloud, styles.cloudRight]} />
      <View style={styles.hill} />
      <Image source={source} style={styles.picture} resizeMode="contain" />
      <Image source={ART.flowers} style={[styles.flowers, styles.left]} resizeMode="contain" accessible={false} />
      <Image source={ART.flowers} style={[styles.flowers, styles.right]} resizeMode="contain" accessible={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  board: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', justifyContent: 'center', gap: 8, maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 4, borderRadius: 14, borderWidth: 3, borderColor: '#6B3E26', borderBottomWidth: 6, backgroundColor: '#E8B572' },
  words: { flexShrink: 1, fontFamily: DISPLAY_FONT, color: '#3C2D28', textAlign: 'center' },
  sprig: { width: 22, height: 22 },
  flip: { transform: [{ scaleX: -1 }] },
  scene: { alignSelf: 'stretch', overflow: 'hidden', borderRadius: 18, borderWidth: 3, borderColor: '#6B3E26', backgroundColor: '#BFE6F5' },
  sun: { position: 'absolute', top: 10, right: 14, width: 30, height: 30, borderRadius: 15, backgroundColor: '#FFE07A' },
  cloud: { position: 'absolute', width: 44, height: 16, borderRadius: 8, backgroundColor: '#FFFFFF', opacity: 0.85 },
  cloudLeft: { top: 18, left: 16 },
  cloudRight: { top: 46, right: 40, width: 30, height: 12 },
  hill: { position: 'absolute', left: '-20%', right: '-20%', bottom: -58, height: 112, borderRadius: 200, backgroundColor: '#9CCB6B', borderWidth: 2, borderColor: '#6F9E48' },
  picture: { position: 'absolute', top: 6, bottom: 8, left: 12, right: 12, width: undefined, height: undefined },
  flowers: { position: 'absolute', bottom: 2, width: 40, height: 40 },
  left: { left: 6 },
  right: { right: 6 },
});
