import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// "+24 leaves" after a level. Renders nothing when nothing was earned.
export default function LeafReward({ amount }) {
  if (!(amount > 0)) return null;
  const text = t('village.leavesEarned', { n: amount });
  return (
    <View style={styles.pill} accessible accessibilityLabel={text}>
      <Image source={ART.icon_leaf} style={styles.icon} />
      <Text style={[styles.text, { fontFamily: DISPLAY_FONT, lineHeight: lineHeightFor(18) }]} maxFontSizeMultiplier={1.3}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 6, backgroundColor: '#FFF8EC', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 6 },
  icon: { width: 22, height: 22 },
  text: { fontSize: 18, color: '#3C2D28' },
});
