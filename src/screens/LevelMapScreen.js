import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Image, FlatList, TouchableOpacity, StyleSheet, Animated, Easing, useWindowDimensions, Modal } from 'react-native';
import { BOOSTER_ART } from '../boosterArt';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../hooks/useTheme';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { ANIMALS, BAKERS, STARTING_ANIMALS, rescueLevelFor } from '../animals';
import { isHardLevel } from '../constants';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

// Mirrors LEVELS_RHYTHM_FROM in constants.js (not exported there).
const HARD_FROM = 16;
const ROW_H = 112;
const NODE = 66;
const AHEAD = 12; // locked levels shown past the current one

// level -> roster index of the animal rescued by clearing it.
const RESCUE_AT = (() => {
  const m = {};
  for (let i = STARTING_ANIMALS; i < BAKERS; i++) m[rescueLevelFor(i)] = i;
  return m;
})();

// Wild habitats: every 10 levels the scenery changes. Each habitat is one tall
// background image (assets/map/<name>.webp) sliced across its 10 rows. Habitats
// without art yet fall back to a plain tint; drop a file in and register it
// here to add it.
const LEVELS_PER_BIOME = 10;
const FADE_STEPS = 12; // bands used to blend one habitat into the next
const FOOTER_PAD = 180; // room under the last level for the Play + Shop buttons
const TEASER_H = 130;
const BIOMES = [
  { name: 'meadow', tint: 'rgba(120, 175, 60, 0.25)', image: require('../../assets/map/meadow.webp'), edge: '#B2BE56' },  // meadow
  { name: 'arctic', tint: 'rgba(130, 200, 240, 0.22)', image: require('../../assets/map/arctic.webp'), edge: '#D9EDF2' },  // arctic
  { name: 'savanna', tint: 'rgba(230, 170, 60, 0.20)', image: require('../../assets/map/savanna.webp'), edge: '#EAB361' },  // savanna
  { name: 'jungle', tint: 'rgba(0, 150, 100, 0.24)', image: require('../../assets/map/jungle.webp'), edge: '#376548' },  // jungle
  { name: 'forest', tint: 'rgba(46, 125, 50, 0.22)' },    // forest
  { name: 'shore', tint: 'rgba(40, 140, 200, 0.22)' },   // shore
];
// Exported so App can warm the image cache at launch (no pop-in on entering the map).
export const MAP_IMAGES = BIOMES.map(b => b.image).filter(Boolean);

// Habitats without their own art yet reuse the first habitat's, so the map never
// has bare patches.
const biomeOf = level => {
  const b = BIOMES[Math.floor((level - 1) / LEVELS_PER_BIOME) % BIOMES.length];
  return b.image ? b : { ...b, image: BIOMES[0].image, edge: BIOMES[0].edge };
};

// Cheap deterministic pseudo-random in [0,1) per (level, salt).
function rnd(level, salt) {
  const v = Math.sin(level * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

// One picture per habitat, drawn once in a layer behind the list and moved in
// step with the scroll (native-driven), instead of slicing the picture across
// every row. Far fewer big images to decode, so it appears at once and scrolls
// smoothly.
function MapBackground({ blocks, head, contentH, width, scrollY, onReady }) {
  const items = [];
  for (let b = 0; b < blocks; b++) {
    const firstLevel = b * LEVELS_PER_BIOME + 1;
    const biome = biomeOf(firstLevel);
    const top = head + b * LEVELS_PER_BIOME * ROW_H;
    items.push(
      <Image
        key={'img' + b}
        source={biome.image}
        resizeMode="stretch"
        accessible={false}
        onLoadEnd={b === 0 ? onReady : undefined}
        style={{ position: 'absolute', left: 0, top, width, height: ROW_H * LEVELS_PER_BIOME }}
      />
    );
    // Blend from the previous habitat's edge colour into this one.
    if (b > 0) {
      const prev = biomeOf(firstLevel - 1);
      for (let i = 0; i < FADE_STEPS; i++) {
        items.push(
          <View
            key={`f${b}_${i}`}
            style={{
              position: 'absolute', left: 0, right: 0,
              top: top + (i * ROW_H * 0.9) / FADE_STEPS,
              height: (ROW_H * 0.9) / FADE_STEPS + 1,
              backgroundColor: prev.edge,
              opacity: 1 - i / FADE_STEPS,
            }}
          />
        );
      }
    }
  }
  const lastEdge = biomeOf((blocks - 1) * LEVELS_PER_BIOME + 1).edge;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: contentH,
        backgroundColor: lastEdge,
        transform: [{ translateY: Animated.multiply(scrollY, -1) }],
      }}
    >
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: head, backgroundColor: biomeOf(1).edge }} />
      {items}
    </Animated.View>
  );
}

// Space under the last level: the 'next world' teaser and room for the Play + Shop
// buttons. The artwork behind it comes from MapBackground.
const tailHeight = (count, bottomInset) => {
  const idx = count % LEVELS_PER_BIOME;
  const extra = idx === 0 ? 0 : LEVELS_PER_BIOME - idx;
  return extra * ROW_H + TEASER_H + FOOTER_PAD + bottomInset;
};

function MapTail({ count, width, bottomInset = 0 }) {
  const idx = count % LEVELS_PER_BIOME;
  const extra = idx === 0 ? 0 : LEVELS_PER_BIOME - idx;
  const nextBlock = Math.floor((count - 1) / LEVELS_PER_BIOME) + 1;
  const next = BIOMES[nextBlock % BIOMES.length];
  const nextWorld = next.name;
  // A world with no artwork yet isn't named - just promise more.
  const comingSoon = !next.image;
  const firstLevel = nextBlock * LEVELS_PER_BIOME + 1;
  return (
    <View style={{ height: tailHeight(count, bottomInset) }}>
      <View style={{ height: extra * ROW_H }} />
      <View style={{ height: TEASER_H, alignItems: 'center', justifyContent: 'center' }}>
        {comingSoon ? (
          <View style={tail.sign} accessible accessibilityLabel={t('map.comingSoon')}>
            <Text style={tail.name} allowFontScaling={false}>{t('map.comingSoon')}</Text>
          </View>
        ) : (
          <View style={tail.sign} accessible accessibilityLabel={`${t('map.nextWorld')}: ${t('map.world.' + nextWorld)}. ${t('map.reachLevel', { n: firstLevel })}`}>
            <Text style={tail.kicker} allowFontScaling={false}>{t('map.nextWorld')}</Text>
            <Text style={tail.name} allowFontScaling={false}>{t('map.world.' + nextWorld)}</Text>
            <Text style={tail.sub} allowFontScaling={false}>{t('map.reachLevel', { n: firstLevel })}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const tail = StyleSheet.create({
  sign: { alignItems: 'center', paddingHorizontal: 28, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(40, 30, 60, 0.82)', borderWidth: 3, borderColor: '#FFD60A', borderStyle: 'dashed' },
  kicker: { fontFamily: DISPLAY_FONT, fontSize: 13, lineHeight: lineHeightFor(13), color: '#FFD60A', letterSpacing: 4 },
  name: { fontFamily: DISPLAY_FONT, fontSize: 28, lineHeight: lineHeightFor(28), color: '#FFFFFF', letterSpacing: 4 },
  sub: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: 'rgba(255,255,255,0.8)', letterSpacing: 1 },
});

// Small animals peek out beside the trail (the habitat art itself carries the
// scenery).
function Scenery({ level, x, width }) {
  if (level % 3 !== 0) return null;
  const leftSide = x > width / 2;
  const span = width * 0.26;
  const base = leftSide ? 8 : width - span - 8;
  const animal = ANIMALS[Math.floor(rnd(level, 3) * ANIMALS.length)];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        source={animal.icon}
        style={{ position: 'absolute', width: 36, height: 36, left: base + rnd(level, 10) * (span - 36), top: 34 + rnd(level, 11) * 34 }}
        accessible={false}
      />
    </View>
  );
}

function nodeX(level, width) {
  const amp = Math.min(96, (width - NODE - 48) / 2);
  return width / 2 + amp * Math.sin(level * 0.95);
}

// A thin rounded bar from (x1,y1) to (x2,y2), drawn as a rotated View.
function Segment({ x1, y1, x2, y2, color, thickness = 8 }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const angle = Math.atan2(x2 - x1, y2 - y1); // 0 = straight down
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: (x1 + x2) / 2 - thickness / 2,
        top: (y1 + y2) / 2 - len / 2,
        width: thickness,
        height: len,
        borderRadius: thickness / 2,
        backgroundColor: color,
        transform: [{ rotate: `${-angle}rad` }],
      }}
    />
  );
}

const MapRow = React.memo(function MapRow({ level, current, stars, width, shake, onPress, styles, theme, pulse, reduceMotion }) {
  const x = nodeX(level, width);
  const xPrev = level > 1 ? (nodeX(level - 1, width) + x) / 2 : null;
  const xNext = (nodeX(level + 1, width) + x) / 2;
  const cleared = level < current;
  const isCurrent = level === current;
  const hard = isHardLevel(level, HARD_FROM);
  const animalIdx = RESCUE_AT[level];
  const pathColor = level < current ? theme.green : theme.overlayMedium;
  const topColor = level <= current ? theme.green : theme.overlayMedium;

  const shakeAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!shake || reduceMotion) return;
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 1, duration: 70, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -1, duration: 70, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0.6, duration: 70, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 70, useNativeDriver: true }),
    ]).start();
  }, [shake]);

  const base = cleared ? (hard ? styles.nodeHardDone : styles.nodeDone)
    : isCurrent ? styles.nodeCurrent
    : hard ? styles.nodeHardLocked : styles.nodeLocked;

  let label = isCurrent
    ? t('map.a11yCurrent', { n: level })
    : cleared
      ? t('map.a11yCleared', { n: level, stars: stars || 0 })
      : t('map.a11yLocked', { n: level });
  if (hard) label += ' ' + t('map.hardTag');

  const size = isCurrent ? NODE + 8 : NODE;

  return (
    <View style={{ height: ROW_H, width }}>
      <Scenery level={level} x={x} width={width} />
      {xPrev != null && <Segment x1={xPrev} y1={0} x2={x} y2={ROW_H / 2} color={topColor} />}
      <Segment x1={x} y1={ROW_H / 2} x2={xNext} y2={ROW_H} color={pathColor} />
      <Animated.View
        style={{
          position: 'absolute',
          left: x - size / 2,
          top: ROW_H / 2 - size / 2 - 6,
          width: size,
          alignItems: 'center',
          transform: [{ translateX: shakeAnim.interpolate({ inputRange: [-1, 1], outputRange: [-7, 7] }) }],
        }}
      >
        {isCurrent && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.halo,
              { width: size + 22, height: size + 22, borderRadius: (size + 22) / 2, top: -11 },
              !reduceMotion && {
                opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.85] }),
                transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) }],
              },
            ]}
          />
        )}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => onPress(level)}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: !cleared && !isCurrent }}
          accessibilityHint={isCurrent || cleared ? t('map.a11yPlayHint') : t('map.a11yLockedHint')}
          style={[styles.node, base, { width: size, height: size, borderRadius: size / 2 }]}
        >
          {animalIdx != null ? (
            <Image
              source={ANIMALS[animalIdx].icon}
              style={[styles.portrait, { width: size - 14, height: size - 14 }, level > current && styles.portraitLocked]}
              accessible={false}
            />
          ) : (
            <Text style={[styles.nodeText, level > current && styles.nodeTextLocked, isCurrent && styles.nodeTextCurrent]} allowFontScaling={false}>
              {level > current ? '🔒' : level}
            </Text>
          )}
          {animalIdx != null && level <= current && (
            <View style={styles.numBadge}>
              <Text style={styles.numBadgeText} allowFontScaling={false}>{level}</Text>
            </View>
          )}
          {hard && (
            <View style={styles.hardBadge}>
              <Text style={styles.hardBadgeText} allowFontScaling={false}>{t('map.hardTag')}</Text>
            </View>
          )}
        </TouchableOpacity>
        <Text style={styles.stars} allowFontScaling={false}>
          {cleared ? [0, 1, 2].map(i => (i < (stars || 0) ? '★' : '☆')).join('') : ' '}
        </Text>
      </Animated.View>
    </View>
  );
});

// Scrolling, winding level map. `progress.level` is the level the player is on;
// everything below it is cleared. onPlayCurrent starts the current level;
// onPlayLevel(n) (optional) replays a cleared one.
export default function LevelMapScreen({ progress, stars = {}, onBack, onPlayCurrent, onPlayLevel, buckets = 0, shuffles = 0, onOpenShop }) {
  const [itemsOpen, setItemsOpen] = useState(false);
  // Fade the whole map in rather than letting rows and pictures pop in.
  const enter = useRef(new Animated.Value(0)).current;
  // Wait for the first habitat picture to finish loading (or 900 ms at most), then fade in.
  const [bgReady, setBgReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setBgReady(true), 900);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!bgReady) return;
    Animated.timing(enter, { toValue: 1, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [bgReady, enter]);
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const reduceMotion = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The map runs edge to edge: the list scrolls under the header and the home
  // indicator, so no black bars. HEAD is the space above level 1.
  const HEAD = insets.top + 88;
  const current = Math.max(1, progress?.level || 1);
  const count = current + AHEAD;
  const listRef = useRef(null);
  const [shake, setShake] = useState({ level: 0, n: 0 });
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion]);

  const data = useMemo(() => Array.from({ length: count }, (_, i) => i + 1), [count]);
  const offsetFor = useCallback(l => Math.max(0, HEAD + (l - 1) * ROW_H - height * 0.35), [height, HEAD]);
  const initialOffset = offsetFor(current);
  const scrollY = useRef(null);
  if (!scrollY.current) scrollY.current = new Animated.Value(initialOffset);

  const handlePress = useCallback(l => {
    if (l === current) onPlayCurrent?.();
    else if (l < current && onPlayLevel) onPlayLevel(l);
    else setShake(s => ({ level: l, n: s.n + 1 }));
  }, [current, onPlayCurrent, onPlayLevel]);

  const renderItem = useCallback(({ item }) => (
    <MapRow
      level={item}
      current={current}
      stars={stars[item]}
      width={width}
      shake={shake.level === item ? shake.n : 0}
      onPress={handlePress}
      styles={styles}
      theme={theme}
      pulse={pulse}
      reduceMotion={reduceMotion}
    />
  ), [current, stars, width, shake, handlePress, styles, theme, pulse, reduceMotion]);


  return (
    <Animated.View style={[styles.root, { opacity: enter }]}>
      <MapBackground blocks={Math.ceil(count / LEVELS_PER_BIOME)} head={HEAD} contentH={HEAD + count * ROW_H + tailHeight(count, insets.bottom)} width={width} scrollY={scrollY.current} onReady={() => setBgReady(true)} />
      <View style={[styles.header, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <View style={styles.headerSideLeft}>
          <TouchableOpacity
            style={styles.invChip}
            onPress={() => setItemsOpen(true)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t('inv.a11y', { buckets, shuffles })}
          >
            <Text style={styles.invHead} allowFontScaling={false}>{t('inv.title')}</Text>
            <Image source={BOOSTER_ART.moves} style={styles.invArtSmall} />
            <Text style={styles.invText} allowFontScaling={false}>{buckets}</Text>
            <Image source={BOOSTER_ART.shuffle} style={styles.invArtSmall} />
            <Text style={styles.invText} allowFontScaling={false}>{shuffles}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.signWrap} accessible accessibilityRole="header" accessibilityLabel={t('map.title')}>
          <View style={styles.rope} /><View style={[styles.rope, styles.ropeRight]} />
          <View style={styles.sign}>
            <View style={styles.signGrain} />
            <View style={[styles.nail, { left: 7 }]} /><View style={[styles.nail, { right: 7 }]} />
            <Text style={styles.signStar} allowFontScaling={false}>★</Text>
            <Text style={styles.title} maxFontSizeMultiplier={1.2} importantForAccessibility="no">{t('map.title')}</Text>
            <Text style={styles.signStar} allowFontScaling={false}>★</Text>
          </View>
        </View>
        <View style={styles.headerSideRight}>
          <TouchableOpacity
            onPress={onBack}
            style={styles.backBtn}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('map.back')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.backText} allowFontScaling={false}>‹</Text>
          </TouchableOpacity>
        </View>
      </View>
      <Modal visible={itemsOpen} transparent animationType="fade" onRequestClose={() => setItemsOpen(false)}>
        <View style={[styles.invBackdrop, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.invSheet}>
            <Text style={styles.invTitle} accessibilityRole="header">{t('inv.title')}</Text>
            {[
              { art: BOOSTER_ART.moves, name: 'inv.buckets', desc: 'inv.bucketsDesc', n: buckets },
              { art: BOOSTER_ART.shuffle, name: 'inv.shuffles', desc: 'inv.shufflesDesc', n: shuffles },
              { icon: '✨', name: 'inv.special', desc: 'inv.specialDesc' },
            ].map(it => (
              <View key={it.name} style={styles.invRow}>
                {it.art
                  ? <Image source={it.art} style={styles.invArt} />
                  : <Text style={styles.invIcon} allowFontScaling={false}>{it.icon}</Text>}
                <View style={{ flex: 1 }}>
                  <Text style={styles.invName} maxFontSizeMultiplier={1.2}>{t(it.name)}{it.n != null ? `  ×${it.n}` : ''}</Text>
                  <Text style={styles.invDesc} maxFontSizeMultiplier={1.2}>{t(it.desc)}</Text>
                </View>
              </View>
            ))}
            {onOpenShop && (
              <TouchableOpacity style={styles.invShop} onPress={() => { setItemsOpen(false); onOpenShop(); }} accessibilityRole="button">
                <Text style={styles.invShopText}>{t('inv.getMore')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setItemsOpen(false)} accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 16, right: 16 }}>
              <Text style={styles.invClose}>{t('modes.close')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Animated.FlatList
        ref={listRef}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY.current } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        data={data}
        keyExtractor={l => String(l)}
        renderItem={renderItem}
        getItemLayout={(_, index) => ({ length: ROW_H, offset: HEAD + ROW_H * index, index })}
        contentOffset={{ x: 0, y: initialOffset }}
        initialNumToRender={Math.ceil(height / ROW_H) + 2}
        windowSize={7}
        maxToRenderPerBatch={8}
        removeClippedSubviews
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={<View style={{ height: HEAD }} />}
        ListFooterComponent={<MapTail count={count} width={width} bottomInset={insets.bottom} />}
      />
      <View style={[styles.footer, { paddingBottom: 24 + insets.bottom }]} pointerEvents="box-none">
        <TouchableOpacity
          style={styles.playBtn}
          activeOpacity={0.8}
          onPress={onPlayCurrent}
          accessibilityRole="button"
          accessibilityLabel={t('map.playA11y', { n: current })}
        >
          <Text style={styles.playText} allowFontScaling={false}>{t('map.play', { n: current })}</Text>
        </TouchableOpacity>
        {onOpenShop && (
          <TouchableOpacity
            style={styles.shopBtn}
            activeOpacity={0.8}
            onPress={onOpenShop}
            accessibilityRole="button"
            accessibilityLabel={t('home.shopA11y')}
          >
            <Text style={styles.shopText} allowFontScaling={false}>🛒 {t('shop.open')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </Animated.View>
  );
}

function createStyles(theme) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.background },
    header: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, elevation: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 6 },
    backBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5383B', borderWidth: 3, borderColor: '#FFFFFF', borderBottomWidth: 5, borderBottomColor: '#9B1C1F' },
    backText: { fontFamily: DISPLAY_FONT, fontSize: 30, lineHeight: 34, color: '#FFFFFF' },
    headerSideLeft: { width: 88, alignItems: 'flex-start' },
    headerSideRight: { width: 60, alignItems: 'center' },
    invHead: { fontFamily: DISPLAY_FONT, fontSize: 10, lineHeight: lineHeightFor(10), color: '#FFD60A', letterSpacing: 2 },
    invChipFloat: { position: 'absolute', left: 10, elevation: 6, backgroundColor: 'rgba(30, 20, 50, 0.7)', zIndex: 5 },
    invChip: { flexDirection: 'column', alignItems: 'flex-start', gap: 1, backgroundColor: 'rgba(30, 20, 50, 0.78)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)' },
    invText: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: '#FFFFFF' },
    invArtSmall: { width: 22, height: 22 },
    invArt: { width: 36, height: 36 },
    invBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: 24 },
    invSheet: { backgroundColor: theme.background, borderRadius: 24, padding: 18, gap: 12 },
    invTitle: { fontFamily: DISPLAY_FONT, color: theme.textPrimary, fontSize: 24, lineHeight: lineHeightFor(24), textAlign: 'center', letterSpacing: 3 },
    invRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.25)' },
    invIcon: { fontSize: 30, width: 36, textAlign: 'center' },
    invName: { fontFamily: DISPLAY_FONT, color: '#FFFFFF', fontSize: 18, lineHeight: lineHeightFor(18), letterSpacing: 1 },
    invDesc: { fontFamily: DISPLAY_FONT, color: 'rgba(255,255,255,0.75)', fontSize: 13, lineHeight: lineHeightFor(13) },
    invShop: { alignSelf: 'center', backgroundColor: '#FF9F0A', borderRadius: 16, paddingHorizontal: 22, paddingVertical: 10, borderBottomWidth: 4, borderBottomColor: '#B86A00' },
    invShopText: { fontFamily: DISPLAY_FONT, color: '#3A2100', fontSize: 17, lineHeight: lineHeightFor(17), letterSpacing: 2 },
    invClose: { fontFamily: DISPLAY_FONT, color: theme.textSecondary, fontSize: 16, lineHeight: lineHeightFor(16), textAlign: 'center', letterSpacing: 2 },
    // Hanging wooden sign.
    signWrap: { alignItems: 'center', paddingTop: 10 },
    rope: { position: 'absolute', top: 0, left: 26, width: 4, height: 16, borderRadius: 2, backgroundColor: '#C9A66B' },
    ropeRight: { left: undefined, right: 26 },
    sign: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, backgroundColor: '#B07A3F', borderWidth: 3, borderColor: '#5A3A1A', borderBottomWidth: 6, overflow: 'hidden' },
    signGrain: { position: 'absolute', left: 0, right: 0, top: '38%', height: 2, backgroundColor: 'rgba(90, 58, 26, 0.35)' },
    nail: { position: 'absolute', top: 7, width: 6, height: 6, borderRadius: 3, backgroundColor: '#3E2810' },
    signStar: { fontSize: 14, color: '#FFD60A' },
    title: { fontFamily: DISPLAY_FONT, fontSize: 20, lineHeight: lineHeightFor(20), color: '#FFF3D6', letterSpacing: 2, textShadowColor: '#3E2810', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 },
    node: { alignItems: 'center', justifyContent: 'center', borderBottomWidth: 5 },
    nodeDone: { backgroundColor: theme.green, borderBottomColor: '#1E8E3E' },
    nodeHardDone: { backgroundColor: '#FF9F0A', borderBottomColor: '#B86E00' },
    nodeCurrent: { backgroundColor: theme.purple, borderBottomColor: '#7A1FA8', borderWidth: 3, borderColor: '#FFFFFF' },
    nodeLocked: { backgroundColor: theme.overlayMedium, borderBottomColor: theme.overlaySubtle },
    nodeHardLocked: { backgroundColor: theme.overlayMedium, borderBottomColor: theme.overlaySubtle, borderWidth: 2, borderColor: '#FF9F0A' },
    halo: { position: 'absolute', backgroundColor: theme.purple },
    nodeText: { fontFamily: DISPLAY_FONT, fontSize: 24, lineHeight: lineHeightFor(24), color: '#FFFFFF' },
    nodeTextCurrent: { fontSize: 28, lineHeight: lineHeightFor(28) },
    nodeTextLocked: { fontSize: 18, opacity: 0.7 },
    portrait: { resizeMode: 'contain' },
    portraitLocked: { opacity: 0.3 },
    numBadge: { position: 'absolute', left: -4, top: -4, minWidth: 24, height: 24, paddingHorizontal: 5, borderRadius: 12, backgroundColor: '#1E1E35', alignItems: 'center', justifyContent: 'center' },
    numBadgeText: { fontFamily: DISPLAY_FONT, fontSize: 13, lineHeight: lineHeightFor(13), color: '#FFFFFF' },
    hardBadge: { position: 'absolute', bottom: -9, paddingHorizontal: 7, paddingVertical: 1, borderRadius: 8, backgroundColor: '#E5383B' },
    hardBadgeText: { fontFamily: DISPLAY_FONT, fontSize: 10, lineHeight: lineHeightFor(10), color: '#FFFFFF', letterSpacing: 1 },
    stars: { fontSize: 14, color: '#FFB800', marginTop: 8, letterSpacing: -1 },
    jumpBtn: { position: 'absolute', alignSelf: 'center', top: 76, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, backgroundColor: theme.purple },
    jumpText: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: '#FFFFFF' },
    shopBtn: { marginTop: 8, minWidth: 160, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 22, borderRadius: 24, backgroundColor: '#FF9F0A', borderBottomWidth: 4, borderBottomColor: '#B86A00' },
    shopText: { fontFamily: DISPLAY_FONT, fontSize: 17, lineHeight: lineHeightFor(17), color: '#3A2100', letterSpacing: 2 },
    footer: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
    playBtn: { minWidth: 220, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 28, borderRadius: 30, backgroundColor: theme.green, borderBottomWidth: 5, borderBottomColor: '#1E8E3E' },
    playText: { fontFamily: DISPLAY_FONT, fontSize: 22, lineHeight: lineHeightFor(22), color: '#FFFFFF', letterSpacing: 2 },
  });
}
