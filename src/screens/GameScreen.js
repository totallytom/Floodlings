import React, { useRef, useEffect, useMemo, useState, useCallback } from 'react';
import { View, Text, Image, StyleSheet, Animated, Easing, TouchableOpacity, Platform, AccessibilityInfo } from 'react-native';
import { BOOSTER_ART } from '../boosterArt';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Board from '../components/Board';
import HUD from '../components/HUD';
import ObjectiveBar from '../components/ObjectiveBar';
import RescueObjectiveBar from '../components/RescueObjectiveBar';
import FreeModeTimer from '../components/FreeModeTimer';
import GameBackdrop from '../components/GameBackdrop';
import { FLOOD, floodHeadroom, FREE_MODE_SECONDS, FREE_MODE_URGENT_THRESHOLD, COMBO_CALLOUT_COLORS, ZEN_BLOOM_POINTS } from '../constants';
import { ANIMALS, iconForType, colorForType } from '../animals';
import { t } from '../i18n';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../hooks/useTheme';
import { modePalette, MODE_BACKDROPS, RESCUE_GOLD, ZEN_MIST, FREE_EMBER } from '../modeThemes';
import ZenBloomBar from '../components/ZenBloomBar';
import RescueCelebration from '../components/RescueCelebration';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';
import LeafReward from '../components/village/LeafReward';

// Single source of truth for the boardFrame's padding/border - both the style
// below and the size math in GameScreen read from these, so they can't drift
// out of sync with each other.
const FRAME_PADDING = 26;
const FRAME_BORDER = 2;

// Today's star animal: its portrait + "x2", and a "+N" that floats up each
// time matching it earns bonus points.
function FeaturedChip({ styles, type, bonus, reduceMotion }) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!bonus) return;
    pop.setValue(0);
    if (reduceMotion) {
      pop.setValue(0.5);
      const timer = setTimeout(() => pop.setValue(0), 900);
      return () => clearTimeout(timer);
    }
    Animated.timing(pop, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [bonus?.nonce]);

  return (
    <View style={styles.starChip} accessible accessibilityLabel={t('star.a11y', { type })}>
      <View style={[styles.starChipPortrait, { backgroundColor: colorForType(type) }]}>
        <Image source={iconForType(type)} style={styles.starChipIcon} resizeMode="contain" />
      </View>
      <Text style={styles.starChipText} maxFontSizeMultiplier={1.2}>⭐ ×2</Text>
      {bonus && (
        <Animated.Text
          style={[
            styles.starPop,
            {
              opacity: pop.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
              transform: [{ translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [6, -18] }) }],
            },
          ]}
          allowFontScaling={false}
        >+{bonus.amount}</Animated.Text>
      )}
    </View>
  );
}

function TopBar({ styles, mode, level, score, flood, combo, streak, paused, onPause }) {
  return (
    <View style={styles.topBar}>
      <HUD
        mode={mode}
        level={level}
        score={score}
        flood={flood}
        combo={combo}
        streak={streak}
        paused={paused}
        onPause={onPause}
      />
    </View>
  );
}

function PauseOverlay({ styles, onResume, onMenu }) {
  return (
    <View style={styles.overlay}>
      <View style={styles.modalCard}>
        <Text accessibilityRole="header" style={styles.pausedTitle}>{t('pause.title')}</Text>
        <TouchableOpacity
          style={styles.resumeBtn}
          onPress={onResume}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t('pause.resumeA11y')}
          accessibilityHint={t('pause.resumeHint')}
        >
          <Text style={styles.resumeText}>{t('pause.resume')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.menuBtn}
          onPress={onMenu}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t('pause.menuA11y')}
          accessibilityHint={t('pause.menuHint')}
        >
          <Text style={styles.menuText}>{t('pause.menu')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// Per-mode intro card looks - each a fixed dark fill with its own trim, so all
// text on them uses fixed light colors in both themes.
const INTRO_LOOKS = {
  rescue: { card: '#143A2B', trim: RESCUE_GOLD, badgeText: '#3A2A00', chipValue: RESCUE_GOLD, soft: '#BFE5C9', btn: '#30D158', btnLip: '#1E8E3E', btnText: '#0A2E14' },
  zen: { card: '#16304A', trim: ZEN_MIST, badgeText: '#0D2433', chipValue: ZEN_MIST, soft: '#CDEAF2', btn: ZEN_MIST, btnLip: '#5FA8BE', btnText: '#0D2433' },
  free: { card: '#2A1206', trim: FREE_EMBER, badgeText: '#2A1206', chipValue: '#FFD60A', soft: '#FFD3A8', btn: FREE_EMBER, btnLip: '#B86F00', btnText: '#2A1206' },
};

// Shared shell for the Rescue/Zen/Free intros: a badge on the top edge, a
// title, a hero (portrait or big emoji), stat chips, a hint and a start
// button, all in the mode's colors - so each mode opens with its own identity
// instead of the generic level card Levels uses.
function ModeIntroCard({ styles, look, badge, title, hero, chips, chipsLabel, hint, buttonText, buttonLabel, buttonHint, onStart }) {
  const reduceMotion = useReduceMotion();
  // Card and hero are both visible from the first frame and only bounce in
  // scale. They used to fade in from invisible (the hero on its own delayed
  // spring), and since this card mounts while the board's ~100 tiles are
  // mounting, those animations started late - the portrait/emoji looked like
  // it was slow to load.
  const cardBounce = useRef(new Animated.Value(reduceMotion ? 1 : 0.92)).current;
  const heroBounce = useRef(new Animated.Value(reduceMotion ? 1 : 0.6)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.spring(cardBounce, { toValue: 1, friction: 6, tension: 180, useNativeDriver: true }).start();
    Animated.spring(heroBounce, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, []);

  return (
    <View style={styles.overlay}>
      <Animated.View style={[styles.briefingCard, { backgroundColor: look.card, borderColor: look.trim, transform: [{ scale: cardBounce }] }]}>
        <View style={[styles.briefingBadge, { backgroundColor: look.trim }]}>
          <Text style={[styles.briefingBadgeText, { color: look.badgeText }]} maxFontSizeMultiplier={1.3}>{badge}</Text>
        </View>
        <Text accessibilityRole="header" style={styles.briefingTitle} maxFontSizeMultiplier={1.3}>{title}</Text>
        <Animated.View style={[styles.briefingPortraitHalo, { backgroundColor: `${look.trim}2E`, transform: [{ scale: heroBounce }] }]}>
          {hero}
        </Animated.View>
        <View style={styles.briefingChips} accessible accessibilityLabel={chipsLabel}>
          {chips.map(chip => (
            <View key={chip.key} style={styles.briefingChip}>
              <Text accessible={false} style={[styles.briefingChipValue, { color: look.chipValue }]}>{chip.value}</Text>
              <Text accessible={false} style={[styles.briefingChipLabel, { color: look.soft }]}>{chip.label}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.briefingHint, { color: look.soft }]} maxFontSizeMultiplier={1.3}>{hint}</Text>
        <TouchableOpacity
          style={[styles.briefingBtn, { backgroundColor: look.btn, borderBottomColor: look.btnLip }]}
          onPress={onStart}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={buttonLabel}
          accessibilityHint={buttonHint}
        >
          <Text style={[styles.briefingBtnText, { color: look.btnText }]}>{buttonText}</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Endless Flood's strip in place of an objective: time survived and current speed.
function EndlessBar({ seconds, speed }) {
  return (
    <View style={rushStyles.endlessBar} accessible accessibilityLabel={`${t('endless.survived')} ${clockText(seconds)}`}>
      <Text style={rushStyles.endlessText} allowFontScaling={false}>⏱ {clockText(seconds)}</Text>
      <Text style={rushStyles.endlessText} allowFontScaling={false}>{t('endless.speed', { n: speed + 1 })}</Text>
    </View>
  );
}

// "Watch an ad: start with +1 bucket" on the Levels / Rescue intro. Shown once
// per intro; gone after use, and when the daily cap is reached.
function BonusBucketButton({ styles, adBoost }) {
  const [used, setUsed] = useState(false);
  if (!adBoost?.canStartBucket && !used) return null;
  if (used) return <Text style={styles.introStatLabel} accessibilityLiveRegion="polite">🪣 {t('ad.bucketAdded')}</Text>;
  return (
    <TouchableOpacity
      style={styles.resumeBtn}
      onPress={() => adBoost.startBucket(() => setUsed(true))}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={t('ad.startBucket')}
    >
      <Text style={styles.resumeText}>🎬 {t('ad.startBucket')}</Text>
    </TouchableOpacity>
  );
}

function IntroOverlay({ styles, mode, level, config, freeBestScore, zenBestScore, endlessBest, onStart, adBoost = null }) {
  if (mode === 'endless') {
    return (
      <ModeIntroCard
        styles={styles}
        look={INTRO_LOOKS.free}
        badge={`🌊 ${t('endless.badge')}`}
        title={t('endless.title')}
        hero={<Text style={styles.briefingHeroEmoji} allowFontScaling={false}>🌊</Text>}
        chips={[
          { key: 'score', value: (endlessBest?.score ?? 0).toLocaleString(), label: t('common.best') },
          { key: 'time', value: clockText(endlessBest?.seconds ?? 0), label: t('endless.survived') },
        ]}
        chipsLabel={t('endless.hint')}
        hint={t('endless.hint')}
        buttonText={t('common.start')}
        buttonLabel={t('common.start')}
        buttonHint={t('endless.hint')}
        onStart={onStart}
      />
    );
  }
  if (mode === 'zen') {
    return (
      <ModeIntroCard
        styles={styles}
        look={INTRO_LOOKS.zen}
        badge={`🌙 ${t('zen.badge')}`}
        title={t('zen.title')}
        hero={<Text style={styles.briefingHeroEmoji} allowFontScaling={false}>🌸</Text>}
        chips={[
          { key: 'limits', value: '∞', label: t('zen.noLimits') },
          { key: 'best', value: zenBestScore.toLocaleString(), label: t('common.best') },
        ]}
        chipsLabel={t('zen.chipsA11y', { score: zenBestScore.toLocaleString() })}
        hint={t('zen.hint', { points: ZEN_BLOOM_POINTS.toLocaleString() })}
        buttonText={t('zen.begin')}
        buttonLabel={t('zen.startA11y')}
        buttonHint={t('zen.startHint', { score: zenBestScore.toLocaleString() })}
        onStart={onStart}
      />
    );
  }

  if (mode === 'rescue') {
    const goal = { n: level, count: config.targetCount, type: config.targetType, rows: floodHeadroom(FLOOD.startRows) };
    const { mission } = config;
    const rules = !mission ? [] : [
      !!mission.blasts && { key: 'blasts', value: `💥 ${mission.blasts}`, label: t('mission.blasts') },
      mission.noBucket && { key: 'bucket', value: '🚫', label: t('mission.noBucket') },
      mission.fast && { key: 'fast', value: '⏩', label: t('mission.fast') },
    ].filter(Boolean);
    return (
      <ModeIntroCard
        styles={styles}
        look={INTRO_LOOKS.rescue}
        badge={`🎖️ ${mission ? t('mission.badge') : t('rescue.badge', { n: level })}`}
        title={t('rescue.title', goal)}
        hero={(
          <View style={[styles.briefingPortrait, { borderColor: colorForType(config.targetType) }]}>
            <Image source={iconForType(config.targetType)} style={styles.briefingPortraitIcon} />
          </View>
        )}
        chips={[
          { key: 'target', value: `🎯 ${config.targetCount}`, label: t('rescue.toRescue') },
          { key: 'water', value: `🌊 ${floodHeadroom(FLOOD.startRows)}`, label: t('intro.water') },
          ...rules,
        ]}
        chipsLabel={[t('rescue.goalA11y', goal), ...rules.map(r => `${r.label} ${r.value}`)].join('. ')}
        hint={t('rescue.hint', goal)}
        buttonText={t('rescue.start')}
        buttonLabel={t('rescue.startA11y')}
        buttonHint={t('rescue.startHint', goal)}
        onStart={onStart}
      />
    );
  }

  if (mode === 'free') {
    const timeLabel = `${Math.floor(FREE_MODE_SECONDS / 60)}:${String(FREE_MODE_SECONDS % 60).padStart(2, '0')}`;
    return (
      <ModeIntroCard
        styles={styles}
        look={INTRO_LOOKS.free}
        badge={`⚡ ${t('free.badge')}`}
        title={t('free.title')}
        hero={<Text style={styles.briefingHeroEmoji} allowFontScaling={false}>⏱️</Text>}
        chips={[
          { key: 'time', value: timeLabel, label: t('free.onTheClock') },
          { key: 'best', value: freeBestScore.toLocaleString(), label: t('common.best') },
          { key: 'water', value: '🚫🌊', label: t('free.noWater') },
        ]}
        chipsLabel={t('free.chipsA11y', { time: timeLabel, score: freeBestScore.toLocaleString() })}
        hint={t('free.hint')}
        buttonText={t('free.go')}
        buttonLabel={t('free.startA11y')}
        buttonHint={t('free.startHint', { time: timeLabel, score: freeBestScore.toLocaleString() })}
        onStart={onStart}
      />
    );
  }

  return (
    <View style={styles.overlay}>
      <View style={styles.modalCard}>
        <Text accessibilityRole="header" style={styles.introTitle}>{t('common.levelN', { n: level })}</Text>
        <View
          style={styles.introStatsRow}
          accessible
          accessibilityLabel={t('intro.levelsA11y', { score: config.targetScore.toLocaleString(), rows: floodHeadroom(FLOOD.startRows) })}
        >
          <View style={styles.introStat}>
            <Text accessible={false} style={styles.introStatLabel}>{t('intro.target')}</Text>
            <Text accessible={false} style={styles.introStatValue}>{config.targetScore.toLocaleString()}</Text>
          </View>
          <View style={styles.introStat}>
            <Text accessible={false} style={styles.introStatLabel}>{t('intro.water')}</Text>
            <Text accessible={false} style={styles.introStatValue}>🌊 {floodHeadroom(FLOOD.startRows)}</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.resumeBtn}
          onPress={onStart}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t('intro.startLevel')}
          accessibilityHint={t('intro.startLevelHint', { n: level, score: config.targetScore.toLocaleString(), rows: floodHeadroom(FLOOD.startRows) })}
        >
          <Text style={styles.resumeText}>{t('common.start')}</Text>
        </TouchableOpacity>
        <BonusBucketButton styles={styles} adBoost={adBoost} />
      </View>
    </View>
  );
}

// Earned stars slam in one after another; unearned ones just fade in dim.
function AnimatedStar({ styles, earned, index, reduceMotion }) {
  const anim = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) return;
    Animated.sequence([
      Animated.delay(250 + index * 220),
      earned
        ? Animated.spring(anim, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true })
        : Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.Text
      style={[
        styles.star,
        !earned && styles.starEmpty,
        {
          opacity: anim.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
          transform: earned
            ? [
                { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] }) },
                { rotate: anim.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) },
              ]
            : [],
        },
      ]}
      maxFontSizeMultiplier={1.3}
    >★</Animated.Text>
  );
}

function Stars({ styles, count, reduceMotion }) {
  return (
    <View style={styles.starsRow} accessible accessibilityLabel={t('end.starsA11y', { count })}>
      {[0, 1, 2].map(i => (
        <AnimatedStar key={i} styles={styles} earned={i < count} index={i} reduceMotion={reduceMotion} />
      ))}
    </View>
  );
}

// Big "GREAT!"-style word that bursts over the board for each cascade step.
// Keyed by nonce in the parent so each step remounts and replays it.
// A bad swipe: the animal you tried to move pops up, shakes its head and
// reacts in a speech bubble (plus a "🌊 +2" tag where the flood rises). Most animals
// pick a random taunt.N line; the capybara always says its own taunt.capybara.
const TAUNT_LINES = 3;
function TauntCallout({ styles, taunt, reduceMotion }) {
  const anim = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const line = useMemo(() => Math.floor(Math.random() * TAUNT_LINES), []);

  useEffect(() => {
    Animated.sequence([
      reduceMotion
        ? Animated.timing(anim, { toValue: 1, duration: 1, useNativeDriver: true })
        : Animated.spring(anim, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
      Animated.delay(900),
      Animated.timing(anim, { toValue: 2, duration: 220, useNativeDriver: true }),
    ]).start();
    if (!reduceMotion) {
      Animated.sequence([
        Animated.delay(120),
        Animated.loop(Animated.sequence([
          Animated.timing(shake, { toValue: 1, duration: 70, useNativeDriver: true }),
          Animated.timing(shake, { toValue: -1, duration: 140, useNativeDriver: true }),
          Animated.timing(shake, { toValue: 0, duration: 70, useNativeDriver: true }),
        ]), { iterations: 3 }),
      ]).start();
    }
  }, []);

  const text = t(ANIMALS[taunt.type].id === 'capybara' ? 'taunt.capybara' : `taunt.${line}`);
  useEffect(() => { announceTaunt(text, taunt.waterUp); }, []);

  const fade = anim.interpolate({ inputRange: [0, 0.2, 1, 2], outputRange: [0, 1, 1, 0] });

  return (
    <>
    {/* Big thumbs-down slamming onto the board, two smaller ones tumbling. */}
    <Animated.Text
      pointerEvents="none"
      allowFontScaling={false}
      accessible={false}
      style={[
        styles.tauntThumb,
        {
          opacity: fade,
          transform: [
            { scale: anim.interpolate({ inputRange: [0, 1, 2], outputRange: [2.2, 1, reduceMotion ? 1 : 0.8] }) },
            { rotate: shake.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] }) },
          ],
        },
      ]}
    >👎</Animated.Text>
    {!reduceMotion && [-1, 1].map(side => (
      <Animated.Text
        key={side}
        pointerEvents="none"
        allowFontScaling={false}
        accessible={false}
        style={[
          styles.tauntThumbSmall,
          side < 0 ? { left: '14%' } : { right: '14%' },
          {
            opacity: fade,
            transform: [
              { translateY: anim.interpolate({ inputRange: [0, 1, 2], outputRange: [-60, 0, 90] }) },
              { rotate: anim.interpolate({ inputRange: [0, 2], outputRange: ['0deg', `${side * 40}deg`] }) },
            ],
          },
        ]}
      >👎</Animated.Text>
    ))}
    <Animated.View
      pointerEvents="none"
      style={[
        styles.tauntWrap,
        {
          opacity: anim.interpolate({ inputRange: [0, 0.2, 1, 2], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: anim.interpolate({ inputRange: [0, 1, 2], outputRange: [20, 0, -10] }) },
            { scale: anim.interpolate({ inputRange: [0, 1, 2], outputRange: [0.5, 1, 0.95] }) },
          ],
        },
      ]}
    >
      <Animated.View
        style={[
          styles.tauntPortrait,
          { backgroundColor: colorForType(taunt.type) },
          { transform: [{ rotate: shake.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] }) }] },
        ]}
      >
        <Image source={iconForType(taunt.type)} style={styles.tauntIcon} resizeMode="contain" />
      </Animated.View>
      <View style={styles.tauntBubble}>
        <View style={styles.tauntTail} />
        <Text style={styles.tauntText} allowFontScaling={false}>{text}</Text>
        {taunt.waterUp > 0 && <Text style={styles.tauntCost} allowFontScaling={false}>{t('taunt.waterUp', { n: taunt.waterUp })}</Text>}
      </View>
    </Animated.View>
    </>
  );
}

function announceTaunt(text, waterUp) {
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(waterUp > 0 ? `${text} ${t('taunt.waterUpA11y', { n: waterUp })}` : text);
}

function ComboCallout({ styles, tier, streak, reduceMotion, word: customWord = null, color: customColor = null }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      reduceMotion
        ? Animated.timing(anim, { toValue: 1, duration: 1, useNativeDriver: true })
        : Animated.spring(anim, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }),
      Animated.delay(450),
      Animated.timing(anim, { toValue: 2, duration: 250, useNativeDriver: true }),
    ]).start();
  }, []);

  const word = customWord ?? t(`combo.callout.${Math.min(tier, COMBO_CALLOUT_COLORS.length - 1)}`);
  const color = customColor ?? COMBO_CALLOUT_COLORS[Math.min(tier, COMBO_CALLOUT_COLORS.length - 1)];
  // Alternate the tilt so back-to-back callouts don't look identical.
  const tilt = tier % 2 === 0 ? '-6deg' : '5deg';

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.calloutWrap,
        {
          opacity: anim.interpolate({ inputRange: [0, 0.2, 1, 2], outputRange: [0, 1, 1, 0] }),
          transform: [
            { scale: anim.interpolate({ inputRange: [0, 1, 2], outputRange: [0.3, 1, reduceMotion ? 1 : 1.25] }) },
            { rotate: reduceMotion ? '0deg' : tilt },
          ],
        },
      ]}
    >
      <Text
        style={[styles.calloutText, { color, fontSize: 40 + Math.min(tier, 5) * 4, textShadowColor: color }]}
        allowFontScaling={false}
        accessible={false}
      >
        {word}
      </Text>
      {streak >= 2 && !customWord && (
        <Text style={styles.calloutStreak} allowFontScaling={false}>🔥 {t('common.streak', { n: streak })}</Text>
      )}
    </Animated.View>
  );
}

// Streak tiers for the board frame's glow ring - none below 2.
const STREAK_GLOW_COLORS = ['#FF9F0A', '#FF2D55', '#BF5AF2'];
function streakGlowColor(streak) {
  if (streak >= 6) return STREAK_GLOW_COLORS[2];
  if (streak >= 4) return STREAK_GLOW_COLORS[1];
  return STREAK_GLOW_COLORS[0];
}

export default function GameScreen({
  mode, level, score, board, flood = null, levelScore, rescueCount, missionBlasts = 0,
  freeTimeLeft, freeBestScore, zenBestScore,
  combo, streak, phase, config, pendingResolution,
  startPlaying, attemptSwap, finishResolution, adBoost = null,
  paused, togglePause, returnToMenu,
  levelStats,
  leavesEarned = 0,
  celebration, zooRescued, onFinishCelebration,
  shuffles = 0, onShuffle,
  buckets = 0, bucketMeter = 0, giftBuckets = 0, onBucket, onOpenShop, onBucketAd = null, bucketRows = FLOOD.bucketDrainRows,
  revivePrompt = false, canWatchAd = false, onRevive, onReviveBooster, onDeclineRevive,
  featuredType = null, featuredBonus = null, taunt = null,
  rushEvent = null, rushMult = 1, endlessBest = null,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const reduceMotion = useReduceMotion();
  const vignetteOpacity = useRef(new Animated.Value(0)).current;
  const loopRef = useRef(null);
  const [boardArea, setBoardArea] = useState({ width: 0, height: 0 });
  // Insets come from the provider's initialWindowMetrics (App.js), so they're
  // correct on the very first frame - unlike the SafeAreaView component, whose
  // padding can land a frame late and shrink the board after its first layout.
  const insets = useSafeAreaInsets();
  const boardReveal = useRef(new Animated.Value(0)).current;
  const boardRevealedRef = useRef(false);
  const boardSettleTimer = useRef(null);
  const [callout, setCallout] = useState(null);
  const calloutNonce = useRef(0);
  const shakeX = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const streakGlow = useRef(new Animated.Value(0)).current;
  const zenBreath = useRef(new Animated.Value(0.25)).current;
  // Rising Flood (Levels / Rescue): rows of water left below the animal.
  const headroom = flood ? floodHeadroom(flood.rows) : null;
  const floodDanger = headroom != null && headroom <= FLOOD.dangerRows;
  const lastChance = flood?.lastChance === 'active';

  // The water just reached the animal for the first time: big LAST CHANCE!
  // callout (the board also slows down - see Board's slowMo).
  useEffect(() => {
    if (!lastChance) return;
    calloutNonce.current += 1;
    setCallout({ nonce: calloutNonce.current, tier: 5, word: t('flood.lastChance'), color: '#FF453A' });
  }, [lastChance]);

  // Flash the rush events: speed-up, wave blocked, driftwood arriving.
  useEffect(() => {
    if (!rushEvent) return;
    const look = {
      faster: { word: t('rush.faster'), color: '#FF9F0A' },
      blocked: { word: t('rush.blocked'), color: '#30D158' },
      driftwood: { word: t('rush.driftwood'), color: '#E0B070' },
    }[rushEvent.kind];
    if (!look) return;
    calloutNonce.current += 1;
    setCallout({ nonce: calloutNonce.current, tier: 3, ...look });
  }, [rushEvent?.nonce]);

  // Zen's board frame slowly "breathes" - a 4-second glow in and out, about the
  // pace of a calm breath. Reduce Motion holds it at a steady soft glow.
  useEffect(() => {
    if (mode !== 'zen' || reduceMotion) {
      zenBreath.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(zenBreath, { toValue: 0.9, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(zenBreath, { toValue: 0.15, duration: 2000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [mode, reduceMotion]);

  // Fired by Board as each cascade step starts popping. Step 0 (the swap's own
  // match) only earns a callout for a 4+ match; every chained step gets one,
  // escalating NICE! -> LEGENDARY!, plus a flash and (from step 2) a shake.
  const onCascadeStep = useCallback((step) => {
    const bigMatch = step.runs.some(r => r.length >= 4);
    if (step.cascadeIndex === 0 && !bigMatch) return;
    calloutNonce.current += 1;
    setCallout({ nonce: calloutNonce.current, tier: step.cascadeIndex });

    if (reduceMotion) return;
    flash.setValue(Math.min(0.15 + step.cascadeIndex * 0.08, 0.4));
    Animated.timing(flash, { toValue: 0, duration: 350, useNativeDriver: true }).start();
    if (step.cascadeIndex >= 2) {
      const mag = Math.min(4 + step.cascadeIndex * 2, 12);
      Animated.sequence([
        Animated.timing(shakeX, { toValue: mag, duration: 40, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: -mag, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: mag / 2, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 0, duration: 40, useNativeDriver: true }),
      ]).start();
    }
  }, [reduceMotion]);

  useEffect(() => {
    Animated.timing(streakGlow, { toValue: streak >= 2 ? 1 : 0, duration: 300, useNativeDriver: true }).start();
  }, [streak >= 2]);

  // The board stays invisible until its container has stopped resizing, then
  // fades in already at its final size - otherwise any late layout change
  // (panels above it settling) re-sizes the tiles on screen and every row
  // visibly jumps into place. Once shown it's never hidden again.
  const onBoardContainerLayout = useCallback((e) => {
    const { width, height } = e.nativeEvent.layout;
    setBoardArea({ width, height });
    if (boardRevealedRef.current) return;
    clearTimeout(boardSettleTimer.current);
    boardSettleTimer.current = setTimeout(() => {
      boardRevealedRef.current = true;
      Animated.timing(boardReveal, { toValue: 1, duration: reduceMotion ? 1 : 180, useNativeDriver: true }).start();
    }, 120);
  }, [reduceMotion]);

  useEffect(() => () => clearTimeout(boardSettleTimer.current), []);

  // Board.js fits its actual row/col count into these two budgets independently
  // (it's a rectangle, taller than wide) rather than being capped to a square by
  // whichever of width/height is smaller.
  const frameChrome = FRAME_PADDING * 2 + FRAME_BORDER * 2;
  const boardMaxWidth = Math.max(0, boardArea.width - frameChrome);
  const boardMaxHeight = Math.max(0, boardArea.height - frameChrome);

  useEffect(() => {
    if (loopRef.current) {
      loopRef.current.stop();
      loopRef.current = null;
    }

    // Free: low time. Levels/Rescue: the water close to the animal. Zen has no
    // budget to ever run low on.
    const isUrgent = mode === 'free'
      ? freeTimeLeft <= FREE_MODE_URGENT_THRESHOLD
      : floodDanger;
    const urgentAndPlaying = isUrgent && phase === 'playing' && !paused;

    if (urgentAndPlaying && !reduceMotion) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(vignetteOpacity, { toValue: 0.28, duration: 450, useNativeDriver: true }),
          Animated.timing(vignetteOpacity, { toValue: 0, duration: 450, useNativeDriver: true }),
        ])
      );
      loopRef.current = loop;
      loop.start();
    } else {
      // Reduce Motion: hold the vignette at its peak instead of pulsing, so the
      // low-moves/low-time cue still shows without the rhythmic flashing.
      Animated.timing(vignetteOpacity, { toValue: urgentAndPlaying ? 0.28 : 0, duration: 300, useNativeDriver: true }).start();
    }
  }, [mode, floodDanger, freeTimeLeft <= FREE_MODE_URGENT_THRESHOLD, phase, paused, reduceMotion]);

  const isDisabled = phase !== 'playing' || paused;
  const isRescue = mode === 'rescue';
  const palette = modePalette(mode, theme);

  return (
    <View
      style={[
        styles.safe,
        palette && { backgroundColor: palette.background },
        { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right },
      ]}
    >
      <GameBackdrop variant={MODE_BACKDROPS[mode]} />
      {/* Pause/cleared/failed overlays below cover this content visually but don't
          unmount it - hide it from the accessibility tree too while that's true, so
          VoiceOver/Switch Control can't land on the board or score currently hidden
          underneath. */}
      <View
        style={styles.gameContent}
        importantForAccessibility={isDisabled ? 'no-hide-descendants' : 'yes'}
        accessibilityElementsHidden={isDisabled}
      >
        <TopBar
          styles={styles}
          mode={mode}
          level={level}
          score={score}
          flood={flood}
          combo={combo}
          streak={streak}
          paused={paused}
          onPause={togglePause}
        />

        {mode === 'endless' ? (
          <EndlessBar seconds={flood?.seconds ?? 0} speed={flood?.speed ?? 0} />
        ) : mode === 'free' ? (
          <FreeModeTimer freeTimeLeft={freeTimeLeft} />
        ) : mode === 'zen' ? (
          <ZenBloomBar score={score} />
        ) : mode === 'rescue' ? (
          <RescueObjectiveBar
            rescueCount={rescueCount}
            targetCount={config.targetCount}
            targetType={config.targetType}
            urgent={floodDanger}
          />
        ) : (
          <ObjectiveBar levelScore={levelScore} targetScore={config.targetScore} urgent={floodDanger} />
        )}

        {mode === 'rescue' && !!config.mission?.blasts && (
          <Text style={styles.missionLine} maxFontSizeMultiplier={1.2}>
            💥 {Math.min(missionBlasts, config.mission.blasts)}/{config.mission.blasts} {t('mission.blasts')}
          </Text>
        )}

        <View style={styles.boardContainer} onLayout={onBoardContainerLayout}>
          {boardArea.width > 0 && boardArea.height > 0 && (
            <Animated.View
              style={[
                styles.boardFrame,
                palette && { backgroundColor: palette.frame, borderColor: palette.frameBorder },
                { opacity: boardReveal, transform: [{ translateX: shakeX }] },
              ]}
            >
              {mode === 'zen' && (
                <Animated.View pointerEvents="none" style={[styles.zenBreath, { opacity: zenBreath }]} />
              )}
              <Animated.View
                pointerEvents="none"
                style={[styles.streakRing, { borderColor: streakGlowColor(streak), shadowColor: streakGlowColor(streak), opacity: streakGlow }]}
              />
              <Board
                board={board}
                maxWidth={boardMaxWidth}
                maxHeight={boardMaxHeight}
                waterRows={flood ? flood.rows : null}
                frozen={!!flood && flood.frozenLeft > 0}
                animalRow={FLOOD.animalRow}
                slowMo={lastChance ? FLOOD.lastChanceSlowMo : 1}
                phase={phase}
                paused={paused}
                pendingResolution={pendingResolution}
                onSwap={attemptSwap}
                onResolutionDone={finishResolution}
                onCascadeStep={onCascadeStep}
                highlightType={isRescue ? config.targetType : null}
                featuredType={featuredType}
              />
              <Animated.View pointerEvents="none" style={[styles.boardFlash, { opacity: flash }]} />
            </Animated.View>
          )}
          {flood?.surgeWarn > 0 && !lastChance && phase === 'playing' && (
            <View pointerEvents="none" style={rushStyles.wave} accessibilityLiveRegion="polite">
              <Text style={rushStyles.waveTitle} allowFontScaling={false}>🌊 {t('rush.wave')} {Math.ceil(flood.surgeWarn)}</Text>
              <Text style={rushStyles.waveHint} allowFontScaling={false}>{t('rush.waveHint')}</Text>
            </View>
          )}
          {taunt && (
            <TauntCallout key={`taunt-${taunt.nonce}`} styles={styles} taunt={taunt} reduceMotion={reduceMotion} />
          )}
          {callout && (
            <ComboCallout
              key={callout.nonce}
              styles={styles}
              tier={callout.tier}
              streak={streak}
              word={callout.word}
              color={callout.color}
              reduceMotion={reduceMotion}
            />
          )}
        </View>

        {(mode === 'levels' || mode === 'rescue' || mode === 'endless' || featuredType != null) && (
          <View style={styles.boosterBar}>
            {featuredType != null && (
              <FeaturedChip styles={styles} type={featuredType} bonus={featuredBonus} reduceMotion={reduceMotion} />
            )}
            {flood && !config.mission?.noBucket && (
              <TouchableOpacity
                style={[styles.bucketBtn, buckets + giftBuckets <= 0 && !onBucketAd && styles.shuffleBtnEmpty, floodDanger && buckets + giftBuckets > 0 && styles.bucketBtnUrgent]}
                onPress={buckets + giftBuckets > 0 ? onBucket : onBucketAd || onOpenShop || onBucket}
                disabled={(buckets + giftBuckets <= 0 && !onOpenShop && !onBucketAd) || phase !== 'playing' || paused}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={buckets + giftBuckets <= 0 && onBucketAd ? t('over.continueA11y', { n: FLOOD.reviveDrainRows }) : t('bucket.a11y', { n: buckets + giftBuckets, rows: bucketRows.toLocaleString() })}
                accessibilityHint={t('bucket.hint', { rows: bucketRows.toLocaleString(), tiles: FLOOD.bucketTiles })}
                accessibilityState={{ disabled: (buckets + giftBuckets <= 0 && !onOpenShop && !onBucketAd) || phase !== 'playing' || paused }}
              >
                <Image source={BOOSTER_ART.moves} style={styles.boosterArt} />
                <View>
                  <Text style={[styles.shuffleLabel, rushMult > 1 && rushStyles.rushLabel]} maxFontSizeMultiplier={1.2}>
                    {rushMult > 1 ? t('rush.chip', { n: rushMult }) : t('bucket.label')}
                  </Text>
                  <View style={styles.bucketMeterTrack}>
                    <View style={[styles.bucketMeterFill, { width: `${Math.round(bucketMeter * 100)}%` }]} />
                  </View>
                </View>
                <View style={[styles.shuffleCount, buckets + giftBuckets <= 0 && styles.shuffleCountEmpty]}>
                  <Text style={styles.shuffleCountText} maxFontSizeMultiplier={1.2}>{buckets + giftBuckets <= 0 && onBucketAd ? '📺' : buckets + giftBuckets}</Text>
                </View>
              </TouchableOpacity>
            )}
            {(mode === 'levels' || mode === 'rescue') && (
            <TouchableOpacity
              style={[styles.shuffleBtn, shuffles <= 0 && styles.shuffleBtnEmpty]}
              onPress={onShuffle}
              disabled={shuffles <= 0 || phase !== 'playing' || paused}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t('booster.shuffleA11y', { n: shuffles })}
              accessibilityHint={shuffles > 0 ? t('booster.shuffleHint') : t('booster.emptyHint')}
              accessibilityState={{ disabled: shuffles <= 0 || phase !== 'playing' || paused }}
            >
              <Image source={BOOSTER_ART.shuffle} style={styles.boosterArt} />
              <Text style={styles.shuffleLabel} maxFontSizeMultiplier={1.2}>{t('booster.shuffleBtn')}</Text>
              <View style={[styles.shuffleCount, shuffles <= 0 && styles.shuffleCountEmpty]}>
                <Text style={styles.shuffleCountText} maxFontSizeMultiplier={1.2}>{shuffles > 0 ? shuffles : '🎁'}</Text>
              </View>
            </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <Animated.View
        style={[styles.vignette, { opacity: vignetteOpacity }]}
        pointerEvents="none"
      />

      {paused && <PauseOverlay styles={styles} onResume={togglePause} onMenu={returnToMenu} />}

      {phase === 'intro' && !paused && (
        <IntroOverlay
          styles={styles}
          mode={mode}
          level={level}
          config={config}
          freeBestScore={freeBestScore}
          zenBestScore={zenBestScore}
          endlessBest={endlessBest}
          onStart={startPlaying}
          adBoost={config.mission?.noBucket ? null : adBoost}
        />
      )}

      {phase === 'cleared' && !paused && (
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            {isRescue ? (
              <>
                <Image source={iconForType(config.targetType)} style={styles.introAnimalIcon} />
                <Text
                  style={[styles.overlayText, styles.clearText]}
                  accessibilityLiveRegion="assertive"
                  accessibilityLabel={t('rescue.clearedA11y', { type: config.targetType })}
                >{t('rescue.cleared', { type: config.targetType })}</Text>
              </>
            ) : (
              <Text
                style={[styles.overlayText, styles.clearText]}
                accessibilityLiveRegion="assertive"
                accessibilityLabel={t('end.levelCompleteA11y')}
              >{t('end.levelComplete')}</Text>
            )}
            <Stars styles={styles} count={levelStats.stars} reduceMotion={reduceMotion} />
            <LeafReward amount={leavesEarned} />
          </View>
        </View>
      )}
      {phase === 'celebrate' && celebration !== null && !paused && (
        <RescueCelebration type={celebration} rescued={zooRescued} onDone={onFinishCelebration} />
      )}
      {phase === 'failed' && !paused && (
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <Text
              style={[styles.overlayText, styles.failText]}
              accessibilityLiveRegion="assertive"
              accessibilityLabel={mode === 'free' ? t('end.timesUpA11y') : t('end.floodedA11y')}
            >{mode === 'free' ? t('end.timesUp') : t('end.flooded')}</Text>
            {revivePrompt && (
              <View style={styles.reviveBox}>
                <Text style={styles.reviveTitle} accessibilityLiveRegion="polite">{t('revive.title')}</Text>
                {canWatchAd && (
                  <TouchableOpacity
                    style={styles.reviveAdBtn}
                    onPress={onRevive}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={t('over.continueA11y', { n: FLOOD.reviveDrainRows })}
                  >
                    <Text style={styles.reviveAdText}>📺 {t('over.continue')}</Text>
                    <Text style={styles.reviveAdSub}>{t('over.continueSub', { n: FLOOD.reviveDrainRows })}</Text>
                  </TouchableOpacity>
                )}
                {giftBuckets > 0 && (
                  <TouchableOpacity
                    style={styles.reviveBucketBtn}
                    onPress={onReviveBooster}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={t('over.useMovesA11y', { n: FLOOD.reviveDrainRows, count: giftBuckets })}
                  >
                    <Text style={styles.reviveBucketText}>🪣 {t('over.useMoves', { n: FLOOD.reviveDrainRows })}</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={onDeclineRevive} accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 16, right: 16 }}>
                  <Text style={styles.reviveNo}>{t('revive.no')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

function createStyles(theme) {
  return StyleSheet.create({
    // Booster bar under the board (Levels / Rescue).
    boosterBar: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 6,
      alignItems: 'center',
      paddingTop: 4,
      paddingBottom: 6,
    },
    tauntWrap: {
      position: 'absolute',
      top: 10,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      zIndex: 20,
    },
    tauntThumb: {
      position: 'absolute',
      top: '38%',
      alignSelf: 'center',
      fontSize: 110,
      zIndex: 19,
      textShadowColor: 'rgba(0, 0, 0, 0.45)',
      textShadowOffset: { width: 0, height: 4 },
      textShadowRadius: 8,
    },
    tauntThumbSmall: {
      position: 'absolute',
      top: '30%',
      fontSize: 52,
      zIndex: 19,
    },
    tauntPortrait: {
      width: 58,
      height: 58,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      borderBottomWidth: 4,
      borderBottomColor: 'rgba(0, 0, 0, 0.25)',
      shadowColor: '#000',
      shadowOpacity: 0.35,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
      elevation: 6,
    },
    tauntIcon: {
      width: 44,
      height: 44,
    },
    tauntBubble: {
      maxWidth: 220,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 16,
      backgroundColor: '#FFFFFF',
      shadowColor: '#000',
      shadowOpacity: 0.3,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
      elevation: 6,
    },
    tauntTail: {
      position: 'absolute',
      left: -7,
      top: '50%',
      marginTop: -7,
      width: 14,
      height: 14,
      backgroundColor: '#FFFFFF',
      transform: [{ rotate: '45deg' }],
    },
    tauntText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 20,
      lineHeight: lineHeightFor(20),
      color: '#1B1B2A',
    },
    tauntCost: {
      fontFamily: DISPLAY_FONT,
      fontSize: 14,
      lineHeight: lineHeightFor(14),
      color: '#E0243F',
      letterSpacing: 1,
    },
    starChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingLeft: 3,
      paddingRight: 8,
      paddingVertical: 3,
      borderRadius: 14,
      backgroundColor: 'rgba(255, 214, 10, 0.16)',
      borderWidth: 1.5,
      borderColor: '#FFD60A',
    },
    starChipPortrait: {
      width: 22,
      height: 22,
      borderRadius: 7,
      alignItems: 'center',
      justifyContent: 'center',
    },
    starChipIcon: {
      width: 18,
      height: 18,
    },
    starChipText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      color: '#FFD60A',
      letterSpacing: 1,
    },
    starPop: {
      position: 'absolute',
      top: -22,
      right: 0,
      fontFamily: DISPLAY_FONT,
      fontSize: 18,
      lineHeight: lineHeightFor(18),
      color: '#FFD60A',
      textShadowColor: 'rgba(0, 0, 0, 0.6)',
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 3,
    },
    shuffleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingLeft: 10,
      paddingRight: 5,
      paddingVertical: 3,
      borderRadius: 15,
      backgroundColor: '#1F7A4D',
      borderBottomWidth: 3,
      borderBottomColor: '#145233',
    },
    bucketBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingLeft: 10,
      paddingRight: 5,
      paddingVertical: 3,
      borderRadius: 15,
      backgroundColor: '#1B6FB8',
      borderBottomWidth: 3,
      borderBottomColor: '#124B7D',
    },
    bucketBtnUrgent: {
      backgroundColor: '#D63A2F',
      borderBottomColor: '#8E221B',
    },
    bucketMeterTrack: {
      height: 4,
      borderRadius: 2,
      marginTop: 1,
      backgroundColor: 'rgba(255, 255, 255, 0.3)',
      overflow: 'hidden',
    },
    bucketMeterFill: {
      height: 4,
      backgroundColor: '#FFD60A',
    },
    reviveBox: {
      marginTop: 16,
      gap: 10,
      alignItems: 'stretch',
      alignSelf: 'stretch',
    },
    reviveTitle: {
      fontFamily: DISPLAY_FONT,
      fontSize: 20,
      lineHeight: lineHeightFor(20),
      color: '#FFFFFF',
      textAlign: 'center',
      letterSpacing: 2,
    },
    reviveAdBtn: {
      backgroundColor: '#1C1C2E',
      borderRadius: 16,
      borderWidth: 2,
      borderColor: '#FF9F0A',
      paddingVertical: 12,
      paddingHorizontal: 20,
      alignItems: 'center',
      gap: 2,
    },
    reviveAdText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 20,
      lineHeight: lineHeightFor(20),
      color: '#FF9F0A',
      letterSpacing: 4,
    },
    reviveAdSub: {
      fontFamily: DISPLAY_FONT,
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      color: '#FFD9A0',
      letterSpacing: 1,
    },
    reviveBucketBtn: {
      backgroundColor: '#143A2B',
      borderRadius: 16,
      borderWidth: 2,
      borderColor: '#30D158',
      paddingVertical: 10,
      alignItems: 'center',
    },
    reviveBucketText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 18,
      lineHeight: lineHeightFor(18),
      color: '#30D158',
      letterSpacing: 3,
    },
    reviveNo: {
      fontFamily: DISPLAY_FONT,
      fontSize: 15,
      lineHeight: lineHeightFor(15),
      color: 'rgba(255, 255, 255, 0.6)',
      textAlign: 'center',
      letterSpacing: 2,
    },
    shuffleBtnEmpty: {
      opacity: 0.55,
    },
    boosterArt: { width: 34, height: 34 },
    shuffleIcon: {
      fontSize: 15,
    },
    shuffleLabel: {
      fontFamily: DISPLAY_FONT,
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      color: '#FFFFFF',
      letterSpacing: 1.5,
    },
    shuffleCount: {
      minWidth: 22,
      height: 22,
      paddingHorizontal: 5,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#FFD60A',
    },
    shuffleCountEmpty: {
      backgroundColor: 'rgba(255, 255, 255, 0.25)',
    },
    shuffleCountText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      color: '#2A2100',
    },
  safe: {
    flex: 1,
    backgroundColor: theme.background,
  },
  gameContent: {
    flex: 1,
  },
  boardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boardFrame: {
    alignSelf: 'center',
    backgroundColor: theme.cardAlt,
    borderRadius: 20,
    borderWidth: FRAME_BORDER,
    borderColor: theme.border,
    padding: FRAME_PADDING,
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  // Mode intro cards (Rescue/Zen/Free): colors come from INTRO_LOOKS.
  briefingCard: {
    alignItems: 'center',
    gap: 14,
    minWidth: 290,
    maxWidth: '88%',
    borderRadius: 26,
    borderWidth: 2,
    borderBottomWidth: 6,
    paddingTop: 28,
    paddingBottom: 24,
    paddingHorizontal: 24,
    shadowColor: '#000000',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  briefingBadge: {
    position: 'absolute',
    top: -16,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  briefingBadgeText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 15,
    lineHeight: lineHeightFor(15),
    letterSpacing: 2,
  },
  briefingTitle: {
    fontFamily: DISPLAY_FONT,
    fontSize: 26,
    lineHeight: lineHeightFor(26),
    color: '#FFFFFF',
    letterSpacing: 2,
    textAlign: 'center',
  },
  briefingPortraitHalo: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  briefingPortrait: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 4,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  briefingPortraitIcon: {
    width: 66,
    height: 66,
    resizeMode: 'contain',
  },
  briefingChips: {
    flexDirection: 'row',
    gap: 12,
  },
  briefingChip: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 16,
    minWidth: 104,
  },
  briefingHeroEmoji: {
    fontSize: 60,
  },
  briefingChipValue: {
    fontFamily: DISPLAY_FONT,
    fontSize: 24,
    lineHeight: lineHeightFor(24),
  },
  briefingChipLabel: {
    fontFamily: DISPLAY_FONT,
    fontSize: 12,
    lineHeight: lineHeightFor(12),
    letterSpacing: 2,
  },
  briefingHint: {
    fontFamily: DISPLAY_FONT,
    fontSize: 15,
    lineHeight: lineHeightFor(15),
    textAlign: 'center',
  },
  briefingBtn: {
    borderBottomWidth: 4,
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 16,
    minWidth: 240,
    alignItems: 'center',
  },
  // Dark text on every mode's bright button - white on these fails AA.
  briefingBtnText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 20,
    lineHeight: lineHeightFor(20),
    letterSpacing: 4,
  },
  zenBreath: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: ZEN_MIST,
    shadowColor: ZEN_MIST,
    shadowOpacity: 0.9,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
  },
  streakRing: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
    borderWidth: 3,
    shadowOpacity: 0.9,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
  },
  boardFlash: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
  },
  calloutWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 30,
  },
  calloutText: {
    fontFamily: DISPLAY_FONT,
    letterSpacing: 3,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
  },
  calloutStreak: {
    fontFamily: DISPLAY_FONT,
    fontSize: 18,
    lineHeight: lineHeightFor(18),
    color: '#FFFFFF',
    letterSpacing: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  vignette: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: '#FF2D55',
    zIndex: 5,
  },
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    zIndex: 10,
  },
  modalCard: {
    alignItems: 'center',
    gap: 20,
    minWidth: 280,
    maxWidth: '85%',
    backgroundColor: theme.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: theme.border,
    paddingVertical: 32,
    paddingHorizontal: 28,
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  introTitle: {
    fontFamily: DISPLAY_FONT,
    fontSize: 36,
    lineHeight: lineHeightFor(36),
    color: theme.textOnCard,
    letterSpacing: 4,
  },
  introStatsRow: {
    flexDirection: 'row',
    gap: 32,
  },
  introAnimalIcon: {
    width: 56,
    height: 56,
    resizeMode: 'contain',
  },
  introStat: {
    alignItems: 'center',
    gap: 2,
  },
  introStatLabel: {
    fontFamily: DISPLAY_FONT,
    fontSize: 13,
    lineHeight: lineHeightFor(13),
    color: theme.textSecondary,
    letterSpacing: 2,
  },
  introStatValue: {
    fontFamily: DISPLAY_FONT,
    fontSize: 26,
    lineHeight: lineHeightFor(26),
    color: theme.accentOrange,
  },
  missionLine: { alignSelf: 'center', overflow: 'hidden', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: '#FFF8EC', color: '#3C2D28', fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14) },
  pausedTitle: {
    fontFamily: DISPLAY_FONT,
    fontSize: 48,
    lineHeight: lineHeightFor(48),
    color: '#FFFFFF',
    letterSpacing: 8,
    marginBottom: 8,
  },
  resumeBtn: {
    backgroundColor: '#BF5AF2',
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 14,
    shadowColor: '#FF2D55',
    shadowOpacity: 0.6,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 0 },
    elevation: 6,
    minWidth: 240,
    alignItems: 'center',
  },
  resumeText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 18,
    lineHeight: lineHeightFor(18),
    color: '#FFFFFF',
    letterSpacing: 4,
  },
  menuBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    minWidth: 240,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A3E',
    borderRadius: 14,
    backgroundColor: '#554e4e'
  },
  menuText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 15,
    lineHeight: lineHeightFor(15),
    color: '#f3f3fa',
    letterSpacing: 2,

  },
  overlayText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 42,
    lineHeight: lineHeightFor(42),
    letterSpacing: 4,
  },
  clearText: {
    color: '#30D158',
    fontSize: 28,
    textAlign: 'center',
  },
  failText: {
    color: '#FF2D55',
  },
  starsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  star: {
    fontSize: 40,
    color: '#FFD60A',
  },
  starEmpty: {
    color: 'rgba(255, 255, 255, 0.3)',
  },
  statsText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  });
}

const rushStyles = StyleSheet.create({
  endlessBar: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', marginHorizontal: 16, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 12, backgroundColor: 'rgba(30, 110, 220, 0.85)' },
  endlessText: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', letterSpacing: 1 },
  wave: { position: 'absolute', top: 8, alignSelf: 'center', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 8, borderRadius: 16, backgroundColor: 'rgba(10, 70, 170, 0.92)', borderWidth: 2, borderColor: '#FFFFFF', zIndex: 20 },
  waveTitle: { fontSize: 19, fontWeight: '900', color: '#FFFFFF', letterSpacing: 1 },
  waveHint: { fontSize: 13, fontWeight: '700', color: '#BFE0FF' },
  rushLabel: { color: '#FF9F0A' },
});
