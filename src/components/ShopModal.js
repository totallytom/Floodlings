import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { useTheme } from '../hooks/useTheme';
import { PRODUCTS } from '../hooks/usePurchases';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const ROWS = [
  { id: 'starter_pack_v2', icon: '🎁', color: '#FF375F', name: 'shop.starter', desc: 'shop.starterDesc' },
  { id: 'remove_ads_v2', icon: '🚫', color: '#0A84FF', name: 'shop.removeAds', desc: 'shop.removeAdsDesc' },
  { id: 'buckets_large', icon: '🪣', color: '#30D158', name: 'shop.large', desc: 'shop.bucketsDesc' },
  { id: 'buckets_small', icon: '🪣', color: '#1B6FB8', name: 'shop.small', desc: 'shop.bucketsDesc' },
];

// Prices come from the store (localized string on the product), never hardcoded.
export default function ShopModal({ visible, onClose, products, adsRemoved, starterBought, busy, loading = false, onRetry = null, onBuy, onRestore }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [message, setMessage] = useState(null);

  const run = async (fn, okKey) => {
    const result = await fn();
    setMessage(result === 'ok' ? t(okKey) : result === 'error' ? t('shop.error') : null);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title} accessibilityRole="header">{t('shop.title')}</Text>
          {!ROWS.some(row => products[row.id]) && (
            // Store not reached yet (offline, slow store): say so and offer a
            // retry instead of an empty sheet. Restore stays available below.
            <View style={styles.empty}>
              {loading
                ? <ActivityIndicator color={theme.textPrimary} />
                : <Text style={styles.message} accessibilityLiveRegion="polite">{t('shop.unavailable')}</Text>}
              {!loading && onRetry && (
                <TouchableOpacity style={styles.retry} onPress={onRetry} accessibilityRole="button" activeOpacity={0.85}>
                  <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>{t('shop.retry')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          <ScrollView contentContainerStyle={styles.list} bounces={false}>
            {ROWS.map(row => {
              const product = products[row.id];
              const def = PRODUCTS[row.id];
              const owned = (row.id === 'remove_ads_v2' && adsRemoved) || (row.id === 'starter_pack_v2' && starterBought);
              if (!product && !owned) return null;
              const n = def.items?.moves;
              return (
                <View key={row.id} style={[styles.row, { borderColor: row.color }]}>
                  <View style={[styles.art, { backgroundColor: row.color }]}>
                    <Text style={styles.artEmoji} allowFontScaling={false}>{row.icon}</Text>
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

function createStyles(theme) {
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: 20 },
    sheet: { backgroundColor: theme.background, borderRadius: 24, padding: 18, gap: 12, maxHeight: '88%' },
    title: { fontFamily: DISPLAY_FONT, color: theme.textPrimary, fontSize: 26, lineHeight: lineHeightFor(26), textAlign: 'center', letterSpacing: 3 },
    list: { gap: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 18, borderWidth: 2.5, backgroundColor: 'rgba(0,0,0,0.25)' },
    art: { width: 56, height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    artEmoji: { fontSize: 30 },
    body: { flex: 1, gap: 2 },
    name: { fontFamily: DISPLAY_FONT, color: '#FFFFFF', fontSize: 18, lineHeight: lineHeightFor(18), letterSpacing: 1 },
    desc: { fontFamily: DISPLAY_FONT, color: 'rgba(255,255,255,0.75)', fontSize: 13, lineHeight: lineHeightFor(13) },
    buy: { backgroundColor: '#FF9F0A', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 4, borderBottomColor: '#B86A00', minWidth: 74, alignItems: 'center' },
    buyOff: { opacity: 0.5 },
    empty: { alignItems: 'center', gap: 10, paddingVertical: 12 },
    retry: { backgroundColor: '#FF9F0A', borderRadius: 14, paddingHorizontal: 22, paddingVertical: 10, borderBottomWidth: 4, borderBottomColor: '#B86A00' },
    buyText: { fontFamily: DISPLAY_FONT, color: '#3A2100', fontSize: 16, lineHeight: lineHeightFor(16) },
    message: { fontFamily: DISPLAY_FONT, color: theme.textPrimary, textAlign: 'center', fontSize: 15, lineHeight: lineHeightFor(15) },
    link: { fontFamily: DISPLAY_FONT, color: theme.textSecondary, fontSize: 16, lineHeight: lineHeightFor(16), textAlign: 'center', letterSpacing: 2 },
  });
}
