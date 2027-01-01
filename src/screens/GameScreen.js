import AbilityIcon from '../components/AbilityIcon';
import Icon from '../components/Icon';
import RunList from '../components/RunList';
import TipCard from '../components/TipCard';
import { addRun } from '../endless';
import React, { useRef, useEffect, useMemo, useState, useCallback } from 'react';
import { View, Text, Image, StyleSheet, Animated, Easing, Platform, AccessibilityInfo } from 'react-native';
import { TouchableOpacity } from '../components/Tap';
import { BOOSTER_ART } from '../boosterArt';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Board from '../components/Board';
import HUD from '../components/HUD';
import ObjectiveBar from '../components/ObjectiveBar';
import RescueObjectiveBar from '../components/RescueObjectiveBar';
import FreeModeTimer from '../components/FreeModeTimer';
import * as Haptics from 'expo-haptics';
import ChargeBar from '../components/ChargeBar';
import WaterMeter, { METER_WIDTH } from '../components/WaterMeter';
import GameBackdrop from '../components/GameBackdrop';
import { FLOOD, floodHeadroom, FREE_MODE_SECONDS, FREE_MODE_URGENT_THRESHOLD, COMBO_CALLOUT_COLORS, ZEN_BLOOM_POINTS } from '../constants';
import { ANIMALS, iconForType, colorForType } from '../animals';
import { faceFor, friendWithFaces } from '../faces';
import { t } from '../i18n';
import { goalText } from '../components/village/AccountPanel';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../hooks/useTheme';
import PlayReward from '../components/village/PlayReward';
import { VILLAGE } from '../village/config';
import { modePalette, MODE_BACKDROPS, RESCUE_GOLD, ZEN_MIST, FREE_EMBER } from '../modeThemes';
import ZenBloomBar from '../components/ZenBloomBar';
import RescueCelebration from '../components/RescueCelebration';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';
import LeafReward from '../components/village/LeafReward';

// Single source of truth for the boardFrame's padding/border - both the style
// below and the size math in GameScreen read from these, so they can't drift
// out of sync with each other.
const FRAME_PADDING = 14;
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
      <Text style={styles.starChipText} maxFontSizeMultiplier={1.2}><Icon name="star" size={15} /> ×2</Text>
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

const METER_GAP = 6;
// Room left at each side of the board and its water meter. The meter's narrow
// tube already sits in from its own edge, so its side needs less.
const BOARD_MARGIN = 16;
const METER_MARGIN = 8;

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

// Per-mode intro card looks: cream paper with the mode's own trim and button.
const INTRO_LOOKS = {
  rescue: { card: '#FFF8EC', trim: '#4F6B2E', badgeText: '#FFFFFF', chipValue: '#3F5E2C', soft: '#5A453A', btn: '#4F7A2E', btnLip: '#35551E', btnText: '#FFFFFF' },
  zen: { card: '#FFF8EC', trim: '#1F7F78', badgeText: '#FFFFFF', chipValue: '#1F5F5A', soft: '#5A453A', btn: '#1F7F78', btnLip: '#145752', btnText: '#FFFFFF' },
  free: { card: '#FFF8EC', trim: '#A8431F', badgeText: '#FFFFFF', chipValue: '#8A3A1C', soft: '#5A453A', btn: '#C4402C', btnLip: '#8A2B1C', btnText: '#FFFFFF' },
};

// Shared shell for the Rescue/Zen/Free intros: a badge on the top edge, a
// title, a hero (portrait or big emoji), stat chips, a hint and a start
// button, all in the mode's colors - so each mode opens with its own identity
// instead of the generic level card Levels uses.
function ModeIntroCard({ styles, look, badge, title, hero, chips, chipsLabel, hint, buttonText, buttonLabel, buttonHint, onStart, children }) {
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
        {hero && (
          <Animated.View style={[styles.briefingPortraitHalo, { backgroundColor: `${look.trim}2E`, transform: [{ scale: heroBounce }] }]}>
            {hero}
          </Animated.View>
        )}
        <View style={styles.briefingChips} accessible accessibilityLabel={chipsLabel}>
          {chips.map(chip => (
            <View key={chip.key} style={styles.briefingChip}>
              <Text accessible={false} style={[styles.briefingChipValue, { color: look.chipValue }]}>{chip.value}</Text>
              <Text accessible={false} style={[styles.briefingChipLabel, { color: look.soft }]}>{chip.label}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.briefingHint, { color: look.soft }]} maxFontSizeMultiplier={1.3}>{hint}</Text>
        {children}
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
      <Text style={rushStyles.endlessText} allowFontScaling={false}><Icon name="timer" size={18} /> {clockText(seconds)}</Text>
      <Text style={rushStyles.endlessText} allowFontScaling={false}>{t('endless.speed', { n: speed + 1 })}</Text>
    </View>
  );
}

// "Watch an ad: start with +1 bucket" on the Levels / Rescue intro. Shown once
// per intro; gone after use, and when the daily cap is reached.
function BonusBucketButton({ styles, adBoost }) {
  const [used, setUsed] = useState(false);
  if (!adBoost?.canStartBucket && !used) return null;
  if (used) return <Text style={styles.introStatLabel} accessibilityLiveRegion="polite"><Image source={BOOSTER_ART.moves} style={{ width: 18, height: 18 }} /> {t('ad.bucketAdded')}</Text>;
  return (
    <TouchableOpacity
      style={styles.resumeBtn}
      onPress={() => adBoost.startBucket(() => setUsed(true))}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={t('ad.startBucket')}
    >
      <Text style={styles.resumeText}><Icon name="ad" /> {t('ad.startBucket')}</Text>
    </TouchableOpacity>
  );
}

function IntroOverlay({ styles, mode, level, config, freeBestScore, zenBestScore, endlessBest, onStart, adBoost = null }) {
  if (mode === 'endless') {
    // With past runs to show, the record takes the picture's and chips' place.
    const played = !!endlessBest?.runs?.length || endlessBest?.score > 0;
    const runs = endlessBest?.runs ?? (played ? addRun(endlessBest, { id: 0, score: 0, seconds: 0 }).runs : []);
    return (
      <ModeIntroCard
        styles={styles}
        look={INTRO_LOOKS.free}
        badge={<><AbilityIcon kind="wave" size={18} /> {t('endless.badge')}</>}
        title={t('endless.title')}
        hero={!played && <AbilityIcon kind="wave" size={72} />}
        chips={played ? [] : [
          { key: 'score', value: '0', label: t('common.best') },
          { key: 'time', value: clockText(0), label: t('endless.survived') },
        ]}
        chipsLabel={t('endless.hint')}
        hint={t('endless.hint')}
        buttonText={t('common.start')}
        buttonLabel={t('common.start')}
        buttonHint={t('endless.hint')}
        onStart={onStart}
      >
        <RunList runs={runs} />
      </ModeIntroCard>
    );
  }
  if (mode === 'zen') {
    return (
      <ModeIntroCard
        styles={styles}
        look={INTRO_LOOKS.zen}
        badge={`🌙 ${t('zen.badge')}`}
        title={t('zen.title')}
        hero={<Image source={require('../../assets/village/zen_logo.png')} style={{ width: 96, height: 96 }} resizeMode="contain" accessible={false} />}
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
      mission.fast && { key: 'fast', value: <Icon name="fast" size={24} />, label: t('mission.fast') },
    ].filter(Boolean);
    return (
      <ModeIntroCard
        styles={styles}
        look={INTRO_LOOKS.rescue}
        badge={<><Icon name="medal" size={18} /> {mission ? t('mission.badge') : t('rescue.badge', { n: level })}</>}
        title={t('rescue.title', goal)}
        hero={(
          <View style={[styles.briefingPortrait, { borderColor: colorForType(config.targetType) }]}>
            <Image source={iconForType(config.targetType)} style={styles.briefingPortraitIcon} />
          </View>
        )}
        chips={[
          { key: 'target', value: <><Icon name="target" size={22} /> {config.targetCount}</>, label: t('rescue.toRescue') },
          { key: 'water', value: <><AbilityIcon kind="wave" size={22} /> {floodHeadroom(FLOOD.startRows)}</>, label: t('intro.water') },
          ...rules,
        ]}
        chipsLabel={[t('rescue.goalA11y', goal), ...rules.map(r => (r.key === 'blasts' ? `${r.label} ${mission.blasts}` : r.label))].join('. ')}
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
        hero={<Icon name="timer" size={72} />}
        chips={[
          { key: 'time', value: timeLabel, label: t('free.onTheClock') },
          { key: 'best', value: freeBestScore.toLocaleString(), label: t('common.best') },
          { key: 'water', value: <>🚫<AbilityIcon kind="wave" size={22} /></>, label: t('free.noWater') },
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
            <Text accessible={false} style={styles.introStatValue}><AbilityIcon kind="wave" size={18} /> {floodHeadroom(FLOOD.startRows)}</Text>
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
    <Animated.View
      pointerEvents="none"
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
    >
      <Icon name="oops" size={120} />
    </Animated.View>
    {!reduceMotion && [-1, 1].map(side => (
      <Animated.View
        key={side}
        pointerEvents="none"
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
      >
        <Icon name="oops" size={56} />
      </Animated.View>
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
        <Image source={faceFor(taunt.type, 'happy')} style={styles.tauntIcon} resizeMode="contain" />
      </Animated.View>
      <View style={styles.tauntBubble}>
        <View style={styles.tauntTail} />
        <Text style={styles.tauntText} allowFontScaling={false}>{text}</Text>
        {taunt.waterUp > 0 && <Text style={styles.tauntCost} allowFontScaling={false}><AbilityIcon kind="wave" size={16} /> {t('taunt.waterUp', { n: taunt.waterUp })}</Text>}
      </View>
    </Animated.View>
    </>
  );
}

function announceTaunt(text, waterUp) {
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(waterUp > 0 ? `${text} ${t('taunt.waterUpA11y', { n: waterUp })}` : text);
}

function ComboCallout({ styles, tier, streak, reduceMotion, word: customWord = null, color: customColor = null, calm = false }) {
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
  const size = (calm ? 40 : 58) + Math.min(tier, 5) * (calm ? 4 : 6);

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
        style={[styles.calloutText, { color, fontSize: size, textShadowColor: color }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        allowFontScaling={false}
        accessible={false}
      >
        {word}
      </Text>
      {streak >= 2 && !customWord && (
        <Text style={styles.calloutStreak} allowFontScaling={false}><Icon name="fire" size={20} /> {t('common.streak', { n: streak })}</Text>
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
  paused, togglePause, returnToMenu, tips,
  levelStats,
  leavesEarned = 0,
  celebration, zooRescued, onFinishCelebration,
  result = null, onNext = null, onVillage, puzzleOnly = false,
  shuffles = 0, onShuffle,
  buckets = 0, rewardMeter = 0, charges = {}, playReward = 0, endlessLeaves = null, giftBuckets = 0, onBucket, onOpenShop, onBucketAd = null, bucketRows = FLOOD.bucketDrainRows,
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
      ice: { word: t('rush.ice'), color: '#A8E4FF' },
      rock: { word: t('rush.rock'), color: '#D0CDD6' },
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
  const calm = mode === 'zen'; // Zen keeps everything gentle
  const onCascadeStep = useCallback((step) => {
    const bigMatch = step.runs.some(r => r.length >= 4);
    if (step.cascadeIndex === 0 && !bigMatch) return;
    calloutNonce.current += 1;
    setCallout({ nonce: calloutNonce.current, tier: step.cascadeIndex });

    // The buzz grows with the chain (the first match buzzes in useGame).
    if (!calm && step.cascadeIndex > 0) {
      Haptics.impactAsync(step.cascadeIndex >= 2 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium);
    }
    if (reduceMotion) return;
    // One soft flash per step; steps are far enough apart not to strobe.
    flash.setValue(calm ? 0.15 : Math.min(0.2 + step.cascadeIndex * 0.12, 0.55));
    Animated.timing(flash, { toValue: 0, duration: 350, useNativeDriver: true }).start();
    if (!calm && step.cascadeIndex >= 1) {
      const mag = Math.min(4 + step.cascadeIndex * 3, 16);
      Animated.sequence([
        Animated.timing(shakeX, { toValue: mag, duration: 40, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: -mag, duration: 60, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: mag / 2, duration: 50, useNativeDriver: true }),
        Animated.timing(shakeX, { toValue: 0, duration: 40, useNativeDriver: true }),
      ]).start();
    }
  }, [reduceMotion, calm]);

  // Danger: HURRY! slams in, and the board trembles in short bursts.
  const inDanger = floodDanger && phase === 'playing' && !paused;
  const tremble = useRef(new Animated.Value(0)).current;
  const boardShift = useRef(Animated.add(shakeX, tremble)).current;
  useEffect(() => {
    if (!floodDanger || lastChance) return;
    calloutNonce.current += 1;
    setCallout({ nonce: calloutNonce.current, tier: 5, word: t('flood.hurry'), color: '#FF453A' });
  }, [floodDanger]);
  useEffect(() => {
    if (!inDanger || reduceMotion) return;
    const step = (toValue) => Animated.timing(tremble, { toValue, duration: 45, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(3), step(-3), step(2), step(-2), step(0), Animated.delay(550)]));
    loop.start();
    return () => { loop.stop(); tremble.setValue(0); };
  }, [inDanger, reduceMotion]);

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
  const boardMaxWidth = Math.max(0, boardArea.width - BOARD_MARGIN - (flood ? METER_MARGIN : BOARD_MARGIN) - frameChrome - (flood ? METER_WIDTH + METER_GAP : 0));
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
          Animated.timing(vignetteOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
          Animated.timing(vignetteOpacity, { toValue: 0.25, duration: 450, useNativeDriver: true }),
        ])
      );
      loopRef.current = loop;
      loop.start();
    } else {
      // Reduce Motion: hold the vignette at its peak instead of pulsing, so the
      // low-moves/low-time cue still shows without the rhythmic flashing.
      Animated.timing(vignetteOpacity, { toValue: urgentAndPlaying ? 0.7 : 0, duration: 300, useNativeDriver: true }).start();
    }
  }, [mode, floodDanger, freeTimeLeft <= FREE_MODE_URGENT_THRESHOLD, phase, paused, reduceMotion]);

  const isDisabled = phase !== 'playing' || paused;
  // A first-time tip holds the game, water and clocks included, until it's read.
  const [tip, setTip] = useState(null);
  const wantedTip = phase !== 'playing' || !tips ? null
    : tips.wants('puzzle') ? 'puzzle'
    : tips.wants('charge') && board?.some(row => row.some(cell => cell?.special)) ? 'charge'
    : null;
  useEffect(() => {
    if (tip || paused || !wantedTip) return;
    setTip(wantedTip);
    togglePause();
  }, [tip, paused, wantedTip]);
  const closeTip = (close) => {
    close();
    setTip(null);
    togglePause();
  };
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
      {mode === 'levels' ? (
        // The goal card's picture, softened so the board and score read.
        <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
          <Image source={require('../../assets/village/village_bg_moonshroom.png')} style={styles.backdropArt} resizeMode="cover" />
          <View style={styles.backdropVeil} />
        </View>
      ) : (
        <GameBackdrop variant={MODE_BACKDROPS[mode]} />
      )}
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

        {/* What's being earned, above the board: the bottom bar is for buttons. */}
        <View style={styles.statusRow}>
            {!puzzleOnly && (
            <View
              style={styles.rewardChip}
              accessible
              accessibilityLabel={mode === 'endless' && endlessLeaves != null
                ? t('play.endless', { percent: Math.round(rewardMeter * 100), have: endlessLeaves, max: VILLAGE.endless.dailyCap })
                : t('play.meter', { percent: Math.round(rewardMeter * 100), ...VILLAGE.play })}
            >
              <View style={styles.rewardTexts}>
                <Text style={styles.shuffleLabel} maxFontSizeMultiplier={1.2}><Icon name="star" size={15} /> {playReward * VILLAGE.play.xp} XP</Text>
                {mode === 'endless' && endlessLeaves != null && (
                  <Text style={styles.shuffleLabel} maxFontSizeMultiplier={1.2}>🍃 {endlessLeaves}/{VILLAGE.endless.dailyCap}</Text>
                )}
              </View>
              <View style={[styles.bucketMeterTrack, styles.rewardTrack]}>
                <View style={[styles.bucketMeterFill, { width: `${Math.round(rewardMeter * 100)}%` }]} />
              </View>
            </View>
            )}
            {featuredType != null && (
              <FeaturedChip styles={styles} type={featuredType} bonus={featuredBonus} reduceMotion={reduceMotion} />
            )}
        </View>

        {config?.types && <ChargeBar types={config.types} charges={charges} level={mode === 'levels' ? level : null} />}

        <View style={[styles.boardContainer, flood && styles.boardWithMeter]} onLayout={onBoardContainerLayout}>
          {flood && boardArea.height > 0 && (
            <WaterMeter rows={flood.rows} height={Math.round(boardArea.height * 0.82)} danger={floodDanger} frozen={flood.frozenLeft > 0} shield={flood.shield} slowed={flood.slowLeft > 0} reduceMotion={reduceMotion} />
          )}
          {boardArea.width > 0 && boardArea.height > 0 && (
            <Animated.View
              style={[
                styles.boardFrame,
                palette && { backgroundColor: palette.frame, borderColor: palette.frameBorder },
                { opacity: boardReveal, transform: [{ translateX: boardShift }] },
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
                worried={floodDanger || lastChance}
                phase={phase}
                paused={paused}
                pendingResolution={pendingResolution}
                onSwap={attemptSwap}
                onResolutionDone={finishResolution}
                onCascadeStep={onCascadeStep}
                highlightType={isRescue ? config.targetType : null}
                featuredType={featuredType}
                calm={calm}
                hintAfter={mode === 'levels' && level === 1 ? 2000 : 4000}
              />
              <Animated.View pointerEvents="none" style={[styles.boardFlash, { opacity: flash }]} />
            </Animated.View>
          )}
          {flood?.surgeWarn > 0 && !lastChance && phase === 'playing' && (
            <View pointerEvents="none" style={rushStyles.wave} accessibilityLiveRegion="polite">
              <Text style={rushStyles.waveTitle} allowFontScaling={false}><AbilityIcon kind="wave" size={24} /> {t('rush.wave')} {Math.ceil(flood.surgeWarn)}</Text>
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
              calm={calm}
              reduceMotion={reduceMotion}
            />
          )}
        </View>

        <View style={styles.boosterBar}>
            {flood && !config.mission?.noBucket && (
              <TouchableOpacity
                style={[styles.bucketBtn, buckets + giftBuckets <= 0 && !onBucketAd && styles.shuffleBtnEmpty, floodDanger && buckets + giftBuckets > 0 && styles.bucketBtnUrgent]}
                onPress={buckets + giftBuckets > 0 ? onBucket : onBucketAd || onOpenShop || onBucket}
                disabled={(buckets + giftBuckets <= 0 && !onOpenShop && !onBucketAd) || phase !== 'playing' || paused}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={buckets + giftBuckets <= 0 && onBucketAd ? t('over.continueA11y', { n: FLOOD.reviveDrainRows }) : t('bucket.a11y', { n: buckets + giftBuckets, rows: bucketRows.toLocaleString() })}
                accessibilityHint={t('bucket.hint', { rows: bucketRows.toLocaleString() })}
                accessibilityState={{ disabled: (buckets + giftBuckets <= 0 && !onOpenShop && !onBucketAd) || phase !== 'playing' || paused }}
              >
                <Image source={BOOSTER_ART.moves} style={styles.boosterArt} />
                <View>
                  <Text style={[styles.shuffleLabel, rushMult > 1 && rushStyles.rushLabel]} maxFontSizeMultiplier={1.2}>
                    {rushMult > 1 ? t('rush.chip', { n: rushMult }) : t('bucket.label')}
                  </Text>
                </View>
                <View style={[styles.shuffleCount, buckets + giftBuckets <= 0 && styles.shuffleCountEmpty]}>
                  <Text style={styles.shuffleCountText} maxFontSizeMultiplier={1.2}>{buckets + giftBuckets <= 0 && onBucketAd ? <Icon name="ad" size={18} /> : buckets + giftBuckets}</Text>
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
                <Text style={styles.shuffleCountText} maxFontSizeMultiplier={1.2}>{shuffles > 0 ? shuffles : <Icon name="gift" size={18} />}</Text>
              </View>
            </TouchableOpacity>
            )}
          </View>
      </View>

      <Animated.View
        style={[styles.vignette, { opacity: vignetteOpacity }]}
        pointerEvents="none"
      />

      {paused && !tip && <PauseOverlay styles={styles} onResume={togglePause} onMenu={returnToMenu} />}
      {tip && <TipCard id={tip} onDone={() => closeTip(() => tips.done(tip))} onSkipAll={() => closeTip(tips.skipAll)} />}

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
            <LeafReward amount={puzzleOnly ? 0 : leavesEarned} />
            <PlayReward fills={puzzleOnly ? 0 : playReward} />
          </View>
        </View>
      )}
      {/* What the win moved, and where to go. */}
      {phase === 'result' && !paused && (
        <View style={styles.overlay}>
          <View style={styles.modalCard} accessibilityViewIsModal>
            <Text style={[styles.overlayText, styles.clearText]} accessibilityRole="header">
              {t(config.mission ? 'result.mission' : 'end.levelComplete')}
            </Text>
            <LeafReward amount={puzzleOnly ? 0 : leavesEarned} />
            <PlayReward fills={puzzleOnly ? 0 : playReward} />
            {result && (
              <>
                <Text style={styles.introStatLabel}>
                  {t('village.account.title', { n: result.level })}{result.xp > 0 ? ` · +${result.xp} XP` : ''}
                </Text>
                <View style={styles.xpTrack} accessible accessibilityLabel={result.top ? t('village.account.max') : t('village.account.xp', { n: result.have, max: result.need })}>
                  <View style={[styles.xpBar, { width: `${result.top ? 100 : Math.min(100, (result.have / result.need) * 100)}%` }]} />
                </View>
                {result.animal != null && (
                  <View style={styles.resultRow}>
                    <Image source={faceFor(result.animal, 'happy')} style={styles.resultAnimal} />
                    <Text style={styles.introStatLabel}>{t('result.joined', { name: t('animal.name', { type: result.animal }) })}</Text>
                  </View>
                )}
                {result.ready.length > 0 && (
                  <View style={styles.resultReady}>
                    <Text style={styles.introStatLabel}>{t('result.ready')}</Text>
                    {result.ready.map(goal => <Text key={goal.id} style={styles.introStatLabel}><Icon name="done" size={15} /> {goalText(goal)}</Text>)}
                  </View>
                )}
              </>
            )}
            {onNext && !config.mission && (
              <TouchableOpacity style={styles.resumeBtn} onPress={onNext} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={t('result.next')}>
                <Text style={styles.resumeText}>{t('result.next')}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.resultVillage} onPress={onVillage} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={t(puzzleOnly ? 'result.home' : 'result.village')}>
              <Text style={styles.introStatLabel}>{!puzzleOnly && <><Icon name="residents" size={16} /> </>}{t(puzzleOnly ? 'result.home' : 'result.village')}</Text>
            </TouchableOpacity>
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
            <Image source={faceFor(friendWithFaces(config.targetType ?? config.featured), 'crying')} style={styles.resultAnimal} accessible={false} />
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
                    <Text style={styles.reviveAdText}><Icon name="ad" size={20} /> {t('over.continue')}</Text>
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
                    <Text style={styles.reviveBucketText}><Image source={BOOSTER_ART.moves} style={{ width: 22, height: 22 }} /> {t('over.useMoves', { n: FLOOD.reviveDrainRows })}</Text>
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
    // Above the board; the +N from today's star floats over what's higher.
    statusRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingBottom: 2, zIndex: 2 },
    rewardTexts: { flexDirection: 'row', gap: 8 },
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
      zIndex: 19,
    },
    tauntThumbSmall: {
      position: 'absolute',
      top: '30%',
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
      backgroundColor: '#6B3E26',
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
      backgroundColor: '#4F7A2E',
      borderBottomWidth: 3,
      borderBottomColor: '#35551E',
    },
    bucketBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingLeft: 10,
      paddingRight: 5,
      paddingVertical: 3,
      borderRadius: 15,
      backgroundColor: '#1F7F78',
      borderBottomWidth: 3,
      borderBottomColor: '#145752',
    },
    bucketBtnUrgent: {
      backgroundColor: '#C4402C',
      borderBottomColor: '#8E221B',
    },
    rewardChip: { minWidth: 76, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 15, backgroundColor: '#6B3E26', borderBottomWidth: 3, borderBottomColor: '#4A2A19' },
    rewardTrack: { alignSelf: 'stretch' },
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
      color: '#3C2D28',
      textAlign: 'center',
      letterSpacing: 2,
    },
    reviveAdBtn: {
      backgroundColor: '#F4A93C',
      borderRadius: 16,
      borderWidth: 2,
      borderColor: '#6B3E26',
      paddingVertical: 12,
      paddingHorizontal: 20,
      alignItems: 'center',
      gap: 2,
    },
    reviveAdText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 20,
      lineHeight: lineHeightFor(20),
      color: '#3C2D28',
      letterSpacing: 4,
    },
    reviveAdSub: {
      fontFamily: DISPLAY_FONT,
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      color: '#3C2D28',
      letterSpacing: 1,
    },
    reviveBucketBtn: {
      backgroundColor: '#1F7F78',
      borderRadius: 16,
      borderWidth: 2,
      borderColor: '#145752',
      paddingVertical: 10,
      alignItems: 'center',
    },
    reviveBucketText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 18,
      lineHeight: lineHeightFor(18),
      color: '#FFFFFF',
      letterSpacing: 3,
    },
    reviveNo: {
      fontFamily: DISPLAY_FONT,
      fontSize: 15,
      lineHeight: lineHeightFor(15),
      color: '#6B564C',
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
    paddingHorizontal: BOARD_MARGIN,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boardWithMeter: { flexDirection: 'row', gap: METER_GAP, paddingLeft: METER_MARGIN },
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
    color: '#3C2D28',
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
    backgroundColor: '#F7E6CC',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 16,
    minWidth: 104,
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
    backgroundColor: '#FFF3B0',
  },
  calloutWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 30,
  },
  calloutText: {
    alignSelf: 'stretch',
    textAlign: 'center',
    paddingHorizontal: 12,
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
    borderWidth: 16,
    borderColor: 'rgba(255, 45, 85, 0.75)',
    backgroundColor: 'rgba(255, 45, 85, 0.08)',
    zIndex: 5,
  },
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(40, 28, 22, 0.6)',
    zIndex: 10,
  },
  modalCard: {
    alignItems: 'center',
    gap: 20,
    minWidth: 280,
    maxWidth: '85%',
    backgroundColor: theme.card,
    borderRadius: 24,
    borderWidth: 3,
    borderBottomWidth: 7,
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
  xpTrack: { alignSelf: 'stretch', height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: '#E6CFA8' },
  xpBar: { height: '100%', backgroundColor: '#4F7A2E' },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultAnimal: { width: 40, height: 40 },
  resultReady: { alignItems: 'center', gap: 2 },
  resultVillage: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20 },
  backdropArt: { width: '100%', height: '100%' },
  backdropVeil: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255, 248, 236, 0.28)' },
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
    color: '#000000',
    letterSpacing: 8,
    marginBottom: 8,
  },
  resumeBtn: {
    backgroundColor: '#C4402C',
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 14,
    shadowColor: '#6B3E26',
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
    borderColor: '#6B3E26',
    borderRadius: 14,
    backgroundColor: '#FFF8EC',
  },
  menuText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 15,
    lineHeight: lineHeightFor(15),
    color: '#3C2D28',
    letterSpacing: 2,

  },
  overlayText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 42,
    lineHeight: lineHeightFor(42),
    letterSpacing: 4,
  },
  clearText: {
    color: '#3F6B22',
    fontSize: 28,
    textAlign: 'center',
  },
  failText: {
    color: '#A52A22',
  },
  starsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  star: {
    fontSize: 40,
    color: '#E0A100',
  },
  starEmpty: {
    color: 'rgba(107, 62, 38, 0.25)',
  },
  statsText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  });
}

const rushStyles = StyleSheet.create({
  endlessBar: { flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', marginHorizontal: 16, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 12, backgroundColor: 'rgba(107, 62, 38, 0.95)' },
  endlessText: { fontSize: 17, fontWeight: '800', color: '#FFFFFF', letterSpacing: 1 },
  wave: { position: 'absolute', top: 8, alignSelf: 'center', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 8, borderRadius: 16, backgroundColor: 'rgba(10, 70, 170, 0.92)', borderWidth: 2, borderColor: '#FFFFFF', zIndex: 20 },
  waveTitle: { fontSize: 19, fontWeight: '900', color: '#FFFFFF', letterSpacing: 1 },
  waveHint: { fontSize: 13, fontWeight: '700', color: '#BFE0FF' },
  rushLabel: { color: '#FF9F0A' },
});
