import React, { useMemo } from 'react';
import { Text, Image, View, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import { VILLAGE } from '../../village/config';
import { floodlingAt } from '../../village/logic';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// Chooses who works in `shopId`.
export default function FloodlingPicker({ village, shopId, onAssign, onClose }) {
  const styles = useMemo(createStyles, []);
  const here = floodlingAt(village, shopId);
  const bonus = Math.round(VILLAGE.floodlingBonus * 100);

  const pick = (floodlingId) => { onAssign(floodlingId, shopId); onClose(); };

  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t(`village.shop.${shopId}`)}</Text>
      <Text style={styles.body}>{t('village.bonus', { n: bonus })}</Text>
      {VILLAGE.floodlings.map(id => {
        const at = village.floodlings[id];
        const selected = id === here;
        const where = at ? t('village.atShop', { name: t(`village.shop.${at}`) }) : t('village.free');
        const name = t(`village.floodling.${id}`);
        return (
          <TouchableOpacity
            key={id}
            style={[styles.row, selected && styles.rowSelected]}
            onPress={() => pick(id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${name}. ${where}`}
          >
            <Image source={ART[`floodling_${id}`]} style={styles.art} />
            <View style={styles.rowText}>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.body}>{where}</Text>
            </View>
          </TouchableOpacity>
        );
      })}
      {here && (
        <TouchableOpacity style={styles.plain} onPress={() => pick(null)} accessibilityRole="button">
          <Text style={styles.name}>{t('village.remove')}</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.name}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  return StyleSheet.create({
    title: { fontFamily: DISPLAY_FONT, fontSize: 24, lineHeight: lineHeightFor(24), color: ink, textAlign: 'center' },
    body: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: ink, textAlign: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 16, borderWidth: 2, borderColor: '#E8D9BE' },
    rowSelected: { borderColor: '#E0A100', backgroundColor: '#FFEDBF' },
    art: { width: 56, height: 56 },
    rowText: { flex: 1, alignItems: 'flex-start' },
    name: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
