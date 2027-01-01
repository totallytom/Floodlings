import Icon from './Icon';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, View, Text, Image, StyleSheet, Animated, Easing, ScrollView } from 'react-native';
import { TouchableOpacity } from './Tap';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { GIFTS, BOOSTER_DRAIN_ROWS } from '../hooks/useRewards';
import { colorForType, iconForType } from '../animals';
import { ART } from '../village/art';
import { BOOSTER_ART } from '../boosterArt';
import { Awning, COZY } from './Cozy';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

// What each kind of reward looks like, in the order it's listed.
const REWARD_ART = { ...BOOSTER_ART, leaves: ART.icon_leaf, coins: ART.icon_coin };

function itemsA11y(gift) {
  return Object.keys(gift).map((k) => {
    if (k === 'leaves') return t('village.leavesA11y', { n: gift[k] });
    if (k === 'coins') return t('village.coinsA11y', { n: gift[k] });
    return t('gift.itemA11y', { n: gift[k], name: t(k === 'shuffle' ? 'booster.shuffle' : 'booster.moves', { n: BOOSTER_DRAIN_ROWS }) });
  }).join(', ');
}

// A gift as pictures with their amounts.
function Items({ styles, gift, big = false }) {
  return (
    <View style={styles.items}>
      {Object.keys(gift).map(k => (
        <View key={k} style={styles.item}>
          <Image source={REWARD_ART[k]} style={big ? styles.itemArtBig : styles.itemArt} resizeMode="contain" />
          <Text style={big ? styles.itemNBig : styles.itemN} allowFontScaling={false}>{gift[k]}</Text>
        </View>
      ))}
    </View>
  );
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
      <Items styles={styles} gift={gift} />
      {state === 'claimed' && <Text style={styles.tick} allowFontScaling={false}>✓</Text>}
    </Animated.View>
  );
}

export default function DailyGiftModal({ visible, onClose, status, inventory, onClaim, reminders, featuredAnimal, adBoost = null }) {
  const insets = useSafeAreaInsets();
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
      <View style={[styles.scrim, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.card}>
          <Awning />
          <ScrollView contentContainerStyle={styles.cardContent} showsVerticalScrollIndicator={false} bounces={false}>
            <Text accessibilityRole="header" style={styles.title} maxFontSizeMultiplier={1.2}><Icon name="gift" size={24} /> {t('gift.title')}</Text>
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
                <Items styles={styles} gift={justGot} big />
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
                <Text style={styles.remindText} maxFontSizeMultiplier={1.2}><Icon name="ad" /> {t('ad.doubleGift')}</Text>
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
                  <Text style={styles.invTitle} maxFontSizeMultiplier={1.2}><Icon name="star" /> {t('star.title')}</Text>
                  <Text style={styles.starName} maxFontSizeMultiplier={1.3}>{t('animal.name', { type: featuredAnimal })}</Text>
                  <Text style={styles.invHint} maxFontSizeMultiplier={1.3}>{t('star.body')}</Text>
                </View>
              </View>
            )}

            <View style={styles.inventory}>
              <Text style={styles.invTitle} maxFontSizeMultiplier={1.2}>{t('gift.inventory')}</Text>
              <View style={styles.invRow}>
                <Image source={BOOSTER_ART.shuffle} style={styles.invIcon} />
                <View style={styles.invBody}>
                  <Text style={styles.invName} maxFontSizeMultiplier={1.3}>{t('booster.shuffle')} ×{inventory.shuffle}</Text>
                  <Text style={styles.invHint} maxFontSizeMultiplier={1.3}>{t('booster.shuffleHint')}</Text>
                </View>
              </View>
              <View style={styles.invRow}>
                <Image source={BOOSTER_ART.moves} style={styles.invIcon} />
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
  const text = { fontFamily: DISPLAY_FONT, color: COZY.ink };
  const small = { ...text, fontSize: 13, lineHeight: lineHeightFor(13), color: COZY.soft };
  const framed = { borderWidth: 2, borderColor: COZY.timber, borderRadius: 16, backgroundColor: COZY.panel };
  const button = { alignSelf: 'stretch', alignItems: 'center', borderRadius: 16, borderWidth: 2, borderColor: COZY.timber, borderBottomWidth: 5 };
  return StyleSheet.create({
    scrim: { flex: 1, backgroundColor: COZY.scrim, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
    card: { width: '100%', maxWidth: 420, maxHeight: '100%', backgroundColor: COZY.paper, borderRadius: 24, borderWidth: 4, borderColor: COZY.timber, overflow: 'hidden' },
    cardContent: { padding: 16, gap: 12, alignItems: 'center' },
    title: { ...text, fontSize: 28, lineHeight: lineHeightFor(28), letterSpacing: 3 },
    sub: { ...text, fontSize: 15, lineHeight: lineHeightFor(15), color: COZY.soft, textAlign: 'center', marginTop: -6 },
    grid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
    box: { ...framed, width: '22.5%', alignItems: 'center', gap: 4, paddingVertical: 6 },
    boxWide: { width: '47%' },
    boxClaimed: { opacity: 0.55 },
    boxToday: { borderColor: COZY.roof, borderWidth: 3, backgroundColor: '#FFE3A8' },
    boxLater: {},
    boxDay: { ...small, letterSpacing: 1 },
    boxDayToday: { color: COZY.roof },
    tick: { position: 'absolute', top: 14, right: 4, fontSize: 22, fontWeight: '900', color: COZY.leaf },
    items: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
    item: { alignItems: 'center' },
    itemArt: { width: 32, height: 32 },
    itemArtBig: { width: 48, height: 48 },
    itemN: { fontSize: 12, fontWeight: '800', color: COZY.ink },
    itemNBig: { fontSize: 18, fontWeight: '800', color: COZY.ink },
    got: { alignItems: 'center', gap: 2 },
    gotText: { ...text, fontSize: 18, lineHeight: lineHeightFor(18), color: COZY.leaf },
    claimBtn: { ...button, paddingVertical: 12, backgroundColor: COZY.roof },
    claimText: { ...text, fontSize: 22, lineHeight: lineHeightFor(22), color: '#FFFFFF', letterSpacing: 3 },
    tomorrow: { ...text, fontSize: 16, lineHeight: lineHeightFor(16), color: COZY.soft, textAlign: 'center' },
    remindBtn: { ...button, gap: 2, paddingVertical: 8, backgroundColor: COZY.amber },
    remindText: { ...text, fontSize: 18, lineHeight: lineHeightFor(18), letterSpacing: 1 },
    remindSub: { ...small, color: COZY.ink },
    star: { ...framed, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 },
    starPortrait: { width: 56, height: 56, borderRadius: 16, borderWidth: 2, borderColor: COZY.timber, alignItems: 'center', justifyContent: 'center' },
    starIcon: { width: 42, height: 42 },
    starName: { ...text, fontSize: 20, lineHeight: lineHeightFor(20) },
    inventory: { ...framed, alignSelf: 'stretch', gap: 8, padding: 10 },
    invTitle: { ...text, fontSize: 14, lineHeight: lineHeightFor(14), color: COZY.timber, letterSpacing: 2 },
    invRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    invIcon: { width: 40, height: 40 },
    invBody: { flex: 1 },
    invName: { ...text, fontSize: 17, lineHeight: lineHeightFor(17) },
    invHint: small,
    rule: { ...small, textAlign: 'center' },
    closeX: { position: 'absolute', top: 30, right: 10, padding: 4 },
    closeXText: { fontSize: 22, color: COZY.timber },
  });
}
