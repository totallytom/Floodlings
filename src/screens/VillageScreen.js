import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, View, Text, Image, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { VILLAGE } from '../village/config';
import { accrue, boostLeftMs, incomePerMinute, waitingWishes } from '../village/logic';
import { canStore, placeItems, presentItems } from '../village/grid';
import { ART } from '../village/art';
import { t } from '../i18n';
import { track } from '../analytics';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';
import WelcomeBack from '../components/village/WelcomeBack';
import FloodlingPicker from '../components/village/FloodlingPicker';
import WishPanel from '../components/village/WishPanel';
import Field, { viewCentre } from '../components/village/Field';
import DecorPanel from '../components/village/DecorPanel';
import ShopPanel from '../components/village/ShopPanel';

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

export default function VillageScreen({ village, failed, menu, onShown, onCollect, onBuy, canBuy, onAssign, onClaim, onDevGrant, onDevNextDay, onGrantWish, onRestyle, onMove, onBuyDecor, onTakeOut, onPutAway, adReady = false, onDoubleAd, onBoostAd }) {
  const styles = useMemo(createStyles, []);

  const win = useWindowDimensions();
  const [area, setArea] = useState(null);
  const { width, height } = area ?? win;
  const insets = useSafeAreaInsets();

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

  // Arrange mode: items can be dragged, and the menu and Play step aside.
  const [arranging, setArranging] = useState(false);
  // The item last touched while arranging.
  const [selected, setSelected] = useState(null);
  useEffect(() => { if (!arranging) setSelected(null); }, [arranging]);

  // Whether the decoration shop is open.
  const [decorating, setDecorating] = useState(false);

  // The shop whose panel is open.
  const [shopOpen, setShopOpen] = useState(null);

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
    const text = `🎁 ${rewardText(reward)}`;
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
      if (wishing) setWishing(null);
      else if (staffing) setStaffing(null);
      else if (shopOpen) setShopOpen(null);
      else if (decorating) setDecorating(false);
      else if (arranging) setArranging(false);
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [staffing, wishing, shopOpen, decorating, arranging]);

  const waiting = village ? waitingWishes(village).map(w => w.id) : [];
  const ids = village ? presentItems(village, waiting) : [];
  const positions = useMemo(
    () => (village ? placeItems(ids, village.layout) : {}),
    [ids.join(), village?.layout],
  );

  const move = (id, cell) => {
    onMove(id, cell);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // A new or returning decoration lands in the middle of the view, selected and
  // ready to drag.
  const bringOut = (id) => {
    if (!id) {
      setNotice(t('village.fieldFull'));
      return;
    }
    setDecorating(false);
    setArranging(true);
    setSelected(id);
    setNow(Date.now());
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const putAway = () => {
    onPutAway(selected);
    setSelected(null);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <View style={styles.background} onLayout={(e) => setArea(e.nativeEvent.layout)}>
      <Field
        village={shown}
        positions={positions}
        waiting={waiting}
        arranging={arranging}
        selected={selected}
        onSelect={setSelected}
        width={width}
        height={height}
        onShop={setShopOpen}
        onWish={setWishing}
        onMove={move}
      />

      <View style={[styles.counters, { top: insets.top + 8 }]} pointerEvents="none">
        {village && (
          <>
            <Counter styles={styles} icon={ART.icon_leaf} value={village.leaves} label={t('village.leavesA11y', { n: village.leaves })} />
            <Counter styles={styles} icon={ART.icon_coin} value={coins} label={t('village.coinsA11y', { n: coins })} />
          </>
        )}
      </View>

      {village && (
        <TouchableOpacity
          style={[styles.arrangeBtn, { top: insets.top + 56 }, arranging && styles.arrangeOn]}
          onPress={() => setArranging(v => !v)}
          accessibilityRole="button"
          accessibilityState={{ selected: arranging }}
        >
          <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>{arranging ? `✓ ${t('village.done')}` : `✥ ${t('village.arrange')}`}</Text>
        </TouchableOpacity>
      )}

      {village && (
        <TouchableOpacity style={[styles.arrangeBtn, { top: insets.top + 108 }]} onPress={() => setDecorating(true)} accessibilityRole="button">
          <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>🌷 {t('village.decorate')}</Text>
        </TouchableOpacity>
      )}

      {arranging && (
        <View style={[styles.footer, { bottom: insets.bottom + 16 }]} pointerEvents="box-none">
          {selected && canStore(selected) && positions[selected] && (
            <TouchableOpacity style={styles.boostBtn} onPress={putAway} accessibilityRole="button">
              <Text style={styles.buyText}>📦 {t('village.putAway')}</Text>
            </TouchableOpacity>
          )}
          <View style={styles.heading} pointerEvents="none">
            <Text style={styles.story}>{t('village.arrangeHint')}</Text>
          </View>
        </View>
      )}

      {/* Sits just above the Play button. */}
      <View style={[styles.footer, { bottom: insets.bottom + 108 }, arranging && styles.gone]} pointerEvents="box-none">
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

      {__DEV__ && village && !arranging && (
        <View style={[styles.devColumn, { top: insets.top + 56 }]} pointerEvents="box-none">
          <TouchableOpacity style={styles.devBtn} onPress={onDevGrant} accessibilityRole="button" accessibilityLabel="DEV: +100 leaves, +1000 coins">
            <Text style={styles.devText}>+$</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.devBtn} onPress={onDevNextDay} accessibilityRole="button" accessibilityLabel="DEV: next day's villager">
            <Text style={styles.devText}>+day</Text>
          </TouchableOpacity>
        </View>
      )}

      {!arranging && menu}

      {decorating && village && (
        <DecorPanel
          village={shown}
          onBuy={(kind) => bringOut(onBuyDecor(kind, viewCentre(width, height)))}
          onPlace={(kind) => bringOut(onTakeOut(kind, viewCentre(width, height)))}
          onClose={() => setDecorating(false)}
        />
      )}

      {shopOpen && !staffing && village && (
        <ShopPanel village={shown} shopId={shopOpen} canBuy={canBuy} onBuy={buy} onStaff={setStaffing} onClose={() => setShopOpen(null)} />
      )}

      {staffing && village && (
        <FloodlingPicker village={village} shopId={staffing} onAssign={assign} onClose={() => setStaffing(null)} />
      )}

      {wishing && village && (
        <WishPanel village={village} wishId={wishing} canReward={canBuy} onGrant={grantWish} onRestyle={restyle} onClose={() => setWishing(null)} />
      )}

      {village?.pending >= 1 && <WelcomeBack amount={village.pending} onCollect={claim} canDouble={adReady} onDouble={onDoubleAd} />}

      {notice && (
        <View style={[styles.notice, { top: insets.top + 64 }]} pointerEvents="none">
          <Text style={styles.noticeText}>{notice}</Text>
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
    background: { flex: 1, backgroundColor: '#8DA656', overflow: 'hidden' },
    // Top right, leaving the corner opposite for the menu button.
    counters: { position: 'absolute', right: 8, flexDirection: 'row', gap: 6 },
    counter: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: paper, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
    counterIcon: { width: 22, height: 22 },
    counterValue: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    footer: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 6 },
    heading: { alignSelf: 'center', backgroundColor: paper, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 6, marginHorizontal: 16 },
    story: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: ink, textAlign: 'center' },
    arrangeBtn: { position: 'absolute', right: 8, minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: paper },
    arrangeOn: { backgroundColor: '#FFD36B' },
    gone: { display: 'none' },
    boostBtn: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#FFD36B', marginHorizontal: 16 },
    boostOn: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, backgroundColor: paper },
    buyText: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: ink },
    devColumn: { position: 'absolute', left: 8, gap: 6 },
    devBtn: { width: 44, alignItems: 'center', paddingVertical: 8, borderRadius: 8, backgroundColor: '#3C2D28' },
    devText: { fontSize: 12, color: paper },
    notice: { position: 'absolute', alignSelf: 'center', backgroundColor: '#FFD36B', borderWidth: 2, borderColor: ink, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8 },
    noticeText: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
  });
}
