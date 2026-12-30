import React, { useMemo } from 'react';
import { ScrollView, Text, Image, View, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import { VILLAGE } from '../../village/config';
import { isWorkshop, jobOf, jobSlots, workerIds, workersAt } from '../../village/logic';
import { ART } from '../../village/art';
import { workerArt, workerName } from './names';
import { t } from '../../i18n';
import { shopName } from './shopName';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// Chooses who works in `shopId`. Tapping someone already there sends them home.
export default function WorkerPicker({ village, shopId, onAssign, onClose }) {
  const styles = useMemo(createStyles, []);
  const slots = jobSlots(village.shops[shopId].level);
  const here = workersAt(village, shopId);
  // A single job swaps its worker; a full bigger shop needs someone sent home.
  const full = slots > 1 && here.length >= slots;

  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{shopName(shopId)}</Text>
      <Text style={styles.body}>{t('village.jobs', { n: here.length, max: slots })}</Text>
      <Text style={styles.body}>
        {isWorkshop(shopId)
          ? t(`village.shops.perk.${shopId}`)
          : t('village.jobBonus', { first: Math.round(VILLAGE.floodlingBonus * 100), more: Math.round(VILLAGE.extraWorkerBonus * 100) })}
      </Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        {workerIds(village).map(id => {
          const at = jobOf(village, id);
          const selected = at === shopId;
          const off = !selected && full;
          const studying = id === `resident_${(village.school?.student ?? -1) + 1}`;
          const where = at ? t('village.atShop', { name: shopName(at) }) : t(studying ? 'village.school.studying' : 'village.free');
          const name = workerName(id);
          return (
            <TouchableOpacity
              key={id}
              style={[styles.row, selected && styles.rowSelected, off && styles.off]}
              onPress={() => onAssign(id, selected ? null : shopId)}
              disabled={off}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: off }}
              accessibilityLabel={`${name}. ${where}`}
            >
              <Image source={ART[workerArt(id)]} style={styles.art} />
              <View style={styles.rowText}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.body}>{where}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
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
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 8 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 16, borderWidth: 2, borderColor: '#E8D9BE' },
    rowSelected: { borderColor: '#E0A100', backgroundColor: '#FFEDBF' },
    off: { opacity: 0.45 },
    art: { width: 56, height: 56 },
    rowText: { flex: 1, alignItems: 'flex-start' },
    name: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
