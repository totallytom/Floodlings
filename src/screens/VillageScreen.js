import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, View, Text, Image, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { VILLAGE } from '../village/config';
import { accrue, boostLeftMs, cityLevel, incomePerMinute, limits, nextResident } from '../village/logic';
import { accountLevel, activeGoals, nextMission } from '../village/account';
import { canStore, placeItems, presentItems } from '../village/grid';
import { pathKey } from '../village/paths';
import { ART } from '../village/art';
import { t } from '../i18n';
import { track } from '../analytics';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';
import WelcomeBack from '../components/village/WelcomeBack';
import WorkerPicker from '../components/village/WorkerPicker';
import ResidentsPanel from '../components/village/ResidentsPanel';
import Field, { viewCentre } from '../components/village/Field';
import AccountPanel from '../components/village/AccountPanel';
import BakingPanel from '../components/village/BakingPanel';
import DecorPanel from '../components/village/DecorPanel';
import StoreMenu from '../components/village/StoreMenu';
import TownPanel from '../components/village/TownPanel';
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

export default function VillageScreen({ village, failed, menu, onShown, onCollect, onBuy, canBuy, onAssign, onClaim, onOpenShop, onRemoveAds, onInvite, onBuyHouse, onMove, onClaimGoal, onOpenMission, onPlayMission, onBake, onTakeBake, canSkipBake = false, onSkipBake, onDrawPaths, onRestorePaths, onBuyDecor, onTakeOut, onPutAway, onUpgradeCity, onResearch, onUpgradeLibrary, packs = [], packProducts = {}, packsBusy = false, onBuyPack, onRestorePurchases, rescued = 0, adReady = false, onDoubleAd, onBoostAd }) {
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

  // Drawing paths, inside arrange mode: null, 'lay' or 'erase'.
  const [pathTool, setPathTool] = useState(null);
  // The paths as they were before each stroke, newest last.
  const [history, setHistory] = useState([]);
  useEffect(() => { if (!arranging) { setPathTool(null); setHistory([]); } }, [arranging]);

  // The store's menu: decorations, the shop and the buildings.
  const [storeOpen, setStoreOpen] = useState(false);

  // Whether the decorations are open.
  const [decorating, setDecorating] = useState(false);

  // The city hall or library, when its panel is open.
  const [visiting, setVisiting] = useState(null);

  // The shop whose panel is open.
  const [shopOpen, setShopOpen] = useState(null);

  // Whether the account level and goals are open.
  const [profile, setProfile] = useState(false);
  const account = village ? accountLevel(village) : null;
  const mission = village && nextMission(village, rescued);
  const goalReady = !!village && (activeGoals(village).some(g => g.met) || !!mission?.ready || !!mission?.open);
  // Says so when the level goes up, not when a save is first counted.
  const counted = !!village?.account.cleared;
  const seenLevel = useRef(null);
  useEffect(() => {
    if (!counted) return;
    if (seenLevel.current != null && account > seenLevel.current) {
      const text = t('village.account.up', { n: account });
      setNotice(text);
      AccessibilityInfo.announceForAccessibility(text);
    }
    seenLevel.current = account;
  }, [counted, account]);

  // Whether the Bakery's ovens are open.
  const [baking, setBaking] = useState(false);

  // The shop whose workers are being chosen.
  const [staffing, setStaffing] = useState(null);

  // Whether the residents panel is open.
  const [meeting, setMeeting] = useState(false);

  const [notice, setNotice] = useState(null);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(id);
  }, [notice]);

  const assign = (workerId, shopId) => {
    onAssign(workerId, shopId);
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

  const invite = () => {
    if (!onInvite()) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  // Android's back button closes an open panel; otherwise it leaves the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (meeting) setMeeting(false);
      else if (visiting) setVisiting(null);
      else if (staffing) setStaffing(null);
      else if (baking) setBaking(false);
      else if (profile) setProfile(false);
      else if (shopOpen) setShopOpen(null);
      else if (decorating) setDecorating(false);
      else if (storeOpen) setStoreOpen(false);
      else if (arranging) setArranging(false);
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [staffing, baking, profile, meeting, visiting, shopOpen, decorating, storeOpen, arranging]);

  const ids = village ? presentItems(village) : [];
  // Something can be done for a resident right now.
  const next = village && nextResident(village);
  const residentsWaiting = !!village && ((next && village.residents.arrived < rescued && village.leaves >= next.leaves)
    || VILLAGE.residents.slice(0, village.residents.arrived).some(r => !village.residents.housed.includes(r.id) && coins >= r.house));
  const level = cityLevel(village);
  const positions = useMemo(
    () => (village ? placeItems(ids, village.layout, level) : {}),
    [ids.join(), village?.layout, level],
  );

  const upgradeCity = () => {
    const next = onUpgradeCity();
    if (!next) return;
    setVisiting(null);
    setNow(Date.now());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const text = t(`village.newLand${next}`);
    setNotice(text);
    AccessibilityInfo.announceForAccessibility(text);
  };

  const research = (id) => {
    if (!onResearch(id)) return;
    setNow(Date.now());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    AccessibilityInfo.announceForAccessibility(t('village.research.done', { name: t(`village.research.name.${id}`) }));
  };

  const upgradeLibrary = () => {
    const level = onUpgradeLibrary();
    if (!level) return;
    setNow(Date.now());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    AccessibilityInfo.announceForAccessibility(t('village.research.opens', { n: level }));
  };

  const move = (id, cell) => {
    onMove(id, cell);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const togglePaths = () => {
    setSelected(null);
    setPathTool(tool => (tool ? null : 'lay'));
  };

  const drawStroke = (cells) => {
    const before = onDrawPaths(cells, pathTool === 'erase');
    if (before) {
      setHistory(h => [...h.slice(-19), before]);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    if (pathTool === 'lay' && new Set([...village.paths, ...cells.map(pathKey)]).size > limits(village).pathMax) {
      const text = t('village.paths.full', { n: limits(village).pathMax });
      setNotice(text);
      AccessibilityInfo.announceForAccessibility(text);
    }
  };

  const undo = () => {
    onRestorePaths(history[history.length - 1]);
    setHistory(h => h.slice(0, -1));
  };

  // A new or returning decoration lands in the middle of the view, selected and
  // ready to drag.
  const bringOut = (id) => {
    if (!id) {
      setNotice(t('village.fieldFull'));
      return;
    }
    setDecorating(false);
    setMeeting(false);
    setPathTool(null);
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
        rescued={rescued}
        positions={positions}
        arranging={arranging}
        selected={selected}
        onSelect={setSelected}
        width={width}
        height={height}
        onShop={setShopOpen}
        onResidents={() => setMeeting(true)}
        onTown={(id) => (id === 'store' ? setStoreOpen(true) : setVisiting(id))}
        onMove={move}
        pathTool={pathTool}
        onStroke={drawStroke}
      />

      {village && !arranging && (
        <TouchableOpacity
          style={[styles.badge, { top: insets.top + 56 }]}
          onPress={() => setProfile(true)}
          accessibilityRole="button"
          accessibilityLabel={goalReady ? `${t('village.account.a11y', { n: account })}. ${t('village.account.ready')}` : t('village.account.a11y', { n: account })}
        >
          <Image source={ART.account_badge} style={styles.badgeArt} />
          <Text style={styles.badgeText} allowFontScaling={false}>{account}</Text>
          {goalReady && <View style={styles.badgeDot} />}
        </TouchableOpacity>
      )}
      <View style={[styles.counters, { top: insets.top + 8 }]} pointerEvents="box-none">
        {onRemoveAds && !arranging && (
          <TouchableOpacity style={styles.noAdsBtn} onPress={onRemoveAds} activeOpacity={0.8} accessibilityRole="button">
            <Text style={styles.noAdsText} maxFontSizeMultiplier={1.2} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.7}>🚫 {t('shop.removeAds')}</Text>
          </TouchableOpacity>
        )}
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
        <TouchableOpacity style={[styles.arrangeBtn, { top: insets.top + 108 }]} onPress={() => setStoreOpen(true)} accessibilityRole="button">
          <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>🏪 {t('village.town.store')}</Text>
        </TouchableOpacity>
      )}

      {village && (
        <TouchableOpacity
          style={[styles.arrangeBtn, { top: insets.top + 160 }, residentsWaiting && styles.arrangeOn]}
          onPress={() => setMeeting(true)}
          accessibilityRole="button"
        >
          <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>🏡 {t('village.residents')}</Text>
        </TouchableOpacity>
      )}

      {arranging && (
        <View style={[styles.footer, { bottom: insets.bottom + 16 }]} pointerEvents="box-none">
          {selected && canStore(selected) && positions[selected] && (
            <TouchableOpacity style={styles.boostBtn} onPress={putAway} accessibilityRole="button">
              <Text style={styles.buyText}>📦 {t('village.putAway')}</Text>
            </TouchableOpacity>
          )}
          <View style={styles.tools} pointerEvents="box-none">
            <TouchableOpacity style={[styles.tool, pathTool && styles.arrangeOn]} onPress={togglePaths} accessibilityRole="button" accessibilityState={{ selected: !!pathTool }}>
              <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>🛤 {t('village.paths.button')}</Text>
            </TouchableOpacity>
            {pathTool && (
              <>
                <TouchableOpacity style={[styles.tool, pathTool === 'erase' && styles.arrangeOn]} onPress={() => setPathTool(x => (x === 'erase' ? 'lay' : 'erase'))} accessibilityRole="button" accessibilityState={{ selected: pathTool === 'erase' }}>
                  <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>🧽 {t('village.paths.erase')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.tool, !history.length && styles.toolOff]} onPress={undo} disabled={!history.length} accessibilityRole="button" accessibilityState={{ disabled: !history.length }}>
                  <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>↩ {t('village.paths.undo')}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
          <View style={styles.heading} pointerEvents="none">
            <Text style={styles.story}>{pathTool ? t(pathTool === 'erase' ? 'village.paths.eraseHint' : 'village.paths.hint') : t('village.arrangeHint')}</Text>
            {pathTool && <Text style={styles.story}>{village.paths.length} / {limits(village).pathMax}</Text>}
          </View>
        </View>
      )}

      {/* Sits just above the Play button. */}
      <View style={[styles.footer, { bottom: insets.bottom + 84 }, arranging && styles.gone]} pointerEvents="box-none">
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

      {!arranging && menu}

      {storeOpen && village && (
        <StoreMenu
          village={village}
          onDecorations={() => { setStoreOpen(false); setDecorating(true); }}
          onShop={onOpenShop ? () => { setStoreOpen(false); onOpenShop(); } : null}
          onBuilding={(id) => {
            setStoreOpen(false);
            if (VILLAGE.shops.some(shop => shop.id === id)) setShopOpen(id);
            else setVisiting(id);
          }}
          onClose={() => setStoreOpen(false)}
        />
      )}

      {decorating && village && (
        <DecorPanel
          village={shown}
          packs={packs}
          packProducts={packProducts}
          busy={packsBusy}
          onBuyPack={onBuyPack}
          onRestore={onRestorePurchases}
          onBuy={(kind) => bringOut(onBuyDecor(kind, viewCentre(width, height)))}
          onPlace={(kind) => bringOut(onTakeOut(kind, viewCentre(width, height)))}
          onClose={() => setDecorating(false)}
        />
      )}

      {visiting && village && <TownPanel id={visiting} village={shown} rescued={rescued} onUpgradeCity={upgradeCity} onResearch={research} onUpgradeLibrary={upgradeLibrary} onClose={() => setVisiting(null)} />}

      {shopOpen && !staffing && !baking && village && (
        <ShopPanel village={shown} shopId={shopOpen} canBuy={canBuy} onBuy={buy} onStaff={setStaffing} onBake={() => setBaking(true)} onClose={() => setShopOpen(null)} />
      )}

      {profile && village && (
        <AccountPanel
          village={village}
          rescued={rescued}
          onOpenMission={() => { if (onOpenMission()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onPlayMission={(animal) => { setProfile(false); onPlayMission(animal); }}
          onClaim={(id) => { if (onClaimGoal(id)) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onClose={() => setProfile(false)}
        />
      )}

      {baking && village && (
        <BakingPanel
          village={village}
          rescued={rescued}
          canSkip={canSkipBake}
          onBake={(id) => { if (onBake(id)) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); }}
          onCollect={(index) => { if (onTakeBake(index)) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onSkip={onSkipBake}
          onClose={() => setBaking(false)}
        />
      )}

      {staffing && village && (
        <WorkerPicker village={village} shopId={staffing} onAssign={assign} onClose={() => setStaffing(null)} />
      )}

      {meeting && village && (
        <ResidentsPanel
          village={shown}
          rescued={rescued}
          onInvite={invite}
          onBuyHouse={(residentId) => bringOut(onBuyHouse(residentId, viewCentre(width, height)))}
          onClose={() => setMeeting(false)}
        />
      )}

      {village?.pending >= 1 && <WelcomeBack amount={village.pending} hours={limits(village).offlineHours} onCollect={claim} canDouble={adReady} onDouble={onDoubleAd} />}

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
    counters: { position: 'absolute', left: 58, right: 8, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 },
    badge: { position: 'absolute', left: 4, width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
    badgeArt: { position: 'absolute', width: 52, height: 52 },
    badgeText: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    badgeDot: { position: 'absolute', top: 2, right: 2, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: paper, backgroundColor: '#C4402C' },
    noAdsBtn: { flexShrink: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 14, backgroundColor: paper },
    noAdsText: { fontFamily: DISPLAY_FONT, fontSize: 12, lineHeight: lineHeightFor(12), color: ink, textAlign: 'center' },
    counter: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: paper, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 6 },
    counterIcon: { width: 22, height: 22 },
    counterValue: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    footer: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 6 },
    heading: { alignSelf: 'center', backgroundColor: paper, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 6, marginHorizontal: 16 },
    story: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: ink, textAlign: 'center' },
    arrangeBtn: { position: 'absolute', right: 8, minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: paper },
    arrangeOn: { backgroundColor: '#FFD36B' },
    gone: { display: 'none' },
    tools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginHorizontal: 8 },
    tool: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: paper },
    toolOff: { opacity: 0.45 },
    boostBtn: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#FFD36B', marginHorizontal: 16 },
    boostOn: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, backgroundColor: paper },
    buyText: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: ink },
    notice: { position: 'absolute', alignSelf: 'center', backgroundColor: '#FFD36B', borderWidth: 2, borderColor: ink, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8 },
    noticeText: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
  });
}
