import Icon from './Icon';
import VillagerStats, { Favourites } from './VillagerStats';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, View, Text, Image, Pressable, StyleSheet, ScrollView, Animated, Easing, Platform } from 'react-native';
import { TouchableOpacity } from './Tap';
import { play } from '../sound';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { usePopIn } from '../hooks/usePopIn';
import { useSway } from '../hooks/useSway';
import { ANIMALS, colorForType, iconForType, rescueLevelFor, puzzleLevelFor, DEV_PREVIEW_INDEX } from '../animals';
import { Awning, COZY_THEME } from './Cozy';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

function AnimalTile({ styles, index, rescued, visible, reduceMotion, sway, featured, onSelect, levelFor }) {
  const pop = usePopIn(visible, 180 + index * 60, reduceMotion);
  const unlockLevel = levelFor(index, rescued);

  if (rescued) {
    return (
      <AnimatedTouchable
        style={[styles.tile, pop]}
        onPress={() => onSelect(index)}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityHint={t('zoo.tapHint')}
        accessibilityLabel={featured ? `${t('zoo.rescuedA11y', { type: index })}. ${t('star.a11y', { type: index })}` : t('zoo.rescuedA11y', { type: index })}
      >
        {featured && (
          <View style={styles.starBadge}>
            <Text style={styles.starBadgeText} maxFontSizeMultiplier={1.2}><Icon name="star" size={13} /> {t('star.badge')}</Text>
          </View>
        )}
        <View style={[styles.portrait, { backgroundColor: colorForType(index) }]}>
          <View style={styles.portraitShine} />
          <Animated.Image
            source={iconForType(index)}
            style={[styles.portraitIcon, sway && { transform: [{ rotate: sway[index % sway.length] }] }]}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={1.3}>{t('animal.name', { type: index })}</Text>
      </AnimatedTouchable>
    );
  }

  // Not rescued yet: the animal's own art tinted solid black - a recognisable
  // shape to look forward to, without giving the animal away.
  return (
    <AnimatedTouchable
      style={[styles.tile, pop]}
      onPress={() => onSelect(index)}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityHint={t('zoo.tapHint')}
      accessibilityLabel={unlockLevel == null ? t('zoo.missionA11y') : (unlockLevel == null ? t('zoo.missionA11y') : t('zoo.lockedA11y', { n: unlockLevel }))}
    >
      <View style={[styles.portrait, styles.portraitLocked]}>
        <Image source={iconForType(index)} style={[styles.portraitIcon, styles.silhouette]} resizeMode="contain" />
        <Text style={styles.question} allowFontScaling={false}>?</Text>
      </View>
      <Text style={[styles.name, styles.nameLocked]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {unlockLevel == null ? t('zoo.mission') : t('zoo.locked', { n: unlockLevel })}
      </Text>
    </AnimatedTouchable>
  );
}

// Close-up of one animal: a big portrait that springs in, bounces when tapped,
// and sways like the tiles. Locked animals show as a big mystery silhouette.
function AnimalDetail({ styles, villagers, index, rescued, featured, sway, reduceMotion, onClose, levelFor }) {
  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const unlockLevel = levelFor(index, rescued);

  useEffect(() => {
    Haptics.selectionAsync();
    if (reduceMotion) return;
    Animated.spring(enter, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start();
  }, []);

  const bounce = () => {
    if (!rescued) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (reduceMotion) return;
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 140, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.spring(hop, { toValue: 0, friction: 3, tension: 160, useNativeDriver: true }),
    ]).start();
  };

  const name = rescued ? t('animal.name', { type: index }) : '???';
  const caption = !rescued
    ? (unlockLevel == null ? t('zoo.detailMission') : t('zoo.detailLocked', { n: unlockLevel }))
    : unlockLevel === 0 ? t('zoo.detailStarter') : unlockLevel == null ? t('zoo.detailMissionDone') : t('zoo.detailRescued', { n: unlockLevel });

  return (
    <Pressable
      style={styles.detailScrim}
      onPress={() => { play('tap'); onClose(); }}
      accessibilityViewIsModal
      accessibilityRole="button"
      accessibilityLabel={t('zoo.detailClose')}
    >
      <Animated.View
        style={[
          styles.detailCard,
          { opacity: enter, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] },
        ]}
      >
        {featured && (
          <View style={[styles.starBadge, styles.detailStar]}>
            <Text style={styles.starBadgeText} maxFontSizeMultiplier={1.2}><Icon name="star" size={13} /> {t('star.badge')}</Text>
          </View>
        )}
        <Pressable
          onPress={() => { play('tap'); bounce(); }}
          accessible
          accessibilityRole={rescued ? 'button' : 'image'}
          accessibilityLabel={rescued ? `${name}. ${caption}` : t('zoo.lockedA11y', { n: unlockLevel })}
        >
          <Animated.View
            style={[
              styles.detailPortrait,
              rescued ? { backgroundColor: colorForType(index) } : styles.portraitLocked,
              {
                transform: [
                  { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -28] }) },
                  { scale: hop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) },
                ],
              },
            ]}
          >
            {rescued && <View style={styles.detailShine} />}
            <Animated.Image
              source={iconForType(index)}
              style={[
                styles.detailIcon,
                !rescued && styles.silhouette,
                rescued && sway && { transform: [{ rotate: sway[index % sway.length] }] },
              ]}
              resizeMode="contain"
            />
            {!rescued && <Text style={[styles.question, styles.detailQuestion]} allowFontScaling={false}>?</Text>}
          </Animated.View>
        </Pressable>
        <Text style={styles.detailName} maxFontSizeMultiplier={1.3}>{name}</Text>
        <Text style={styles.detailCaption} maxFontSizeMultiplier={1.3}>{caption}</Text>
        {featured && <Text style={styles.detailCaption} maxFontSizeMultiplier={1.3}>{t('star.body')}</Text>}
        {rescued && <VillagerStats villagers={villagers} type={index} />}
        <Text style={styles.detailTapHint} maxFontSizeMultiplier={1.3}>{t('zoo.detailTapClose')}</Text>
      </Animated.View>
    </Pressable>
  );
}

export default function ZooModal({ visible, onClose, rescued, featured = null, villagers, puzzle = null }) {
  const styles = useMemo(() => createStyles(COZY_THEME), []);
  // When an animal arrives. In puzzle-only play every one still to come has a
  // level (`have` says which are already home).
  const levelFor = (index, have) => (puzzle && !have ? puzzleLevelFor(index, rescued, puzzle.level, puzzle.puzzleAt) : rescueLevelFor(index));
  // Padded from the provider's insets rather than a SafeAreaView: inside a
  // sliding Modal, SafeAreaView measures mid-animation, reads 0 and the header
  // ends up under the notch / Dynamic Island.
  // On iOS this is a pageSheet, which already starts below the status bar, so
  // only Android (full-screen modal) needs the top inset.
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const total = ANIMALS.length;
  const allRescued = rescued >= total;
  const heroPop = usePopIn(visible, 60, reduceMotion);
  // Rescued animals sway gently; locked silhouettes stay still, which makes
  // the "alive vs. waiting" difference easier to read at a glance.
  const sway = useSway({ enabled: visible, reduceMotion, phases: 4, degrees: 8, period: 2400 });
  const fill = useRef(new Animated.Value(0)).current;
  // Roster index of the animal shown close-up, or null.
  const [selected, setSelected] = useState(null);
  const isRescued = i => i < rescued || i === DEV_PREVIEW_INDEX;

  useEffect(() => { if (!visible) setSelected(null); }, [visible]);

  useEffect(() => {
    if (!visible) {
      fill.setValue(0);
      return;
    }
    const toValue = total ? rescued / total : 0;
    if (reduceMotion) {
      fill.setValue(toValue);
      return;
    }
    Animated.timing(fill, { toValue, duration: 800, delay: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [visible, rescued, total, reduceMotion]);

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
          <Text accessibilityRole="header" style={styles.title}>🐾 {t('zoo.title')}</Text>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel={t('zoo.close')}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

          <Favourites villagers={villagers} />
          <Animated.View
            style={[styles.hero, heroPop]}
            accessible
            accessibilityLabel={t('zoo.counterA11y', { n: rescued, total })}
          >
            <Text style={styles.heroCount} maxFontSizeMultiplier={1.3}>{t('zoo.counter', { n: rescued, total })}</Text>
            <View style={styles.track}>
              <Animated.View
                style={[styles.trackFill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
              />
            </View>
            <Text style={styles.heroNext} maxFontSizeMultiplier={1.3}>
              {allRescued ? t('zoo.allRescued') : levelFor(rescued) == null ? t('zoo.detailMission') : t('zoo.next', { n: levelFor(rescued) })}
            </Text>
          </Animated.View>

          <View style={styles.howTo} accessible accessibilityLabel={`${t('zoo.howToTitle')}. ${t(puzzle ? 'zoo.howTo' : 'zoo.howTo.village')}`}>
            <Text style={styles.howToIcon} allowFontScaling={false}>💡</Text>
            <View style={styles.howToBody}>
              <Text style={styles.howToTitle} maxFontSizeMultiplier={1.3}>{t('zoo.howToTitle')}</Text>
              <Text style={styles.howToText} maxFontSizeMultiplier={1.3}>{t(puzzle ? 'zoo.howTo' : 'zoo.howTo.village')}</Text>
            </View>
          </View>

          <View style={styles.grid}>
            {ANIMALS.map((animal, i) => (
              <AnimalTile
                levelFor={levelFor}
                key={animal.id}
                styles={styles}
                index={i}
                rescued={i < rescued || i === DEV_PREVIEW_INDEX}
                visible={visible}
                reduceMotion={reduceMotion}
                sway={sway}
                featured={i === featured && (i < rescued || i === DEV_PREVIEW_INDEX)}
                onSelect={setSelected}
              />
            ))}
            <View style={[styles.tile, styles.soonTile]}>
              <Text style={styles.soonIcon} allowFontScaling={false}>🥚</Text>
              <Text style={styles.soonText} maxFontSizeMultiplier={1.3}>{t('zoo.comingSoon')}</Text>
            </View>
          </View>
        </ScrollView>
        {selected !== null && (
          <AnimalDetail
            levelFor={levelFor}
            villagers={villagers}
            styles={styles}
            index={selected}
            rescued={isRescued(selected)}
            featured={selected === featured && isRescued(selected)}
            sway={sway}
            reduceMotion={reduceMotion}
            onClose={() => setSelected(null)}
          />
        )}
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
    letterSpacing: 4,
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
    gap: 16,
  },

  // Hero: fixed jungle-green card (the zoo's colour, shared with Species
  // Rescue), so its light text works in both themes.
  hero: {
    backgroundColor: '#6B3E26',
    borderRadius: 24,
    borderBottomWidth: 5,
    borderBottomColor: '#4A2A18',
    paddingVertical: 18,
    paddingHorizontal: 20,
    gap: 10,
    alignItems: 'center',
  },
  heroCount: {
    fontFamily: DISPLAY_FONT,
    fontSize: 30,
    lineHeight: lineHeightFor(30),
    color: '#FFD60A',
    letterSpacing: 2,
  },
  track: {
    alignSelf: 'stretch',
    height: 14,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  trackFill: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#30D158',
  },
  heroNext: {
    fontFamily: DISPLAY_FONT,
    fontSize: 15,
    lineHeight: lineHeightFor(15),
    color: '#F7E6CC',
    textAlign: 'center',
  },

  starBadge: {
    position: 'absolute',
    top: -9,
    zIndex: 2,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: '#FFD60A',
  },
  starBadgeText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 12,
    lineHeight: lineHeightFor(12),
    color: '#2A2100',
    letterSpacing: 1,
  },
  // Close-up overlay
  detailScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  detailCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 8,
    paddingTop: 30,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderRadius: 32,
    backgroundColor: '#FFF8EC',
    borderBottomWidth: 6,
    borderBottomColor: '#4A2A18',
    borderWidth: 2,
    borderColor: '#6B3E26',
  },
  detailStar: {
    top: -12,
  },
  detailPortrait: {
    width: 220,
    height: 220,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderBottomWidth: 6,
    borderBottomColor: 'rgba(0, 0, 0, 0.22)',
    marginBottom: 6,
  },
  detailShine: {
    position: 'absolute',
    top: 6,
    left: '12%',
    right: '12%',
    height: '42%',
    borderRadius: 44,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  detailIcon: {
    width: 170,
    height: 170,
  },
  detailQuestion: {
    fontSize: 80,
  },
  detailName: {
    fontFamily: DISPLAY_FONT,
    fontSize: 34,
    lineHeight: lineHeightFor(34),
    color: '#3C2D28',
    letterSpacing: 2,
  },
  detailCaption: {
    fontFamily: DISPLAY_FONT,
    fontSize: 17,
    lineHeight: lineHeightFor(17),
    color: '#6B564C',
    textAlign: 'center',
  },
  detailTapHint: {
    fontFamily: DISPLAY_FONT,
    fontSize: 13,
    lineHeight: lineHeightFor(13),
    color: '#6B564C',
    marginTop: 6,
  },
  howTo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.border,
  },
  howToIcon: {
    fontSize: 26,
  },
  howToBody: {
    flex: 1,
    gap: 2,
  },
  howToTitle: {
    fontFamily: DISPLAY_FONT,
    fontSize: 16,
    lineHeight: lineHeightFor(16),
    color: theme.textOnCard,
  },
  howToText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 14,
    lineHeight: lineHeightFor(14),
    color: theme.textSecondary,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tile: {
    width: '30.5%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 20,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.border,
    borderBottomWidth: 4,
  },
  portrait: {
    width: 72,
    height: 72,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(0, 0, 0, 0.22)',
  },
  portraitShine: {
    position: 'absolute',
    top: 2,
    left: '12%',
    right: '12%',
    height: '42%',
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  portraitIcon: {
    width: 54,
    height: 54,
  },
  portraitLocked: {
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
  silhouette: {
    tintColor: '#000000',
    opacity: 0.75,
  },
  question: {
    position: 'absolute',
    fontFamily: DISPLAY_FONT,
    fontSize: 30,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  name: {
    fontFamily: DISPLAY_FONT,
    fontSize: 15,
    lineHeight: lineHeightFor(15),
    color: theme.textOnCard,
  },
  nameLocked: {
    opacity: 0.8,
    letterSpacing: 1,
  },
  soonTile: {
    justifyContent: 'center',
    borderStyle: 'dashed',
    borderWidth: 2,
    borderBottomWidth: 2,
    backgroundColor: 'transparent',
    borderColor: theme.textSecondary,
  },
  soonIcon: {
    fontSize: 32,
  },
  soonText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 13,
    lineHeight: lineHeightFor(13),
    color: theme.textSecondary,
    textAlign: 'center',
  },
  });
}
