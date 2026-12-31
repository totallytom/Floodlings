// A villager's level and how much it's been used, and the favourites row.
import Icon from './Icon';
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { iconForType } from '../animals';
import { abilityFor, BOOST } from '../abilities';
import { favourites, statOf, VILLAGER } from '../villagers';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const BOOST_TEXT = {
  freeze: 'seconds', iceberg: 'seconds', slow: 'seconds', float: 'rows', drain: 'rows',
  feast: 'meter', shield: 'shield', stash: 'points', double: 'double',
};

// A tier's bonus, in words.
function tierText(kind, tier) {
  const n = BOOST[kind] ? Math.round(BOOST[kind] * tier * 100) / 100 : tier;
  return t(`villager.tier.${BOOST_TEXT[kind] ?? 'tiles'}`, { n });
}

// `compact` fits it on two lines, for the Library's one-screen slides.
export default function VillagerStats({ villagers, type, compact = false }) {
  const stat = statOf(villagers, type);
  const { kind } = abilityFor(type);
  const share = stat.max ? 1 : (stat.xp - stat.from) / (stat.next - stat.from);
  const nextTier = VILLAGER.tierAt[stat.tier];
  if (compact) {
    return (
      <View style={styles.box}>
        <View style={styles.line}>
          <Text style={styles.level}>{t('common.levelN', { n: stat.level })}</Text>
          <View style={styles.bar}><View style={[styles.fill, { width: `${Math.round(share * 100)}%` }]} /></View>
        </View>
        <Text style={styles.note}>
          {stat.max ? t('villager.maxed') : t('villager.xp', { have: stat.xp.toLocaleString(), need: stat.next.toLocaleString() })}
          {stat.tier > 0 ? ` · ${tierText(kind, stat.tier)}` : ''}
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.box}>
      <Text style={styles.level}>{t('common.levelN', { n: stat.level })}</Text>
      <View style={styles.bar}><View style={[styles.fill, { width: `${Math.round(share * 100)}%` }]} /></View>
      <Text style={styles.note}>{stat.max ? t('villager.maxed') : t('villager.xp', { have: stat.xp.toLocaleString(), need: stat.next.toLocaleString() })}</Text>
      <Text style={styles.note}>{t('villager.used', { tiles: stat.tiles.toLocaleString(), fired: stat.fired.toLocaleString() })}</Text>
      {stat.tier > 0 && <Text style={styles.boost}><Icon name="boost" size={15} /> {tierText(kind, stat.tier)}</Text>}
      {nextTier && <Text style={styles.note}>{t('villager.nextTier', { n: nextTier, boost: tierText(kind, stat.tier + 1) })}</Text>}
    </View>
  );
}

export function Favourites({ villagers }) {
  const top = favourites(villagers);
  return (
    <View style={styles.box}>
      <Text style={styles.level}>{t('villager.favourites')}</Text>
      {!top.length && <Text style={styles.note}>{t('villager.noFavourites')}</Text>}
      <View style={styles.row}>
        {top.map(({ type, level }) => (
          <View key={type} style={styles.favourite} accessible accessibilityLabel={`${t('animal.name', { type })}, ${t('common.levelN', { n: level })}`}>
            <Image source={iconForType(type)} style={styles.face} resizeMode="contain" />
            <Text style={styles.note}>{t('common.levelN', { n: level })}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const text = (size, color = '#3C2D28') => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', alignItems: 'center', gap: 2 },
  level: text(16),
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  note: text(12, '#6B564C'),
  boost: text(13, '#4F7A2E'),
  bar: { alignSelf: 'stretch', height: 10, borderRadius: 6, overflow: 'hidden', backgroundColor: 'rgba(107, 62, 38, 0.2)' },
  fill: { height: '100%', backgroundColor: '#E0A100' },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  favourite: { alignItems: 'center' },
  face: { width: 44, height: 44 },
});
