// The map looks: a small preview of each, and buying it or putting it on.
import React, { useMemo } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import Showcase from './Showcase';
import { Board } from './Fancy';
import { Chunky, STROKE } from './Tactile';
import { MAPS, ownsMap } from '../../village/maps';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const MOON = ['moon_mushroom', 'moon_bulbs', 'moon_crystal', 'moon_frond'];

export default function MapPanel({ village, packs = [], products = {}, busy, onBuy, onUse, onBuyProduct, onRestore, onClose }) {
  const styles = useMemo(createStyles, []);

  const page = (id) => {
    const map = MAPS.find(m => m.id === id);
    const name = t(`village.map.${id}`);
    const owned = ownsMap(village, id, packs);
    const worn = (village.map ?? MAPS[0].id) === id;
    const currency = map.coins ? 'coins' : map.leaves ? 'leaves' : null;
    const price = currency ? map[currency] : products[map.product]?.priceString;
    const enabled = currency ? village[currency] >= price : !!price && !busy;
    return (
      <View style={styles.card}>
        <View style={[styles.preview, { backgroundColor: map.ground }]} accessible={false}>
          <View style={[styles.sky, { backgroundColor: map.sky ?? '#5B4B8A' }]}>
            {map.pictures && <Image source={ART[`${id}_sky`]} style={styles.picture} resizeMode="cover" />}
          </View>
          <View style={styles.plants}>
            {(map.edge ?? MOON).map((art, i) => <Image key={i} source={ART[art]} style={styles.plant} resizeMode="contain" />)}
          </View>
          <View style={[styles.river, { backgroundColor: map.water ?? '#9ED8F5', borderColor: map.bank ?? '#E8C9D6' }]}>
            {map.pictures && <Image source={ART[`${id}_water`]} style={styles.picture} resizeMode="cover" />}
          </View>
        </View>
        <Board>{name}</Board>
        {map.product && <Text style={styles.special}>{t('village.maps.special')}</Text>}
        {worn && <Text style={styles.label}>{t('village.maps.inUse')}</Text>}
        {!worn && owned && (
          <Chunky style={styles.button} onPress={() => onUse(id)} accessibilityRole="button">
            <Text style={styles.label}>{t('village.maps.use')}</Text>
          </Chunky>
        )}
        {!owned && (
          <Chunky style={[styles.button, !enabled && styles.off]} disabled={!enabled}
            onPress={() => (currency ? onBuy(id) : onBuyProduct(map.product, id))}
            accessibilityRole="button" accessibilityState={{ disabled: !enabled }}
            accessibilityLabel={t('village.maps.buyA11y', { name, price: currency ? price.toLocaleString() : price ?? '' })}>
            {currency && <Image source={ART[currency === 'coins' ? 'icon_coin' : 'icon_leaf']} style={styles.coin} />}
            <Text style={styles.label}>{currency ? price.toLocaleString() : price ?? t('village.maps.unavailable')}</Text>
          </Chunky>
        )}
      </View>
    );
  };

  return (
    <Sheet awning>
      <Board size={24}>{t('village.maps.title')}</Board>
      <Showcase keys={MAPS.map(m => m.id)} renderPage={page} />
      {onRestore && (
        <Chunky style={styles.plain} onPress={onRestore} disabled={busy} accessibilityRole="button">
          <Text style={styles.label}>{t('village.maps.restore')}</Text>
        </Chunky>
      )}
      <Chunky style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.label}>{t('modes.close')}</Text>
      </Chunky>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const text = (size, color = ink) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
  return StyleSheet.create({
    card: { gap: 8, padding: 10, borderRadius: 18, borderWidth: 2, borderColor: STROKE, backgroundColor: '#F7E6CC' },
    preview: { height: 180, borderRadius: 14, borderWidth: 2, borderColor: STROKE, overflow: 'hidden', justifyContent: 'space-between' },
    sky: { height: 40, overflow: 'hidden' },
    picture: { width: '100%', height: '100%' },
    plants: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end' },
    plant: { width: 62, height: 62 },
    river: { height: 34, borderTopWidth: 5, borderBottomWidth: 5 },
    special: text(14, '#A8392A'),
    label: text(18),
    coin: { width: 20, height: 20 },
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48, borderRadius: 14, borderColor: STROKE, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderColor: STROKE, backgroundColor: '#FFF8EC' },
  });
}
