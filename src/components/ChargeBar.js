// How close each villager on the board is to its next power tile.
import Icon from './Icon';
import AbilityIcon from './AbilityIcon';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { iconForType, colorForType } from '../animals';
import { abilityFor, POWER } from '../abilities';
import { chargeNeed } from '../team';
import { t } from '../i18n';

export default function ChargeBar({ types, charges, level }) {
  const need = chargeNeed(level);
  return (
    <View style={styles.row}>
      {types.map(type => {
        const max = need(type);
        const have = Math.min(max, charges[type] ?? 0);
        return (
          <View
            key={type}
            style={styles.item}
            accessible
            accessibilityLabel={`${t('animal.name', { type })}: ${t('team.charge', { n: have, max })}`}
          >
            <Image source={iconForType(type)} style={styles.face} resizeMode="contain" />
            <AbilityIcon kind={abilityFor(type).kind} size={20} style={styles.glyph} />
            {max < POWER.charge && <Icon name="charge_up" size={13} style={styles.helper} />}
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(have / max) * 100}%`, backgroundColor: colorForType(type) }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 2 },
  item: { width: 44, alignItems: 'center' },
  face: { width: 28, height: 28 },
  glyph: { position: 'absolute', right: -2, top: -3 },
  helper: { position: 'absolute', left: 0, top: 0 },
  track: { alignSelf: 'stretch', height: 7, borderRadius: 4, overflow: 'hidden', backgroundColor: 'rgba(255, 248, 236, 0.85)', borderWidth: 1, borderColor: '#6B3E26' },
  fill: { height: '100%' },
});
