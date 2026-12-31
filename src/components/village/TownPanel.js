import React, { useMemo } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from '../Icon';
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
    <Sheet full cardStyle={styles.room}>
      <View style={styles.sign}>
        <Text style={styles.title} accessibilityRole="header">{t(`village.town.${id}`)}</Text>
      </View>
      {/* The building and its level on the left, what there is to spend on the right. */}
      <View style={styles.header}>
        <View style={styles.building} accessible>
          <Image source={ART[`${id}_${level}`]} style={styles.art} resizeMode="contain" />
          <Text style={styles.body}>{t('common.levelN', { n: level })}</Text>
        </View>
        <View style={styles.wallet} accessible accessibilityLabel={t('village.leavesA11y', { n: village.leaves })}>
          <View style={styles.purse}>
            <Image source={ART.icon_leaf} style={styles.coin} />
            <Text style={styles.body}>{village.leaves.toLocaleString()}</Text>
          </View>
          <View style={styles.purse}>
            <Icon name="sphere" size={22} />
            <Text style={styles.body}>{village.spheres ?? 0}</Text>
          </View>
        </View>
      </View>
      <LibraryResearch village={village} rescued={rescued} onResearch={onResearch} onUpgrade={onUpgradeLibrary} />
      <TouchableOpacity style={styles.close} onPress={onClose} accessibilityRole="button">
        <Text style={styles.body}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const body = { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink, textAlign: 'center' };
  return StyleSheet.create({
    room: { backgroundColor: '#F3DFC0', gap: 8 },
    sign: { alignSelf: 'center', paddingHorizontal: 28, paddingVertical: 4, borderRadius: 16, borderWidth: 3, borderColor: '#F4C14A', backgroundColor: '#6B3E26' },
    title: { ...body, fontSize: 24, lineHeight: lineHeightFor(24), color: '#FFF1D2', letterSpacing: 2 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    building: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    art: { width: 44, height: 44 },
    wallet: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    purse: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#FFF8EC' },
    coin: { width: 22, height: 22 },
    body,
    close: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5, backgroundColor: '#FFF8EC' },
  });
}
