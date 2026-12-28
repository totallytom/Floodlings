import React, { useMemo } from 'react';
import { ScrollView, View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import LibraryResearch from './LibraryResearch';
import { ART } from '../../village/art';
import { cityLevel, libraryLevel, nextCity } from '../../village/logic';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// What the next City Hall level brings, and the button that buys it.
function CityUpgrade({ village, styles, onUpgrade }) {
  const next = nextCity(village);
  if (!next) return <Text style={styles.body}>{t('village.city.max')}</Text>;
  const brings = [
    t(`village.city.land${next.level}`),
    t('village.city.residents', { n: next.residents }),
    t('village.city.decor', { n: next.decorMax }),
    t('village.city.offline', { n: next.offlineHours }),
  ];
  return (
    <View style={styles.next}>
      <Text style={styles.body}>{t('village.city.next', { n: next.level })}</Text>
      {brings.map(line => <Text key={line} style={styles.line}>• {line}</Text>)}
      {next.locked && <Text style={styles.line}>🔒 {t('village.account.needs', { n: next.account })}</Text>}
      <TouchableOpacity
        style={[styles.button, !next.affordable && styles.off]}
        onPress={onUpgrade}
        disabled={!next.affordable}
        accessibilityRole="button"
        accessibilityState={{ disabled: !next.affordable }}
        accessibilityLabel={t('village.city.upgradeA11y', { n: next.cost })}
      >
        <Text style={styles.body}>{t('village.city.upgrade')}</Text>
        <Image source={ART.icon_coin} style={styles.coin} />
        <Text style={styles.body}>{next.cost.toLocaleString()}</Text>
      </TouchableOpacity>
    </View>
  );
}

// The city hall and the library.
export default function TownPanel({ id, village, rescued, onUpgradeCity, onResearch, onUpgradeLibrary, onClose }) {
  const styles = useMemo(createStyles, []);
  const hall = id === 'city_hall';
  const level = hall ? cityLevel(village) : libraryLevel(village);
  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t(`village.town.${id}`)}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Image source={ART[`${id}_${level}`]} style={[styles.art, !hall && styles.artSmall]} resizeMode="contain" />
        <Text style={styles.body}>{t('common.levelN', { n: level })}</Text>
        <Text style={styles.body}>{t(`village.town.${id}About`)}</Text>
        {hall
          ? <CityUpgrade village={village} styles={styles} onUpgrade={onUpgradeCity} />
          : <LibraryResearch village={village} rescued={rescued} onResearch={onResearch} onUpgrade={onUpgradeLibrary} />}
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
    art: { width: 150, height: 150, alignSelf: 'center' },
    artSmall: { width: 88, height: 88 },
    body,
    next: { gap: 6 },
    line: { ...body, fontSize: 14, lineHeight: lineHeightFor(14) },
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: 14, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    coin: { width: 20, height: 20 },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
