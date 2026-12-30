import Icon from '../Icon';
import React, { useMemo } from 'react';
import { ScrollView, View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import { VILLAGE } from '../../village/config';
import { skillsOf, speedOf } from '../../village/work';
import { houseLevel, jobOf, limits, nextHouse, specialFriend } from '../../village/logic';
import { ART } from '../../village/art';
import { ANIMALS } from '../../animals';
import { t } from '../../i18n';
import { shopName } from './shopName';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

function Price({ styles, icon, cost, enabled, onPress, label, text }) {
  return (
    <TouchableOpacity
      style={[styles.button, !enabled && styles.off]}
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !enabled }}
      accessibilityLabel={label}
    >
      <Text style={styles.label}>{text}</Text>
      <Image source={icon} style={styles.icon} />
      <Text style={styles.label}>{cost.toLocaleString()}</Text>
    </TouchableOpacity>
  );
}

// Every unlocked animal: who has a house and a job, and who can get one.
export default function ResidentsPanel({ village, rescued = 0, onBuyHouse, onUpgradeHouse, first = null, onUnlockSpecial, onClose }) {
  const styles = useMemo(createStyles, []);
  const { arrived, housed } = village.residents;
  const friend = specialFriend(village);
  const count = Math.max(rescued, arrived);

  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t('village.residents')}</Text>
      <Text style={styles.body}>{t('village.residentCount', { n: count, homes: housed.length, max: limits(village).residents })}</Text>
      {(village.planks > 0 || housed.length > 0) && <Text style={styles.body}><Icon name="plank" /> {t('village.voyage.planks', { n: village.planks ?? 0 })}</Text>}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        {/* The villager whose house was tapped comes first. */}
        {ANIMALS.slice(0, count).map((animal, i) => ({ animal, i }))
          .sort((a, b) => (`resident_${b.i + 1}` === first) - (`resident_${a.i + 1}` === first))
          .map(({ animal, i }) => {
          const id = `resident_${i + 1}`;
          const price = VILLAGE.residents[i]?.house;
          const name = t('animal.name', { type: i });
          const home = housed.includes(id);
          const canHouse = !home && i < arrived;
          const job = home ? jobOf(village, id) : null;
          const up = nextHouse(village, id);
          const note = job ? t('village.atShop', { name: shopName(job) })
            : home ? t('village.lookingForWork')
            : canHouse ? t('village.needsHouse')
            : i < VILLAGE.residents.length ? t('village.houseLater')
            : t('village.stroll');
          return (
            <View key={animal.id} style={styles.row}>
              <Image source={animal.icon} style={styles.art} resizeMode="contain" />
              <View style={styles.rowText}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.note}>{note}</Text>
                {home && <Text style={styles.note}>{t('village.house.level', { n: houseLevel(village, id) })}{speedOf(village, id) > 0 ? ` · ${t('village.work.faster', { n: Math.round(speedOf(village, id) * 100) })}` : ''}</Text>}
                {home && skillsOf(village, id).map((skill, n) => (
                  <Text key={n} style={styles.note}><Icon name={skill} size={18} /> {t(`village.skill.${skill}`, { n: Math.round(VILLAGE.work.cheer * 100) })}</Text>
                ))}
              </View>
              {up && (
                <Price styles={styles} icon={ART.icon_coin} cost={up.coins} enabled={up.affordable} onPress={() => onUpgradeHouse(id)}
                  text={<><Icon name="plank" /> {up.planks}</>} label={t('village.house.upgradeA11y', { name, level: up.level, planks: up.planks, coins: up.coins })} />
              )}
              {canHouse && (
                <Price styles={styles} icon={ART.icon_coin} cost={price} enabled={village.coins >= price} onPress={() => onBuyHouse(id)}
                  text={t('village.buyHouse')} label={t('village.buyHouseA11y', { name, n: price })} />
              )}
            </View>
          );
        })}
        <View style={styles.special}>
          <Image source={ART[friend.id]} style={[styles.art, !friend.owned && styles.shadow]} />
          <View style={styles.rowText}>
            <Text style={styles.name}>{friend.name}</Text>
            <Text style={styles.note}>
              {friend.owned ? t('village.special.here') : friend.locked ? <><Icon name="lock" size={15} /> {t('village.special.level', { n: friend.level })}</> : t('village.special.title')}
            </Text>
          </View>
          {!friend.owned && (
            <Price styles={styles} icon={ART.icon_leaf} cost={friend.leaves} enabled={friend.affordable} onPress={onUnlockSpecial}
              text={t('village.special.unlock')} label={t('village.special.a11y', { name: friend.name, n: friend.leaves })} />
          )}
        </View>
      </ScrollView>
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.label}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const text = (size) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color: ink });
  return StyleSheet.create({
    title: { ...text(22), textAlign: 'center' },
    body: { ...text(14), textAlign: 'center' },
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 8 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    art: { width: 48, height: 48 },
    special: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: '#E0A100', backgroundColor: '#FFF3CF' },
    shadow: { tintColor: '#3C2D28' },
    rowText: { flex: 1 },
    name: text(17),
    note: text(13),
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 44, paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    icon: { width: 18, height: 18 },
    label: text(15),
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
