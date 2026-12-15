import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, View, Text, Image, TouchableOpacity, StyleSheet, Animated, Easing, ScrollView } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { GIFTS, BOOSTER_DRAIN_ROWS } from '../hooks/useRewards';
import { colorForType, iconForType } from '../animals';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

// Fixed palette in both themes - the Zoo's jungle green with gold, so the gift
// reads as part of the same "come back for your animals" loop.
const C = {
  scrim: 'rgba(0, 0, 0, 0.6)',
  card: '#143A2B',
  cardLip: '#0B2219',
  box: '#1D4D39',
  boxLip: '#0F3022',
  claimed: '#2E7D57',
  gold: '#FFD60A',
  goldLip: '#C9A400',
  text: '#FFFFFF',
  soft: '#BFE5C9',
  dim: 'rgba(191, 229, 201, 0.55)',
  btnText: '#2A2100',
};

export const BOOSTER_ICON = { shuffle: '🔀', moves: '🪣' };

function itemsText(gift) {
  return Object.keys(gift).map(k => `${BOOSTER_ICON[k]}×${gift[k]}`).join('  ');
}

function itemsA11y(gift) {
  return Object.keys(gift)
    .map(k => t('gift.itemA11y', { n: gift[k], name: t(k === 'shuffle' ? 'booster.shuffle' : 'booster.moves', { n: BOOSTER_DRAIN_ROWS }) }))
    .join(', ');
}

function GiftBox({ styles, day, state, wide, reduceMotion }) {
  const gift = GIFTS[day - 1];
  const bounce = useRef(new Animated.Value(1)).current;
  const isToday = state === 'today';

  useEffect(() => {
    if (!isToday || reduceMotion) {
      bounce.setValue(1);
      return;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(bounce, { toValue: 1.07, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(bounce, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [isToday, reduceMotion]);

  const stateLabel = state === 'claimed' ? t('gift.stateClaimed') : isToday ? t('gift.stateToday') : t('gift.stateLater');

  return (
    <Animated.View
      style={[
        styles.box,
        wide && styles.boxWide,
        state === 'claimed' && styles.boxClaimed,
        isToday && styles.boxToday,
        state === 'later' && styles.boxLater,
        { transform: [{ scale: bounce }] },
      ]}
      accessible
      accessibilityLabel={`${t('gift.day', { n: day })}: ${itemsA11y(gift)}. ${stateLabel}`}
    >
      <Text style={[styles.boxDay, isToday && styles.boxDayToday]} maxFontSizeMultiplier={1.2}>{t('gift.day', { n: day })}</Text>
      <Text style={styles.boxIcon} allowFontScaling={false}>{state === 'claimed' ? '✅' : day === 7 ? '🏆' : '🎁'}</Text>
      <Text style={styles.boxItems} allowFontScaling={false}>{itemsText(gift)}</Text>
    </Animated.View>
  );
}

export default function DailyGiftModal({ visible, onClose, status, inventory, onClaim, reminders, featuredAnimal, adBoost = null }) {
  const styles = useMemo(createStyles, []);
  const reduceMotion = useReduceMotion();
  // The gift just claimed this time the sheet was open, to show what was added.
  const [justGot, setJustGot] = useState(null);
  const [doubled, setDoubled] = useState(false);
  const reward = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) {
      setJustGot(null);
      setDoubled(false);
      reward.setValue(0);
    }
  }, [visible]);

  const handleClaim = () => {
    const gift = onClaim();
    if (!gift) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setJustGot(gift);
    if (reduceMotion) reward.setValue(1);
    else Animated.spring(reward, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }).start();
  };

  const stateFor = (day) => {
    if (day <= status.claimedUpTo) return 'claimed';
    if (status.available && day === status.next) return 'today';
    if (!status.available && day === status.next) return 'claimed';
    return 'later';
  };

  const nextDay = (status.next % 7) + 1;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={styles.card}>
          <ScrollView contentContainerStyle={styles.cardContent} showsVerticalScrollIndicator={false} bounces={false}>
            <Text accessibilityRole="header" style={styles.title} maxFontSizeMultiplier={1.2}>🎁 {t('gift.title')}</Text>
            <Text style={styles.sub} maxFontSizeMultiplier={1.3}>
              {status.reset ? t('gift.reset') : t('gift.sub')}
            </Text>

            <View style={styles.grid}>
              {[1, 2, 3, 4, 5, 6, 7].map(day => (
                <GiftBox key={day} styles={styles} day={day} state={stateFor(day)} wide={day === 7} reduceMotion={reduceMotion} />
              ))}
            </View>

            {justGot ? (
              <Animated.View
                style={[styles.got, { transform: [{ scale: reward.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }], opacity: reward }]}
                accessible
                accessibilityLiveRegion="polite"
                accessibilityLabel={`${t('gift.got')} ${itemsA11y(justGot)}`}
              >
                <Text style={styles.gotItems} allowFontScaling={false}>{itemsText(justGot)}</Text>
                <Text style={styles.gotText} maxFontSizeMultiplier={1.3}>{t('gift.got')}</Text>
              </Animated.View>
            ) : null}

            {justGot && !doubled && adBoost?.canDoubleGift && (
              <TouchableOpacity
                style={styles.remindBtn}
                onPress={() => adBoost.doubleGift(justGot, () => setDoubled(true))}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={t('ad.doubleGift')}
                accessibilityHint={t('ad.doubleGiftHint')}
              >
                <Text style={styles.remindText} maxFontSizeMultiplier={1.2}>🎬 {t('ad.doubleGift')}</Text>
                <Text style={styles.remindSub} maxFontSizeMultiplier={1.3}>{t('ad.doubleGiftHint')}</Text>
              </TouchableOpacity>
            )}
            {doubled && (
              <Text style={styles.gotText} accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.3}>{t('ad.doubled')}</Text>
            )}

            {justGot && reminders?.supported && reminders.ready && !reminders.asked && (
              <TouchableOpacity
                style={styles.remindBtn}
                onPress={() => reminders.enable()}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={t('gift.remindMe')}
                accessibilityHint={t('gift.remindMeHint')}
              >
                <Text style={styles.remindText} maxFontSizeMultiplier={1.2}>🔔 {t('gift.remindMe')}</Text>
                <Text style={styles.remindSub} maxFontSizeMultiplier={1.3}>{t('gift.remindMeHint')}</Text>
              </TouchableOpacity>
            )}

            {status.available && !justGot ? (
              <TouchableOpacity
                style={styles.claimBtn}
                onPress={handleClaim}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={t('gift.claimA11y', { n: status.next })}
              >
                <Text style={styles.claimText} maxFontSizeMultiplier={1.2}>{t('gift.claim', { n: status.next })}</Text>
              </TouchableOpacity>
            ) : (
              <>
                <Text style={styles.tomorrow} maxFontSizeMultiplier={1.3}>{t('gift.tomorrow', { n: nextDay })}</Text>
                <TouchableOpacity
                  style={styles.claimBtn}
                  onPress={onClose}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={t('gift.close')}
                >
                  <Text style={styles.claimText} maxFontSizeMultiplier={1.2}>{justGot ? t('gift.done') : t('gift.close').toUpperCase()}</Text>
                </TouchableOpacity>
              </>
            )}

            {featuredAnimal != null && (
              <View style={styles.star} accessible accessibilityLabel={`${t('star.title')}: ${t('animal.name', { type: featuredAnimal })}. ${t('star.body')}`}>
                <View style={[styles.starPortrait, { backgroundColor: colorForType(featuredAnimal) }]}>
                  <Image source={iconForType(featuredAnimal)} style={styles.starIcon} resizeMode="contain" />
                </View>
                <View style={styles.invBody}>
                  <Text style={styles.invTitle} maxFontSizeMultiplier={1.2}>⭐ {t('star.title')}</Text>
                  <Text style={styles.starName} maxFontSizeMultiplier={1.3}>{t('animal.name', { type: featuredAnimal })}</Text>
                  <Text style={styles.invHint} maxFontSizeMultiplier={1.3}>{t('star.body')}</Text>
                </View>
              </View>
            )}

            <View style={styles.inventory}>
              <Text style={styles.invTitle} maxFontSizeMultiplier={1.2}>{t('gift.inventory')}</Text>
              <View style={styles.invRow}>
                <Text style={styles.invIcon} allowFontScaling={false}>{BOOSTER_ICON.shuffle}</Text>
                <View style={styles.invBody}>
                  <Text style={styles.invName} maxFontSizeMultiplier={1.3}>{t('booster.shuffle')} ×{inventory.shuffle}</Text>
                  <Text style={styles.invHint} maxFontSizeMultiplier={1.3}>{t('booster.shuffleHint')}</Text>
                </View>
              </View>
              <View style={styles.invRow}>
                <Text style={styles.invIcon} allowFontScaling={false}>{BOOSTER_ICON.moves}</Text>
                <View style={styles.invBody}>
                  <Text style={styles.invName} maxFontSizeMultiplier={1.3}>{t('booster.moves', { n: BOOSTER_DRAIN_ROWS })} ×{inventory.moves}</Text>
                  <Text style={styles.invHint} maxFontSizeMultiplier={1.3}>{t('booster.movesHint', { n: BOOSTER_DRAIN_ROWS })}</Text>
                </View>
              </View>
            </View>

            <Text style={styles.rule} maxFontSizeMultiplier={1.3}>{t('gift.rule')}</Text>
          </ScrollView>

          {!(status.available && !justGot) ? null : (
            <TouchableOpacity
              style={styles.closeX}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('gift.close')}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Text style={styles.closeXText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

// Built per mount so it picks up the active language's font (see fonts.js).
function createStyles() {
  return StyleSheet.create({
    scrim: {
      flex: 1,
      backgroundColor: C.scrim,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 18,
    },
    card: {
      width: '100%',
      maxWidth: 420,
      maxHeight: '92%',
      backgroundColor: C.card,
      borderRadius: 28,
      borderBottomWidth: 6,
      borderBottomColor: C.cardLip,
      borderWidth: 2,
      borderColor: 'rgba(255, 214, 10, 0.35)',
      overflow: 'hidden',
    },
    cardContent: {
      padding: 20,
      gap: 14,
      alignItems: 'center',
    },
    title: {
      fontFamily: DISPLAY_FONT,
      fontSize: 30,
      lineHeight: lineHeightFor(30),
      color: C.gold,
      letterSpacing: 3,
    },
    sub: {
      fontFamily: DISPLAY_FONT,
      fontSize: 16,
      lineHeight: lineHeightFor(16),
      color: C.soft,
      textAlign: 'center',
      marginTop: -6,
    },
    grid: {
      width: '100%',
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
    },
    box: {
      width: '22.5%',
      alignItems: 'center',
      gap: 2,
      paddingVertical: 8,
      borderRadius: 16,
      backgroundColor: C.box,
      borderBottomWidth: 4,
      borderBottomColor: C.boxLip,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    boxWide: {
      width: '47%',
    },
    boxClaimed: {
      backgroundColor: C.claimed,
      opacity: 0.75,
    },
    boxToday: {
      borderColor: C.gold,
      backgroundColor: '#24603F',
      shadowColor: C.gold,
      shadowOpacity: 0.6,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 0 },
      elevation: 6,
    },
    boxLater: {
      opacity: 0.8,
    },
    boxDay: {
      fontFamily: DISPLAY_FONT,
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      color: C.soft,
      letterSpacing: 1,
    },
    boxDayToday: {
      color: C.gold,
    },
    boxIcon: {
      fontSize: 26,
    },
    boxItems: {
      fontSize: 12,
      color: C.text,
      fontWeight: '700',
    },
    got: {
      alignItems: 'center',
      gap: 2,
    },
    gotItems: {
      fontSize: 30,
      color: C.text,
      fontWeight: '800',
    },
    gotText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 18,
      lineHeight: lineHeightFor(18),
      color: C.gold,
    },
    claimBtn: {
      alignSelf: 'stretch',
      alignItems: 'center',
      paddingVertical: 14,
      borderRadius: 18,
      backgroundColor: C.gold,
      borderBottomWidth: 5,
      borderBottomColor: C.goldLip,
    },
    claimText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 22,
      lineHeight: lineHeightFor(22),
      color: C.btnText,
      letterSpacing: 3,
    },
    tomorrow: {
      fontFamily: DISPLAY_FONT,
      fontSize: 16,
      lineHeight: lineHeightFor(16),
      color: C.soft,
      textAlign: 'center',
    },
    remindBtn: {
      alignSelf: 'stretch',
      alignItems: 'center',
      gap: 2,
      paddingVertical: 10,
      borderRadius: 18,
      borderWidth: 2,
      borderColor: C.gold,
      backgroundColor: 'rgba(255, 214, 10, 0.1)',
    },
    remindText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 18,
      lineHeight: lineHeightFor(18),
      color: C.gold,
      letterSpacing: 1,
    },
    remindSub: {
      fontFamily: DISPLAY_FONT,
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      color: C.soft,
    },
    star: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderRadius: 18,
      backgroundColor: 'rgba(255, 214, 10, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(255, 214, 10, 0.4)',
    },
    starPortrait: {
      width: 56,
      height: 56,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      borderBottomWidth: 3,
      borderBottomColor: 'rgba(0, 0, 0, 0.25)',
    },
    starIcon: {
      width: 42,
      height: 42,
    },
    starName: {
      fontFamily: DISPLAY_FONT,
      fontSize: 20,
      lineHeight: lineHeightFor(20),
      color: C.text,
    },
    inventory: {
      alignSelf: 'stretch',
      gap: 8,
      padding: 12,
      borderRadius: 18,
      backgroundColor: 'rgba(0, 0, 0, 0.22)',
    },
    invTitle: {
      fontFamily: DISPLAY_FONT,
      fontSize: 14,
      lineHeight: lineHeightFor(14),
      color: C.dim,
      letterSpacing: 2,
    },
    invRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    invIcon: {
      fontSize: 24,
    },
    invBody: {
      flex: 1,
    },
    invName: {
      fontFamily: DISPLAY_FONT,
      fontSize: 17,
      lineHeight: lineHeightFor(17),
      color: C.text,
    },
    invHint: {
      fontFamily: DISPLAY_FONT,
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      color: C.soft,
    },
    rule: {
      fontFamily: DISPLAY_FONT,
      fontSize: 13,
      lineHeight: lineHeightFor(13),
      color: C.dim,
      textAlign: 'center',
    },
    closeX: {
      position: 'absolute',
      top: 12,
      right: 14,
      padding: 4,
    },
    closeXText: {
      fontSize: 22,
      color: C.soft,
    },
  });
}
