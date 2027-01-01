// City Hall's pop-up, dressed as a town hall: bunting, a gold nameplate, the
// hall on its lawn between stone columns, and what the next level brings.
import Icon from '../Icon';
import React, { useMemo } from 'react';
import { ScrollView, View, Text, Image, StyleSheet } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import { VILLAGE } from '../../village/config';
import { ART } from '../../village/art';
import { cityLevel, nextCity } from '../../village/logic';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const FLAGS = ['#C4402C', '#F4C14A', '#3F6FB5', '#4F7A2E'];

export default function CityHallPanel({ village, onUpgrade, onClose }) {
  const styles = useMemo(createStyles, []);
  const level = cityLevel(village);
  const next = nextCity(village);
  const brings = next ? [
    ['🗺️', t(`village.city.land${next.level}`)],
    [<Icon name="residents" size={22} />, t('village.city.residents', { n: next.residents })],
    ['🌷', t('village.city.decor', { n: next.decorMax })],
    ['⏰', t('village.city.offline', { n: next.offlineHours })],
    [<Image source={ART.coin_vault} style={styles.sealArt} />, t('village.city.vault', { n: VILLAGE.vault.capacity[next.level - 1].toLocaleString() })],
    [<Image source={ART.coin_fountain} style={styles.sealArt} />, t('village.city.fountain', { n: VILLAGE.fountain.perMinute[next.level - 1] })],
  ] : [];

  return (
    <Sheet cardStyle={styles.hall}>
      <View style={styles.bunting} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {Array.from({ length: 13 }, (_, i) => (
          <View key={i} style={[styles.flag, { borderTopColor: FLAGS[i % FLAGS.length], marginTop: Math.round(8 * Math.sin((i / 12) * Math.PI)) }]} />
        ))}
      </View>
      <View style={styles.plate}>
        <Text style={styles.rivet} allowFontScaling={false}>★</Text>
        <Text style={styles.title} accessibilityRole="header">{t('village.town.city_hall')}</Text>
        <Text style={styles.rivet} allowFontScaling={false}>★</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.scene}>
          <View style={styles.lawn} />
          {[styles.left, styles.right].map((side, i) => (
            <View key={i} style={[styles.column, side]}>
              <View style={styles.cap} />
              <View style={styles.shaft} />
              <View style={styles.cap} />
            </View>
          ))}
          <Image source={ART[`city_hall_${level}`]} style={styles.art} resizeMode="contain" />
        </View>
        <View style={styles.ribbon}>
          <Text style={styles.ribbonText}>{t('common.levelN', { n: level })}</Text>
          <Text style={styles.stars} accessible={false} allowFontScaling={false}>
            {VILLAGE.cityLevels.map((_, i) => (i < level ? '★' : '☆')).join(' ')}
          </Text>
        </View>
        <Text style={styles.about}>{t('village.town.city_hallAbout')}</Text>

        {!next && <Text style={styles.body}>🏆 {t('village.city.max')}</Text>}
        {next && (
          <View style={styles.charter}>
            <Text style={styles.heading}>{t('village.city.next', { n: next.level })}</Text>
            {brings.map(([icon, line]) => (
              <View key={line} style={styles.row}>
                <View style={styles.seal}>{icon.type === Image ? icon : <Text style={styles.sealIcon} allowFontScaling={false}>{icon}</Text>}</View>
                <Text style={styles.line}>{line}</Text>
              </View>
            ))}
            {next.locked && <Text style={styles.locked}><Icon name="lock" size={16} /> {t('village.account.needs', { n: next.account })}</Text>}
          </View>
        )}
      </ScrollView>
      {next && (
        <TouchableOpacity
          style={[styles.button, !next.affordable && styles.off]}
          onPress={onUpgrade}
          disabled={!next.affordable}
          accessibilityRole="button"
          accessibilityState={{ disabled: !next.affordable }}
          accessibilityLabel={t('village.city.upgradeA11y', { n: next.cost })}
        >
          <Text style={styles.buttonText}>{t('village.upgradeCost')}</Text>
          <View style={styles.price}>
            <Image source={ART.icon_coin} style={styles.coin} />
            <Text style={styles.body}>{next.cost.toLocaleString()}</Text>
          </View>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.body}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const timber = '#6B3E26';
  const gold = '#F4C14A';
  const text = (size, color = ink) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
  return StyleSheet.create({
    hall: { backgroundColor: '#FBE8C8', borderWidth: 5, borderColor: '#7C2D22', paddingTop: 0, paddingHorizontal: 14, paddingBottom: 8, overflow: 'hidden' },
    bunting: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginHorizontal: -14, borderTopWidth: 3, borderColor: timber, height: 30 },
    flag: { width: 0, height: 0, borderLeftWidth: 11, borderRightWidth: 11, borderTopWidth: 20, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
    plate: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 4, borderRadius: 14, borderWidth: 3, borderColor: gold, backgroundColor: '#7C2D22' },
    rivet: { color: gold, fontSize: 18 },
    title: { ...text(24, '#FFF1D2'), textTransform: 'uppercase', letterSpacing: 2 },
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { gap: 8 },
    scene: { height: 172, alignItems: 'center', justifyContent: 'flex-end', borderRadius: 18, borderWidth: 3, borderColor: timber, backgroundColor: '#BFE6F7', overflow: 'hidden' },
    lawn: { position: 'absolute', left: -30, right: -30, bottom: -46, height: 90, borderRadius: 140, backgroundColor: '#9CCB6B' },
    column: { position: 'absolute', top: 10, bottom: 10, width: 28, alignItems: 'center' },
    left: { left: 10 },
    right: { right: 10 },
    cap: { width: 28, height: 10, borderRadius: 3, borderWidth: 2, borderColor: '#8C8478', backgroundColor: '#EFE9DC' },
    shaft: { flex: 1, width: 18, borderLeftWidth: 4, borderRightWidth: 4, borderColor: '#CFC7B6', backgroundColor: '#EFE9DC' },
    art: { width: 160, height: 160, marginBottom: 4 },
    ribbon: { alignSelf: 'center', alignItems: 'center', marginTop: -20, paddingHorizontal: 22, paddingVertical: 2, borderRadius: 10, borderWidth: 2, borderColor: timber, backgroundColor: gold },
    ribbonText: text(16),
    stars: text(16, '#7C2D22'),
    about: text(15, '#6B564C'),
    charter: { gap: 6, padding: 10, borderRadius: 14, borderWidth: 2, borderColor: timber, borderTopWidth: 8, borderBottomWidth: 8, backgroundColor: '#FFF8EC' },
    heading: text(17, '#7C2D22'),
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    seal: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: gold, backgroundColor: '#FBE8C8' },
    sealIcon: { fontSize: 17 },
    sealArt: { width: 28, height: 28 },
    line: { ...text(14), flex: 1, textAlign: 'left' },
    locked: text(14, '#C4402C'),
    body: text(16),
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 52, borderRadius: 16, borderWidth: 2, borderColor: timber, borderBottomWidth: 6, backgroundColor: '#4F7A2E' },
    buttonText: text(20, '#FFFFFF'),
    price: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 12, backgroundColor: '#FFE7A8' },
    off: { opacity: 0.45 },
    coin: { width: 20, height: 20 },
    plain: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  });
}
