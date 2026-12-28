import React, { useRef, useEffect, useState, useMemo } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Animated, Easing, AccessibilityInfo, findNodeHandle, ScrollView, Alert, Linking, Modal } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import SettingsModal from '../components/SettingsModal';
import StatsModal from '../components/StatsModal';
import ZooModal from '../components/ZooModal';
import PowersModal from '../components/PowersModal';
import DailyGiftModal from '../components/DailyGiftModal';
import FloatingAnimals from '../components/FloatingAnimals';
import { useTheme } from '../hooks/useTheme';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { featuredPromo, storeUrlFor } from '../crossPromo';
import { iconForType } from '../animals';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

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
    'Endless Flood mode in Other Modes, with a local best score and time.',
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
    'Home has two buttons: Play Level (opens the map) and Other Modes (Zen, Species Rescue, Endless Flood).',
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

export default function HomeScreen({
  onRemoveAds, onPlayEndless, endlessBest, onOpenShop, highScore, onPlay, onOpenMap, onRestart, bestLevel, levelsProgress, levelsStars,
  freeBestScore, onPlayFree,
  zenBestScore, onPlayZen,
  rescueBestScore, onPlayRescue, onRestartRescue, rescueBestLevel, rescueProgress, rescueStars,
  soundEnabled, toggleSound,
  settingsOpen, setSettingsOpen, languageChoice, onChangeLanguage,
  zooRescued, zooTotal,
  rewards, giftAutoShown, onGiftAutoShown, adBoost,
  reminders, featuredAnimal,
  onOpenVillage, villageIsNew, villageHasEarnings,
}) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const headingRef = useRef(null);
  const [statsVisible, setStatsVisible] = useState(false);
  const [zooVisible, setZooVisible] = useState(false);
  const [powersVisible, setPowersVisible] = useState(false);
  const [giftVisible, setGiftVisible] = useState(false);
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

  useEffect(() => {
    const node = findNodeHandle(headingRef.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, []);

  const [modesOpen, setModesOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const insets = useSafeAreaInsets();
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

  return (
    <SafeAreaView style={styles.safe}>
      <FloatingAnimals />
      {/* Scrollable so the extra progress UI can't push the bottom of the menu
          off-screen on short phones; on taller ones it stays centered. */}
      <ScrollView contentContainerStyle={styles.scrollContent} bounces={false}>
      <View style={styles.container}>
        <View style={styles.topLeftCorner}>
            {/* Shows the rescue count right on the button - the "x / y" is the
                reason to open it and the goal to come back for. */}
            <Animated.View style={{ transform: [{ scale: zooScale }] }}>
            <TouchableOpacity
              style={styles.zooBtn}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              onPress={() => setZooVisible(true)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${t('zoo.open')}. ${t('zoo.counterA11y', { n: zooRescued, total: zooTotal })}`}
            >
              <Text style={styles.zooIcon} allowFontScaling={false}>🐾</Text>
              <Text style={styles.zooCount} maxFontSizeMultiplier={1.2}>{zooRescued}/{zooTotal}</Text>
            </TouchableOpacity>
            </Animated.View>
        </View>
        <View style={styles.topRightRow}>
          {onOpenShop && (
            <TouchableOpacity
              style={styles.iconBtn}
              hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
              onPress={onOpenShop}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t('home.shopA11y')}
            >
              <Text style={styles.statsIcon}>🛒</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.iconBtn}
            hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
            onPress={() => setGiftVisible(true)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={giftReady ? t('gift.openReadyA11y') : t('gift.open')}
          >
            <Text style={styles.statsIcon}>🎁</Text>
            {giftReady && <View style={styles.giftDot} />}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
            onPress={() => setStatsVisible(true)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('home.stats')}
          >
            {/* No dedicated stats image asset exists - a plain glyph matches how
                the app already handles other icon-only buttons (HUD's pause icon,
                GameOverScreen's stars) rather than adding a new asset for this. */}
            <Text style={styles.statsIcon}>🏆</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
            onPress={() => setSettingsOpen(true)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={t('home.settings')}
          >
            <Image source={require('../../assets/img/settings.png')} style={styles.settingsIcon} />
          </TouchableOpacity>
        </View>

        <View style={styles.header}>
          <View
            ref={headingRef}
            style={styles.titleGroup}
            accessible={true}
            accessibilityRole="header"
            accessibilityLabel="Floodlings"
          >
            <Text accessible={false} style={styles.title}>FLOOD</Text>
            <Text accessible={false} style={[styles.title, styles.titleAccent]}>LINGS</Text>
          </View>
          <Text accessible={false} style={styles.tagline}>{t('home.tagline')}</Text>
        </View>

        {highScore > 0 && (
          <View
            style={styles.hsBox}
            accessible={true}
            accessibilityLabel={t('a11y.bestScore', { score: highScore.toLocaleString() })}
          >
            <Text accessible={false} style={styles.hsLabel}>{t('common.bestScore')}</Text>
            <Text accessible={false} style={styles.hsValue}>{highScore.toLocaleString()}</Text>
          </View>
        )}

        <View style={styles.playGroup}>
          <Animated.View style={[styles.playShadow, { transform: [{ scale: playScale }] }]}>
            <TouchableOpacity
              style={styles.playBtn}
              onPress={onOpenMap || onPlay}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={hasLevelsProgress ? t('home.continueA11y', { n: levelsProgress.level }) : t('home.playA11y')}
              accessibilityHint={hasLevelsProgress ? t('home.continueHint') : t('home.playHint')}
            >
              <View pointerEvents="none" style={styles.btnGloss} />
              <View style={styles.playIconCircle}>
                <Text style={styles.playIcon} allowFontScaling={false}>▶</Text>
              </View>
              <View style={styles.playLabels}>
                <Text style={styles.playText} maxFontSizeMultiplier={1.2}>{t('home.playLevel')}</Text>
                <Text style={styles.playSubtext} maxFontSizeMultiplier={1.2}>⭐ {t('common.levelN', { n: levelsProgress.level })}</Text>
              </View>
            </TouchableOpacity>
          </Animated.View>
        </View>

        <View style={styles.modeGroup}>
          {onOpenVillage && (
            <TouchableOpacity
              style={styles.powersBtn}
              onPress={onOpenVillage}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={villageHasEarnings ? `${t('village.title')}. ${t('village.collect')}`
                : villageIsNew ? `${t('village.title')}. ${t('village.new')}` : t('village.title')}
            >
              <Text style={styles.powersText} maxFontSizeMultiplier={1.2}>🏡 {t('village.title')}{villageHasEarnings ? ` · 🪙 ${t('village.collect')}` : villageIsNew ? ` · ${t('village.new')}` : ''}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.otherModesBtn}
            onPress={() => setModesOpen(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={t('home.otherModesA11y')}
            accessibilityHint={t('home.otherModesHint')}
          >
            <View pointerEvents="none" style={styles.btnGloss} />
            <Text style={styles.otherModesEmoji} allowFontScaling={false}>🐾</Text>
            <Text style={styles.otherModesText} maxFontSizeMultiplier={1.2}>{t('home.otherModes')}</Text>
            <Text style={styles.otherModesChevron} allowFontScaling={false}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.powersBtn}
            onPress={() => setPowersVisible(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={t('powers.title')}
          >
            <Text style={styles.powersText} maxFontSizeMultiplier={1.2}>⚡ {t('powers.title')}</Text>
          </TouchableOpacity>
          {onRemoveAds && (
            <TouchableOpacity
              style={styles.removeAdsBtn}
              onPress={onRemoveAds}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={t('shop.removeAds')}
            >
              <Text style={styles.removeAdsText} maxFontSizeMultiplier={1.2}>🚫 {t('shop.removeAds')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {(isNewPlayer && !__DEV__) || !promo ? (
          <Text style={styles.hint}>{t('home.hint')}</Text>
        ) : (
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
      </View>
      </ScrollView>

      {__DEV__ && (
        <>
          <TouchableOpacity style={[styles.devNoteBtn, { right: insets.right + 20, bottom: insets.bottom + 28 }]} onPress={() => setNotesOpen(true)} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Developer notes">
            <Text style={styles.devNoteBtnText} allowFontScaling={false}>DEV NOTES</Text>
          </TouchableOpacity>
          <Modal visible={notesOpen} transparent animationType="fade" onRequestClose={() => setNotesOpen(false)}>
            <View style={styles.modesBackdrop}>
              <View style={[styles.modesSheet, { maxHeight: '85%' }]}>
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
        <View style={styles.modesBackdrop}>
          <View style={styles.modesSheet}>
            <Text style={styles.modesTitle} accessibilityRole="header">{t('home.otherModes')}</Text>

            <TouchableOpacity
              style={[styles.modeCard, { backgroundColor: '#0E2F2A', borderColor: '#5EEAD4' }]}
              onPress={() => pickMode(onPlayZen)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={t('home.zenA11y')}
              accessibilityHint={t('home.zenHint')}
            >
              <View style={[styles.modeCardArt, { backgroundColor: '#2DB8A6' }]}>
                <Text style={styles.modeCardEmoji} allowFontScaling={false}>🌸</Text>
              </View>
              <View style={styles.modeCardBody}>
                <Text style={[styles.modeCardName, { color: '#5EEAD4' }]} maxFontSizeMultiplier={1.2}>{t('home.zen')}</Text>
                <Text style={styles.modeCardDesc} maxFontSizeMultiplier={1.2}>{t('modes.zenDesc')}</Text>
                {zenBestScore > 0 && (
                  <Text style={styles.modeCardBest} maxFontSizeMultiplier={1.2}>{t('home.bestLine', { score: zenBestScore.toLocaleString() })}</Text>
                )}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modeCard, { backgroundColor: '#33290A', borderColor: '#FFD60A' }]}
              onPress={() => pickMode(onPlayRescue)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={hasRescueProgress ? t('home.rescueContinueA11y', { n: rescueProgress.level }) : t('home.rescueA11y')}
              accessibilityHint={t('home.rescueHint')}
            >
              <View style={[styles.modeCardArt, { backgroundColor: '#E5B400' }]}>
                <Image source={iconForType(0)} style={styles.modeCardImage} resizeMode="contain" />
              </View>
              <View style={styles.modeCardBody}>
                <Text style={[styles.modeCardName, { color: '#FFD60A' }]} maxFontSizeMultiplier={1.2}>{t('home.rescue')}</Text>
                <Text style={styles.modeCardDesc} maxFontSizeMultiplier={1.2}>{t('modes.rescueDesc')}</Text>
                {(rescueBestScore > 0 || hasRescueProgress) && (
                  <Text style={styles.modeCardBest} maxFontSizeMultiplier={1.2}>{t('home.rescueInfo', { n: rescueProgress.level, score: rescueBestScore.toLocaleString() })}</Text>
                )}
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modeCard, { backgroundColor: '#0B2545', borderColor: '#4DA3FF' }]}
              onPress={() => pickMode(onPlayEndless)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={t('endless.title')}
              accessibilityHint={t('endless.hint')}
            >
              <View style={[styles.modeCardArt, { backgroundColor: '#1E6EDC' }]}>
                <Text style={styles.modeCardEmoji} allowFontScaling={false}>🌊</Text>
              </View>
              <View style={styles.modeCardBody}>
                <Text style={[styles.modeCardName, { color: '#7FC0FF' }]} maxFontSizeMultiplier={1.2}>{t('endless.title')}</Text>
                <Text style={styles.modeCardDesc} maxFontSizeMultiplier={1.2}>{t('endless.desc')}</Text>
                {endlessBest?.score > 0 && (
                  <Text style={styles.modeCardBest} maxFontSizeMultiplier={1.2}>{t('home.bestLine', { score: endlessBest.score.toLocaleString() })}</Text>
                )}
              </View>
            </TouchableOpacity>

            {(hasLevelsProgress || hasRescueProgress) && (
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
            )}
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

      <SettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        soundEnabled={soundEnabled}
        toggleSound={toggleSound}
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
      <ZooModal
        visible={zooVisible}
        onClose={() => setZooVisible(false)}
        rescued={zooRescued}
        featured={featuredAnimal}
      />
      <PowersModal
        visible={powersVisible}
        onClose={() => setPowersVisible(false)}
        rescued={zooRescued}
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
        levelsStars={levelsStars}
        rescueStars={rescueStars}
      />
    </SafeAreaView>
  );
}

function createStyles(theme) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.background,
    },
    scrollContent: {
      flexGrow: 1,
    },
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      paddingHorizontal: 24,
      paddingTop: 44,
      paddingBottom: 16,
    },
    topRightRow: {
      position: 'absolute',
      top: 12,
      right: 16,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    iconBtn: {
      padding: 8,
    },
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
    settingsIcon: {
      width: 26,
      height: 26,
      tintColor: theme.textSecondary,
    },
    // Top-left: the top-right row is already as wide as the title allows.
    topLeftCorner: {
      position: 'absolute',
      top: 16,
      left: 16,
    },
    // The zoo's jungle green + gold (same as the Zoo hero card), fixed in
    // both themes so it stands out from the plain icon buttons.
    zooBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 18,
      backgroundColor: '#1F7A4D',
      borderWidth: 2,
      borderColor: '#FFD60A',
      borderBottomWidth: 4,
      borderBottomColor: '#C9A400',
      shadowColor: '#FFD60A',
      shadowOpacity: 0.45,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 0 },
      elevation: 4,
    },
    zooIcon: {
      fontSize: 18,
    },
    zooCount: {
      fontFamily: DISPLAY_FONT,
      fontSize: 17,
      lineHeight: lineHeightFor(17),
      color: '#FFD60A',
    },
    statsIcon: {
      fontSize: 22,
    },
    header: {
      alignItems: 'center',
      gap: 2,
    },
    titleGroup: {
      alignItems: 'center',
      gap: 2,
    },
    title: {
      fontFamily: DISPLAY_FONT,
      fontSize: 56,
      // Ratio-based (see fonts.js) rather than a fixed px value, and RN scales
      // lineHeight with Dynamic Type - so unlike the old fixed 66px line box,
      // this can't clip the glyphs at larger text sizes.
      lineHeight: lineHeightFor(56),
      color: theme.textPrimary,
      letterSpacing: 8,
    },
    titleAccent: {
      // Was a fixed #BF5AF2 - failed WCAG AA (2.38:1) against the light-lavender
      // background. accentPurpleText darkens for light mode, stays full-vibrant
      // for dark mode where the brand purple already has plenty of contrast.
      color: theme.accentPurpleText,
    },
    tagline: {
      fontFamily: DISPLAY_FONT,
      fontSize: 17,
      lineHeight: lineHeightFor(17),
      color: theme.textSecondary,
      letterSpacing: 4,
      marginTop: 4,
    },
    hsBox: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 10,
    },
    hsLabel: {
      fontFamily: DISPLAY_FONT,
      color: theme.textSecondary,
      fontSize: 16,
      lineHeight: lineHeightFor(16),
      letterSpacing: 3,
    },
    hsValue: {
      // Was a fixed #FF9F0A - failed WCAG AA badly (1.39:1) against the
      // light-lavender background; accentOrange handles the same per-theme split.
      fontFamily: DISPLAY_FONT,
      color: theme.accentOrange,
      fontSize: 30,
      lineHeight: lineHeightFor(30),
    },
    // Chunky "candy" buttons: a darker lip underneath, a bright rim, and a soft
    // gloss strip across the top. The shadow sits on a wrapper because
    // overflow: hidden (which clips the gloss) would cut a shadow off on iOS.
    playShadow: {
      borderRadius: 28,
      shadowColor: theme.purple,
      shadowOpacity: 0.8,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 6 },
      elevation: 12,
    },
    playBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: theme.purple,
      minWidth: 270,
      paddingLeft: 16,
      paddingRight: 30,
      paddingVertical: 12,
      borderRadius: 28,
      borderWidth: 2.5,
      borderColor: 'rgba(255, 255, 255, 0.4)',
      borderBottomWidth: 7,
      borderBottomColor: 'rgba(0, 0, 0, 0.32)',
      overflow: 'hidden',
    },
    btnGloss: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '48%',
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
    },
    playIconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      borderBottomWidth: 3,
      borderBottomColor: 'rgba(0, 0, 0, 0.2)',
    },
    playIcon: {
      fontSize: 24,
      color: theme.purple,
      marginLeft: 4,
    },
    playLabels: {
      alignItems: 'flex-start',
    },
    playText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 26,
      lineHeight: lineHeightFor(26),
      color: '#FFFFFF',
      letterSpacing: 6,
    },
    playGroup: {
      alignItems: 'center',
      gap: 10,
    },
    playSubtext: {
      fontFamily: DISPLAY_FONT,
      fontSize: 16,
      lineHeight: lineHeightFor(16),
      color: '#FFFFFF',
      letterSpacing: 3,
      opacity: 0.95,
    },
    startOverText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 14,
      lineHeight: lineHeightFor(14),
      color: theme.textSecondary,
      letterSpacing: 3,
      textDecorationLine: 'underline',
    },
    modeGroup: {
      alignItems: 'center',
      gap: 4,
      marginTop: 16,
    },
    freeModeBtn: {
      backgroundColor: 'transparent',
      borderWidth: 2,
      borderColor: theme.accentOrange,
      paddingHorizontal: 32,
      paddingVertical: 8,
      borderRadius: 16,
    },
    freeModeText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 17,
      lineHeight: lineHeightFor(17),
      color: theme.accentOrange,
      letterSpacing: 3,
      textAlign: 'center',
    },
    freeModeBest: {
      fontFamily: DISPLAY_FONT,
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      color: theme.textSecondary,
      letterSpacing: 2,
    },
    secondaryModeBtn: {
      marginTop: 8,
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
      backgroundColor: theme.card,
      borderWidth: 1,
      borderColor: theme.border,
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
      color: theme.textOnCard,
      opacity: 0.85,
      letterSpacing: 1.5,
    },
    promoName: {
      fontFamily: DISPLAY_FONT,
      fontSize: 19,
      lineHeight: lineHeightFor(19),
      color: theme.textOnCard,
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
    otherModesBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      minWidth: 270,
      paddingHorizontal: 24,
      paddingVertical: 13,
      borderRadius: 26,
      backgroundColor: '#FF9F0A',
      borderWidth: 2.5,
      borderColor: 'rgba(255, 255, 255, 0.45)',
      borderBottomWidth: 6,
      borderBottomColor: '#B86A00',
      overflow: 'hidden',
    },
    otherModesEmoji: {
      fontSize: 24,
    },
    otherModesText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 22,
      lineHeight: lineHeightFor(22),
      color: '#3A2100',
      letterSpacing: 3,
    },
    otherModesChevron: {
      fontSize: 30,
      lineHeight: 32,
      color: '#3A2100',
      marginTop: -3,
    },
    modesBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.72)',
      justifyContent: 'center',
      padding: 20,
    },
    modesSheet: {
      backgroundColor: theme.background,
      borderRadius: 24,
      padding: 18,
      gap: 12,
    },
    modesTitle: {
      fontFamily: DISPLAY_FONT,
      color: theme.textPrimary,
      fontSize: 26,
      lineHeight: lineHeightFor(26),
      textAlign: 'center',
      letterSpacing: 3,
    },
    modeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      padding: 12,
      borderRadius: 20,
      borderWidth: 2.5,
    },
    modeCardArt: {
      width: 76,
      height: 76,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeCardEmoji: {
      fontSize: 40,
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
    },
    modeCardDesc: {
      fontFamily: DISPLAY_FONT,
      color: 'rgba(255, 255, 255, 0.85)',
      fontSize: 15,
      lineHeight: lineHeightFor(15),
    },
    modeCardBest: {
      fontFamily: DISPLAY_FONT,
      color: 'rgba(255, 255, 255, 0.6)',
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      marginTop: 2,
    },
    modesClose: {
      fontFamily: DISPLAY_FONT,
      color: theme.textSecondary,
      fontSize: 16,
      lineHeight: lineHeightFor(16),
      textAlign: 'center',
      letterSpacing: 2,
      marginTop: 2,
    },
    devNoteBtn: { position: 'absolute', right: 10, bottom: 10, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
    devNoteBtnText: { fontFamily: DISPLAY_FONT, fontSize: 11, lineHeight: lineHeightFor(11), color: '#FFD60A', letterSpacing: 2 },
    devNoteHead: { fontFamily: DISPLAY_FONT, fontSize: 17, lineHeight: lineHeightFor(17), color: '#FFD60A', letterSpacing: 1, marginBottom: 2 },
    devNoteItem: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14) + 2, color: theme.textPrimary },
    powersBtn: { marginTop: 12, paddingHorizontal: 22, paddingVertical: 9, borderRadius: 22, backgroundColor: '#7B3FF2', borderWidth: 2, borderColor: 'rgba(255,255,255,0.45)', borderBottomWidth: 4, borderBottomColor: '#4A1FA8' },
    powersText: { fontFamily: DISPLAY_FONT, fontSize: 17, lineHeight: lineHeightFor(17), color: '#FFFFFF', letterSpacing: 2 },
    removeAdsBtn: { marginTop: 12, paddingHorizontal: 22, paddingVertical: 9, borderRadius: 22, backgroundColor: '#0A84FF', borderWidth: 2, borderColor: 'rgba(255,255,255,0.45)', borderBottomWidth: 4, borderBottomColor: '#0559B0' },
    removeAdsText: { fontFamily: DISPLAY_FONT, fontSize: 17, lineHeight: lineHeightFor(17), color: '#FFFFFF', letterSpacing: 2 },
    hint: {
      fontFamily: DISPLAY_FONT,
      color: theme.textSecondary,
      textAlign: 'center',
      fontSize: 16,
      lineHeight: lineHeightFor(16),
    },
  });
}
