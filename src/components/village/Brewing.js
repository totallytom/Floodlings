// The Tea House's kettles: brew magic spheres for the Library, then collect them.
import Icon from '../Icon';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '../Tap';
import { brewLeft, brewMs, brewSlots, spheresReady } from '../../village/brewing';
import { duration } from './BakingPanel';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export default function Brewing({ village, onBrew, onCollect }) {
  const now = Date.now();
  const brews = village.brews ?? [];
  const ready = spheresReady(village, now);
  const free = Math.max(0, brewSlots(village) - brews.length);
  return (
    <View style={styles.box}>
      <Text style={styles.text}><Icon name="sphere" size={22} /> {t('village.brew.count', { n: village.spheres ?? 0 })}</Text>
      <Text style={styles.note}>{t('village.brew.about')}</Text>
      {brews.filter(b => brewLeft(b, now) > 0).map((b, i) => (
        <Text key={i} style={styles.note}><Icon name="hourglass" size={15} /> {t('village.brew.brewing', { time: duration(brewLeft(b, now)) })}</Text>
      ))}
      {ready > 0 && (
        <TouchableOpacity style={styles.button} onPress={onCollect} accessibilityRole="button">
          <Text style={styles.text}>{t('village.brew.collect', { n: ready })}</Text>
        </TouchableOpacity>
      )}
      {free > 0 && (
        <TouchableOpacity style={styles.button} onPress={onBrew} accessibilityRole="button">
          <Text style={styles.text}>{t('village.brew.start', { time: duration(brewMs(village)) })}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const text = (size, color = '#3C2D28') => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
const styles = StyleSheet.create({
  box: { gap: 6, padding: 10, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#F7E6CC' },
  text: text(17),
  note: text(13, '#6B564C'),
  button: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 16, backgroundColor: '#FFD36B' },
});
