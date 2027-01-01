// A milestone reached: what it was and the decoration it brings.
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '../Tap';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export const milestoneLine = (m, have = m.target) => t(`village.milestone.${m.kind}`, { have, target: m.target });

export default function MilestoneCard({ milestone, onCollect }) {
  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">{t('village.milestone.title')}</Text>
        <Text style={styles.line}>{milestoneLine(milestone)}</Text>
        <Image source={ART[milestone.reward]} style={styles.art} resizeMode="contain" />
        <Text style={styles.line}>{t('village.milestone.gift', { name: t(`village.decor.${milestone.reward}`) })}</Text>
        <TouchableOpacity style={styles.collect} onPress={() => onCollect(milestone.id)} accessibilityRole="button" accessibilityLabel={t('village.milestone.collect')}>
          <Text style={styles.collectText} maxFontSizeMultiplier={1.2}>{t('village.milestone.collect')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const text = (size, color = '#3C2D28') => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(40, 28, 22, 0.75)', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 40 },
  card: { alignSelf: 'stretch', alignItems: 'center', gap: 12, padding: 20, borderRadius: 24, borderWidth: 4, borderColor: '#6B3E26', backgroundColor: '#FFF8EC' },
  title: text(26, '#C4402C'),
  line: text(17),
  art: { width: 160, height: 160 },
  collect: { minWidth: 200, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 30, borderRadius: 28, backgroundColor: '#4F7A2E', borderWidth: 3, borderColor: '#FFE7A8', borderBottomWidth: 6, borderBottomColor: '#2F4D1A' },
  collectText: { ...text(20, '#FFFFFF'), letterSpacing: 2 },
});
