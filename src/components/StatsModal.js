import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, View, Text, Image, StyleSheet, ScrollView, Animated, Easing, Platform } from 'react-native';
import { TouchableOpacity } from './Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { usePopIn } from '../hooks/usePopIn';
import { iconForType } from '../animals';
import { Awning, COZY_THEME } from './Cozy';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const COUNT_UP_MS = 900;

// Mode tiles sit on their own saturated fills (white text on each clears WCAG
// AA), so they read the same in light and dark themes. Mascots reuse the board
// animals: tiger/flamingo/panda/peacock = types 0/2/1/3.
const MODES = [
  { key: 'levels', color: '#A8392A', lip: '#75261C', mascot: 0 },
  { key: 'zen', color: '#1F6F69', lip: '#134844', mascot: 1 },
  { key: 'rescue', color: '#8A5A1F', lip: '#5C3B12', mascot: 3 },
];

// Counts from 0 to `value` each time the modal opens.
function CountUp({ value, visible, delay, reduceMotion, style }) {
  const [shown, setShown] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    if (!visible || reduceMotion || value === 0) {
      setShown(value);
      return;
    }
    setShown(0);
    let frame;
    let start;
    const timer = setTimeout(() => {
      start = Date.now();
      const tick = () => {
        const t = Math.min(1, (Date.now() - start) / COUNT_UP_MS);
        setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [visible, value, reduceMotion]);

  return <Text accessible={false} style={style} maxFontSizeMultiplier={1.3}>{shown.toLocaleString()}</Text>;
}

// Horizontal bar that grows to `fraction` of its track. Width animates on the
// JS driver (native can't drive layout), which is fine for a one-shot.
function ModeTile({ mode, best, level, index, visible, reduceMotion, styles }) {
  const pop = usePopIn(visible, 250 + index * 90, reduceMotion);
  const title = t(`stats.mode.${mode.key}`);
  const a11y = level
    ? t('stats.tileLevelA11y', { mode: title, score: best.toLocaleString(), n: level })
    : t('stats.tileA11y', { mode: title, score: best.toLocaleString() });

  return (
    <Animated.View
      style={[styles.tile, { backgroundColor: mode.color, borderBottomColor: mode.lip }, pop]}
      accessible
      accessibilityLabel={a11y}
    >
      {/* Oversized faded mascot bleeding off the corner as a backdrop. */}
      <Image source={iconForType(mode.mascot)} style={styles.tileMascotBg} resizeMode="contain" accessible={false} />
      <View style={styles.tileShine} pointerEvents="none" />
      <View style={styles.tileHeader}>
        <Image source={iconForType(mode.mascot)} style={styles.tileMascot} resizeMode="contain" accessible={false} />
        <Text style={styles.tileTitle} maxFontSizeMultiplier={1.3}>{title}</Text>
      </View>
      <Text style={styles.tileLabel} maxFontSizeMultiplier={1.3}>{t('common.best')}</Text>
      <CountUp
        value={best}
        visible={visible}
        delay={350 + index * 90}
        reduceMotion={reduceMotion}
        style={styles.tileValue}
      />
      {level ? (
        <View style={styles.levelPill}>
          <Text style={styles.levelPillText} maxFontSizeMultiplier={1.3}>{t('stats.lv', { n: level })}</Text>
        </View>
      ) : (
        <View style={styles.levelPillSpacer} />
      )}
    </Animated.View>
  );
}

export default function StatsModal({
  visible, onClose,
  highScore, bestLevel,
  freeBestScore,
  zenBestScore,
  rescueBestScore, rescueBestLevel,
}) {
  const styles = useMemo(() => createStyles(COZY_THEME), []);
  // Padded from the provider's insets rather than a SafeAreaView: inside a
  // sliding Modal, SafeAreaView measures mid-animation, reads 0 and the header
  // ends up under the notch / Dynamic Island.
  // On iOS this is a pageSheet, which already starts below the status bar, so
  // only Android (full-screen modal) needs the top inset.
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();

  const best = { levels: highScore, free: freeBestScore, zen: zenBestScore, rescue: rescueBestScore };
  const levelFor = { levels: bestLevel, rescue: rescueBestLevel };

  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'fade' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.safe, { paddingTop: Platform.OS === 'ios' ? 0 : insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
        <Awning />
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>🏆 {t('stats.title')}</Text>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel={t('stats.close')}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text accessibilityRole="header" style={styles.sectionLabel}>{t('stats.personalBests')}</Text>
          <View style={styles.grid}>
            {MODES.map((mode, i) => (
              <ModeTile
                key={mode.key}
                mode={mode}
                best={best[mode.key]}
                level={levelFor[mode.key]}
                index={i}
                visible={visible}
                reduceMotion={reduceMotion}
                styles={styles}
              />
            ))}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

function createStyles(theme) {
  return StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.cardAlt,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  title: {
    fontFamily: DISPLAY_FONT,
    fontSize: 30,
    lineHeight: lineHeightFor(30),
    color: theme.textPrimary,
    letterSpacing: 6,
  },
  closeBtn: {
    position: 'absolute',
    right: 20,
    padding: 4,
  },
  closeText: {
    fontSize: 28,
    color: theme.textSecondary,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 14,
  },
  sectionLabel: {
    fontFamily: DISPLAY_FONT,
    fontSize: 20,
    lineHeight: lineHeightFor(20),
    color: theme.textSecondary,
    letterSpacing: 3,
    marginTop: 8,
    marginLeft: 4,
  },



  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  tile: {
    width: '48.5%',
    borderRadius: 20,
    padding: 14,
    gap: 2,
    overflow: 'hidden',
    borderBottomWidth: 5,
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  tileMascotBg: {
    position: 'absolute',
    right: -18,
    bottom: -18,
    width: 96,
    height: 96,
    opacity: 0.18,
  },
  tileShine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  tileMascot: {
    width: 28,
    height: 28,
  },
  tileTitle: {
    fontFamily: DISPLAY_FONT,
    fontSize: 18,
    lineHeight: lineHeightFor(18),
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  tileLabel: {
    fontFamily: DISPLAY_FONT,
    fontSize: 12,
    lineHeight: lineHeightFor(12),
    color: 'rgba(255, 255, 255, 0.85)',
    letterSpacing: 2,
  },
  tileValue: {
    fontFamily: DISPLAY_FONT,
    fontSize: 28,
    lineHeight: lineHeightFor(28),
    color: '#FFFFFF',
  },
  levelPill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  levelPillText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 13,
    lineHeight: lineHeightFor(13),
    color: '#FFD60A',
    letterSpacing: 1,
  },
  // Keeps tiles without a level the same height as their row-mate.
  levelPillSpacer: {
    height: 27,
  },

  });
}
