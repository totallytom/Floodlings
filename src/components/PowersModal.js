import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, View, Text, Image, ScrollView, TouchableOpacity, StyleSheet, Animated, Easing, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ANIMALS, colorForType, iconForType, powerFor, rescueLevelFor } from '../animals';
import { FLOOD } from '../constants';
import { extraTiles, withResearch } from '../research';
import { SPECIAL_BADGE } from './Board';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { Awning } from './Cozy';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

// One swipeable page per animal with a power of its own (in unlock order), then
// one page for the blast every other animal shares. Each page acts its power
// out on a looping mini-board.
const OWN = ANIMALS.map((_, i) => i).filter(i => powerFor(i) !== 'blast');
const BLAST = ANIMALS.map((_, i) => i).filter(i => powerFor(i) === 'blast');
const PAGES = [...OWN.map(type => ({ key: `a${type}`, type, power: powerFor(type) })), { key: 'blast', type: BLAST[0], power: 'blast', shared: true }];

// The numbers in a power's description, with Library research counted.
function paramsFor(power, research) {
  const base = { freeze: FLOOD.freezeSeconds, float: FLOOD.floatDrainRows }[power];
  return base == null ? undefined : { n: withResearch(power, base, research).toLocaleString() };
}

// What research adds to a blast or row power, or null.
function researched(power, research) {
  const level = research?.[power];
  if (!level || (power !== 'blast' && power !== 'row')) return null;
  return power === 'row' && level >= 3 ? t('village.research.twoRows') : t('village.research.tiles', { n: extraTiles(level) });
}

// Mini-board for the demos: 5 x 4 tiles, the power tile in the middle of row 2.
const COLS = 5;
const ROWS = 4;
const PR = 2;
const PC = 2;
const LOOP_MS = 2800;
const PAUSE_MS = 500;
// The frame shown instead of the loop when Reduce Motion is on: mid-effect.
const STILL_FRAME = { row: 0.6, blast: 0.6, freeze: 0.6, float: 0.78 };

function Portrait({ styles, type, size }) {
  return (
    <View style={[styles.portrait, { width: size, height: size, borderRadius: size / 4, backgroundColor: colorForType(type) }]}>
      <Image source={iconForType(type)} style={{ width: size * 0.82, height: size * 0.82 }} resizeMode="contain" />
    </View>
  );
}

// Filler tiles use the four starter animals so every demo looks familiar.
function tileTypeAt(r, c, type) {
  if (r === PR && c === PC) return type;
  return (r * 2 + c * 3 + (r % 2)) % 4;
}

// Scale of one tile over the loop (0..1), or null for a tile that never moves.
function tileScale(tl, power, r, c) {
  const isPower = r === PR && c === PC;
  let clearAt = null;
  if (power === 'row' && r === PR) clearAt = 0.3 + 0.05 * Math.abs(c - PC);
  if (power === 'blast' && Math.abs(r - PR) <= 1 && Math.abs(c - PC) <= 1) clearAt = 0.3 + 0.06 * Math.max(Math.abs(r - PR), Math.abs(c - PC));
  if (isPower) clearAt = power === 'float' ? 0.45 : 0.3;
  if (clearAt == null) return null;
  if (isPower) {
    // Pulses twice (the player matches it), then goes off.
    return tl.interpolate({
      inputRange: [0, 0.08, 0.16, 0.24, clearAt, clearAt + 0.08, 0.86, 0.95, 1],
      outputRange: [1, 1.2, 1, 1.2, 1, 0, 0, 1, 1],
      extrapolate: 'clamp',
    });
  }
  return tl.interpolate({
    inputRange: [0, clearAt, clearAt + 0.1, 0.86, 0.95, 1],
    outputRange: [1, 1, 0, 0, 1, 1],
    extrapolate: 'clamp',
  });
}

// Water level (fraction of the board height) over the loop.
function waterLevel(power) {
  if (power === 'freeze') {
    return { inputRange: [0, 0.3, 0.84, 0.97, 1], outputRange: [0.12, 0.45, 0.45, 0.58, 0.58] };
  }
  if (power === 'float') {
    return { inputRange: [0, 0.45, 0.55, 0.74, 1], outputRange: [0.12, 0.88, 0.88, 0.3, 0.3] };
  }
  return null;
}

function PowerDemo({ styles, type, power, width, active, reduceMotion }) {
  const tl = useRef(new Animated.Value(0)).current;
  const tile = Math.floor(width / COLS);
  const boardW = tile * COLS;
  const boardH = tile * ROWS;

  useEffect(() => {
    if (!active || reduceMotion) {
      tl.setValue(reduceMotion ? STILL_FRAME[power] : 0);
      return undefined;
    }
    tl.setValue(0);
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(tl, { toValue: 1, duration: LOOP_MS, easing: Easing.linear, useNativeDriver: true }),
      Animated.delay(PAUSE_MS),
    ]));
    loop.start();
    return () => loop.stop();
  }, [active, reduceMotion, power, tl]);

  const water = waterLevel(power);
  const fade = { inputRange: [0, 0.05, 0.95, 1], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' };

  return (
    <View style={[styles.board, { width: boardW, height: boardH }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {Array.from({ length: ROWS * COLS }, (_, i) => {
        const r = Math.floor(i / COLS);
        const c = i % COLS;
        const tt = tileTypeAt(r, c, type);
        const scale = tileScale(tl, power, r, c);
        const isPower = r === PR && c === PC;
        return (
          <Animated.View
            key={i}
            style={[
              styles.tile,
              { left: c * tile, top: r * tile, width: tile - 4, height: tile - 4, backgroundColor: colorForType(tt) },
              scale && { transform: [{ scale }] },
            ]}
          >
            <Image source={iconForType(tt)} style={{ width: tile * 0.7, height: tile * 0.7 }} resizeMode="contain" />
            {isPower && (
              <View style={styles.tileBadge}>
                <Text style={styles.tileBadgeText} allowFontScaling={false}>{SPECIAL_BADGE[power]}</Text>
              </View>
            )}
          </Animated.View>
        );
      })}

      {power === 'row' && (
        <Animated.View
          pointerEvents="none"
          style={[styles.rowFlash, {
            top: PR * tile + tile * 0.3,
            height: tile * 0.4,
            width: boardW,
            opacity: tl.interpolate({ inputRange: [0, 0.28, 0.32, 0.55, 1], outputRange: [0, 0, 1, 0, 0], extrapolate: 'clamp' }),
            transform: [{ scaleX: tl.interpolate({ inputRange: [0, 0.28, 0.45, 1], outputRange: [0.1, 0.1, 1, 1], extrapolate: 'clamp' }) }],
          }]}
        />
      )}

      {power === 'blast' && (
        <Animated.View
          pointerEvents="none"
          style={[styles.ring, {
            width: tile,
            height: tile,
            borderRadius: tile / 2,
            left: PC * tile,
            top: PR * tile,
            opacity: tl.interpolate({ inputRange: [0, 0.28, 0.31, 0.55, 1], outputRange: [0, 0, 1, 0, 0], extrapolate: 'clamp' }),
            transform: [{ scale: tl.interpolate({ inputRange: [0, 0.28, 0.55, 1], outputRange: [0.3, 0.3, 3.4, 3.4], extrapolate: 'clamp' }) }],
          }]}
        />
      )}

      {water && (
        <Animated.View
          pointerEvents="none"
          style={[styles.water, {
            height: boardH,
            opacity: tl.interpolate(fade),
            transform: [{ translateY: tl.interpolate({ ...water, outputRange: water.outputRange.map(l => boardH * (1 - l)), extrapolate: 'clamp' }) }],
          }]}
        >
          <View style={styles.waterTop} />
        </Animated.View>
      )}

      {power === 'freeze' && (
        <Animated.View
          pointerEvents="none"
          style={[styles.ice, { opacity: tl.interpolate({ inputRange: [0, 0.33, 0.42, 0.82, 0.9, 1], outputRange: [0, 0, 1, 1, 0, 0], extrapolate: 'clamp' }) }]}
        >
          <Animated.Text
            allowFontScaling={false}
            style={[styles.iceIcon, { fontSize: tile * 1.2, transform: [{ scale: tl.interpolate({ inputRange: [0, 0.33, 0.45, 1], outputRange: [0.4, 0.4, 1, 1], extrapolate: 'clamp' }) }] }]}
          >
            {SPECIAL_BADGE.freeze}
          </Animated.Text>
        </Animated.View>
      )}

      {power === 'float' && (
        <Animated.Text
          allowFontScaling={false}
          style={[styles.bubble, {
            fontSize: tile * 1.1,
            left: PC * tile - tile * 0.1,
            top: PR * tile - tile * 0.2,
            opacity: tl.interpolate({ inputRange: [0, 0.44, 0.48, 0.62, 0.7, 1], outputRange: [0, 0, 1, 1, 0, 0], extrapolate: 'clamp' }),
            transform: [
              { translateY: tl.interpolate({ inputRange: [0, 0.45, 0.7, 1], outputRange: [0, 0, -tile * 1.6, -tile * 1.6], extrapolate: 'clamp' }) },
              { scale: tl.interpolate({ inputRange: [0, 0.45, 0.7, 1], outputRange: [0.5, 0.5, 1.5, 1.5], extrapolate: 'clamp' }) },
            ],
          }]}
        >
          {SPECIAL_BADGE.float}
        </Animated.Text>
      )}
    </View>
  );
}

function AnimalPage({ styles, page, rescued, research, width, active, near, reduceMotion }) {
  const { type, power, shared } = page;
  const locked = !shared && type >= rescued;
  const demoW = Math.min(width - 64, 300);
  const extra = researched(power, research);
  const who = shared ? t('powers.others') : t('animal.name', { type });
  return (
    <View
      style={[styles.page, { width }]}
      accessible
      accessibilityLabel={[
        who,
        t(`powers.${power}.name`),
        t(`powers.${power}.desc`, paramsFor(power, research)),
        extra ?? '',
        shared ? '' : locked ? (rescueLevelFor(type) == null ? t('zoo.detailMission') : t('zoo.detailLocked', { n: rescueLevelFor(type) })) : t('powers.ready'),
      ].join('. ')}
    >
      <View style={[styles.card, { borderColor: shared ? '#8E7CC3' : colorForType(type) }]}>
        <View style={styles.hero}>
          {shared ? (
            <Text style={styles.blastIcon} allowFontScaling={false}>{SPECIAL_BADGE.blast}</Text>
          ) : (
            <View style={locked && styles.dim}>
              <Portrait styles={styles} type={type} size={96} />
              <View style={styles.badge}>
                <Text style={styles.badgeText} allowFontScaling={false}>{SPECIAL_BADGE[power]}</Text>
              </View>
            </View>
          )}
          <View style={styles.body}>
            <Text style={styles.name} maxFontSizeMultiplier={1.2}>{who}</Text>
            <Text style={styles.power} maxFontSizeMultiplier={1.2}>{t(`powers.${power}.name`)}</Text>
          </View>
        </View>

        <Text style={styles.desc} maxFontSizeMultiplier={1.3}>{t(`powers.${power}.desc`, paramsFor(power, research))}</Text>
        {extra && <Text style={styles.unlocked} maxFontSizeMultiplier={1.2}>📚 {extra}</Text>}

        <View style={styles.demoWrap}>
          {near
            ? <PowerDemo styles={styles} type={type} power={power} width={demoW} active={active} reduceMotion={reduceMotion} />
            : <View style={{ width: demoW, height: Math.floor(demoW / COLS) * ROWS }} />}
        </View>

        {shared ? (
          // Everyone who shares the blast; not-yet-rescued ones dimmed.
          <View style={styles.grid}>
            {BLAST.map(b => (
              <View key={b} style={b >= rescued && styles.dim}>
                <Portrait styles={styles} type={b} size={36} />
              </View>
            ))}
          </View>
        ) : locked
          ? <Text style={styles.locked} maxFontSizeMultiplier={1.2}>🔒 {rescueLevelFor(type) == null ? t('zoo.detailMission') : t('zoo.detailLocked', { n: rescueLevelFor(type) })}</Text>
          : <Text style={styles.unlocked} maxFontSizeMultiplier={1.2}>✓ {t('powers.ready')}</Text>}
      </View>
    </View>
  );
}

export default function PowersModal({ visible, onClose, rescued, research }) {
  const styles = useMemo(createStyles, [visible]);
  // Padded from the provider's insets rather than a SafeAreaView: inside a
  // sliding Modal, SafeAreaView measures mid-animation, reads 0 and the header
  // ends up under the notch / Dynamic Island (same fix as GameScreen).
  const insets = useSafeAreaInsets();
  const { width: windowW } = useWindowDimensions();
  const pageW = windowW - insets.left - insets.right;
  const reduceMotion = useReduceMotion();
  const pager = useRef(null);
  const [index, setIndex] = useState(0);

  // Every opening starts on the first page.
  useEffect(() => {
    if (visible) setIndex(0);
  }, [visible]);

  const goTo = (i) => {
    const next = Math.max(0, Math.min(PAGES.length - 1, i));
    pager.current?.scrollTo({ x: next * pageW, animated: !reduceMotion });
    setIndex(next);
  };

  const onScroll = (e) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / pageW);
    if (i !== index && i >= 0 && i < PAGES.length) setIndex(i);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.safe, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
        <Awning />
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title} maxFontSizeMultiplier={1.2}>⚡ {t('powers.title')}</Text>
          <TouchableOpacity style={styles.close} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('zoo.detailClose')}>
            <Text style={styles.closeText} allowFontScaling={false}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 24 + insets.bottom }]}>
          <View style={styles.howBox}>
            <Text style={styles.howText} maxFontSizeMultiplier={1.3}>1️⃣ {t('powers.step1')}</Text>
            <Text style={styles.howText} maxFontSizeMultiplier={1.3}>2️⃣ {t('powers.step2')}</Text>
          </View>

          <ScrollView
            ref={pager}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={onScroll}
            scrollEventThrottle={32}
            style={{ width: pageW }}
          >
            {PAGES.map((page, i) => (
              <AnimalPage
                key={page.key}
                styles={styles}
                page={page}
                rescued={rescued}
                research={research}
                width={pageW}
                active={visible && i === index}
                near={Math.abs(i - index) <= 1}
                reduceMotion={reduceMotion}
              />
            ))}
          </ScrollView>

          <View style={styles.nav}>
            <TouchableOpacity
              style={[styles.arrow, index === 0 && styles.arrowOff]}
              disabled={index === 0}
              onPress={() => goTo(index - 1)}
              accessibilityRole="button"
              accessibilityLabel={t('powers.prev')}
            >
              <Text style={styles.arrowText} allowFontScaling={false}>‹</Text>
            </TouchableOpacity>
            <View style={styles.dots} accessible accessibilityLabel={t('powers.page', { n: index + 1, total: PAGES.length })}>
              {PAGES.map((page, i) => (
                <View key={page.key} style={[styles.dot, i === index && styles.dotOn, i === index && { backgroundColor: page.shared ? '#FFB020' : colorForType(page.type) }]} />
              ))}
            </View>
            <TouchableOpacity
              style={[styles.arrow, index === PAGES.length - 1 && styles.arrowOff]}
              disabled={index === PAGES.length - 1}
              onPress={() => goTo(index + 1)}
              accessibilityRole="button"
              accessibilityLabel={t('powers.next')}
            >
              <Text style={styles.arrowText} allowFontScaling={false}>›</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.counter} maxFontSizeMultiplier={1.2}>{t('powers.page', { n: index + 1, total: PAGES.length })}</Text>

          <Text style={styles.note} maxFontSizeMultiplier={1.3}>🌊 {t('powers.underwater')}</Text>
        </ScrollView>
      </View>
    </Modal>
  );
}

// Built per mount so it picks up the active language's font (see fonts.js).
function createStyles() {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: '#F1DCB6' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 },
    title: { flex: 1, fontFamily: DISPLAY_FONT, fontSize: 26, lineHeight: lineHeightFor(26), color: '#3C2D28', letterSpacing: 1 },
    close: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#A8392A', alignItems: 'center', justifyContent: 'center' },
    closeText: { fontSize: 20, fontWeight: '900', color: '#FFFFFF' },
    content: { gap: 12 },
    howBox: { backgroundColor: '#FFF8EC', borderWidth: 2, borderColor: '#6B3E26', borderRadius: 16, padding: 14, gap: 6, marginHorizontal: 16 },
    howText: { fontSize: 15, fontWeight: '700', color: '#3C2D28' },
    page: { paddingHorizontal: 16 },
    card: { backgroundColor: '#FFF8EC', borderRadius: 22, borderWidth: 3, padding: 16, gap: 12, alignItems: 'stretch' },
    hero: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    portrait: { alignItems: 'center', justifyContent: 'center' },
    badge: { position: 'absolute', right: -6, bottom: -6, width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    badgeText: { fontSize: 20 },
    body: { flex: 1, gap: 2 },
    name: { fontSize: 14, fontWeight: '800', color: '#6B564C', textTransform: 'uppercase', letterSpacing: 1 },
    power: { fontFamily: DISPLAY_FONT, fontSize: 26, lineHeight: lineHeightFor(26), color: '#3C2D28' },
    desc: { fontSize: 15, color: '#6B564C', textAlign: 'center' },
    demoWrap: { alignItems: 'center' },
    board: { backgroundColor: 'rgba(107,62,38,0.28)', borderRadius: 14, overflow: 'hidden' },
    tile: { position: 'absolute', margin: 2, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    tileBadge: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
    tileBadgeText: { fontSize: 12 },
    rowFlash: { position: 'absolute', left: 0, borderRadius: 8, backgroundColor: '#FFE066' },
    ring: { position: 'absolute', borderWidth: 4, borderColor: '#FFB020', backgroundColor: 'rgba(255,176,32,0.25)' },
    water: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: 'rgba(30,144,255,0.55)' },
    waterTop: { height: 4, backgroundColor: 'rgba(200,235,255,0.9)' },
    ice: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(190,235,255,0.35)', borderWidth: 3, borderColor: '#BFEFFF', borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    iceIcon: { textAlign: 'center' },
    bubble: { position: 'absolute' },
    locked: { fontSize: 13, fontWeight: '700', color: '#A8392A', textAlign: 'center' },
    unlocked: { fontSize: 13, fontWeight: '700', color: '#3F6B22', textAlign: 'center' },
    dim: { opacity: 0.4 },
    blastIcon: { fontSize: 64, width: 96, textAlign: 'center' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
    nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, gap: 8 },
    arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6B3E26', alignItems: 'center', justifyContent: 'center' },
    arrowOff: { opacity: 0.3 },
    arrowText: { fontSize: 30, lineHeight: 34, fontWeight: '900', color: '#FFFFFF' },
    dots: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5 },
    dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: 'rgba(107,62,38,0.3)' },
    dotOn: { width: 24 },
    counter: { fontSize: 13, fontWeight: '700', color: '#6B564C', textAlign: 'center', marginTop: -6 },
    note: { fontSize: 13, fontWeight: '700', color: '#1F6F69', textAlign: 'center', marginHorizontal: 16 },
  });
}
