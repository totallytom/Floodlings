import React, { useMemo } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// One decoration pack in the store. Owned, it lists its items; not owned, it
// offers the purchase, and isn't shown at all if the store can't sell it.
export default function PackSection({ pack, owned, product, busy, onBuy, renderItem }) {
  const styles = useMemo(createStyles, []);
  if (!owned && !product) return null;
  const name = t(`village.pack.${pack.id}`);
  return (
    <View style={styles.box}>
      <Text style={styles.title} accessibilityRole="header">{name}</Text>
      {owned ? pack.items.map(renderItem) : (
        <>
          <View style={styles.preview}>
            {pack.items.map(id => <Image key={id} source={ART[id]} style={styles.art} resizeMode="contain" accessibilityLabel={t(`village.decor.${id}`)} />)}
          </View>
          <Text style={styles.body}>{t('village.pack.about')}</Text>
          <TouchableOpacity
            style={[styles.button, busy && styles.off]}
            onPress={onBuy}
            disabled={busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            accessibilityLabel={t('village.pack.buyA11y', { name, price: product.priceString })}
          >
            <Text style={styles.title}>{product.priceString}</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const body = { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: ink, textAlign: 'center' };
  return StyleSheet.create({
    box: { gap: 8, padding: 8, borderRadius: 14, backgroundColor: '#DCEFFA' },
    title: { ...body, fontSize: 17, lineHeight: lineHeightFor(17) },
    body,
    preview: { flexDirection: 'row', justifyContent: 'space-around' },
    art: { width: 52, height: 52 },
    button: { alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 14, backgroundColor: '#FF9F0A' },
    off: { opacity: 0.45 },
  });
}
