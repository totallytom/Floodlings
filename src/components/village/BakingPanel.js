import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import { ANIMALS, rescueLevelFor } from '../../animals';
import { VILLAGE } from '../../village/config';
import { bakeTime, ovenCount, timeLeft } from '../../village/baking';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const two = (n) => String(n).padStart(2, '0');
// "1:05:09", or "5:09" under an hour.
function duration(ms) {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

// The Bakery's ovens, the bakers who can fill them, and what's in the pantry.
export default function BakingPanel({ village, rescued, canSkip, onBake, onCollect, onSkip, onClose }) {
  const styles = useMemo(createStyles, []);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  // A new bake or collection re-reads the clock straight away.
  useEffect(() => { setNow(Date.now()); }, [village.baking]);

  const { ovens, pantry } = village.baking;
  const count = ovenCount(village);
  const full = ovens.length >= count;

  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t('village.bake.title')}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {Array.from({ length: Math.max(count, ovens.length) }, (_, i) => {
          const oven = ovens[i];
          if (!oven) return <View key={i} style={[styles.oven, styles.empty]}><Text style={styles.note}>{t('village.bake.empty')}</Text></View>;
          const left = timeLeft(oven, now);
          const name = t(`village.item.${oven.item}`);
          return (
            <View key={i} style={styles.oven}>
              <Image source={ART[`item_${oven.item}`]} style={styles.item} />
              <View style={styles.grow}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.note}>{left ? duration(left) : t('village.bake.ready')}</Text>
              </View>
              {!left && (
                <TouchableOpacity style={styles.button} onPress={() => onCollect(i)} accessibilityRole="button" accessibilityLabel={t('village.bake.collectA11y', { name })}>
                  <Text style={styles.buttonText}>{t('village.bake.collect')}</Text>
                </TouchableOpacity>
              )}
              {!!left && canSkip && (
                <TouchableOpacity style={styles.skip} onPress={() => onSkip(i)} accessibilityRole="button" accessibilityLabel={t('village.bake.skipA11y', { name })}>
                  <Text style={styles.note}>📺 {t('village.bake.skip')}</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}

        <Text style={styles.heading} accessibilityRole="header">{t('village.bake.bakers')}</Text>
        <View style={styles.grid}>
          {VILLAGE.baking.items.map(({ id, animal }) => {
            const here = animal < rescued;
            const name = t(`village.item.${id}`);
            const time = duration(bakeTime(village, id));
            return (
              <TouchableOpacity
                key={id}
                style={[styles.baker, (!here || full) && styles.off]}
                disabled={!here || full}
                onPress={() => onBake(id)}
                accessibilityRole="button"
                accessibilityState={{ disabled: !here || full }}
                accessibilityLabel={here ? t('village.bake.startA11y', { name, time }) : `${name}. ${t('village.bake.joins', { n: rescueLevelFor(animal) })}`}
              >
                <View style={styles.pair}>
                  <Image source={ANIMALS[animal].icon} style={styles.animal} />
                  <Image source={ART[`item_${id}`]} style={styles.item} />
                </View>
                <Text style={styles.small} numberOfLines={2}>{name}</Text>
                <Text style={styles.note} numberOfLines={2}>{here ? `⏱ ${time}` : `🔒 ${t('village.bake.joins', { n: rescueLevelFor(animal) })}`}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.heading} accessibilityRole="header">{t('village.bake.pantry')}</Text>
        <View style={styles.pantry}>
          {VILLAGE.baking.items.map(({ id }) => (
            <View key={id} style={styles.stock} accessible accessibilityLabel={`${t(`village.item.${id}`)}: ${pantry[id] ?? 0}`}>
              <Image source={ART[`item_${id}`]} style={styles.item} />
              <Text style={styles.name}>{pantry[id] ?? 0}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.name}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const timber = '#6B3E26';
  const name = { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink };
  const framed = { borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#F7E6CC' };
  return StyleSheet.create({
    title: { ...name, fontSize: 22, lineHeight: lineHeightFor(22), textAlign: 'center' },
    heading: { ...name, color: timber, textAlign: 'center', marginTop: 4 },
    name,
    small: { ...name, fontSize: 13, lineHeight: lineHeightFor(13), textAlign: 'center' },
    note: { ...name, fontSize: 13, lineHeight: lineHeightFor(13), color: '#6B564C', textAlign: 'center' },
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { gap: 8 },
    oven: { ...framed, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56, paddingHorizontal: 10, paddingVertical: 4 },
    empty: { justifyContent: 'center', borderStyle: 'dashed', backgroundColor: 'transparent' },
    grow: { flex: 1, alignItems: 'flex-start' },
    item: { width: 40, height: 40 },
    animal: { width: 40, height: 40 },
    button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 14, borderWidth: 2, borderColor: timber, borderBottomWidth: 5, backgroundColor: '#C4402C' },
    buttonText: { ...name, color: '#FFFFFF' },
    skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 14, backgroundColor: '#FFD36B' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    baker: { ...framed, flexBasis: '45%', flexGrow: 1, alignItems: 'center', gap: 2, padding: 6, borderBottomWidth: 5 },
    off: { opacity: 0.45 },
    pair: { flexDirection: 'row', gap: 4 },
    pantry: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
    stock: { alignItems: 'center', width: 48 },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
