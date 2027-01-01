import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, Image, StyleSheet, Animated, Easing, AccessibilityInfo, findNodeHandle } from 'react-native';
import { TouchableOpacity } from './Tap';
import { ANIMALS, colorForType } from '../animals';
import { faceFor } from '../faces';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const CONFETTI_COLORS = ['#FFD60A', '#FF9F0A', '#FF2D55', '#BF5AF2', '#64D2FF', '#30D158'];
const CONFETTI_COUNT = 18;
const RAYS = 12;

// One piece of confetti flying out from behind the portrait. Direction and
// distance are fixed at mount so re-renders don't re-roll them.
function Confetti({ index, styles }) {
  const progress = useRef(new Animated.Value(0)).current;
  const motion = useRef({
    angle: (index / CONFETTI_COUNT) * Math.PI * 2 + Math.random() * 0.3,
    dist: 110 + Math.random() * 70,
    size: 7 + Math.random() * 6,
    spin: `${Math.random() > 0.5 ? '' : '-'}${200 + Math.floor(Math.random() * 300)}deg`,
  }).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 1100,
      delay: 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.confetti,
        {
          width: motion.size,
          height: motion.size * 0.6,
          backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
          opacity: progress.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(motion.angle) * motion.dist] }) },
            // Extra drop at the end so it reads as falling, not stopping mid-air.
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(motion.angle) * motion.dist + 40] }) },
            { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', motion.spin] }) },
          ],
        },
      ]}
    />
  );
}

// Full-screen "new animal rescued" moment between a level clear and the next
// level. Waits for the player to tap Welcome, so the new animal never just
// flashes past.
export default function RescueCelebration({ type, rescued, onDone }) {
  const styles = useMemo(createStyles, []);
  const reduceMotion = useReduceMotion();
  const pop = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const cardIn = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const headingRef = useRef(null);
  const rays = useMemo(() => Array.from({ length: RAYS }, (_, i) => i), []);

  useEffect(() => {
    const node = findNodeHandle(headingRef.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
    if (reduceMotion) return;
    Animated.spring(cardIn, { toValue: 1, friction: 7, tension: 120, useNativeDriver: true }).start();
    Animated.sequence([
      Animated.delay(120),
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 110, useNativeDriver: true }),
    ]).start();
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const color = colorForType(type);

  return (
    <View style={styles.overlay}>
      <Animated.View
        style={[
          styles.card,
          { opacity: cardIn, transform: [{ scale: cardIn.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] },
        ]}
      >
        <Text ref={headingRef} accessibilityRole="header" style={styles.title} maxFontSizeMultiplier={1.3}>
          {t('celebrate.title')}
        </Text>

        <View style={styles.stage}>
          <Animated.View
            pointerEvents="none"
            style={[styles.rays, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]}
          >
            {rays.map(i => (
              <View key={i} style={[styles.ray, { transform: [{ rotate: `${(360 / RAYS) * i}deg` }] }]} />
            ))}
          </Animated.View>
          {!reduceMotion && Array.from({ length: CONFETTI_COUNT }, (_, i) => <Confetti key={i} index={i} styles={styles} />)}
          <Animated.View
            style={[
              styles.portrait,
              { backgroundColor: color, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] },
            ]}
          >
            <View style={styles.portraitShine} />
            <Image source={faceFor(type, 'happy')} style={styles.portraitIcon} resizeMode="contain" accessible={false} />
          </Animated.View>
        </View>

        <Text style={styles.name} maxFontSizeMultiplier={1.3}>{t('animal.name', { type })}</Text>
        <Text style={styles.joined} maxFontSizeMultiplier={1.3}>{t('celebrate.joined', { type })}</Text>
        <View style={styles.countPill}>
          <Text style={styles.countText} maxFontSizeMultiplier={1.3}>
            🐾 {t('celebrate.count', { n: rescued, total: ANIMALS.length })}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.button}
          onPress={onDone}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t('celebrate.button', { type })}
        >
          <Text style={styles.buttonText}>{t('celebrate.button', { type })}</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

// Fixed jungle-green card with gold trim (the zoo's colours) in both themes,
// so all text on it uses fixed light colours. Built per mount, not at module
// load, so it picks up the active language's font (see fonts.js).
function createStyles() {
  return StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    zIndex: 20,
  },
  card: {
    alignItems: 'center',
    gap: 10,
    minWidth: 290,
    maxWidth: '88%',
    backgroundColor: '#143A2B',
    borderRadius: 28,
    borderWidth: 2,
    borderColor: '#FFD60A',
    borderBottomWidth: 6,
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  title: {
    fontFamily: DISPLAY_FONT,
    fontSize: 24,
    lineHeight: lineHeightFor(24),
    color: '#FFD60A',
    letterSpacing: 2,
    textAlign: 'center',
  },
  stage: {
    width: 200,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rays: {
    position: 'absolute',
    width: 260,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ray: {
    position: 'absolute',
    width: 26,
    height: 260,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 214, 10, 0.13)',
  },
  confetti: {
    position: 'absolute',
    borderRadius: 2,
  },
  portrait: {
    width: 128,
    height: 128,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 4,
    borderColor: '#FFFFFF',
    borderBottomWidth: 7,
    borderBottomColor: 'rgba(0, 0, 0, 0.25)',
  },
  portraitShine: {
    position: 'absolute',
    top: 3,
    left: '12%',
    right: '12%',
    height: '42%',
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  portraitIcon: {
    width: 96,
    height: 96,
  },
  name: {
    fontFamily: DISPLAY_FONT,
    fontSize: 36,
    lineHeight: lineHeightFor(36),
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  joined: {
    fontFamily: DISPLAY_FONT,
    fontSize: 17,
    lineHeight: lineHeightFor(17),
    color: '#BFE5C9',
    textAlign: 'center',
  },
  countPill: {
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  countText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 15,
    lineHeight: lineHeightFor(15),
    color: '#FFD60A',
    letterSpacing: 1,
  },
  button: {
    marginTop: 6,
    backgroundColor: '#30D158',
    borderBottomWidth: 4,
    borderBottomColor: '#1E8E3E',
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 16,
    minWidth: 220,
    alignItems: 'center',
  },
  // Dark text on the bright green - white on #30D158 fails AA.
  buttonText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 22,
    lineHeight: lineHeightFor(22),
    color: '#0A2E14',
    letterSpacing: 3,
  },
});
}
