// A tall gauge beside the board: how far the water has climbed toward the
// villager. Full means the level is lost.
import AbilityIcon from './AbilityIcon';
import Icon from './Icon';
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { FLOOD } from '../constants';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

export const METER_WIDTH = 34;

export default function WaterMeter({ rows, height, danger, frozen, shield, slowed, reduceMotion }) {
  const share = Math.max(0, Math.min(1, rows / FLOOD.animalRow));
  const percent = Math.round(share * 100);
  const level = useRef(new Animated.Value(share)).current;
  useEffect(() => {
    Animated.timing(level, { toValue: share, duration: reduceMotion ? 1 : 300, useNativeDriver: false }).start();
  }, [share, reduceMotion]);
  const color = frozen ? '#BEEBFF' : danger ? '#FF2D55' : share > 0.55 ? '#FF9F0A' : '#2E9BF0';

  return (
    <View style={[styles.wrap, { height }]} accessible accessibilityRole="progressbar" accessibilityLabel={t('flood.meterA11y', { n: percent })}>
      {frozen || shield || slowed
        ? <AbilityIcon kind={frozen ? 'freeze' : shield ? 'shield' : 'slow'} size={24} />
        : <Icon name="sos" size={24} />}
      <View style={[styles.tube, danger && styles.tubeDanger]}>
        <Animated.View style={[styles.fill, { backgroundColor: color, height: level.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}>
          <View style={styles.foam} />
        </Animated.View>
        {[0.25, 0.5, 0.75].map(mark => <View key={mark} style={[styles.tick, { bottom: `${mark * 100}%` }]} />)}
      </View>
      <Text style={[styles.percent, danger && styles.percentDanger]} allowFontScaling={false}>{percent}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: METER_WIDTH, alignItems: 'center', gap: 4 },
  tube: { flex: 1, width: 22, borderRadius: 11, borderWidth: 3, borderColor: '#6B3E26', backgroundColor: '#FFF8EC', overflow: 'hidden', justifyContent: 'flex-end' },
  tubeDanger: { borderColor: '#FF2D55' },
  fill: { width: '100%' },
  foam: { height: 4, backgroundColor: 'rgba(255, 255, 255, 0.85)' },
  tick: { position: 'absolute', left: 0, width: 7, height: 2, backgroundColor: 'rgba(107, 62, 38, 0.55)' },
  percent: { fontFamily: DISPLAY_FONT, fontSize: 12, lineHeight: lineHeightFor(12), color: '#3C2D28', paddingHorizontal: 2, borderRadius: 6, overflow: 'hidden', backgroundColor: '#FFF8EC' },
  percentDanger: { color: '#FFFFFF', backgroundColor: '#C4402C' },
});
