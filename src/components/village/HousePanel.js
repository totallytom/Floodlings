// One villager's home: who lives there, what they do, and what an upgrade
// gives and costs.
import React, { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import Icon from '../Icon';
import { Board, Scene } from './Fancy';
import { faceFor } from '../../faces';
import { useThemeMode } from '../../hooks/useTheme';
import { VILLAGE } from '../../village/config';
import { houseLevel, jobOf, nextHouse } from '../../village/logic';
import { skillsOf, speedOf } from '../../village/work';
import { statOf } from '../../villagers';
import { typeIn } from '../../village/homes';
import { ART } from '../../village/art';
import { shopName } from './shopName';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// The house as it stands on the field, at this level or the nearest below.
export const homeArt = (residentId, level) => {
  const art = VILLAGE.residents.find(r => r.id === residentId).art;
  return [level, level - 1].map(l => ART[`${art}_l${l}`]).find(Boolean) ?? ART[art];
};

const cheer = () => Math.round(VILLAGE.work.cheer * 100);

export default function HousePanel({ village, residentId, onUpgrade, onSwap, onAll, onClose }) {
  const styles = useMemo(createStyles, []);
  const type = typeIn(village, residentId);
  const name = t('animal.name', { type });
  const level = houseLevel(village, residentId);
  const job = jobOf(village, residentId);
  const night = useThemeMode().mode === 'dark';
  const studying = village.school?.student === type;
  const speed = Math.round(speedOf(village, residentId) * 100);
  const up = nextHouse(village, residentId);
  // What the next level adds; the second one also brings Cheerful.
  const gain = up ? Math.round((VILLAGE.work.house[up.level - 1] - VILLAGE.work.house[level - 1]) * 100) : 0;

  return (
    <Sheet awning>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        <Board>{t('village.houseOf', { name })}</Board>
        <View>
          <Scene source={homeArt(residentId, level)} height={150} />
          <Image source={faceFor(type, night ? 'sleepy' : job ? 'happy' : null)} style={styles.art} resizeMode="contain" />
        </View>
        <Text style={styles.body}>{t('village.house.level', { n: level })} · {t('common.levelN', { n: statOf(village.villagers, type).level })} {name}</Text>

        <View style={styles.box}>
          <Text style={styles.body}>
            {job ? t('village.atShop', { name: shopName(job) }) : t(studying ? 'village.school.studying' : 'village.lookingForWork')}
          </Text>
          {speed > 0 && <Text style={styles.note}>{t('village.work.faster', { n: speed })}</Text>}
          {skillsOf(village, residentId).map((skill, i) => (
            <Text key={i} style={styles.note}><Icon name={skill} size={18} /> {t(`village.skill.${skill}`, { n: cheer() })}</Text>
          ))}
          <Text style={styles.note}>{t('village.house.jobHint')}</Text>
        </View>

        {up ? (
          <View style={styles.box}>
            <Text style={styles.heading}>{t('village.house.next', { n: up.level })}</Text>
            <Text style={styles.body}>{t('village.work.faster', { n: gain + speed })}</Text>
            {up.level === 2 && <Text style={styles.note}><Icon name="cheer" size={18} /> {t('village.skill.cheer', { n: cheer() })}</Text>}
            <Text style={styles.body}><Icon name="plank" /> {t('village.house.planks', { have: village.planks ?? 0, need: up.planks })}</Text>
            <Text style={styles.body}><Icon name="coin" /> {t('village.house.coins', { have: Math.floor(village.coins).toLocaleString(), need: up.coins.toLocaleString() })}</Text>
            <TouchableOpacity
              style={[styles.button, !up.affordable && styles.off]}
              onPress={() => onUpgrade(residentId)}
              disabled={!up.affordable}
              accessibilityRole="button"
              accessibilityState={{ disabled: !up.affordable }}
              accessibilityLabel={t('village.house.upgradeA11y', { name, level: up.level, planks: up.planks, coins: up.coins })}
            >
              <Text style={styles.heading}>{t('village.upgrade')}</Text>
            </TouchableOpacity>
            <Text style={styles.note}>{t('village.house.where')}</Text>
          </View>
        ) : (
          <Text style={styles.body}>{t('village.house.max')}</Text>
        )}
      </ScrollView>
      <TouchableOpacity style={styles.plain} onPress={onSwap} accessibilityRole="button">
        <Text style={styles.body}>{t('village.hub.change')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.plain} onPress={onAll} accessibilityRole="button">
        <Text style={styles.body}>{t('village.house.all')}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.heading}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const text = (size, color = ink) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
  return StyleSheet.create({
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 8 },
    art: { position: 'absolute', left: 6, bottom: 6, width: 68, height: 68 },
    heading: text(19),
    body: text(15),
    note: text(13, '#6B564C'),
    box: { gap: 5, padding: 10, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#F7E6CC' },
    button: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 14, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
