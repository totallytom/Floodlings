import { BOOSTER_ART } from '../boosterArt';
import Icon from '../components/Icon';
import React, { useRef, useEffect, useMemo } from 'react';
import { View, Text, Image, StyleSheet, AccessibilityInfo, Platform, findNodeHandle, ScrollView } from 'react-native';
import { TouchableOpacity } from '../components/Tap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { FLOOD } from '../constants';
import { BOOSTER_DRAIN_ROWS } from '../hooks/useRewards';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';
import RunList from '../components/RunList';
import PlayReward from '../components/village/PlayReward';
import LeafReward from '../components/village/LeafReward';
import { faceFor, friendWithFaces } from '../faces';

export default function GameOverScreen({ mode = 'levels', score, highScore, level, onPlayAgain, onHome, onContinue, canContinue, boosterMoves = 0, onUseBoosterMoves, runSeconds = 0, offer = null, onOffer = null, leavesEarned = 0, playReward = 0, playLeaves, mission = false, runs, runId, friend = null }) {
  const styles = useMemo(createStyles, []);
  const isNewRecord = score > 0 && score >= highScore;
  // Levels/Rescue keep a checkpoint, so "again" means this level, not level 1.
  const isLevelBased = !mission && (mode === 'levels' || mode === 'rescue');
  const headingRef = useRef(null);

  useEffect(() => {
    const node = findNodeHandle(headingRef.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);

    // accessibilityLiveRegion on the "New record" text below is Android-only; iOS needs
    // an explicit announcement. Delayed slightly so it doesn't collide with VoiceOver
    // reading the "GAME OVER" heading focused just above.
    if (isNewRecord && Platform.OS === 'ios') {
      const timer = setTimeout(() => AccessibilityInfo.announceForAccessibility(t('over.newRecordA11y')), 700);
      return () => clearTimeout(timer);
    }
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text ref={headingRef} accessibilityRole="header" style={styles.title}>
          {mode === 'free' ? t('over.timesUp') : t('over.gameOver')}
        </Text>
        <Image source={faceFor(friendWithFaces(friend), 'crying')} style={{ width: 96, height: 96 }} accessible={false} />

        {isNewRecord && (
          <Text
            style={styles.newRecord}
            accessibilityLiveRegion="assertive"
            accessibilityLabel={t('over.newRecordA11y')}
          >{t('over.newRecord')}</Text>
        )}

        <View style={styles.statsBox}>
          <View accessible={true} accessibilityLabel={t('a11y.score', { score: score.toLocaleString() })} style={styles.stat}>
            <Text accessible={false} style={styles.statLabel}>{t('common.score')}</Text>
            <Text accessible={false} style={[styles.statValue, styles.statAccent]}>{score.toLocaleString()}</Text>
          </View>
          <View accessible={false} style={styles.divider} />
          {mode === 'endless' && (
            <>
              <View accessible={true} style={styles.stat}>
                <Text style={styles.statLabel}>{t('endless.survived')}</Text>
                <Text style={styles.statValue}>{Math.floor(runSeconds / 60)}:{String(runSeconds % 60).padStart(2, '0')}</Text>
              </View>
              <View accessible={false} style={styles.divider} />
            </>
          )}
          {isLevelBased && (
            <>
              <View accessible={true} accessibilityLabel={t('over.levelReachedA11y', { n: level })} style={styles.stat}>
                <Text accessible={false} style={styles.statLabel}>{t('over.levelReached')}</Text>
                <Text accessible={false} style={styles.statValue}>{level}</Text>
              </View>
              <View accessible={false} style={styles.divider} />
            </>
          )}
          <View accessible={true} accessibilityLabel={t('a11y.bestScore', { score: highScore.toLocaleString() })} style={styles.stat}>
            <Text accessible={false} style={styles.statLabel}>{t('common.bestScore')}</Text>
            <Text accessible={false} style={styles.statValue}>{highScore.toLocaleString()}</Text>
          </View>
        </View>

        {mode === 'endless' && <RunList runs={runs} currentId={runId} />}

        {(mode === 'levels' || mode === 'rescue') && <LeafReward amount={leavesEarned} />}
        <PlayReward fills={playReward} leaves={playLeaves} />

        {canContinue && (
          <TouchableOpacity
            style={styles.restoreBtn}
            onPress={onContinue}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t('over.continueA11y', { n: FLOOD.reviveDrainRows })}
            accessibilityHint={t('over.continueHint', { n: FLOOD.reviveDrainRows })}
          >
            <Text style={styles.restoreText}>{t('over.continue')}</Text>
            <Text style={styles.restoreSubtext}>{t('over.continueSub', { n: FLOOD.reviveDrainRows })}</Text>
          </TouchableOpacity>
        )}

        {boosterMoves > 0 && (
          <TouchableOpacity
            style={styles.boosterBtn}
            onPress={onUseBoosterMoves}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t('over.useMovesA11y', { n: BOOSTER_DRAIN_ROWS, count: boosterMoves })}
          >
            <Text style={styles.boosterText}><Image source={BOOSTER_ART.moves} style={{ width: 22, height: 22 }} /> {t('over.useMoves', { n: BOOSTER_DRAIN_ROWS })}</Text>
            <Text style={styles.boosterSubtext}>{t('over.useMovesSub', { count: boosterMoves })}</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.playAgainBtn}
          onPress={onPlayAgain}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={isLevelBased ? t('over.tryAgainA11y', { n: level }) : t('over.playAgainA11y')}
          accessibilityHint={isLevelBased ? t('over.tryAgainHint') : t('over.playAgainHint')}
        >
          <Text style={styles.playAgainText}>{isLevelBased ? t('over.tryAgain', { n: level }) : t('over.playAgain')}</Text>
        </TouchableOpacity>

        {offer && onOffer && (
          <TouchableOpacity
            style={styles.offerBtn}
            onPress={onOffer}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t(offer === 'starter' ? 'over.offerStarter' : 'over.offerNoAds')}
          >
            <Text style={styles.offerText}><Icon name={offer === 'starter' ? 'gift' : 'noads'} /> {t(offer === 'starter' ? 'over.offerStarter' : 'over.offerNoAds')}</Text>
            <Text style={styles.offerSub}>{t(offer === 'starter' ? 'over.offerStarterSub' : 'over.offerNoAdsSub')}</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.homeBtn}
          onPress={onHome}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('over.homeA11y')}
          accessibilityHint={t('over.homeHint')}
          hitSlop={{ top: 6, bottom: 6, left: 10, right: 10 }}
        >
          <Text style={styles.homeText}>{t('over.home')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

// Built per mount, not at module load, so it picks up the font of the language
// active at the time (see fonts.js).
function createStyles() {
  return StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F3DDB5',
  },
  container: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 16,
    paddingHorizontal: 28,
  },
  title: {
    fontFamily: DISPLAY_FONT,
    fontSize: 56,
    color: '#A52A22',
    letterSpacing: 6,
    textAlign: 'center',
    // No fixed lineHeight - see the same note on HomeScreen's title style.
    shadowColor: '#FFF8EC',
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 0 },
  },
  newRecord: {
    fontFamily: DISPLAY_FONT,
    fontSize: 16,
    lineHeight: lineHeightFor(16),
    color: '#8A4A00',
    letterSpacing: 4,
  },
  statsBox: {
    backgroundColor: '#FFF8EC',
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    width: '100%',
    gap: 12,
    borderWidth: 3,
    borderColor: '#6B3E26',
  },
  divider: {
    height: 1,
    backgroundColor: '#E6CFA8',
    marginVertical: 2,
  },
  stat: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statLabel: {
    fontFamily: DISPLAY_FONT,
        color: '#6B564C',
    fontSize: 12,
    lineHeight: lineHeightFor(12),
    letterSpacing: 2,
  },
  statValue: {
    fontFamily: DISPLAY_FONT,
    color: '#3C2D28',
    fontSize: 22,
    lineHeight: lineHeightFor(22),
  },
  statAccent: {
    fontFamily: DISPLAY_FONT,
    color: '#8A4A00',
    fontSize: 32,
    lineHeight: lineHeightFor(32),
  },
  restoreBtn: {
    backgroundColor: '#F4A93C',
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 16,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#6B3E26',
    gap: 4,
  },
  restoreText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 20,
    lineHeight: lineHeightFor(20),
    color: '#3C2D28',
    letterSpacing: 5,
  },
  restoreSubtext: {
    fontFamily: DISPLAY_FONT,
    fontSize: 12,
    lineHeight: lineHeightFor(12),
    color: '#3C2D28',
    letterSpacing: 1,
  },
  boosterBtn: {
    backgroundColor: '#1F7F78',
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 16,
    width: '100%',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#145752',
    gap: 4,
  },
  boosterText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 20,
    lineHeight: lineHeightFor(20),
    color: '#FFFFFF',
    letterSpacing: 3,
  },
  boosterSubtext: {
    fontFamily: DISPLAY_FONT,
    fontSize: 13,
    lineHeight: lineHeightFor(13),
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  playAgainBtn: {
    backgroundColor: '#C4402C',
    paddingHorizontal: 40,
    paddingVertical: 18,
    borderRadius: 16,
    shadowColor: '#6B3E26',
    shadowOpacity: 0.7,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
    width: '100%',
    alignItems: 'center',
  },
  playAgainText: {
    fontFamily: DISPLAY_FONT,
    fontSize: 20,
    lineHeight: lineHeightFor(20),
    color: '#FFFFFF',
    letterSpacing: 5,
  },
  offerBtn: {
    width: '100%',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#6B3E26',
    paddingVertical: 10,
    marginBottom: 6,
  },
  offerText: {
    fontFamily: DISPLAY_FONT,
    color: '#6B3E26',
    fontSize: 17,
    lineHeight: lineHeightFor(17),
    letterSpacing: 2,
  },
  offerSub: {
    fontFamily: DISPLAY_FONT,
    color: '#6B564C',
    fontSize: 13,
    lineHeight: lineHeightFor(13),
  },
  homeBtn: {
    paddingVertical: 10,
  },
  homeText: {
    fontFamily: DISPLAY_FONT,
        color: '#6B564C',
    fontSize: 15,
    lineHeight: lineHeightFor(15),
    letterSpacing: 4,
  },
});
}
