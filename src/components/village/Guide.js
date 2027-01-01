// The first-time guide: a few short cards over the village, each pointing at
// what it talks about. Shown until finished or skipped.
import Icon from '../Icon';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '../Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// `point` places the hand by the button the card is about; it follows where
// VillageScreen and HomeScreen put them.
export const STEPS = [
  { id: 'welcome', icon: <Icon name="residents" size={34} /> },
  { id: 'play', icon: <Icon name="play" size={34} />, point: (i) => ({ hand: '👇', right: 70, bottom: i.bottom + 82 }) },
  { id: 'shops', icon: <Icon name="baked" size={34} />, point: (i) => ({ hand: '👉', right: 138, top: i.top + 112 }) },
  { id: 'villagers', icon: '🐾', point: (i) => ({ hand: '👉', right: 138, top: i.top + 164 }) },
  { id: 'profile', icon: <Icon name="star" size={34} />, point: (i) => ({ hand: '👈', left: 72, top: i.top + 70 }) },
];

export default function Guide({ onDone }) {
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState(0);
  const { id, icon, point } = STEPS[at];
  const last = at === STEPS.length - 1;
  const spot = point?.(insets);
  const title = t(`village.guide.${id}.title`);
  const body = t(`village.guide.${id}.body`);

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility?.(`${title}. ${body}`);
  }, [at]);

  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      {spot && (
        <Text style={[styles.hand, { left: spot.left, right: spot.right, top: spot.top, bottom: spot.bottom }]} allowFontScaling={false} accessible={false}>{spot.hand}</Text>
      )}
      <View style={styles.card}>
        <Text style={styles.icon} allowFontScaling={false} accessible={false}>{icon}</Text>
        <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.3}>{title}</Text>
        <Text style={styles.body} maxFontSizeMultiplier={1.3}>{body}</Text>
        <View style={styles.dots} accessible={false}>
          {STEPS.map((s, i) => <View key={s.id} style={[styles.dot, i === at && styles.dotOn]} />)}
        </View>
        <TouchableOpacity style={styles.next} onPress={() => (last ? onDone() : setAt(at + 1))} accessibilityRole="button">
          <Text style={styles.nextText} maxFontSizeMultiplier={1.2}>{t(last ? 'village.guide.done' : 'village.guide.next')}</Text>
        </TouchableOpacity>
        {!last && (
          <TouchableOpacity style={styles.skip} onPress={onDone} accessibilityRole="button">
            <Text style={styles.body} maxFontSizeMultiplier={1.2}>{t('village.guide.skip')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const text = (size, color = '#3C2D28') => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(40, 28, 22, 0.45)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, zIndex: 35 },
  hand: { position: 'absolute', fontSize: 38 },
  card: { width: '100%', maxWidth: 320, alignItems: 'center', gap: 8, padding: 20, borderRadius: 24, borderWidth: 3, borderColor: '#6B3E26', borderBottomWidth: 7, backgroundColor: '#FFF8EC' },
  icon: { fontSize: 44 },
  title: text(22),
  body: text(16, '#5A453A'),
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E6CFA8' },
  dotOn: { backgroundColor: '#C4402C' },
  next: { alignSelf: 'stretch', minHeight: 48, justifyContent: 'center', borderRadius: 16, backgroundColor: '#4F7A2E', borderBottomWidth: 5, borderColor: '#2F4D1A' },
  nextText: text(19, '#FFFFFF'),
  skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20 },
});
