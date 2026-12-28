import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, View, Text, Image, ImageBackground, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { VILLAGE } from '../village/config';
import { accrue, boostLeftMs, floodlingAt, incomePerMinute, nextPurchase, shopArtName, shopIncome } from '../village/logic';
import { ART } from '../village/art';
import { t } from '../i18n';
import { track } from '../analytics';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';
import WelcomeBack from '../components/village/WelcomeBack';
import FloodlingPicker from '../components/village/FloodlingPicker';

function Counter({ styles, icon, value, label }) {
  return (
    <View style={styles.counter} accessible accessibilityLabel={label}>
      <Image source={icon} style={styles.counterIcon} />
      <Text style={styles.counterValue} maxFontSizeMultiplier={1.3}>{value.toLocaleString()}</Text>
    </View>
  );
}

function clock(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function rewardText(reward) {
  return Object.entries(reward)
    .map(([kind, n]) => t('village.boosterReward', { n, name: t(`booster.${kind}`) }))
    .join(' ');
}

function Shop({ styles, shop, village, canBuy, onBuy, onStaff }) {
  const level = village.shops[shop.id].level;
  const art = shopArtName(shop.id, level);
  const name = t(`village.shop.${shop.id}`);
  const next = nextPurchase(village, shop.id);
  const worker = floodlingAt(village, shop.id);
  // A level that gives boosters waits until the inventory has loaded.
  const enabled = !!next?.affordable && (!next.reward || canBuy);
  const status = art
    ? `${t('common.levelN', { n: level })} · ${t('village.perMin', { n: shopIncome(shop.id, level, !!worker).toLocaleString() })}`
    : null;

  return (
    <View style={styles.shop}>
      <View>
        <Image source={ART[art ?? 'plot_empty']} style={styles.shopArt} resizeMode="contain" />
        {art && (
          <TouchableOpacity
            style={styles.worker}
            onPress={() => onStaff(shop.id)}
            accessibilityRole="button"
            accessibilityLabel={worker
              ? `${name}. ${t(`village.floodling.${worker}`)}`
              : t('village.assignA11y', { name })}
          >
            {worker
              ? <Image source={ART[`floodling_${worker}`]} style={styles.workerArt} />
              : <Text style={styles.workerAdd} allowFontScaling={false}>+</Text>}
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.sign}>
        <View accessible accessibilityLabel={status ? `${name}. ${status}` : name} style={styles.signText}>
          <Text style={styles.shopName} numberOfLines={1} adjustsFontSizeToFit>{name}</Text>
          {status && <Text style={styles.shopStatus} maxFontSizeMultiplier={1.2}>{status}</Text>}
        </View>
        {next ? (
          <TouchableOpacity
            style={[styles.buyBtn, !enabled && styles.buyBtnOff]}
            onPress={() => onBuy(shop.id)}
            disabled={!enabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: !enabled }}
            accessibilityLabel={next.unlock
              ? t('village.unlockA11y', { name, n: next.cost })
              : t('village.upgradeA11y', { name, level: next.level, n: next.cost })}
          >
            <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>{next.unlock ? t('village.unlock') : t('village.upgrade')}</Text>
            <Image source={next.unlock ? ART.icon_leaf : ART.icon_coin} style={styles.statusIcon} />
            <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>{next.cost.toLocaleString()}</Text>
            {next.reward && <Text style={styles.buyText} allowFontScaling={false}>🎁</Text>}
          </TouchableOpacity>
        ) : (
          <Text style={styles.shopStatus}>{t('village.max')}</Text>
        )}
      </View>
    </View>
  );
}

export default function VillageScreen({ village, failed, onBack, onShown, onCollect, onBuy, canBuy, onAssign, onClaim, onDevGrant, adReady = false, onDoubleAd, onBoostAd }) {
  const styles = useMemo(createStyles, []);

  const loaded = !!village;
  useEffect(() => {
    if (!loaded) return;
    track.villageOpened();
    onShown?.();
  }, [loaded]);

  // Bank the income on the way in and on the way out.
  useEffect(() => {
    if (!loaded) return;
    onCollect();
    return () => onCollect();
  }, [loaded, onCollect]);

  // Coins tick up on screen; nothing is saved until the next action.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const shown = village && accrue(village, Math.max(now, village.paidUntil ?? now));
  const coins = shown ? Math.floor(shown.coins) : 0;

  // The 2x income ad: offered only with an ad in hand, something to double and
  // no boost already running.
  const boostLeft = shown ? boostLeftMs(shown, now) : 0;
  const canBoost = adReady && !!shown && incomePerMinute(shown) > 0 && boostLeft === 0 && !(village.pending >= 1);
  const boostLogged = useRef(false);
  useEffect(() => {
    if (!canBoost || boostLogged.current) return;
    boostLogged.current = true;
    track.adOffered('income_boost');
  }, [canBoost]);

  // The shop whose Floodling is being chosen.
  const [staffing, setStaffing] = useState(null);

  const [notice, setNotice] = useState(null);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(id);
  }, [notice]);

  const assign = (floodlingId, shopId) => {
    onAssign(floodlingId, shopId);
    setNow(Date.now());
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const claim = () => {
    onClaim(1);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const buy = (shopId) => {
    const { reward } = onBuy(shopId);
    setNow(Date.now());
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (reward) {
      const text = rewardText(reward);
      setNotice(text);
      AccessibilityInfo.announceForAccessibility(text);
    }
  };

  // Android's back button leaves the village rather than the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (staffing) setStaffing(null); else onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack, staffing]);

  return (
    <ImageBackground source={ART.village_bg} style={styles.background} resizeMode="cover">
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backBtn} onPress={onBack} accessibilityRole="button" accessibilityLabel={t('map.back')}>
            <Text style={styles.backText} allowFontScaling={false}>‹</Text>
          </TouchableOpacity>
          <View style={styles.counters}>
            {village && (
              <>
                <Counter styles={styles} icon={ART.icon_leaf} value={village.leaves} label={t('village.leavesA11y', { n: village.leaves })} />
                <Counter styles={styles} icon={ART.icon_coin} value={coins} label={t('village.coinsA11y', { n: coins })} />
              </>
            )}
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content} bounces={false}>
          <Text style={styles.title} accessibilityRole="header">{t('village.title')}</Text>
          <Text style={styles.story}>{failed ? t('village.loadError') : t('village.story')}</Text>

          <View style={styles.decorRow}>
            <Image source={ART.tree} style={styles.tree} resizeMode="contain" />
            <Image source={ART.lantern} style={styles.lantern} resizeMode="contain" />
            <Image source={ART.tree} style={styles.tree} resizeMode="contain" />
          </View>

          {canBoost && (
            <TouchableOpacity style={styles.boostBtn} onPress={onBoostAd} accessibilityRole="button">
              <Text style={styles.buyText}>📺 {t('village.boostOffer', { multiplier: VILLAGE.incomeBoost.multiplier, minutes: VILLAGE.incomeBoost.minutes })}</Text>
            </TouchableOpacity>
          )}
          {boostLeft > 0 && (
            <View style={styles.boostOn} accessible>
              <Text style={styles.buyText}>✨ {t('village.boostActive', { multiplier: VILLAGE.incomeBoost.multiplier, time: clock(boostLeft) })}</Text>
            </View>
          )}

          {village && (
            <View style={styles.shops}>
              {VILLAGE.shops.map(shop => (
                <Shop key={shop.id} styles={styles} shop={shop} village={shown} canBuy={canBuy} onBuy={buy} onStaff={setStaffing} />
              ))}
            </View>
          )}

          <View style={styles.decorRow}>
            <Image source={ART.flowers} style={styles.flowers} resizeMode="contain" />
            <Image source={ART.flowers} style={styles.flowers} resizeMode="contain" />
          </View>

          {__DEV__ && village && (
            <TouchableOpacity style={styles.devBtn} onPress={onDevGrant} accessibilityRole="button">
              <Text style={styles.devText}>DEV: +100 leaves, +1000 coins</Text>
            </TouchableOpacity>
          )}

          <View style={styles.water}>
            <Image source={ART.water_tile} style={StyleSheet.absoluteFill} resizeMode="repeat" />
            <Image source={ART.icon_waterdrop} style={styles.drop} />
            <Image source={ART.icon_waterdrop} style={styles.drop} />
          </View>
        </ScrollView>

        {staffing && village && (
          <FloodlingPicker village={village} shopId={staffing} onAssign={assign} onClose={() => setStaffing(null)} />
        )}

        {village?.pending >= 1 && <WelcomeBack amount={village.pending} onCollect={claim} canDouble={adReady} onDouble={onDoubleAd} />}

        {notice && (
          <View style={styles.notice} pointerEvents="none">
            <Text style={styles.noticeText}>🎁 {notice}</Text>
          </View>
        )}
      </SafeAreaView>
    </ImageBackground>
  );
}

// Built per mount so it picks up the font of the active language.
function createStyles() {
  const ink = '#3C2D28';
  const paper = '#FFF8EC';
  return StyleSheet.create({
    background: { flex: 1 },
    safe: { flex: 1 },
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
    backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: paper, alignItems: 'center', justifyContent: 'center' },
    backText: { fontSize: 30, lineHeight: 34, color: ink },
    counters: { flexDirection: 'row', gap: 8 },
    counter: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: paper, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
    counterIcon: { width: 22, height: 22 },
    counterValue: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    content: { flexGrow: 1, justifyContent: 'flex-end', gap: 8 },
    title: { fontFamily: DISPLAY_FONT, fontSize: 32, lineHeight: lineHeightFor(32), color: ink, textAlign: 'center' },
    story: { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink, textAlign: 'center', paddingHorizontal: 32 },
    decorRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', paddingHorizontal: 16 },
    tree: { width: 80, height: 104 },
    lantern: { width: 44, height: 70 },
    flowers: { width: 96, height: 60 },
    shops: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 12, paddingHorizontal: 8 },
    shop: { width: '50%', alignItems: 'center' },
    shopArt: { width: 140, height: 140 },
    sign: { backgroundColor: paper, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, alignItems: 'center', maxWidth: '92%' },
    shopName: { fontFamily: DISPLAY_FONT, fontSize: 17, lineHeight: lineHeightFor(17), color: ink },
    signText: { alignItems: 'center' },
    boostBtn: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#FFD36B', marginHorizontal: 16 },
    boostOn: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, backgroundColor: paper },
    worker: { position: 'absolute', right: -8, bottom: 4, width: 52, height: 52, borderRadius: 26, backgroundColor: paper, borderWidth: 2, borderColor: '#E0A100', alignItems: 'center', justifyContent: 'center' },
    workerArt: { width: 44, height: 44 },
    workerAdd: { fontSize: 28, lineHeight: 32, color: ink },
    buyBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#FFD36B', marginTop: 4 },
    buyBtnOff: { opacity: 0.45 },
    buyText: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: ink },
    devBtn: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#3C2D28' },
    devText: { fontSize: 12, color: paper },
    notice: { position: 'absolute', top: 72, alignSelf: 'center', backgroundColor: paper, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8 },
    noticeText: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    statusIcon: { width: 16, height: 16 },
    shopStatus: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: ink },
    water: { height: 96, overflow: 'hidden', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' },
    drop: { width: 28, height: 28 },
  });
}
