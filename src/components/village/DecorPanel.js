import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import PackSection from './PackSection';
import { VILLAGE } from '../../village/config';
import { ownedDecor, storedDecor } from '../../village/grid';
import { limits } from '../../village/logic';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export const decorName = (kind) => t(`village.decor.${kind}`);

// The store: buy decorations with coins, or place one that was put away.
export default function DecorPanel({ village, packs = [], packProducts = {}, busy = false, onBuyPack, onRestore, onBuy, onPlace, onClose }) {
  const styles = useMemo(createStyles, []);
  const [message, setMessage] = useState(null); // how the last purchase went

  // `action` resolves to 'ok' | 'cancelled' | 'error'.
  const run = async (action, done) => {
    setMessage(null);
    const result = await action();
    if (result === 'ok') setMessage(done);
    else if (result === 'error') setMessage('shop.error');
  };

  // One decoration's row. `cost` is null for an item of an owned pack.
  const row = (id, cost) => {
    const name = decorName(id);
    const stored = storedDecor(village, id).length;
    const full = ownedDecor(village, id).length >= limits(village).decorMax;
    const free = cost == null;
    const enabled = !full && (free || village.coins >= cost);
    return (
      <View key={id} style={styles.row}>
        <Image source={ART[id]} style={styles.art} resizeMode="contain" />
        <Text style={styles.name}>{name}</Text>
        {stored > 0 && (
          <TouchableOpacity style={styles.button} onPress={() => onPlace(id)} accessibilityRole="button" accessibilityLabel={t('village.placeA11y', { name, n: stored })}>
            <Text style={styles.label}>{t('village.place', { n: stored })}</Text>
          </TouchableOpacity>
        )}
        {full ? (
          <Text style={styles.label}>{t('village.decorMax')}</Text>
        ) : (
          <TouchableOpacity
            style={[styles.button, !enabled && styles.off]}
            onPress={() => onBuy(id)}
            disabled={!enabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: !enabled }}
            accessibilityLabel={free ? t('village.pack.addA11y', { name }) : t('village.buyA11y', { name, n: cost })}
          >
            {!free && <Image source={ART.icon_coin} style={styles.coin} />}
            <Text style={styles.label}>{free ? t('village.pack.add') : cost.toLocaleString()}</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };
  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t('village.store.decorations')}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        {VILLAGE.packs.map(pack => (
          <PackSection
            key={pack.id}
            pack={pack}
            owned={packs.includes(pack.product)}
            product={packProducts[pack.product]}
            busy={busy}
            onBuy={() => run(() => onBuyPack(pack.product), 'shop.thanks')}
            renderItem={id => row(id, null)}
          />
        ))}
        {VILLAGE.decorations.list.map(({ id, cost }) => row(id, cost))}
        {onRestore && (
          <TouchableOpacity style={styles.plain} onPress={() => run(onRestore, 'shop.restored')} disabled={busy} accessibilityRole="button">
            <Text style={styles.link}>{t('shop.restore')}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
      {message && <Text style={styles.message} accessibilityLiveRegion="polite">{t(message)}</Text>}
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.name2}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const name = { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink };
  return StyleSheet.create({
    title: { fontFamily: DISPLAY_FONT, fontSize: 22, lineHeight: lineHeightFor(22), color: ink, textAlign: 'center' },
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 8 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    art: { width: 44, height: 44 },
    name: { ...name, flex: 1 },
    name2: name,
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44, paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    coin: { width: 18, height: 18 },
    label: name,
    link: { ...name, textDecorationLine: 'underline' },
    message: { ...name, textAlign: 'center' },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
