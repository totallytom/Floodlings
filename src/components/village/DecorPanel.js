import React, { useMemo } from 'react';
import { ScrollView, View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import { VILLAGE } from '../../village/config';
import { ownedDecor, storedDecor } from '../../village/grid';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// Lanterns, benches and the rest share their names with the villagers' wishes.
export const decorName = (kind) => t(['flowers', 'fence', 'tree'].includes(kind) ? `village.decor.${kind}` : `village.wish.${kind}.name`);

// The decoration shop: buy with coins, or place one that was put away.
export default function DecorPanel({ village, onBuy, onPlace, onClose }) {
  const styles = useMemo(createStyles, []);
  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t('village.decorTitle')}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        {VILLAGE.decorations.list.map(({ id, cost }) => {
          const name = decorName(id);
          const stored = storedDecor(village, id).length;
          const full = ownedDecor(village, id).length >= VILLAGE.decorations.max;
          const enabled = !full && village.coins >= cost;
          return (
            <View key={id} style={styles.row}>
              <Image source={ART[id]} style={styles.art} resizeMode="contain" />
              <Text style={styles.name}>{name}</Text>
              {stored > 0 && (
                <TouchableOpacity style={styles.button} onPress={() => onPlace(id)} accessibilityRole="button" accessibilityLabel={t('village.placeA11y', { name, n: stored })}>
                  <Text style={styles.label}>{t('village.place', { n: stored })}</Text>
                </TouchableOpacity>
              )}
              {full ? (
                <Text style={styles.label}>{t('village.decorMax')}</Text>
              ) : (
                <TouchableOpacity
                  style={[styles.button, !enabled && styles.off]}
                  onPress={() => onBuy(id)}
                  disabled={!enabled}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !enabled }}
                  accessibilityLabel={t('village.buyA11y', { name, n: cost })}
                >
                  <Image source={ART.icon_coin} style={styles.coin} />
                  <Text style={styles.label}>{cost.toLocaleString()}</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </ScrollView>
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.name2}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const name = { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink };
  return StyleSheet.create({
    title: { fontFamily: DISPLAY_FONT, fontSize: 22, lineHeight: lineHeightFor(22), color: ink, textAlign: 'center' },
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 8 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    art: { width: 44, height: 44 },
    name: { ...name, flex: 1 },
    name2: name,
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44, paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    coin: { width: 18, height: 18 },
    label: name,
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
