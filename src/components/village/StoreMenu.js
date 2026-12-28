import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import { VILLAGE } from '../../village/config';
import { cityLevel, libraryLevel, shopArtName } from '../../village/logic';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// The buildings with a panel of their own, and the picture each shows now.
function buildings(village) {
  return [
    { id: 'city_hall', art: `city_hall_${cityLevel(village)}`, name: t('village.town.city_hall') },
    { id: 'library', art: `library_${libraryLevel(village)}`, name: t('village.town.library') },
    ...VILLAGE.shops.map(({ id }) => ({ id, art: shopArtName(id, village.shops[id].level) ?? 'plot_empty', name: t(`village.shop.${id}`) })),
  ];
}

// The store: a way to everything without finding it on the field.
export default function StoreMenu({ village, onDecorations, onShop, onBuilding, onClose }) {
  const styles = useMemo(createStyles, []);
  const [listing, setListing] = useState(false); // showing the buildings

  // A button that is mostly its picture, with the name under it.
  const tile = (key, art, name, onPress, size) => (
    <TouchableOpacity key={key} style={[styles.tile, size.tile]} onPress={onPress} accessibilityRole="button" accessibilityLabel={name}>
      <Image source={ART[art]} style={size.art} resizeMode="contain" />
      <Text style={[styles.name, size.name]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{name}</Text>
    </TouchableOpacity>
  );
  const big = { tile: null, art: styles.bigArt, name: styles.bigName };
  const half = { tile: styles.half, art: styles.halfArt, name: styles.halfName };

  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t(listing ? 'village.store.buildings' : 'village.town.store')}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        {listing ? (
          <View style={styles.pair}>
            {buildings(village).map(b => tile(b.id, b.art, b.name, () => onBuilding(b.id), half))}
          </View>
        ) : (
          <>
            {onShop && tile('shop', 'store', t('village.store.shop'), onShop, big)}
            <View style={styles.pair}>
              {tile('decor', 'flowers', t('village.store.decorations'), onDecorations, half)}
              {tile('buildings', `city_hall_${cityLevel(village)}`, t('village.store.buildings'), () => setListing(true), half)}
            </View>
          </>
        )}
      </ScrollView>
      <View>
        <TouchableOpacity style={styles.plain} onPress={listing ? () => setListing(false) : onClose} accessibilityRole="button">
          <Text style={styles.name}>{t(listing ? 'village.store.back' : 'modes.close')}</Text>
        </TouchableOpacity>
      </View>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const name = { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink };
  return StyleSheet.create({
    title: { ...name, fontSize: 22, lineHeight: lineHeightFor(22), textAlign: 'center' },
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 10 },
    tile: { alignItems: 'center', justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 4, borderRadius: 18, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5, backgroundColor: '#F7E6CC' },
    pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    half: { flexBasis: '45%', flexGrow: 1 },
    bigArt: { width: '100%', height: 170 },
    bigName: { fontSize: 36, lineHeight: lineHeightFor(36), letterSpacing: 2 },
    halfArt: { width: '100%', height: 100 },
    halfName: { fontSize: 20, lineHeight: lineHeightFor(20), textAlign: 'center' },
    name,
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
