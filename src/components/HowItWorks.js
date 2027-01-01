// The rules in plain words: how XP, leaves and coins are earned and how
// villagers come home. The numbers come from the config, so they stay true.
import Icon from './Icon';
import { POWER } from '../abilities';
import React, { useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './Tap';
import Sheet from './village/Sheet';
import { PERKS, VILLAGE } from '../village/config';
import { ART } from '../village/art';
import { ABOUT } from './village/buildingAbout';
import { rescueLevelFor, BAKERS, RESCUE_STEP } from '../animals';
import { FLOOD } from '../constants';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

function sections() {
  const { play, account, leaves, levelUp, missionXp, floodlingBonus } = VILLAGE;
  const goalXp = account.goals.map(g => g.xp);
  const tiles = FLOOD.bucketTiles;
  return [
    { id: 'xp', lines: [
      t('rules.xp.clear', { n: account.clearXp }),
      t('rules.xp.meter', { tiles, n: play.xp }),
      t('rules.xp.goals', { low: Math.min(...goalXp), high: Math.max(...goalXp) }),
      t('rules.xp.mission', { n: missionXp }),
      t('rules.xp.bake', { n: account.bakeXpPerHour }),
    ] },
    { id: 'leaves', icon: ART.icon_leaf, lines: [
      t('rules.leaves.tiles', { n: leaves.perTileCleared, share: Math.round(leaves.lossShare * 100) }),
      t('rules.leaves.meter', { tiles, n: play.leaves }),
      t('rules.leaves.endless', {
        tiles, cap: VILLAGE.endless.dailyCap,
        a: VILLAGE.endless.leaves[0][1], b: VILLAGE.endless.leaves[1][1], c: VILLAGE.endless.leaves[2][1],
        m: VILLAGE.endless.leaves[1][0] / 60, n: VILLAGE.endless.leaves[2][0] / 60,
      }),
      t('rules.leaves.levelUp', { n: levelUp.leaves }),
      t('rules.gift'),
    ] },
    { id: 'coins', icon: ART.icon_coin, lines: [
      t('rules.coins.shops'),
      t('rules.coins.workers', { n: Math.round(floodlingBonus * 100) }),
      t('rules.coins.meter', { tiles, n: play.coins }),
      t('rules.coins.levelUp', { n: levelUp.coins }),
      t('rules.gift'),
    ] },
    { id: 'buildings', lines: [
      t('village.shops.perk.bakery'),
      t('village.shops.perk.teahouse', { n: Math.round(PERKS.teaSlow * 100) }),
      t('village.brew.rules', { n: VILLAGE.brewing.hours }),
      t('village.voyage.rules'),
      t('village.work.rules', { n: VILLAGE.work.skillLevel }),
      t('village.shops.perk.dock', { n: PERKS.dockRows, docks: PERKS.docksForBucket }),
    ] },
    { id: 'jobs', lines: VILLAGE.shops.filter(s => s.workshop)
      .map(({ id }) => `${t(`village.shop.${id}`)}: ${t(`village.shops.about.${id}`, ABOUT[id]())}`) },
    { id: 'villagers', lines: [
      t('rules.villagers.levels', { a: rescueLevelFor(BAKERS - 2), b: rescueLevelFor(BAKERS - 1) }),
      t('rules.villagers.missions'),
      t('rules.villagers.invite'),
      t('rules.villagers.charge', { n: POWER.charge, helper: POWER.helperCharge }),
    ] },
  ];
}

// Without the village only the villagers matter.
const puzzleSections = () => [{ id: 'villagers', lines: [
  t('rules.villagers.puzzle', { n: RESCUE_STEP }),
  t('rules.villagers.charge', { n: POWER.charge, helper: POWER.helperCharge }),
] }];

export default function HowItWorks({ visible, onClose, onReplayTips, puzzleOnly = false }) {
  const [replayed, setReplayed] = useState(false);
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Sheet>
        <Text style={styles.title} accessibilityRole="header">{t('rules.title')}</Text>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          {(puzzleOnly ? puzzleSections() : sections()).map(({ id, icon, lines }) => (
            <View key={id} style={styles.card}>
              <View style={styles.headRow}>
                {icon && <Image source={icon} style={styles.icon} />}
                <Text style={styles.head} accessibilityRole="header">{t(`rules.${id}.title`)}</Text>
              </View>
              <Text style={styles.use}>{t(`rules.${id}.use`)}</Text>
              {lines.map(line => (
                <Text key={line} style={styles.line}>
                  • {line.split('⏫').map((part, i) => <React.Fragment key={i}>{i > 0 && <Icon name="charge_up" size={14} />}{part}</React.Fragment>)}
                </Text>
              ))}
            </View>
          ))}
        </ScrollView>
        {!!onReplayTips && (replayed
          ? <Text style={styles.line} accessibilityLiveRegion="polite">{t('tips.replayed')}</Text>
          : (
            <TouchableOpacity style={styles.close} onPress={() => { onReplayTips(); setReplayed(true); }} accessibilityRole="button">
              <Text style={styles.head}>{t('tips.replay')}</Text>
            </TouchableOpacity>
          ))}
        <TouchableOpacity style={styles.close} onPress={onClose} accessibilityRole="button">
          <Text style={styles.head}>{t('modes.close')}</Text>
        </TouchableOpacity>
      </Sheet>
    </Modal>
  );
}

const text = (size, color = '#3C2D28') => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color });
const styles = StyleSheet.create({
  title: { ...text(24), textAlign: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: 10 },
  card: { gap: 4, padding: 10, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#F7E6CC' },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  head: text(19),
  icon: { width: 22, height: 22 },
  use: { ...text(13, '#6B564C'), textAlign: 'center' },
  line: text(14),
  close: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
