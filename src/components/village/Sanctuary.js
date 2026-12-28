// The animal sanctuary: a fenced meadow where rescued animals stroll. It opens
// with City Hall level 2.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Walker from './Walker';
import { ANIMALS } from '../../animals';
import { SANCTUARY } from '../../village/grid';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// Only so many at once, to keep older phones smooth.
const MAX_ANIMALS = 8;
const POST_GAP = 75;
const AREA = [SANCTUARY];
const { left, right, top, bottom } = SANCTUARY;

const posts = [];
for (let x = left; x <= right; x += POST_GAP) posts.push([x, top], [x, bottom]);
for (let y = top + POST_GAP; y < bottom; y += POST_GAP) posts.push([left, y], [right, y]);

// The ground and fence, drawn under everything on the field.
export function SanctuaryGround() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.meadow} />
      {posts.map(([x, y]) => <View key={`${x},${y}`} style={[styles.post, { left: x - 7, top: y - 30 }]} />)}
      <View style={styles.signRow}>
        <View style={styles.sign}><Text style={styles.signText} allowFontScaling={false}>{t('village.sanctuary')}</Text></View>
      </View>
    </View>
  );
}

// The most recently rescued animals, spread across the meadow.
export function SanctuaryAnimals({ rescued, positions }) {
  const first = Math.max(0, rescued - MAX_ANIMALS);
  return Array.from({ length: rescued - first }, (_, i) => {
    const type = first + i;
    const anchor = { x: left + 120 + (i % 3) * 180, y: top + 130 + Math.floor(i / 3) * 200 };
    return (
      <Walker key={ANIMALS[type].id} source={ANIMALS[type].icon} name={t('animal.name', { type })}
        positions={positions} anchor={anchor} index={i} areas={AREA} />
    );
  });
}

const styles = StyleSheet.create({
  meadow: { position: 'absolute', left, top, width: right - left, height: bottom - top, backgroundColor: 'rgba(214, 232, 140, 0.45)', borderWidth: 8, borderColor: '#A87C4B', borderRadius: 30 },
  post: { position: 'absolute', width: 14, height: 40, borderRadius: 6, backgroundColor: '#8A5F35' },
  signRow: { position: 'absolute', left, width: right - left, top: top - 70, alignItems: 'center' },
  sign: { backgroundColor: '#FFF8EC', borderRadius: 24, borderWidth: 4, borderColor: '#8A5F35', paddingHorizontal: 22, paddingVertical: 4 },
  signText: { fontFamily: DISPLAY_FONT, fontSize: 30, lineHeight: lineHeightFor(30), color: '#3C2D28' },
});
