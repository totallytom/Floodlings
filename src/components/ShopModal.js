import React, { useMemo, useState } from 'react';
import { View, Image, Text, TouchableOpacity, Modal, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Awning } from './Cozy';
import { ART } from '../village/art';
import { PRODUCTS } from '../hooks/usePurchases';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const ROWS = [
  { id: 'starter_pack_v2', icon: '🎁', name: 'shop.starter', desc: 'shop.starterDesc' },
  { id: 'remove_ads_v2', icon: '🚫', name: 'shop.removeAds', desc: 'shop.removeAdsDesc' },
  { id: 'buckets_large', art: 'bucket', name: 'shop.large', desc: 'shop.bucketsDesc' },
  { id: 'buckets_small', art: 'bucket', name: 'shop.small', desc: 'shop.bucketsDesc' },
];


const INK = '#3C2D28';
const BUCKET = require('../../assets/img/booster_bucket.png');

// Prices come from the store (localized string on the product), never hardcoded.
export default function ShopModal({ visible, onClose, products, adsRemoved, starterBought, busy, loading = false, onRetry = null, onBuy, onRestore }) {
  const styles = useMemo(createStyles, [visible]);
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState(null);

  const run = async (fn, okKey) => {
    const result = await fn();
    setMessage(result === 'ok' ? t(okKey) : result === 'error' ? t('shop.error') : null);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.sheet}>
          <Awning inset={14} />
          <View style={styles.sign}>
            <Image source={ART.store} style={styles.storeArt} resizeMode="contain" />
            <Text style={styles.title} accessibilityRole="header">{t('shop.title')}</Text>
          </View>
          {!ROWS.some(row => products[row.id]) && (
            // Store not reached yet (offline, slow store): say so and offer a
            // retry instead of an empty sheet. Restore stays available below.
            <View style={styles.empty}>
              {loading
                ? <ActivityIndicator color={INK} />
                : <Text style={styles.message} accessibilityLiveRegion="polite">{t('shop.unavailable')}</Text>}
              {!loading && onRetry && (
                <TouchableOpacity style={styles.retry} onPress={onRetry} accessibilityRole="button" activeOpacity={0.85}>
                  <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>{t('shop.retry')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          <ScrollView style={styles.scroll} contentContainerStyle={styles.list} bounces={false}>
            {ROWS.map(row => {
              const product = products[row.id];
              const def = PRODUCTS[row.id];
              const owned = (row.id === 'remove_ads_v2' && adsRemoved) || (row.id === 'starter_pack_v2' && starterBought);
              if (!product && !owned) return null;
              const n = def.items?.moves;
              return (
                <View key={row.id} style={styles.row}>
                  <View style={styles.art}>
                    {row.art
                      ? <Image source={row.art === 'bucket' ? BUCKET : ART[row.art]} style={styles.artImage} resizeMode="contain" />
                      : <Text style={styles.artEmoji} allowFontScaling={false}>{row.icon}</Text>}
                  </View>
                  <View style={styles.body}>
                    <Text style={styles.name} maxFontSizeMultiplier={1.2}>
                      {t(row.name, { n })}{def.best ? `  ${t('shop.best')}` : ''}
                    </Text>
                    <Text style={styles.desc} maxFontSizeMultiplier={1.2}>
                      {t(row.desc, { n, shuffles: def.items?.shuffle })}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.buy, (owned || busy) && styles.buyOff]}
                    disabled={owned || busy}
                    onPress={() => run(() => onBuy(row.id), 'shop.thanks')}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`${t(row.name, { n })}. ${owned ? t('shop.owned') : product?.priceString ?? ''}`}
                  >
                    <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>{owned ? t('shop.owned') : product?.priceString}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </ScrollView>
          {message && <Text style={styles.message} accessibilityLiveRegion="polite">{message}</Text>}
          <TouchableOpacity onPress={() => run(onRestore, 'shop.restored')} disabled={busy} accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 16, right: 16 }}>
            <Text style={styles.link}>{t('shop.restore')}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => { setMessage(null); onClose(); }} accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 16, right: 16 }}>
            <Text style={styles.link}>{t('modes.close')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function createStyles() {
  const paper = '#FFF8EC';
  const timber = '#6B3E26';
  const roof = '#C4402C';
  const text = { fontFamily: DISPLAY_FONT, color: INK };
  const button = { backgroundColor: roof, borderRadius: 14, borderWidth: 2, borderColor: timber, borderBottomWidth: 5 };
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(40, 28, 22, 0.6)', justifyContent: 'center', paddingHorizontal: 20 },
    sheet: { backgroundColor: paper, borderRadius: 24, borderWidth: 4, borderColor: timber, paddingHorizontal: 14, paddingBottom: 14, gap: 10, maxHeight: '100%', overflow: 'hidden' },
    sign: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
    storeArt: { width: 64, height: 64 },
    title: { ...text, fontSize: 28, lineHeight: lineHeightFor(28), letterSpacing: 3 },
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 16, borderWidth: 2, borderColor: timber, backgroundColor: '#F7E6CC' },
    art: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: paper, borderWidth: 2, borderColor: timber },
    artImage: { width: 40, height: 40 },
    artEmoji: { fontSize: 28 },
    body: { flex: 1, gap: 2 },
    name: { ...text, fontSize: 17, lineHeight: lineHeightFor(17) },
    desc: { ...text, color: '#6B564C', fontSize: 13, lineHeight: lineHeightFor(13) },
    buy: { ...button, paddingHorizontal: 12, paddingVertical: 8, minWidth: 74, alignItems: 'center' },
    buyOff: { opacity: 0.5 },
    empty: { alignItems: 'center', gap: 10, paddingVertical: 12 },
    retry: { ...button, paddingHorizontal: 22, paddingVertical: 10 },
    buyText: { ...text, color: '#FFFFFF', fontSize: 16, lineHeight: lineHeightFor(16) },
    message: { ...text, textAlign: 'center', fontSize: 15, lineHeight: lineHeightFor(15) },
    link: { ...text, color: timber, fontSize: 16, lineHeight: lineHeightFor(16), textAlign: 'center', letterSpacing: 2 },
  });
}
