// Chooses who studies at the School, among the animals the player has unlocked.
import React, { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import { ANIMALS } from '../../animals';
import { slotOf } from '../../village/homes';
import { statOf } from '../../villagers';
import { jobOf } from '../../village/logic';
import { shopName } from './shopName';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export default function StudentPicker({ village, rescued, onStudy, onClose }) {
  const styles = useMemo(createStyles, []);
  const student = village.school?.student ?? null;
  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t('village.school.choose')}</Text>
      <Text style={styles.body}>{t('village.school.hint')}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        {ANIMALS.slice(0, rescued).map((animal, type) => {
          const id = slotOf(village, type);
          const at = village.residents.housed.includes(id) ? jobOf(village, id) : null;
          const selected = student === type;
          const name = t('animal.name', { type });
          const note = [t('common.levelN', { n: statOf(village.villagers, type).level }), at && t('village.atShop', { name: shopName(at) })]
            .filter(Boolean).join(' · ');
          return (
            <TouchableOpacity
              key={animal.id}
              style={[styles.row, selected && styles.rowSelected]}
              onPress={() => onStudy(selected ? null : type)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${name}. ${note}`}
            >
              <Image source={animal.icon} style={styles.art} resizeMode="contain" />
              <View style={styles.rowText}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.body}>{note}</Text>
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
  const text = (size) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color: ink });
  return StyleSheet.create({
    title: { ...text(24), textAlign: 'center' },
    body: { ...text(14) },
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 8 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 16, borderWidth: 2, borderColor: '#E8D9BE' },
    rowSelected: { borderColor: '#E0A100', backgroundColor: '#FFEDBF' },
    art: { width: 48, height: 48 },
    rowText: { flex: 1, alignItems: 'flex-start' },
    name: text(18),
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
