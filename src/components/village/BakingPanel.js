import Icon from '../Icon';
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View, Text, Image, StyleSheet } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import PantryPanel from './PantryPanel';
import { Awning } from '../Cozy';
import { ANIMALS, rescueLevelFor } from '../../animals';
import { VILLAGE } from '../../village/config';
import { bakeTime, ovenCount, timeLeft } from '../../village/baking';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// Said in words ("1 hr 30 min"): whole minutes, rounded up, and seconds only
// in the last minute.
export function duration(ms) {
  const s = Math.ceil(ms / 1000);
  if (s < 60) return t('village.time.sec', { n: s });
  const total = Math.ceil(s / 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h && t('village.time.hr', { n: h }), m && t('village.time.min', { n: m })].filter(Boolean).join(' ');
}

// Each treat's recipe card has its own icing colour.
const ICING = { roll: '#FFE3B8', bun: '#DDF0D2', macaron: '#FFD6E2', tart: '#D9E2FF', cake: '#EBD9C8', cookie: '#FFF0B8' };
const FLAGS = ['#E8635A', '#FFD36B', '#7FB77E', '#6FA8DC', '#E89AC0'];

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

  const [stocking, setStocking] = useState(false); // looking in the pantry
  const { ovens, pantry } = village.baking;
  const stock = VILLAGE.baking.items.reduce((sum, { id }) => sum + (pantry[id] ?? 0), 0);
  const count = ovenCount(village);
  const full = ovens.length >= count;

  if (stocking) return <PantryPanel pantry={pantry} onBack={() => setStocking(false)} />;

  return (
    <Sheet cardStyle={styles.shop}>
      <Awning inset={14} />
      <View style={styles.sign}>
        <Image source={ART.item_roll} style={styles.signTreat} accessible={false} />
        <Text style={styles.title} accessibilityRole="header">{t('village.bake.title')}</Text>
        <Image source={ART.item_cake} style={styles.signTreat} accessible={false} />
      </View>
      {/* A string of bunting under the sign. */}
      <View style={styles.bunting} pointerEvents="none">
        {Array.from({ length: 11 }, (_, i) => <View key={i} style={[styles.flag, { borderTopColor: FLAGS[i % FLAGS.length] }]} />)}
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {Array.from({ length: Math.max(count, ovens.length) }, (_, i) => {
          const oven = ovens[i];
          const left = oven ? timeLeft(oven, now) : 0;
          const name = oven ? t(`village.item.${oven.item}`) : '';
          return (
            <View key={i} style={styles.oven}>
              {/* A brick oven: what's baking sits in its arched mouth. */}
              <View style={styles.bricks} pointerEvents="none">
                {[0, 1, 2, 3].map(row => (
                  <View key={row} style={[styles.course, { marginLeft: row % 2 ? -22 : 0 }]}>
                    {[0, 1, 2, 3, 4, 5, 6, 7].map(n => <View key={n} style={styles.brick} />)}
                  </View>
                ))}
              </View>
              <View style={[styles.mouth, oven && left > 0 && styles.hot]}>
                {oven
                  ? <Image source={ART[`item_${oven.item}`]} style={styles.item} />
                  : <Icon name="plank" size={34} style={styles.cold} />}
                {oven && left > 0 && <Icon name="fire" size={20} style={styles.flames} />}
              </View>
              <View style={styles.plate}>
                <Text style={styles.name} numberOfLines={2}>{oven ? `${name}${oven.extra ? ' ×2' : ''}` : t('village.bake.empty')}</Text>
                {oven && <Text style={styles.note}>{left ? duration(left) : t('village.bake.ready')}</Text>}
              </View>
              {oven && !left && (
                <TouchableOpacity style={styles.button} onPress={() => onCollect(i)} accessibilityRole="button" accessibilityLabel={t('village.bake.collectA11y', { name })}>
                  <Text style={styles.buttonText}>{t('village.bake.collect')}</Text>
                </TouchableOpacity>
              )}
              {!!left && canSkip && (
                <TouchableOpacity style={styles.skip} onPress={() => onSkip(i)} accessibilityRole="button" accessibilityLabel={t('village.bake.skipA11y', { name })}>
                  <Text style={styles.note}><Icon name="ad" /> {t('village.bake.skip')}</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}

        {/* The bakers' menu: a recipe card for each treat, on a checked cloth. */}
        <View style={styles.cloth}>
          <Text style={styles.heading} accessibilityRole="header">🧁 {t('village.bake.bakers')} 🧁</Text>
          <View style={styles.grid}>
            {VILLAGE.baking.items.map(({ id, animal }) => {
              const here = animal < rescued;
              const name = t(`village.item.${id}`);
              const time = duration(bakeTime(village, id));
              return (
                <TouchableOpacity
                  key={id}
                  style={[styles.card, { backgroundColor: ICING[id] }, (!here || full) && styles.off]}
                  disabled={!here || full}
                  onPress={() => onBake(id)}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !here || full }}
                  accessibilityLabel={here ? t('village.bake.startA11y', { name, time }) : `${name}. ${t('village.bake.joins', { n: rescueLevelFor(animal) })}`}
                >
                  <View style={styles.doily}>
                    <Image source={ART[`item_${id}`]} style={styles.treat} resizeMode="contain" />
                    <Image source={ANIMALS[animal].icon} style={styles.chef} />
                  </View>
                  <Text style={styles.cardName} numberOfLines={2}>{name}</Text>
                  <View style={styles.pill}>
                    <Text style={styles.cardNote} numberOfLines={2}>{here ? <><Icon name="timer" size={13} /> {time}</> : <><Icon name="lock" size={13} /> {t('village.bake.joins', { n: rescueLevelFor(animal) })}</>}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
      <TouchableOpacity style={styles.cupboard} onPress={() => setStocking(true)} accessibilityRole="button" accessibilityLabel={`${t('village.bake.pantry')}: ${stock}`}>
        <Text style={styles.cupboardText}>🫙 {t('village.bake.pantry')} · {stock}</Text>
      </TouchableOpacity>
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
  const small = { ...name, fontSize: 13, lineHeight: lineHeightFor(13), textAlign: 'center' };
  return StyleSheet.create({
    shop: { backgroundColor: '#FBE8C8', borderWidth: 4, borderColor: timber, paddingTop: 0, paddingHorizontal: 14, paddingBottom: 10, overflow: 'hidden' },
    sign: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 4, borderRadius: 16, borderWidth: 3, borderColor: '#F4C14A', backgroundColor: timber },
    signTreat: { width: 34, height: 34 },
    bunting: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 2, borderColor: timber, marginHorizontal: 2, marginTop: -2 },
    flag: { width: 0, height: 0, borderLeftWidth: 9, borderRightWidth: 9, borderTopWidth: 14, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
    title: { ...name, fontSize: 22, lineHeight: lineHeightFor(22), color: '#FFF1D2', textAlign: 'center', letterSpacing: 2 },
    name,
    note: { ...small, color: '#6B564C' },
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { gap: 8 },
    oven: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 78, padding: 8, borderRadius: 16, borderWidth: 2, borderColor: '#7A3018', backgroundColor: '#E9C9A0', overflow: 'hidden' },
    bricks: { ...StyleSheet.absoluteFillObject, gap: 3, paddingVertical: 2 },
    course: { flexDirection: 'row', gap: 3, flex: 1 },
    brick: { width: 44, borderRadius: 3, backgroundColor: '#C26B45' },
    mouth: { width: 70, height: 66, alignItems: 'center', justifyContent: 'center', borderTopLeftRadius: 35, borderTopRightRadius: 35, borderWidth: 4, borderColor: '#5A351C', backgroundColor: '#3A2418' },
    hot: { backgroundColor: '#7A2E12', borderColor: '#F4A93C' },
    cold: { opacity: 0.55 },
    flames: { position: 'absolute', bottom: -4 },
    plate: { flex: 1, alignItems: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10, backgroundColor: '#FFF8EC' },
    item: { width: 52, height: 52 },
    button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 14, borderWidth: 2, borderColor: '#FFF1D2', borderBottomWidth: 5, backgroundColor: '#4F7A2E' },
    buttonText: { ...name, color: '#FFFFFF' },
    skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, borderRadius: 14, backgroundColor: '#FFD36B' },
    cloth: { gap: 8, padding: 8, borderRadius: 18, borderWidth: 3, borderColor: '#E8635A', borderStyle: 'dashed', backgroundColor: '#FFF4E4' },
    heading: { ...name, fontSize: 18, lineHeight: lineHeightFor(18), color: '#A8392A', textAlign: 'center' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    card: { flexBasis: '45%', flexGrow: 1, alignItems: 'center', gap: 4, padding: 8, borderRadius: 18, borderWidth: 2, borderColor: timber, borderBottomWidth: 5 },
    cardName: { ...small, fontSize: 15, lineHeight: lineHeightFor(15), color: ink },
    pill: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 10, backgroundColor: '#FFF8EC' },
    cardNote: small,
    off: { opacity: 0.45 },
    doily: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF8EC', borderWidth: 3, borderColor: '#F4C14A' },
    treat: { width: 76, height: 76 },
    chef: { position: 'absolute', right: -12, bottom: -4, width: 32, height: 32 },
    cupboard: { minHeight: 46, justifyContent: 'center', alignItems: 'center', borderRadius: 14, borderWidth: 3, borderColor: '#5A351C', borderBottomWidth: 6, backgroundColor: '#8A5A30' },
    cupboardText: { ...name, fontSize: 18, lineHeight: lineHeightFor(18), color: '#FFF1D2' },
    plain: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  });
}
