// The goal card's team: what makes the level tricky, who helps, and the
// villagers going in.
import Icon from './Icon';
import AbilityIcon from './AbilityIcon';
import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './Tap';
import { ANIMALS } from '../animals';
import { abilityFor } from '../abilities';
import { HELPERS } from '../team';
import { statOf } from '../villagers';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const ICONS = {
  fast: <Icon name="fast" size={20} />,
  drift: '🪵',
  score: <Icon name="target" size={20} />,
};

export default function TeamPicker({ team, size, rescued, traits, villagers, featured, open, onToggleOpen, onPick }) {
  const styles = useMemo(createStyles, []);
  const name = (i) => t('animal.name', { type: i });
  const toggle = (i) => {
    if (team.includes(i)) onPick(team.filter(x => x !== i));
    else if (team.length < size) onPick([...team, i].sort((a, b) => a - b));
  };
  const face = (i, chosen, onPress) => {
    const { level } = statOf(villagers, i);
    const label = `${name(i)}, ${t('common.levelN', { n: level })}, ${t(`powers.${abilityFor(i).kind}.name`)}`;
    return (
      <TouchableOpacity
        key={i}
        style={[styles.face, chosen && styles.chosen]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected: chosen }}
        accessibilityLabel={label}
      >
        <Image source={ANIMALS[i].icon} style={styles.picture} resizeMode="contain" />
        <Text style={styles.level} allowFontScaling={false}>{level}</Text>
        {i === featured
              ? <Icon name="star" size={22} style={styles.power} />
              : <AbilityIcon kind={abilityFor(i).kind} size={22} style={styles.power} />}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.box}>
      {traits.map(trait => {
        const owned = HELPERS[trait].filter(i => i < rescued);
        return (
          <View key={trait}>
            <Text style={styles.trait}>{ICONS[trait]} {t(`team.trait.${trait}`)}</Text>
            <Text style={styles.hint}>
              {owned.length ? t('team.helps', { names: owned.map(name).join(', ') }) : t('team.unlock', { name: name(HELPERS[trait][0]) })}
            </Text>
          </View>
        );
      })}
      <View style={styles.head}>
        <Text style={styles.trait} accessibilityRole="header">{t('team.title', { n: team.length, max: size })}</Text>
        {rescued > size && (
          <TouchableOpacity style={styles.change} onPress={onToggleOpen} accessibilityRole="button">
            <Text style={styles.hint}>{t(open ? 'team.done' : 'team.change')}</Text>
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.row}>{team.map(i => face(i, true, open ? () => toggle(i) : onToggleOpen))}</View>
      {open && (
        <>
          <Text style={styles.hint}>{t('team.how')}</Text>
          <View style={styles.row}>
            {Array.from({ length: rescued }, (_, i) => i).filter(i => !team.includes(i)).map(i => face(i, false, () => toggle(i)))}
          </View>
        </>
      )}
    </View>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const timber = '#6B3E26';
  const text = (size, color = ink) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color });
  return StyleSheet.create({
    box: { gap: 6, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#F7E6CC' },
    trait: text(15, timber),
    hint: text(13, '#6B564C'),
    head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    change: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 12, borderWidth: 2, borderColor: timber, backgroundColor: '#FFE7A8' },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    face: { width: 48, height: 48, borderRadius: 12, borderWidth: 2, borderColor: 'rgba(107, 62, 38, 0.35)', backgroundColor: '#FFF8EC', alignItems: 'center', justifyContent: 'center' },
    chosen: { borderWidth: 3, borderColor: '#4F7A2E' },
    picture: { width: 36, height: 36 },
    level: { position: 'absolute', left: 3, top: 0, fontFamily: DISPLAY_FONT, fontSize: 11, lineHeight: lineHeightFor(11), color: ink },
    power: { position: 'absolute', right: 1, bottom: 0, fontSize: 12 },
  });
}
