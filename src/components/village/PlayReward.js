import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { VILLAGE } from '../../village/config';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// What this game's full reward meters paid.
export default function PlayReward({ fills = 0, leaves: paid }) {
  if (!fills) return null;
  const { xp, coins } = VILLAGE.play;
  const leaves = paid ?? fills * VILLAGE.play.leaves;
  return (
    <Text style={[styles.text, { fontFamily: DISPLAY_FONT, lineHeight: lineHeightFor(15) }]}>
      {t('play.earned', { xp: fills * xp, coins: (fills * coins).toLocaleString(), leaves: leaves.toLocaleString() })}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 15, color: '#3C2D28', textAlign: 'center', backgroundColor: '#F7E6CC', borderRadius: 12, overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 4 },
});
