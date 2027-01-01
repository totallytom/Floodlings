import React, { useMemo } from 'react';
import { ScrollView, View, Text, Image, StyleSheet } from 'react-native';
import Icon from '../Icon';
import Sheet from './Sheet';
import { Chunky, STROKE } from './Tactile';
import { VILLAGE } from '../../village/config';
import { castleStage, nextCastle } from '../../village/logic';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const percent = (share) => Math.round(share * 100);

// The Moonshroom Castle: how far it's repaired, what each repair gives, and
// paying for the next one.
export default function CastlePanel({ village, onRepair, onClose }) {
  const styles = useMemo(createStyles, []);
  const stage = castleStage(village);
  const next = nextCastle(village);
  const { offlineHours, shopIncome, waterSlow, repairs } = VILLAGE.castle;
  const bonuses = [
    t('village.castle.bonus1', { n: offlineHours }),
    t('village.castle.bonus2', { n: percent(shopIncome) }),
    t('village.castle.bonus3', { n: percent(waterSlow) }),
  ];

  return (
    <Sheet>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title} accessibilityRole="header">{t('village.town.castle')}</Text>
        <Image source={ART[`castle_${stage}`]} style={styles.art} resizeMode="contain" />
        <Text style={styles.body}>{t('village.castle.progress', { n: stage, max: repairs.length })}</Text>
        {bonuses.map((bonus, i) => (
          <View key={bonus} style={[styles.bonus, i < stage && styles.bonusOn]} accessible accessibilityState={{ checked: i < stage }}>
            <Icon name={i < stage ? 'done' : 'lock'} size={18} />
            <Text style={styles.bonusText}>{bonus}</Text>
          </View>
        ))}
        {next ? (
          <>
            <Text style={styles.body}><Icon name="coin" /> {t('village.house.coins', { have: Math.floor(village.coins).toLocaleString(), need: next.coins.toLocaleString() })}</Text>
            <Text style={styles.body}><Icon name="plank" /> {t('village.house.planks', { have: village.planks ?? 0, need: next.planks })}</Text>
            <Chunky
              style={[styles.button, !next.affordable && styles.off]}
              onPress={onRepair}
              disabled={!next.affordable}
              accessibilityRole="button"
              accessibilityState={{ disabled: !next.affordable }}
              accessibilityLabel={t('village.castle.a11y', { coins: next.coins, planks: next.planks })}
            >
              <Text style={styles.action}>{t('village.castle.repair')}</Text>
            </Chunky>
          </>
        ) : (
          <Text style={styles.action}>{t('village.castle.done')}</Text>
        )}
      </ScrollView>
      <Chunky style={styles.close} onPress={onClose} accessibilityRole="button">
        <Text style={styles.body}>{t('modes.close')}</Text>
      </Chunky>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const text = (size) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color: ink, textAlign: 'center' });
  return StyleSheet.create({
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { gap: 8 },
    title: text(24),
    art: { width: 220, height: 220, alignSelf: 'center' },
    body: text(15),
    bonus: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 14, borderWidth: 2, borderStyle: 'dashed', borderColor: '#A89684' },
    bonusOn: { borderStyle: 'solid', borderColor: '#4F7A2E', backgroundColor: '#D8EEC4' },
    bonusText: { ...text(14), flex: 1, textAlign: 'left' },
    button: { minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 2, borderColor: STROKE, borderBottomWidth: 6, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    action: text(20),
    close: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
