import AbilityIcon from './AbilityIcon';
import Icon from './Icon';
import React, { useMemo, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { TouchableOpacity } from './Tap';
import { FLOOD, floodHeadroom } from '../constants';
import { t } from '../i18n';
import { useTheme } from '../hooks/useTheme';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const COUNT_UP_MS = 450;

// Ticks the displayed number up to `value` instead of jumping, with a small
// scale bump each time it grows.
function CountUpScore({ value, style }) {
  const reduceMotion = useReduceMotion();
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  const bump = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const from = shownRef.current;
    // Drops (new game/level) and Reduce Motion snap straight to the value.
    if (value <= from || reduceMotion) {
      shownRef.current = value;
      setShown(value);
      return;
    }
    Animated.sequence([
      Animated.timing(bump, { toValue: 1.25, duration: 110, useNativeDriver: true }),
      Animated.spring(bump, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
    const start = Date.now();
    let frame;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / COUNT_UP_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      shownRef.current = Math.round(from + (value - from) * eased);
      setShown(shownRef.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduceMotion]);

  return (
    <Animated.Text
      accessible={false}
      style={[style, { transform: [{ scale: bump }] }]}
      maxFontSizeMultiplier={1.5}
    >
      {shown.toLocaleString()}
    </Animated.Text>
  );
}

// Fire badge for a running streak (2+ great moves in a row). Pops in on every
// increase and, from 4 up, keeps a gentle pulsing glow going.
function StreakBadge({ streak, styles }) {
  const reduceMotion = useReduceMotion();
  const pop = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const visible = streak >= 2;

  useEffect(() => {
    if (!visible) {
      Animated.timing(pop, { toValue: 0, duration: 200, useNativeDriver: true }).start();
      return;
    }
    if (reduceMotion) {
      pop.setValue(1);
      return;
    }
    pop.setValue(0.4);
    Animated.spring(pop, { toValue: 1, friction: 3, tension: 160, useNativeDriver: true }).start();
  }, [streak, visible, reduceMotion]);

  const hot = streak >= 4;
  useEffect(() => {
    if (!hot || reduceMotion) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [hot, reduceMotion]);

  return (
    <Animated.View
      style={[styles.streakBadge, hot && styles.streakBadgeHot, { opacity: pop, transform: [{ scale: pop }] }]}
      accessible={visible}
      accessibilityLiveRegion="polite"
      accessibilityLabel={visible ? t('hud.streakA11y', { n: streak }) : undefined}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.streakGlow, { opacity: pulse }]}
      />
      <Icon name="fire" size={24} />
      <View>
        <Text style={styles.streakText} maxFontSizeMultiplier={1.3}>{t('common.streak', { n: Math.max(streak, 2) })}</Text>
        <Text style={styles.streakBonus} maxFontSizeMultiplier={1.3}>{hot ? t('hud.onFire') : t('hud.heatingUp')}</Text>
      </View>
    </Animated.View>
  );
}

export default function HUD({ mode = 'levels', level, score, flood = null, combo, streak = 0, paused, onPause }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  // Rows of water left below the trapped animal (Levels / Rescue).
  const headroom = flood ? Math.max(0, Math.ceil(floodHeadroom(flood.rows))) : null;
  const danger = headroom != null && headroom <= FLOOD.dangerRows;
  // In the last chance "1 row" sits still while a clock runs, and a freeze
  // stops that clock, so the line says which of the two is counting.
  const frozen = flood?.frozenLeft > 0 ? Math.ceil(flood.frozenLeft) : 0;
  const lastChance = flood?.lastChance === 'active' ? Math.ceil(flood.lastChanceLeft) : 0;
  const waterLine = headroom == null ? null
    : frozen ? t('hud.frozen', { s: frozen })
    : lastChance ? t('hud.lastChance', { s: lastChance })
    : t('hud.waterLeft', { n: headroom });
  // Levels and Rescue are both move-limited, numbered progressions; Free and Zen
  // are both un-numbered sessions (timed vs untimed) - same split the moves row
  // below uses.
  const isLevelBased = mode === 'levels' || mode === 'rescue';

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.panel}>
          <Text style={styles.label} maxFontSizeMultiplier={1.5}>{isLevelBased ? t('common.level') : t('hud.mode')}</Text>
          <Text style={styles.value} maxFontSizeMultiplier={1.5}>{isLevelBased ? level : (mode === 'zen' ? t('hud.zen') : mode === 'endless' ? t('hud.endless') : t('hud.free'))}</Text>
        </View>

        {/* The big per-cascade callouts over the board replaced the small combo
            label that used to sit here; this hidden text keeps Android's
            live-region announcement of the combo tier (iOS gets it from useGame).
            Absolutely positioned so the badge (even while hidden) never adds to
            the HUD's height - the board is height-bound on phones, so every
            extra pixel up here shrinks the tiles. */}
        <View style={styles.center} pointerEvents="box-none">
          <StreakBadge streak={streak} styles={styles} />
          {combo > 0 ? (
            <Text
              style={styles.srOnly}
              accessibilityLiveRegion="polite"
              accessibilityLabel={t(`combo.label.${combo}`)}
            >
              {t(`combo.label.${combo}`)}
            </Text>
          ) : null}
        </View>

        <View style={styles.right}>
          <TouchableOpacity
            onPress={onPause}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={paused ? t('hud.resume') : t('hud.pause')}
            accessibilityHint={paused ? t('hud.resumeHint') : t('hud.pauseHint')}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Icon name={paused ? 'play' : 'pause'} size={40} />
          </TouchableOpacity>
          <View style={[styles.panel, styles.scorePanel]} accessible={true} accessibilityLabel={t('a11y.score', { score: score.toLocaleString() })}>
            <Text accessible={false} style={[styles.label, styles.labelRight]} maxFontSizeMultiplier={1.5}>{t('common.score')}</Text>
            <CountUpScore value={score} style={[styles.value, styles.score]} />
          </View>
        </View>
      </View>

      {(isLevelBased || mode === 'endless') && headroom != null && (
        <View style={styles.movesRow}>
          <Text
            style={[styles.movesText, danger && styles.movesOver]}
            accessibilityLabel={frozen || lastChance ? waterLine : t('hud.waterLeftA11y', { n: headroom })}
            maxFontSizeMultiplier={1.5}
          >
            {lastChance && !frozen ? <Icon name="sos" size={18} /> : <AbilityIcon kind={frozen ? 'freeze' : 'wave'} size={18} />} {waterLine}{flood?.floatSave ? <> <AbilityIcon kind="float" size={18} /></> : null}
          </Text>
        </View>
      )}
    </View>
  );
}

function createStyles(theme) {
  // Solid cards, so the numbers read over the busy artwork.
  const card = { backgroundColor: theme.card, borderWidth: 2, borderColor: '#6B3E26', borderRadius: 14, overflow: 'hidden' };
  return StyleSheet.create({
  panel: { ...card, paddingHorizontal: 12, paddingVertical: 2 },
  scorePanel: { alignItems: 'flex-end' },
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontFamily: DISPLAY_FONT,
    color: theme.hudValue,
    fontSize: 18,
    lineHeight: lineHeightFor(18),
    letterSpacing: 1.5,
  },
  value: {
    fontFamily: DISPLAY_FONT,
    // Was a fixed #FFFFFF - failed WCAG AA (1.48:1) against the light-lavender
    // game screen background. hudValue flips to white for dark mode instead.
    color: theme.hudValue,
    fontSize: 34,
    lineHeight: lineHeightFor(34),
  },
  score: {
    fontSize: 44,
    lineHeight: lineHeightFor(44),
    textAlign: 'right',
  },
  center: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  right: {
    alignItems: 'flex-end',
    gap: 2,
  },
  labelRight: {
    textAlign: 'right',
  },
  srOnly: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 18,
    backgroundColor: '#3A1300',
    borderWidth: 2,
    borderColor: '#FF9F0A',
    shadowColor: '#FF9F0A',
    shadowOpacity: 0.8,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
  },
  streakBadgeHot: {
    borderColor: '#FF2D55',
    shadowColor: '#FF2D55',
  },
  streakGlow: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 45, 85, 0.45)',
  },
  // Always on the badge's own dark fill, so fixed light colors are fine in
  // both themes.
  streakText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 15,
    lineHeight: lineHeightFor(15),
    color: '#FFD60A',
    letterSpacing: 1,
  },
  streakBonus: {
    fontFamily: DISPLAY_FONT,
    fontSize: 11,
    lineHeight: lineHeightFor(11),
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  movesRow: {
    alignItems: 'center',
  },
  movesText: {
    ...card,
    paddingHorizontal: 14,
    fontFamily: DISPLAY_FONT,
    color: theme.hudValue,
    fontSize: 24,
    lineHeight: lineHeightFor(24),
  },
  movesOver: {
    // Underline is the non-color cue (WCAG 1.4.1) - red alone wasn't enough.
    // (Was a bolder fontWeight, but a single-weight custom display font can't
    // synthesize a bold variant reliably, so this cue no longer depends on weight.)
    // dangerText is a darkened red for light mode (plain #FF2D55 fails AA there);
    // dark mode uses the full-vibrant brand red instead.
    color: theme.dangerText,
    textDecorationLine: 'underline',
  },
  });
}
