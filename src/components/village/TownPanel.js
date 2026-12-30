import React, { useMemo } from 'react';
import { ScrollView, View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import LibraryResearch from './LibraryResearch';
import CityHallPanel from './CityHallPanel';
import { ART } from '../../village/art';
import { libraryLevel } from '../../village/logic';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// The city hall and the library.
export default function TownPanel({ id, village, rescued, onUpgradeCity, onResearch, onUpgradeLibrary, onClose }) {
  const styles = useMemo(createStyles, []);
  if (id === 'city_hall') return <CityHallPanel village={village} onUpgrade={onUpgradeCity} onClose={onClose} />;
  const level = libraryLevel(village);
  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t(`village.town.${id}`)}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Image source={ART[`${id}_${level}`]} style={styles.art} resizeMode="contain" />
        <Text style={styles.body}>{t('common.levelN', { n: level })}</Text>
        <Text style={styles.body}>{t(`village.town.${id}About`)}</Text>
        <LibraryResearch village={village} rescued={rescued} onResearch={onResearch} onUpgrade={onUpgradeLibrary} />
      </ScrollView>
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.body}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const body = { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink, textAlign: 'center' };
  return StyleSheet.create({
    title: { ...body, fontSize: 22, lineHeight: lineHeightFor(22) },
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { gap: 8 },
    art: { width: 88, height: 88, alignSelf: 'center' },
    body,
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
