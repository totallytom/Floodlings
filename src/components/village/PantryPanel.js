// The pantry: a wooden cupboard with each baked item in its own jar.
import React, { useMemo } from 'react';
import { ScrollView, View, Text, Image, StyleSheet } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import { VILLAGE } from '../../village/config';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const GINGHAM = Array.from({ length: 12 }, (_, i) => i);
const PER_SHELF = 2;

export default function PantryPanel({ pantry, onBack }) {
  const styles = useMemo(createStyles, []);
  const items = VILLAGE.baking.items;
  const shelves = Array.from({ length: Math.ceil(items.length / PER_SHELF) }, (_, i) => items.slice(i * PER_SHELF, (i + 1) * PER_SHELF));

  return (
    <Sheet cardStyle={styles.cupboard}>
      {/* A little gingham curtain. */}
      <View style={styles.curtain} accessible={false} importantForAccessibility="no-hide-descendants">
        {GINGHAM.map(i => <View key={i} style={[styles.scallop, i % 2 ? styles.pale : styles.red]} />)}
      </View>
      <View style={styles.sign}>
        <Text style={styles.title} accessibilityRole="header">{t('village.bake.pantry')}</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.inside}>
        {shelves.map((shelf, row) => (
          <View key={row}>
            <View style={styles.row}>
              {shelf.map(({ id }) => {
                const n = pantry[id] ?? 0;
                const name = t(`village.item.${id}`);
                return (
                  <View key={id} style={styles.place} accessible accessibilityLabel={`${name}: ${n}`}>
                    <View style={styles.lid} />
                    <View style={styles.jar}>
                      <View style={styles.shine} />
                      <Image source={ART[`item_${id}`]} style={[styles.item, !n && styles.none]} />
                      <Text style={styles.label} numberOfLines={2} maxFontSizeMultiplier={1.2}>{name}</Text>
                    </View>
                    <View style={[styles.count, !n && styles.countNone]}>
                      <Text style={styles.countText} maxFontSizeMultiplier={1.2}>×{n}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
            <View style={styles.plank} />
            <View style={styles.plankShade} />
          </View>
        ))}
        <Text style={styles.hint}>🌾 {t('village.pantry.hint')} 🍯</Text>
      </ScrollView>
      <TouchableOpacity style={styles.back} onPress={onBack} accessibilityRole="button">
        <Text style={styles.backText}>{t('village.store.back')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const text = (size, color = ink) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
  return StyleSheet.create({
    cupboard: { backgroundColor: '#8A5A30', borderWidth: 6, borderColor: '#5A351C', paddingTop: 0, paddingHorizontal: 12, paddingBottom: 12, overflow: 'hidden' },
    curtain: { flexDirection: 'row', marginHorizontal: -12 },
    scallop: { flex: 1, height: 22, borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
    red: { backgroundColor: '#C4402C' },
    pale: { backgroundColor: '#FBE3D2' },
    sign: { alignSelf: 'center', paddingHorizontal: 26, paddingVertical: 4, borderRadius: 12, borderWidth: 3, borderColor: '#6B3E26', backgroundColor: '#FFF1D2' },
    title: { ...text(22), textTransform: 'uppercase', letterSpacing: 2 },
    scroll: { flexGrow: 0, flexShrink: 1, borderRadius: 14, backgroundColor: '#B9854F' },
    inside: { padding: 8, gap: 12 },
    row: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end' },
    place: { alignItems: 'center', width: '46%' },
    lid: { width: 64, height: 14, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 2, borderColor: '#5A351C', backgroundColor: '#C4402C' },
    jar: { alignSelf: 'stretch', alignItems: 'center', gap: 4, padding: 6, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderBottomLeftRadius: 14, borderBottomRightRadius: 14, borderWidth: 2, borderColor: '#DDF0F2', backgroundColor: 'rgba(235, 250, 252, 0.55)' },
    shine: { position: 'absolute', left: 8, top: 12, width: 6, height: 44, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.75)' },
    item: { width: 52, height: 52 },
    none: { opacity: 0.3 },
    label: { ...text(12), alignSelf: 'stretch', minHeight: lineHeightFor(12) * 2, paddingHorizontal: 4, borderRadius: 6, overflow: 'hidden', backgroundColor: '#FFF8EC' },
    count: { position: 'absolute', top: 6, right: 0, minWidth: 34, paddingHorizontal: 6, borderRadius: 12, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#FFD36B' },
    countNone: { backgroundColor: '#E6CFA8' },
    countText: text(14),
    plank: { height: 14, borderRadius: 3, backgroundColor: '#8A5A30', borderTopWidth: 3, borderColor: '#D9A86C' },
    plankShade: { height: 5, marginHorizontal: 4, backgroundColor: 'rgba(60, 35, 20, 0.35)' },
    hint: text(14, '#FFF8EC'),
    back: { minHeight: 44, justifyContent: 'center', borderRadius: 14, backgroundColor: '#FFF1D2', borderWidth: 2, borderColor: '#5A351C', borderBottomWidth: 5 },
    backText: text(17),
  });
}
