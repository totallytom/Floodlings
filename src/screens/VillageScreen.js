import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, View, Text, Image, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { VILLAGE } from '../village/config';
import { accrue, boostLeftMs, floodlingAt, incomePerMinute, nextPurchase, shopArtName, shopIncome, waitingWishes } from '../village/logic';
import { ART, SCENE, villagerArt } from '../village/art';
import { t } from '../i18n';
import { track } from '../analytics';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';
import WelcomeBack from '../components/village/WelcomeBack';
import FloodlingPicker from '../components/village/FloodlingPicker';
import WishPanel from '../components/village/WishPanel';
import { Shimmer, Smoke, FloatingCoin } from '../components/village/Effects';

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

function Shop({ styles, shop, index, scale, fit, village, canBuy, onBuy, onStaff }) {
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
  const spot = SCENE.shops[shop.id];
  const size = SCENE.shopSize * scale;
  // The pictures keep some empty room below the building.
  const place = { left: spot.x * scale - size / 2, top: spot.base * scale - size * 0.86, width: size, height: size };
  const signWidth = Math.min(SCENE.signWidth * scale, 168);

  return (
    <>
      <View style={[styles.spot, place]}>
        <Image source={ART[art ?? 'plot_empty']} style={{ width: size, height: size }} resizeMode="contain" />
        {art && <Smoke art={art} size={size} />}
        {art && <FloatingCoin delay={index * 1200} size={size} />}
        {art && (
          <TouchableOpacity
            style={[styles.worker, { right: size * 0.1, bottom: size * 0.04 }]}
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
      {/* Centred on its spot whatever its height, which varies with language. */}
      <View
        style={[styles.signArea, { left: fit(spot.sign.left * scale, signWidth), top: spot.sign.y * scale - 90, width: signWidth }]}
        pointerEvents="box-none"
      >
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
    </>
  );
}

// A wish on its spot: the villager while it's waiting, the item once granted.
function WishSpot({ styles, id, scale, fit, built, waiting, onOpen }) {
  if (!built && !waiting) return null;
  const spot = SCENE.wishes[id];
  const size = spot.size * scale;
  const name = t(`village.wish.${id}.name`);
  // Never smaller than a comfortable tap target.
  const touch = Math.max(44, size);
  return (
    <TouchableOpacity
      style={[styles.spot, styles.wishSpot, { left: fit(spot.x * scale - touch / 2, touch), top: spot.y * scale - touch / 2, width: touch, height: touch }]}
      onPress={() => onOpen(id)}
      accessibilityRole="button"
      accessibilityLabel={t(built ? 'village.builtA11y' : 'village.wishA11y', { name })}
    >
      {built ? (
        <>
          <Image source={ART[`${id}_${built.style}`]} style={{ width: size, height: size }} resizeMode="contain" />
          <Image source={ART[villagerArt(id)]} style={styles.neighbour} />
        </>
      ) : (
        <View style={styles.bubble}>
          <Image source={ART[villagerArt(id)]} style={styles.bubbleArt} />
          <View style={styles.bang}><Text style={styles.bangText} allowFontScaling={false}>!</Text></View>
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function VillageScreen({ village, failed, menu, onShown, onCollect, onBuy, canBuy, onAssign, onClaim, onDevGrant, onDevNextDay, onGrantWish, onRestyle, adReady = false, onDoubleAd, onBoostAd }) {
  const styles = useMemo(createStyles, []);

  // The map covers the whole screen, cropping whichever side overflows. `fit`
  // keeps signs and wishes on screen when their spot is near a cropped edge.
  const win = useWindowDimensions();
  const [area, setArea] = useState(null);
  const { width, height } = area ?? win;
  const insets = useSafeAreaInsets();
  const scale = Math.max(width / SCENE.width, height / SCENE.height);
  const map = { width: SCENE.width * scale, height: SCENE.height * scale };
  const offset = { left: (width - map.width) / 2, top: (height - map.height) / 2 };
  const fit = (x, w) => Math.min(Math.max(x, 6 - offset.left), width - w - 6 - offset.left);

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

  // The wish whose panel is open.
  const [wishing, setWishing] = useState(null);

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

  const announce = (reward) => {
    if (!reward) return;
    const text = rewardText(reward);
    setNotice(text);
    AccessibilityInfo.announceForAccessibility(text);
  };

  const buy = (shopId) => {
    const reward = onBuy(shopId);
    setNow(Date.now());
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    announce(reward);
  };

  const grantWish = (wishId, style) => {
    const reward = onGrantWish(wishId, style);
    setWishing(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    announce(reward);
  };

  const restyle = (wishId, style) => {
    onRestyle(wishId, style);
    setWishing(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Android's back button closes an open panel; otherwise it leaves the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (wishing) setWishing(null); else if (staffing) setStaffing(null); else return false;
      return true;
    });
    return () => sub.remove();
  }, [staffing, wishing]);

  const waiting = village ? waitingWishes(village).map(w => w.id) : [];

  return (
    <View style={styles.background} onLayout={(e) => setArea(e.nativeEvent.layout)}>
      <View style={[styles.spot, offset, map]} pointerEvents="box-none">
        <Image source={ART.village_bg} style={map} />
        <Shimmer scale={scale} />
        {SCENE.decor.map(({ art, x, y, size }) => (
          <Image
            key={`${art}-${x}`}
            source={ART[art]}
            style={[styles.spot, { left: (x - size / 2) * scale, top: (y - size / 2) * scale, width: size * scale, height: size * scale }]}
            resizeMode="contain"
          />
        ))}
        {village && VILLAGE.shops.map((shop, index) => (
          <Shop key={shop.id} styles={styles} shop={shop} index={index} scale={scale} fit={fit} village={shown} canBuy={canBuy} onBuy={buy} onStaff={setStaffing} />
        ))}
        {village && VILLAGE.wishes.list.map(({ id }) => (
          <WishSpot key={id} styles={styles} id={id} scale={scale} fit={fit} built={village.wishes.built[id]} waiting={waiting.includes(id)} onOpen={setWishing} />
        ))}
      </View>

      <View style={[styles.counters, { top: insets.top + 8 }]} pointerEvents="none">
        {village && (
          <>
            <Counter styles={styles} icon={ART.icon_leaf} value={village.leaves} label={t('village.leavesA11y', { n: village.leaves })} />
            <Counter styles={styles} icon={ART.icon_coin} value={coins} label={t('village.coinsA11y', { n: coins })} />
          </>
        )}
      </View>

      {/* Sits just above the Play button. */}
      <View style={[styles.footer, { bottom: insets.bottom + 108 }]} pointerEvents="box-none">
        {(failed || (village && !VILLAGE.shops.some(shop => village.shops[shop.id].level > 0))) && (
          <View style={styles.heading}>
            <Text style={styles.story}>{failed ? t('village.loadError') : t('village.story')}</Text>
          </View>
        )}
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
      </View>

      {__DEV__ && village && (
        <View style={[styles.devColumn, { top: insets.top + 56 }]} pointerEvents="box-none">
          <TouchableOpacity style={styles.devBtn} onPress={onDevGrant} accessibilityRole="button" accessibilityLabel="DEV: +100 leaves, +1000 coins">
            <Text style={styles.devText}>+$</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.devBtn} onPress={onDevNextDay} accessibilityRole="button" accessibilityLabel="DEV: next day's villager">
            <Text style={styles.devText}>+day</Text>
          </TouchableOpacity>
        </View>
      )}

      {menu}

      {staffing && village && (
        <FloodlingPicker village={village} shopId={staffing} onAssign={assign} onClose={() => setStaffing(null)} />
      )}

      {wishing && village && (
        <WishPanel village={village} wishId={wishing} canReward={canBuy} onGrant={grantWish} onRestyle={restyle} onClose={() => setWishing(null)} />
      )}

      {village?.pending >= 1 && <WelcomeBack amount={village.pending} onCollect={claim} canDouble={adReady} onDouble={onDoubleAd} />}

      {notice && (
        <View style={[styles.notice, { top: insets.top + 64 }]} pointerEvents="none">
          <Text style={styles.noticeText}>🎁 {notice}</Text>
        </View>
      )}
    </View>
  );
}

// Built per mount so it picks up the font of the active language.
function createStyles() {
  const ink = '#3C2D28';
  const paper = '#FFF8EC';
  return StyleSheet.create({
    background: { flex: 1, backgroundColor: SCENE.grass, overflow: 'hidden' },
    // Top right, leaving the corner opposite for the menu button.
    counters: { position: 'absolute', right: 8, flexDirection: 'row', gap: 6 },
    counter: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: paper, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
    counterIcon: { width: 22, height: 22 },
    counterValue: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    footer: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 6 },
    heading: { alignSelf: 'center', backgroundColor: paper, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 6, marginHorizontal: 16 },
    story: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: ink, textAlign: 'center' },
    spot: { position: 'absolute' },
    wishSpot: { alignItems: 'center', justifyContent: 'center' },
    neighbour: { position: 'absolute', right: -6, bottom: -4, width: 24, height: 24 },
    bubble: { width: 46, height: 46, borderRadius: 23, backgroundColor: paper, borderWidth: 2, borderColor: '#E0A100', alignItems: 'center', justifyContent: 'center' },
    bubbleArt: { width: 36, height: 36 },
    bang: { position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: '#D9503F', alignItems: 'center', justifyContent: 'center' },
    bangText: { fontSize: 14, lineHeight: 18, fontWeight: 'bold', color: '#FFFFFF' },
    signArea: { position: 'absolute', height: 180, justifyContent: 'center', alignItems: 'center' },
    sign: { backgroundColor: paper, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, alignItems: 'center', alignSelf: 'stretch' },
    shopName: { fontFamily: DISPLAY_FONT, fontSize: 17, lineHeight: lineHeightFor(17), color: ink },
    signText: { alignItems: 'center' },
    boostBtn: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#FFD36B', marginHorizontal: 16 },
    boostOn: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, backgroundColor: paper },
    worker: { position: 'absolute', width: 52, height: 52, borderRadius: 26, backgroundColor: paper, borderWidth: 2, borderColor: '#E0A100', alignItems: 'center', justifyContent: 'center' },
    workerArt: { width: 44, height: 44 },
    workerAdd: { fontSize: 28, lineHeight: 32, color: ink },
    buyBtn: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: '#FFD36B', marginTop: 4 },
    buyBtnOff: { opacity: 0.45 },
    buyText: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: ink },
    devColumn: { position: 'absolute', left: 8, gap: 6 },
    devBtn: { width: 44, alignItems: 'center', paddingVertical: 8, borderRadius: 8, backgroundColor: '#3C2D28' },
    devText: { fontSize: 12, color: paper },
    notice: { position: 'absolute', alignSelf: 'center', backgroundColor: '#FFD36B', borderWidth: 2, borderColor: ink, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8 },
    noticeText: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    statusIcon: { width: 16, height: 16 },
    shopStatus: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: ink },
  });
}
