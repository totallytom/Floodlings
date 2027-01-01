// The Coin Vault and the Coin Fountain: how full the vault is, what the
// fountain makes, and the extra room that leaves can buy.
import React, { useMemo } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import { Chunky, STROKE } from './Tactile';
import { VILLAGE } from '../../village/config';
import { ART } from '../../village/art';
import { cityLevel, coinCapacity, extraVaults, fountainsRate, nextVault, vaultFull } from '../../village/logic';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export default function VaultPanel({ id, village, onBuyVault, onClose }) {
  const styles = useMemo(createStyles, []);
  const cap = coinCapacity(village);
  const have = Math.floor(village.coins + (village.pending ?? 0));
  const full = vaultFull(village);
  const next = nextVault(village);
  const amount = `${have.toLocaleString()} / ${cap.toLocaleString()}`;
  return (
    <Sheet cardStyle={styles.card}>
      <Text style={styles.title} accessibilityRole="header">{t(`village.town.${id}`)}</Text>
      <Image source={ART[id]} style={styles.art} resizeMode="contain" />
      <View style={styles.meter} accessible accessibilityLabel={amount}>
        <View style={[styles.fill, full && styles.fillFull, { width: `${Math.min(100, (have / cap) * 100)}%` }]} />
        <Image source={ART.icon_coin} style={styles.coin} />
        <Text style={styles.body} maxFontSizeMultiplier={1.2}>{amount}</Text>
      </View>
      <Text style={styles.note}>{full ? `${t('village.vault.full')}. ` : ''}{t('village.vault.note')}</Text>
      <Text style={styles.body}>{t('village.vault.fountain', { n: fountainsRate(village) })}</Text>
      <Text style={styles.body}>{t('village.vault.extra', { n: extraVaults(village), max: cityLevel(village) })}</Text>
      {next?.locked && <Text style={styles.note}>{t('village.vault.needCity', { level: next.city })}</Text>}
      {next && !next.locked && (
        <Chunky style={[styles.button, !next.affordable && styles.off]} onPress={onBuyVault} disabled={!next.affordable}
          accessibilityRole="button" accessibilityState={{ disabled: !next.affordable }}
          accessibilityLabel={t('village.vault.addA11y', { percent: VILLAGE.vault.extra.share * 100, n: next.cost })}>
          <Text style={styles.body}>{t('village.vault.add', { percent: VILLAGE.vault.extra.share * 100 })}</Text>
          <Image source={ART.icon_leaf} style={styles.coin} />
          <Text style={styles.body}>{next.cost.toLocaleString()}</Text>
        </Chunky>
      )}
      <Chunky style={styles.close} onPress={onClose} accessibilityRole="button">
        <Text style={styles.body}>{t('modes.close')}</Text>
      </Chunky>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const text = (size, color = ink) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
  return StyleSheet.create({
    card: { backgroundColor: '#FBE8C8', gap: 8, padding: 14 },
    title: text(22),
    art: { alignSelf: 'center', width: 130, height: 130 },
    meter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 32, borderRadius: 16, borderWidth: 2, borderColor: STROKE, backgroundColor: '#FFF8EC', overflow: 'hidden' },
    fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#FFD36B' },
    fillFull: { backgroundColor: '#F2A93B' },
    coin: { width: 20, height: 20 },
    body: text(16),
    note: text(14, '#6B564C'),
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 16, borderColor: STROKE, backgroundColor: '#D8EEC4' },
    off: { opacity: 0.5 },
    close: { alignSelf: 'center', minWidth: 180, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderColor: STROKE, backgroundColor: '#FFF8EC' },
  });
}
