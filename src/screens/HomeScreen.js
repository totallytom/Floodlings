import AbilityIcon from '../components/AbilityIcon';
import { DEV_TOOLS } from '../shots';
import Icon from '../components/Icon';
import React, { useRef, useEffect, useState, useMemo } from 'react';
import { View, Text, Image, StyleSheet, Animated, Easing, ScrollView, Alert, Linking, Modal, DevSettings } from 'react-native';
import { TouchableOpacity } from '../components/Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SettingsModal, { LanguageModal } from '../components/SettingsModal';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { askProgress, isHeld } from '../progressHold';
import StatsModal from '../components/StatsModal';
import ZooModal from '../components/ZooModal';
import DailyGiftModal from '../components/DailyGiftModal';
import HowItWorks from '../components/HowItWorks';
import { useTheme } from '../hooks/useTheme';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { CROSS_PROMO_GAMES, featuredPromo, storeUrlFor } from '../crossPromo';
import { iconForType } from '../animals';
import { Awning } from '../components/Cozy';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';
import BadgeCard from '../components/BadgeCard';

// What changed in this build. Shown only in debug builds (see DEV NOTES button).
const DEV_NOTES = [
  { title: 'New: Animal Powers screen', items: [
    'Button on Home showing what each animal\'s power tile does.',
  ] },
  { title: 'New: more intensity', items: [
    'Water speeds up 6% every 30 s (from level 6).',
    'Panic mode near the top: heartbeat, buzz, faster music, red pulse.',
    'Combo rush: quick matches fill the bucket meter up to 1.6x faster.',
    'Surge waves (from level 10): make a 4+ match or cascade in 5 s to block.',
    'Driftwood (from level 14): pins a tile until you match next to it.',
    'Endless Flood mode, with a local best score and time.',
  ] },
  { title: 'Rising Flood', items: [
    'Water rises over time; a bad swipe makes it jump. Matches never lower it.',
    'Buckets drain 2 rows: earn one per 40 cleared tiles, from daily gifts, or from the shop.',
    'Last chance: the final row crawls for 6 s; a bucket or capybara can save you.',
    'Match 4+ makes a special tile: penguin freezes, lion clears a row, capybara floats, others blast 3x3.',
    'Game Over offers a rewarded ad to revive. Loss-streak assist after 3 losses on one level.',
    'Free Mode was removed from the menu; Zen has no water.',
  ] },
  { title: 'Home and map', items: [
    'Home is the village. Play Level shows the modes: Levels, Zen, Species Rescue, Endless Flood.',
    'Level map: habitat backgrounds (meadow, arctic), wooden title sign, items box, red back button, Shop button, next-world teaser.',
    'Background music + calm water ambience; music loop restart fix.',
  ] },
  { title: 'Shop (needs a new native build)', items: [
    'RevenueCat: remove_ads_v2, buckets_small, buckets_large, starter_pack_v2 (non-consumable).',
    'Hidden in release builds until Remote Config shop_enabled is true and products load; debug builds show it with fake prices.',
    'Remote Config tunes water speed, bucket size and level targets (clamped to safe ranges).',
  ] },
  { title: 'Still to do', items: [
    'Create store products, set RevenueCat keys, bump build, test with sandbox accounts.',
    'More habitat art: savanna, forest, jungle, shore.',
  ] },
];

// Levels cleared before the other ways to play show up.
const MODES_AFTER = 3;

export default function HomeScreen({ onReplayTips, puzzleOnly = false, onTogglePuzzleOnly,
  onPlayEndless, endlessBest, onOpenShop, highScore, onPlay, onOpenMap, onRestart, bestLevel, levelsProgress, levelsStars,
  freeBestScore, onPlayFree,
  zenBestScore, onPlayZen,
  rescueBestScore, onPlayRescue, onRestartRescue, rescueBestLevel, rescueProgress, rescueStars,
  audio, changeAudio, villagers,
  settingsOpen, setSettingsOpen, languageChoice, onChangeLanguage,
  zooRescued, zooTotal, puzzleAt, levelsCleared = 0,
  rewards, giftAutoShown, onGiftAutoShown, adBoost,
  reminders, featuredAnimal, research,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [statsVisible, setStatsVisible] = useState(false);
  const [zooVisible, setZooVisible] = useState(false);
  const [giftVisible, setGiftVisible] = useState(false);
  const [rulesVisible, setRulesVisible] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  // Debug builds: whether the real save is set aside for a beginner run.
  const [held, setHeld] = useState(false);
  useEffect(() => { if (__DEV__) isHeld(AsyncStorage).then(setHeld, () => {}); }, []);
  const swapProgress = () => Alert.alert(
    held ? 'Bring back your progress?' : 'Play as a new player?',
    held ? 'This beginner run is thrown away and your own game returns.' : 'Your progress is set aside, not deleted. Restore it from this menu whenever you like.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: held ? 'Restore' : 'Start fresh', onPress: () => askProgress(AsyncStorage, held ? 'restore' : 'start').then(() => DevSettings.reload()) },
    ],
  );
  const giftReady = !!rewards?.loaded && rewards.status.available;

  // Open the daily gift by itself the first time Home shows with one waiting
  // (once per app session). A short delay lets the screen settle first.
  useEffect(() => {
    if (!giftReady || giftAutoShown) return;
    const timer = setTimeout(() => {
      onGiftAutoShown?.();
      setGiftVisible(true);
    }, 600);
    return () => clearTimeout(timer);
  }, [giftReady, giftAutoShown]);
  const reduceMotion = useReduceMotion();

  // Slow "breathing" on the zoo button so it reads as something to tap, not
  // just a counter. Off with Reduce Motion.
  const zooPulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) {
      zooPulse.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(zooPulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(zooPulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(1400),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion]);
  // The Play button breathes gently too (a touch slower than the zoo's).
  const playPulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) {
      playPulse.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(playPulse, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(playPulse, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion]);
  const playScale = playPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });
  const zooScale = zooPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  const [menuOpen, setMenuOpen] = useState(false);
  const insets = useSafeAreaInsets();
  // Keeps the pop-ups clear of the notch and home bar.
  const safe = { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 };
  const [modesOpen, setModesOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const pickMode = (fn) => { setModesOpen(false); fn?.(); };

  const hasLevelsProgress = levelsProgress.level > 1 || levelsProgress.score > 0;
  const hasRescueProgress = rescueProgress.level > 1 || rescueProgress.score > 0;
  // First-timers get the how-to-play hint at the bottom; once someone has
  // played, that slot shows the cross-promo card instead - the home screen
  // can't fit both without scrolling once the progress UI is showing.
  const isNewPlayer = !hasLevelsProgress && !hasRescueProgress && highScore === 0;
  const promo = featuredPromo();

  // Stars are kept either way - starting over only moves the checkpoint back
  // to level 1, so replaying can still improve old ratings.
  const confirmStartOver = () => {
    const buttons = [{ text: t('home.startOverCancel'), style: 'cancel' }];
    if (hasLevelsProgress) buttons.push({ text: t('home.startOverLevels', { n: levelsProgress.level }), style: 'destructive', onPress: onRestart });
    if (hasRescueProgress) buttons.push({ text: t('home.startOverRescue', { n: rescueProgress.level }), style: 'destructive', onPress: onRestartRescue });
    Alert.alert(t('home.startOverTitle'), t('home.startOverBody'), buttons);
  };

  // The home menu, drawn over the village: one button in the top left corner
  // that opens a labelled list, and Play along the bottom. A plain view, not a
  // Modal, so the sheets it opens don't have to wait for another to close.
  const open = (fn) => () => { setMenuOpen(false); fn(); };
  const row = (icon, label, onPress, extra) => (
    <TouchableOpacity style={styles.menuRow} onPress={open(onPress)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={label}>
      <Text style={styles.menuIcon} allowFontScaling={false}>{icon}</Text>
      <Text style={styles.menuLabel} maxFontSizeMultiplier={1.2}>{label}</Text>
      {extra}
    </TouchableOpacity>
  );

  // Each card shows its mode's colour; on the puzzle-only page it frames the card too.
  const tint = (color) => puzzleOnly && { borderColor: color };

  // New players start with Levels alone; the rest open after a few clears, or
  // at once for anyone who has already played them.
  const allModes = levelsCleared >= MODES_AFTER || hasRescueProgress || rescueBestScore > 0 || zenBestScore > 0 || endlessBest?.score > 0 || freeBestScore > 0;
  const modeCards = (
    <>
    <TouchableOpacity
      style={[styles.modeCard, tint('#A8392A')]}
      onPress={() => pickMode(onOpenMap || onPlay)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={t('modes.levels')}
      accessibilityHint={hasLevelsProgress ? t('home.continueHint') : t('home.playHint')}
    >
      <View style={[styles.modeCardArt, { backgroundColor: '#A8392A' }]}>
        <Icon name="star" size={46} />
      </View>
      <View style={styles.modeCardBody}>
        <Text style={styles.modeCardName} maxFontSizeMultiplier={1.2}>{t('modes.levels')}</Text>
        <Text style={styles.modeCardDesc} maxFontSizeMultiplier={1.2}>{t('modes.levelsDesc')}</Text>
        <Text style={styles.modeCardBest} maxFontSizeMultiplier={1.2}>{t('common.levelN', { n: levelsProgress.level })}</Text>
      </View>
    </TouchableOpacity>

    {!allModes && <Text style={styles.modeCardDesc} maxFontSizeMultiplier={1.2}>{t('modes.later', { n: MODES_AFTER })}</Text>}
    {allModes && <>
    <TouchableOpacity
      style={[styles.modeCard, tint('#2A8C84')]}
      onPress={() => pickMode(onPlayZen)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={t('home.zenA11y')}
      accessibilityHint={t('home.zenHint')}
    >
      <View style={[styles.modeCardArt, { backgroundColor: '#2A8C84' }]}>
        <Image source={require('../../assets/village/zen_logo.png')} style={{ width: 46, height: 46 }} resizeMode="contain" accessible={false} />
      </View>
      <View style={styles.modeCardBody}>
        <Text style={styles.modeCardName} maxFontSizeMultiplier={1.2}>{t('home.zen')}</Text>
        <Text style={styles.modeCardDesc} maxFontSizeMultiplier={1.2}>{t('modes.zenDesc')}</Text>
        {zenBestScore > 0 && (
          <Text style={styles.modeCardBest} maxFontSizeMultiplier={1.2}>{t('home.bestLine', { score: zenBestScore.toLocaleString() })}</Text>
        )}
      </View>
    </TouchableOpacity>

    <TouchableOpacity
      style={[styles.modeCard, tint('#D9922E')]}
      onPress={() => pickMode(onPlayRescue)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={hasRescueProgress ? t('home.rescueContinueA11y', { n: rescueProgress.level }) : t('home.rescueA11y')}
      accessibilityHint={t('home.rescueHint')}
    >
      <View style={[styles.modeCardArt, { backgroundColor: '#D9922E' }]}>
        <Image source={iconForType(0)} style={styles.modeCardImage} resizeMode="contain" />
      </View>
      <View style={styles.modeCardBody}>
        <Text style={styles.modeCardName} maxFontSizeMultiplier={1.2}>{t('home.rescue')}</Text>
        <Text style={styles.modeCardDesc} maxFontSizeMultiplier={1.2}>{t('modes.rescueDesc')}</Text>
        {(rescueBestScore > 0 || hasRescueProgress) && (
          <Text style={styles.modeCardBest} maxFontSizeMultiplier={1.2}>{t('home.rescueInfo', { n: rescueProgress.level, score: rescueBestScore.toLocaleString() })}</Text>
        )}
      </View>
    </TouchableOpacity>

    <TouchableOpacity
      style={[styles.modeCard, tint('#3D74A8')]}
      onPress={() => pickMode(onPlayEndless)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={t('endless.title')}
      accessibilityHint={t('endless.hint')}
    >
      <View style={[styles.modeCardArt, { backgroundColor: '#3D74A8' }]}>
        <AbilityIcon kind="wave" size={46} />
      </View>
      <View style={styles.modeCardBody}>
        <Text style={styles.modeCardName} maxFontSizeMultiplier={1.2}>{t('endless.title')}</Text>
        <Text style={styles.modeCardDesc} maxFontSizeMultiplier={1.2}>{t('endless.desc')}</Text>
        {endlessBest?.score > 0 && (
          <Text style={styles.modeCardBest} maxFontSizeMultiplier={1.2}>{t('home.bestLine', { score: endlessBest.score.toLocaleString() })}</Text>
        )}
      </View>
    </TouchableOpacity>
    </>}
    </>
  );

  const startOver = (hasLevelsProgress || hasRescueProgress) && (
    <TouchableOpacity
      onPress={() => { setModesOpen(false); confirmStartOver(); }}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={t('home.startOverA11y')}
      accessibilityHint={t('home.startOverHint')}
      hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
    >
      <Text style={styles.startOverText}>{t('home.startOver')}</Text>
    </TouchableOpacity>
  );

  // Without the village, the home screen is the list of ways to play, then
  // the studio's other games.
  const games = CROSS_PROMO_GAMES.filter(storeUrlFor);
  const section = (title, children) => (
    <View style={styles.section}>
      <Awning inset={14} />
      <Text style={styles.modesTitle} accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
  const puzzlePage = (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[styles.pageContent, { paddingTop: insets.top + 62, paddingBottom: insets.bottom + 84 }]}
      showsVerticalScrollIndicator={false}
    >
      {section(t('modes.title'), <>
        <BadgeCard cleared={levelsCleared} friends={{ have: zooRescued, total: zooTotal }} />
        {modeCards}
        {startOver}
      </>)}
      {games.length > 0 && section(t('settings.moreGames'), games.map(game => (
        <TouchableOpacity
          key={game.id}
          style={[styles.promoCard, styles.pageGame]}
          onPress={() => Linking.openURL(storeUrlFor(game))}
          activeOpacity={0.75}
          accessibilityRole="link"
          accessibilityLabel={t('settings.promoA11y', { name: game.name })}
        >
          <Image source={game.icon} style={styles.promoIcon} />
          <View style={styles.promoBody}>
            <Text style={styles.promoName} numberOfLines={1} maxFontSizeMultiplier={1.3}>{game.name}</Text>
          </View>
          <View style={styles.promoCta}>
            <Text style={styles.promoCtaText} maxFontSizeMultiplier={1.2}>{t('settings.play')}</Text>
          </View>
        </TouchableOpacity>
      )))}
    </ScrollView>
  );

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {puzzleOnly && puzzlePage}
      {!puzzleOnly && (
        <View style={[styles.bottom, { bottom: insets.bottom + 8 }]} pointerEvents="box-none">
          <Animated.View style={[styles.playShadow, { transform: [{ scale: playScale }] }]}>
            <TouchableOpacity
              style={styles.playBtn}
              onPress={() => { setMenuOpen(false); setModesOpen(true); }}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={hasLevelsProgress ? t('home.continueA11y', { n: levelsProgress.level }) : t('home.playA11y')}
              accessibilityHint={t('modes.openHint')}
            >
              <Icon name="play" size={40} />
              <View style={styles.playLabels}>
                <Text style={styles.playText} maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit>{t('home.playLevel')}</Text>
                <Text style={styles.playSubtext} maxFontSizeMultiplier={1.2}>{t('common.levelN', { n: levelsProgress.level })}</Text>
              </View>
              <Text style={styles.playSprig} allowFontScaling={false} accessible={false}><Icon name="sprig" size={18} /></Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      )}

      {/* One tap either way, without going through Settings. */}
      {!!onTogglePuzzleOnly && (
        <TouchableOpacity
          style={[styles.switch, { bottom: insets.bottom + 16 }]}
          onPress={() => { setMenuOpen(false); onTogglePuzzleOnly(); }}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t(puzzleOnly ? 'home.villageMode' : 'home.puzzleOnly')}
        >
          <Text style={styles.switchText} maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit>
            {puzzleOnly ? '🏡' : '🧩'} {t(puzzleOnly ? 'home.villageMode' : 'home.puzzleOnly')}
          </Text>
        </TouchableOpacity>
      )}

      {/* The village keeps its name badge and counters along the top, so the
          globe sits under the badge there. */}
      <TouchableOpacity
        style={[styles.menuBtn, puzzleOnly ? { top: insets.top + 4, left: undefined, right: 8 } : { top: insets.top + 132 }]}
        onPress={() => { setMenuOpen(false); setLanguageOpen(true); }}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={t('settings.language')}
      >
        <Text style={styles.menuBtnIcon} allowFontScaling={false}>🌐</Text>
      </TouchableOpacity>

      {menuOpen && (
        <TouchableOpacity style={styles.menuShade} activeOpacity={1} onPress={() => setMenuOpen(false)} accessibilityRole="button" accessibilityLabel={t('modes.closeA11y')} />
      )}

      <TouchableOpacity
        style={[styles.menuBtn, { top: insets.top + 4 }]}
        onPress={() => setMenuOpen(v => !v)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityState={{ expanded: menuOpen }}
        accessibilityLabel={giftReady ? `${t('home.menu')}. ${t('gift.openReadyA11y')}` : t('home.menu')}
      >
        <Text style={styles.menuBtnIcon} allowFontScaling={false}>{menuOpen ? '✕' : '☰'}</Text>
        {giftReady && !menuOpen && <View style={styles.giftDot} />}
      </TouchableOpacity>

      {menuOpen && (
        <View style={[styles.menuPanel, { top: insets.top + 56 }]}>
          {row(<Icon name="gift" size={24} />, t('gift.open'), () => setGiftVisible(true), giftReady && <View style={styles.rowDot} />)}
          {row('🐾', t('zoo.open'), () => setZooVisible(true),
            <Text style={styles.menuCount} allowFontScaling={false}>{zooRescued}/{zooTotal}</Text>)}
          {row('📖', t('rules.title'), () => setRulesVisible(true))}
          {row('🏆', t('home.stats'), () => setStatsVisible(true))}
          {onOpenShop && row('🛒', t('home.shopA11y'), onOpenShop)}
          {row('⚙️', t('home.settings'), () => setSettingsOpen(true))}
          {DEV_TOOLS && row('🧪', held ? 'Restore my progress' : 'Try as a new player', swapProgress)}
          {DEV_TOOLS && row('🛠️', 'DEV NOTES', () => setNotesOpen(true))}
        </View>
      )}

      {DEV_TOOLS && (
        <>
          <Modal visible={notesOpen} transparent animationType="fade" onRequestClose={() => setNotesOpen(false)}>
            <View style={[styles.modesBackdrop, safe]}>
              <View style={[styles.modesSheet, { maxHeight: '100%' }]}>
                <Awning inset={14} />
                <Text style={styles.modesTitle} accessibilityRole="header">DEVELOPER NOTES</Text>
                <ScrollView>
                  {DEV_NOTES.map(group => (
                    <View key={group.title} style={{ marginBottom: 10 }}>
                      <Text style={styles.devNoteHead}>{group.title}</Text>
                      {group.items.map(item => <Text key={item} style={styles.devNoteItem}>• {item}</Text>)}
                    </View>
                  ))}
                </ScrollView>
                <TouchableOpacity onPress={() => setNotesOpen(false)} accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 16, right: 16 }}>
                  <Text style={styles.modesClose}>CLOSE</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </>
      )}

      <Modal visible={modesOpen} transparent animationType="fade" onRequestClose={() => setModesOpen(false)}>
        <View style={[styles.modesBackdrop, safe]}>
          <View style={styles.modesSheet}>
            <Awning inset={14} />
            <Text style={styles.modesTitle} accessibilityRole="header">{t('modes.title')}</Text>
            {/* Scrolls if a small phone can't fit every card. */}
            <ScrollView style={styles.modesScroll} contentContainerStyle={styles.modesList}>

            <BadgeCard cleared={levelsCleared} />
            {modeCards}

            {promo && (
              <TouchableOpacity
                style={styles.promoCard}
                onPress={() => Linking.openURL(storeUrlFor(promo))}
                activeOpacity={0.75}
                accessibilityRole="link"
                accessibilityLabel={t('settings.promoA11y', { name: promo.name })}
              >
                <Image source={promo.icon} style={styles.promoIcon} />
                <View style={styles.promoBody}>
                  <Text style={styles.promoLabel} maxFontSizeMultiplier={1.3}>{t('home.promoLabel')}</Text>
                  <Text style={styles.promoName} numberOfLines={1} maxFontSizeMultiplier={1.3}>{promo.name}</Text>
                </View>
                <View style={styles.promoCta}>
                  <Text style={styles.promoCtaText} maxFontSizeMultiplier={1.2}>{t('settings.play')}</Text>
                </View>
              </TouchableOpacity>
            )}
            </ScrollView>

            {startOver}
            <TouchableOpacity
              onPress={() => setModesOpen(false)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('modes.closeA11y')}
              hitSlop={{ top: 8, bottom: 8, left: 20, right: 20 }}
            >
              <Text style={styles.modesClose}>{t('modes.close')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <LanguageModal
        visible={languageOpen}
        onClose={() => setLanguageOpen(false)}
        choice={languageChoice}
        onChange={(code) => { setLanguageOpen(false); onChangeLanguage(code); }}
      />
      <SettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        audio={audio}
        changeAudio={changeAudio}
        languageChoice={languageChoice}
        onChangeLanguage={onChangeLanguage}
        reminders={reminders}
      />
      {rewards && (
        <DailyGiftModal
          visible={giftVisible}
          onClose={() => setGiftVisible(false)}
          status={rewards.status}
          inventory={rewards.inventory}
          onClaim={rewards.claim}
          adBoost={adBoost}
          reminders={reminders}
          featuredAnimal={featuredAnimal}
        />
      )}
      <HowItWorks puzzleOnly={puzzleOnly} visible={rulesVisible} onClose={() => setRulesVisible(false)} onReplayTips={onReplayTips} />
      <ZooModal
        visible={zooVisible}
        onClose={() => setZooVisible(false)}
        rescued={zooRescued}
        puzzle={puzzleOnly ? { level: levelsProgress.level, puzzleAt } : null}
        featured={featuredAnimal}
        villagers={villagers}
      />
      <StatsModal
        visible={statsVisible}
        onClose={() => setStatsVisible(false)}
        highScore={highScore}
        bestLevel={bestLevel}
        freeBestScore={freeBestScore}
        zenBestScore={zenBestScore}
        rescueBestScore={rescueBestScore}
        rescueBestLevel={rescueBestLevel}
      />
    </View>
  );
}

function createStyles(theme) {
  return StyleSheet.create({
    overlay: { ...StyleSheet.absoluteFillObject },
    menuBtn: { position: 'absolute', left: 8, width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5, backgroundColor: '#FFF1D2', alignItems: 'center', justifyContent: 'center' },
    menuBtnIcon: { fontSize: 22, lineHeight: 28, color: '#3C2D28' },
    switch: { position: 'absolute', left: 12, maxWidth: '42%', minHeight: 46, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 23, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5, backgroundColor: '#FFF1D2' },
    switchText: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: '#3C2D28' },
    menuShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(40, 28, 22, 0.35)' },
    menuPanel: { position: 'absolute', left: 8, minWidth: 220, maxWidth: '85%', backgroundColor: '#FFF8EC', borderRadius: 18, paddingVertical: 6 },
    menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingHorizontal: 16 },
    menuIcon: { fontSize: 20, lineHeight: 26, width: 28, textAlign: 'center' },
    menuLabel: { flexShrink: 1, fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: '#3C2D28' },
    menuCount: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: '#8A6D1D' },
    rowDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#D9503F' },
    bottom: { position: 'absolute', right: 12, alignItems: 'flex-end' },
    // "A gift is waiting" dot on the 🎁 button.
    giftDot: {
      position: 'absolute',
      top: 6,
      right: 5,
      width: 11,
      height: 11,
      borderRadius: 6,
      backgroundColor: '#FF3B30',
      borderWidth: 2,
      borderColor: theme.background ?? '#000000',
    },
    // Top-left: the top-right row is already as wide as the title allows.
    // The zoo's jungle green + gold (same as the Zoo hero card), fixed in
    // both themes so it stands out from the plain icon buttons.
    zooCount: {
      fontFamily: DISPLAY_FONT,
      fontSize: 17,
      lineHeight: lineHeightFor(17),
      color: '#FFD60A',
    },
    // Play, in the village's look: the store's red with a timber frame.
    playShadow: { borderRadius: 18, shadowColor: '#000000', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
    playBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 220, minHeight: 62, paddingLeft: 10, paddingRight: 18, paddingVertical: 6, borderRadius: 31, borderWidth: 3, borderColor: '#FFE7A8', borderBottomWidth: 7, borderBottomColor: '#6B3E26', backgroundColor: '#C4402C' },
    playSprig: { position: 'absolute', top: -14, right: 10, fontSize: 20 },
    playLabels: { flexShrink: 1, alignItems: 'flex-start' },
    playText: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: '#FFFFFF', letterSpacing: 2 },
    playSubtext: { fontFamily: DISPLAY_FONT, fontSize: 13, lineHeight: lineHeightFor(13), color: '#FBE3B8' },
    startOverText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 14,
      lineHeight: lineHeightFor(14),
      color: '#6B3E26',
      letterSpacing: 3,
      textDecorationLine: 'underline',
    },
    promoCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      alignSelf: 'stretch',
      marginTop: 26,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 18,
      backgroundColor: '#FFF8EC',
      borderWidth: 1,
      borderColor: '#6B3E26',
      borderBottomWidth: 3,
    },
    promoIcon: {
      width: 44,
      height: 44,
      borderRadius: 11,
    },
    promoBody: {
      flex: 1,
    },
    promoLabel: {
      fontFamily: DISPLAY_FONT,
      fontSize: 11,
      lineHeight: lineHeightFor(11),
      color: '#6B564C',
      opacity: 0.85,
      letterSpacing: 1.5,
    },
    promoName: {
      fontFamily: DISPLAY_FONT,
      fontSize: 19,
      lineHeight: lineHeightFor(19),
      color: '#3C2D28',
    },
    promoCta: {
      backgroundColor: '#30D158',
      borderRadius: 12,
      borderBottomWidth: 3,
      borderBottomColor: '#1E8E3E',
      paddingHorizontal: 14,
      paddingVertical: 6,
    },
    // Dark text on the bright green - white on #30D158 fails AA.
    promoCtaText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 15,
      lineHeight: lineHeightFor(15),
      color: '#0A2E14',
      letterSpacing: 2,
    },
    modesBackdrop: { flex: 1, backgroundColor: 'rgba(40, 28, 22, 0.6)', justifyContent: 'center', paddingHorizontal: 20 },
    modesScroll: { flexGrow: 0, flexShrink: 1 },
    modesList: { gap: 12 },
    modesSheet: { maxHeight: '100%', backgroundColor: '#FFF8EC', borderRadius: 24, borderWidth: 4, borderColor: '#6B3E26', paddingHorizontal: 14, paddingBottom: 14, gap: 12, overflow: 'hidden' },
    modesTitle: {
      fontFamily: DISPLAY_FONT,
      color: '#3C2D28',
      fontSize: 26,
      lineHeight: lineHeightFor(26),
      textAlign: 'center',
      letterSpacing: 3,
    },
    page: { ...StyleSheet.absoluteFillObject },
    pageContent: { paddingHorizontal: 16, gap: 16 },
    section: { backgroundColor: '#FFF8EC', borderRadius: 24, borderWidth: 4, borderColor: '#6B3E26', borderBottomWidth: 8, paddingHorizontal: 14, paddingBottom: 14, gap: 12, overflow: 'hidden' },
    pageGame: { marginTop: 0 },
    modeCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderRadius: 18, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5, backgroundColor: '#F7E6CC' },
    modeCardArt: {
      width: 76,
      height: 76,
      borderRadius: 18,
      borderWidth: 2,
      borderColor: '#6B3E26',
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeCardImage: {
      width: 60,
      height: 60,
    },
    modeCardBody: {
      flex: 1,
      gap: 2,
    },
    modeCardName: {
      fontFamily: DISPLAY_FONT,
      fontSize: 22,
      lineHeight: lineHeightFor(22),
      letterSpacing: 2,
      color: '#3C2D28',
    },
    modeCardDesc: {
      fontFamily: DISPLAY_FONT,
      color: '#6B564C',
      fontSize: 15,
      lineHeight: lineHeightFor(15),
    },
    modeCardBest: {
      fontFamily: DISPLAY_FONT,
      color: '#6B3E26',
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      marginTop: 2,
    },
    modesClose: {
      fontFamily: DISPLAY_FONT,
      color: '#6B3E26',
      fontSize: 16,
      lineHeight: lineHeightFor(16),
      textAlign: 'center',
      letterSpacing: 2,
      marginTop: 2,
    },
    devNoteBtn: { position: 'absolute', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
    devNoteBtnText: { fontFamily: DISPLAY_FONT, fontSize: 11, lineHeight: lineHeightFor(11), color: '#FFD60A', letterSpacing: 2 },
    devNoteHead: { fontFamily: DISPLAY_FONT, fontSize: 17, lineHeight: lineHeightFor(17), color: '#A8392A', letterSpacing: 1, marginBottom: 2 },
    devNoteItem: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14) + 2, color: '#3C2D28' },
    hint: {
      fontFamily: DISPLAY_FONT,
      color: theme.textSecondary,
      textAlign: 'center',
      fontSize: 16,
      lineHeight: lineHeightFor(16),
    },
  });
}
