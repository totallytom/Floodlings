import Icon from '../components/Icon';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, View, Text, Image, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { VILLAGE } from '../village/config';
import { isWorkshop, shopType, accrue, boostLeftMs, cityLevel, coinCapacity, incomePerMinute, limits, nextRoad } from '../village/logic';
import { accountLevel, activeGoals, levelUpReward, nextMission } from '../village/account';
import { canStore, placeItems, presentItems } from '../village/grid';
import { pathKey, TILES, newestTile, ownsTile } from '../village/paths';
import { ART } from '../village/art';
import { t } from '../i18n';
import { track } from '../analytics';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';
import Avatar, { avatarSource } from '../components/village/Avatar';
import Guide from '../components/village/Guide';
import TipCard from '../components/TipCard';
import LevelUp from '../components/village/LevelUp';
import MilestoneCard, { milestoneLine } from '../components/village/MilestoneCard';
import MapPanel from '../components/village/MapPanel';
import { shopName } from '../components/village/shopName';
import { MILESTONE_SHOPS, metMilestone, nextMilestone } from '../village/milestones';
import { weekRequests } from '../village/requests';
import WelcomeBack from '../components/village/WelcomeBack';
import StudentPicker from '../components/village/StudentPicker';
import HousePanel from '../components/village/HousePanel';
import WorkerPicker from '../components/village/WorkerPicker';
import ResidentsPanel from '../components/village/ResidentsPanel';
import Field, { viewCentre } from '../components/village/Field';
import AccountPanel from '../components/village/AccountPanel';
import BakingPanel from '../components/village/BakingPanel';
import DecorPanel from '../components/village/DecorPanel';
import StoreMenu from '../components/village/StoreMenu';
import TownPanel from '../components/village/TownPanel';
import ShopPanel from '../components/village/ShopPanel';

// A side button dressed as a little wooden sign: its icon on a painted disc.
function SignFace({ styles, icon, tint, label }) {
  return (
    <>
      <View style={[styles.disc, { backgroundColor: tint }]}>
        {icon}
      </View>
      <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>{label}</Text>
      <Text style={styles.sprig} allowFontScaling={false} accessible={false}><Icon name="sprig" size={18} /></Text>
    </>
  );
}

// Tapping a count says how it's earned.
function Counter({ styles, icon, value, label, hint, onPress }) {
  return (
    <TouchableOpacity style={styles.counter} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint}>
      <Image source={icon} style={styles.counterIcon} />
      <Text style={styles.counterValue} maxFontSizeMultiplier={1.3}>{value.toLocaleString()}</Text>
    </TouchableOpacity>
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

export default function VillageScreen({ village, failed, menu, onShown, onCollect, onBuy, canBuy, onAssign, onClaim, soundEnabled = true, onOpenShop, onRemoveAds, onBuyHouse, onMove, onClaimGoal, onUnlockSpecial, onCollectLevelUp, onCollectMilestone, onClaimRequest, onPreviewRequests, onPickAvatar, onGuideDone, onUpgradeRoad, inventory = { moves: 0, shuffle: 0 }, onBuyItem, onOpenMission, onPlayMission, onBake, onTakeBake, onBrew, onTakeBrew, onUpgradeHouse, onSail, onTakeVoyage, onSkipVoyage, onCollectPlanks, onSellFood, onTakeLessons, onStudy, onSwapVillager, leafPacks = [], onBuyLeaves, canSkipBake = false, onSkipBake, onDrawPaths, onRestorePaths, onBuyDecor, onTakeOut, onPutAway, onUpgradeCity, onResearch, onUpgradeLibrary, onBuyVault, onBuyMap, onUseMap, packs = [], packProducts = {}, packsBusy = false, onBuyPack, onRestorePurchases, rescued = 0, adReady = false, onDoubleAd, onBoostAd, tips }) {
  const [earning, setEarning] = useState(null); // 'leaves' | 'coins'
  const explain = (what) => {
    setEarning(v => (v === what ? null : what));
    AccessibilityInfo.announceForAccessibility?.(t(`village.earn.${what}`));
  };
  // It puts itself away.
  useEffect(() => {
    if (!earning) return undefined;
    const timer = setTimeout(() => setEarning(null), 5000);
    return () => clearTimeout(timer);
  }, [earning]);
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
  // The tile being laid; null follows the newest road.
  const [tile, setTile] = useState(null);
  // The paths as they were before each stroke, newest last.
  const [history, setHistory] = useState([]);
  useEffect(() => { if (!arranging) { setPathTool(null); setHistory([]); } }, [arranging]);

  // The store's menu: decorations, the shop and the buildings.
  const [storeOpen, setStoreOpen] = useState(false);

  // Whether the decorations are open.
  const [decorating, setDecorating] = useState(false);
  const [mapping, setMapping] = useState(false);

  // The city hall or library, when its panel is open.
  const [visiting, setVisiting] = useState(null);

  // The shop whose panel is open.
  const [shopOpen, setShopOpen] = useState(null);

  // Whether the account level and goals are open.
  const [profile, setProfile] = useState(false);
  const account = village ? accountLevel(village) : null;
  const mission = village && nextMission(village, rescued);
  const goalReady = !!village && (activeGoals(village).some(g => g.met) || weekRequests(village).some(r => r.met) || !!mission?.ready || !!mission?.open);
  const levelUp = village ? levelUpReward(village) : null;
  // One reward card at a time, after the guide, the welcome back and a level up.
  const milestone = village?.account.guideDone && !levelUp && !(village.pending >= 1) ? metMilestone(village, rescued) : null;
  const ahead = village ? nextMilestone(village, rescued) : null;
  const road = shown ? nextRoad(shown) : null;

  // Whether the Bakery's ovens are open.
  const [baking, setBaking] = useState(false);

  // The shop whose workers are being chosen.
  const [staffing, setStaffing] = useState(null);
  const [replacing, setReplacing] = useState(null); // whose slot was tapped
  const [picking, setPicking] = useState(false); // the School's student

  // Whether the residents panel is open.
  const [meeting, setMeeting] = useState(false);

  const [notice, setNotice] = useState(null);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(id);
  }, [notice]);

  const assign = (workerId, shopId) => {
    onAssign(workerId, shopId, replacing);
    // The newcomer now holds the tapped slot.
    if (replacing) setReplacing(shopId ? workerId : null);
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

  // Android's back button closes an open panel; otherwise it leaves the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (meeting) setMeeting(false);
      else if (visiting) setVisiting(null);
      else if (picking) setPicking(false);
      else if (staffing) setStaffing(null);
      else if (baking) setBaking(false);
      else if (profile) setProfile(false);
      else if (shopOpen) setShopOpen(null);
      else if (decorating) setDecorating(false);
      else if (mapping) setMapping(false);
      else if (storeOpen) setStoreOpen(false);
      else if (arranging) setArranging(false);
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [picking, staffing, baking, profile, meeting, visiting, shopOpen, decorating, mapping, storeOpen, arranging]);

  const ids = village ? presentItems(village) : [];
  // Something can be done for a resident right now.
  const residentsWaiting = !!village
    && VILLAGE.residents.slice(0, village.residents.arrived).some(r => !village.residents.housed.includes(r.id) && coins >= r.house);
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

  const addVault = () => {
    if (!onBuyVault()) return;
    setNow(Date.now());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
    const before = onDrawPaths(cells, pathTool === 'erase', tile);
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

  const pickTile = (choice) => {
    if (!ownsTile(village, choice.id)) {
      const text = t('village.roads.locked', { n: VILLAGE.roads[choice.road - 1].account });
      // Old enough for the upgrade but not bought yet: the button says the price.
      const note = accountLevel(village) < VILLAGE.roads[choice.road - 1].account ? text : t('village.paths.tile.buy', { name: t(choice.name) });
      setNotice(note);
      AccessibilityInfo.announceForAccessibility(note);
      return;
    }
    setTile(choice.id === newestTile(village) ? null : choice.id);
    setPathTool('lay');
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

  // The first-time tip for whatever is open, after the guide and the pop-ups.
  const openShopType = shopOpen && village?.shops[shopOpen]?.level > 0 ? shopType(shopOpen) : null;
  const opened = baking ? 'bakery'
    : staffing || (meeting && village?.residents.arrived > 0 && tips?.wants('job')) ? 'job'
    : meeting && village?.residents.housed.length && village.planks > 0 ? 'house'
    : openShopType === 'teahouse' ? 'teahouse'
    : openShopType === 'dock' ? 'voyage'
    : openShopType && isWorkshop(openShopType) ? 'workshop'
    : profile && rescued >= VILLAGE.baking.items.length ? 'rescue'
    : null;
  const tip = opened && village?.account.guideDone && !levelUp && !milestone && !(village.pending >= 1) && tips?.wants(opened) ? opened : null;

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
        onResidents={(id) => setMeeting(id ?? true)}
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
          <Avatar source={avatarSource(village, rescued)} size={56} />
          <View style={styles.badgeLevel}>
            <Text style={styles.badgeText} allowFontScaling={false}>{account}</Text>
          </View>
          {goalReady && <View style={styles.badgeDot} />}
        </TouchableOpacity>
      )}
      <View style={[styles.counters, { top: insets.top + 8 }]} pointerEvents="box-none">
        {onRemoveAds && !arranging && (
          <TouchableOpacity style={styles.noAdsBtn} onPress={onRemoveAds} activeOpacity={0.8} accessibilityRole="button">
            <Text style={styles.noAdsText} maxFontSizeMultiplier={1.2} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.7}><Icon name="noads" /> {t('shop.removeAds')}</Text>
          </TouchableOpacity>
        )}
        {village && (
          <>
            <Counter styles={styles} icon={ART.icon_leaf} value={village.leaves} label={t('village.leavesA11y', { n: village.leaves })}
              hint={t('village.earn.leaves')} onPress={() => explain('leaves')} />
            <Counter styles={styles} icon={ART.icon_coin} value={coins} label={t('village.coinsA11y', { n: coins })}
              hint={t('village.earn.coins')} onPress={() => explain('coins')} />
          </>
        )}
      </View>
      {earning && village && (
        <TouchableOpacity style={[styles.earnTip, { top: insets.top + 60 }]} onPress={() => setEarning(null)} accessibilityRole="button">
          <Image source={ART[earning === 'leaves' ? 'icon_leaf' : 'icon_coin']} style={styles.counterIcon} />
          <Text style={styles.earnText} maxFontSizeMultiplier={1.3}>{t(`village.earn.${earning}`)}{earning === 'coins' ? ` ${t('village.vault.holds', { cap: coinCapacity(village).toLocaleString() })}` : ''}</Text>
        </TouchableOpacity>
      )}

      {village && (
        <TouchableOpacity
          style={[styles.arrangeBtn, { top: insets.top + 56 }, arranging && styles.arrangeOn]}
          onPress={() => setArranging(v => !v)}
          accessibilityRole="button"
          accessibilityState={{ selected: arranging }}
        >
          <SignFace styles={styles} icon={<Icon name={arranging ? 'done' : 'arrange'} size={22} />} tint="#1F7F78" label={arranging ? t('village.done') : t('village.arrange')} />
        </TouchableOpacity>
      )}

      {village && (
        <TouchableOpacity style={[styles.arrangeBtn, { top: insets.top + 108 }]} onPress={() => setStoreOpen(true)} accessibilityRole="button">
          <SignFace styles={styles} icon={<Icon name="store" size={24} />} tint="#C4402C" label={t('village.town.store')} />
        </TouchableOpacity>
      )}

      {village && (
        <TouchableOpacity
          style={[styles.arrangeBtn, { top: insets.top + 160 }, residentsWaiting && styles.arrangeOn]}
          onPress={() => setMeeting(true)}
          accessibilityRole="button"
        >
          <SignFace styles={styles} icon={<Icon name="residents" size={24} />} tint="#4F7A2E" label={t('village.residents')} />
        </TouchableOpacity>
      )}

      {arranging && (
        <View style={[styles.footer, { bottom: insets.bottom + 16 }]} pointerEvents="box-none">
          {selected && canStore(selected) && positions[selected] && (
            <TouchableOpacity style={styles.boostBtn} onPress={putAway} accessibilityRole="button">
              <Text style={styles.buyText}><Icon name="putaway" /> {t('village.putAway')}</Text>
            </TouchableOpacity>
          )}
          <View style={styles.tools} pointerEvents="box-none">
            <TouchableOpacity style={[styles.tool, pathTool && styles.arrangeOn]} onPress={togglePaths} accessibilityRole="button" accessibilityState={{ selected: !!pathTool }}>
              <Text style={styles.buyText} maxFontSizeMultiplier={1.2}><Icon name="path" /> {t('village.paths.button')}</Text>
            </TouchableOpacity>
            {road && (
              <TouchableOpacity
                style={[styles.tool, styles.roadUp, !road.affordable && styles.toolOff]}
                onPress={() => { if (onUpgradeRoad?.()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
                disabled={!road.affordable}
                accessibilityRole="button"
                accessibilityState={{ disabled: !road.affordable }}
                accessibilityLabel={road.locked ? t('village.roads.locked', { n: road.account }) : t('village.roads.a11y', { name: t(`village.roads.${road.level}`), n: road.cost })}
              >
                <Image source={ART[`path${road.level}_5`]} style={styles.roadArt} />
                <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>
                  <Icon name={road.locked ? 'lock' : 'upgrade'} size={16} /> {road.locked ? t('village.account.needs', { n: road.account }) : t(`village.roads.${road.level}`)}
                </Text>
                {!road.locked && (
                  <>
                    <Image source={ART.icon_coin} style={styles.counterIcon} />
                    <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>{road.cost.toLocaleString()}</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
            {pathTool && (
              <>
                <TouchableOpacity style={[styles.tool, pathTool === 'erase' && styles.arrangeOn]} onPress={() => setPathTool(x => (x === 'erase' ? 'lay' : 'erase'))} accessibilityRole="button" accessibilityState={{ selected: pathTool === 'erase' }}>
                  <Text style={styles.buyText} maxFontSizeMultiplier={1.2}><Icon name="erase" /> {t('village.paths.erase')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.tool, !history.length && styles.toolOff]} onPress={undo} disabled={!history.length} accessibilityRole="button" accessibilityState={{ disabled: !history.length }}>
                  <Text style={styles.buyText} maxFontSizeMultiplier={1.2}>↩ {t('village.paths.undo')}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
          {pathTool && (
            <View style={styles.tools} pointerEvents="box-none">
              {TILES.map(choice => {
                const owned = ownsTile(village, choice.id);
                const on = pathTool === 'lay' && (tile ?? newestTile(village)) === choice.id;
                return (
                  <TouchableOpacity key={choice.id} style={[styles.tile, on && styles.arrangeOn, !owned && styles.toolOff]} onPress={() => pickTile(choice)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={t(choice.name)}>
                    <Image source={ART[`${choice.art}_15`]} style={styles.roadArt} />
                    <Text style={styles.tileName} maxFontSizeMultiplier={1.2}>{!owned && <Icon name="lock" size={12} />} {t(choice.name)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
          <View style={styles.heading} pointerEvents="none">
            <Text style={styles.story}>{pathTool ? t(pathTool === 'erase' ? 'village.paths.eraseHint' : 'village.paths.hint') : t('village.arrangeHint')}</Text>
            {pathTool && <Text style={styles.story}>{village.paths.length} / {limits(village).pathMax}</Text>}
          </View>
        </View>
      )}

      {/* Sits just above the Play button. */}
      <View style={[styles.footer, { bottom: insets.bottom + 84 }, arranging && styles.gone]} pointerEvents="box-none">
        {(failed || (village && !VILLAGE.shops.some(shop => village.shops[shop.id]?.level > 0))) && (
          <View style={styles.heading}>
            <Text style={styles.story}>{failed ? t('village.loadError') : t('village.story')}</Text>
          </View>
        )}
        {/* What the village is working towards. */}
        {ahead && !failed && VILLAGE.shops.some(shop => village.shops[shop.id]?.level > 0) && (
          <View style={styles.heading} accessible>
            <Text style={styles.story} maxFontSizeMultiplier={1.2}><Icon name="target" size={16} /> {milestoneLine(ahead, ahead.have)}</Text>
            {/* Which shops that counts, and which are still empty plots. */}
            {ahead.kind === 'shops' && (
              <View style={styles.shopRow}>
                {MILESTONE_SHOPS.map(id => {
                  const open = village.shops[id]?.level > 0;
                  return (
                    <View key={id} style={[styles.shopTag, open && styles.shopOpen]} accessible
                      accessibilityLabel={t(open ? 'village.milestone.open' : 'village.milestone.closed', { name: shopName(id) })}>
                      <Text style={styles.story} maxFontSizeMultiplier={1.2}>{open ? '✓ ' : <Icon name="lock" size={13} />}{open ? '' : ' '}{shopName(id)}</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
        {canBoost && (
          <TouchableOpacity style={styles.boostBtn} onPress={onBoostAd} accessibilityRole="button">
            <Text style={styles.buyText}><Icon name="ad" /> {t('village.boostOffer', { multiplier: VILLAGE.incomeBoost.multiplier, minutes: VILLAGE.incomeBoost.minutes })}</Text>
          </TouchableOpacity>
        )}
        {boostLeft > 0 && (
          <View style={styles.boostOn} accessible>
            <Text style={styles.buyText}><Icon name="boost" /> {t('village.boostActive', { multiplier: VILLAGE.incomeBoost.multiplier, time: clock(boostLeft) })}</Text>
          </View>
        )}
      </View>

      {!arranging && menu}

      {storeOpen && village && (
        <StoreMenu
          village={village}
          inventory={inventory}
          onBuyItem={onBuyItem ? (id) => { onBuyItem(id); Haptics.selectionAsync?.(); } : null}
          onDecorations={() => { setStoreOpen(false); setDecorating(true); }}
          onMaps={() => { setStoreOpen(false); setMapping(true); }}
          onShop={onOpenShop ? () => { setStoreOpen(false); onOpenShop(); } : null}
          onBuyShop={buy}
          leafPacks={leafPacks}
          onBuyLeaves={onBuyLeaves}
          onClose={() => setStoreOpen(false)}
        />
      )}

      {mapping && village && (
        <MapPanel
          village={shown}
          packs={packs}
          products={packProducts}
          busy={packsBusy}
          onBuy={(id) => { if (onBuyMap(id)) { setNow(Date.now()); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } }}
          onUse={(id) => onUseMap(id, packs)}
          // A bought special map is put on straight away.
          onBuyProduct={async (product, id) => { if (await onBuyPack(product) === 'ok') onUseMap(id, [...packs, product]); }}
          onRestore={onRestorePurchases}
          onClose={() => setMapping(false)}
        />
      )}

      {decorating && village && (
        <DecorPanel
          village={shown}
          onBuy={(kind) => bringOut(onBuyDecor(kind, viewCentre(width, height)))}
          onPlace={(kind) => bringOut(onTakeOut(kind, viewCentre(width, height)))}
          onClose={() => setDecorating(false)}
        />
      )}

      {visiting && village && <TownPanel id={visiting} village={shown} rescued={rescued} onUpgradeCity={upgradeCity} onResearch={research} onUpgradeLibrary={upgradeLibrary} onBuyVault={addVault} onClose={() => setVisiting(null)} />}

      {shopOpen && !staffing && !picking && !baking && village && (
        <ShopPanel village={shown} shopId={shopOpen} canBuy={canBuy} onBuy={buy} onStaff={(id, worker = null) => { setStaffing(id); setReplacing(worker); }} onBake={() => setBaking(true)}
          onBrew={() => { if (onBrew()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); }}
          onTakeBrew={() => { if (onTakeBrew()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          canSkip={canSkipBake}
          onSail={(id) => { if (onSail(shopOpen, id)) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); }}
          onTakeVoyage={() => { if (onTakeVoyage(shopOpen)) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onSkipVoyage={() => onSkipVoyage(shopOpen)}
          onSellFood={(item) => { if (onSellFood(item)) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
          onTakeLessons={() => { if (onTakeLessons()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onPickStudent={() => setPicking(true)}
          onCollectPlanks={() => { if (onCollectPlanks()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onClose={() => setShopOpen(null)} />
      )}

      {profile && village && (
        <AccountPanel
          onPickAvatar={onPickAvatar}
          village={village}
          rescued={rescued}
          onOpenMission={() => { if (onOpenMission()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onPlayMission={(animal) => { setProfile(false); onPlayMission(animal); }}
          onClaimRequest={(id) => { onClaimRequest?.(id); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onPreviewRequests={onPreviewRequests}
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

      {picking && village && (
        <StudentPicker village={village} rescued={rescued} onStudy={(type) => { onStudy(type); setNow(Date.now()); setPicking(false); }} onClose={() => setPicking(false)} />
      )}

      {staffing && village && (
        <WorkerPicker village={village} shopId={staffing} replacing={replacing} onAssign={assign} onClose={() => setStaffing(null)} />
      )}

      {/* A tapped house gets its own card; the villagers button lists everyone. */}
      {typeof meeting === 'string' && village?.residents.housed.includes(meeting) && (
        <HousePanel
          village={shown}
          residentId={meeting}
          onUpgrade={(residentId) => { if (onUpgradeHouse(residentId)) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onAll={() => setMeeting(true)}
          onSwap={() => setMeeting({ swap: meeting })}
          onClose={() => setMeeting(false)}
        />
      )}

      {meeting && village && !(typeof meeting === 'string' && village.residents.housed.includes(meeting)) && (
        <ResidentsPanel rescued={rescued}
          village={shown}
          rescued={rescued}
          onUnlockSpecial={(id) => { if (onUnlockSpecial(id)) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          first={typeof meeting === 'string' ? meeting : null}
          startSwap={meeting?.swap ?? null}
          onSwap={(slot, type) => { onSwapVillager(slot, type); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onUpgradeHouse={(residentId) => { if (onUpgradeHouse(residentId)) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
          onBuyHouse={(residentId) => bringOut(onBuyHouse(residentId, viewCentre(width, height)))}
          onClose={() => setMeeting(false)}
        />
      )}

      {tip && <TipCard id={tip} onDone={() => tips.done(tip)} onSkipAll={tips.skipAll} />}

      {village?.pending >= 1 && <WelcomeBack amount={village.pending} hours={limits(village).offlineHours} onCollect={claim} canDouble={adReady} onDouble={onDoubleAd} />}

      {/* After the welcome back and any level up, one at a time. */}
      {village && !village.account.guideDone && !arranging && !levelUp && !(village.pending >= 1) && (
        <Guide onDone={() => onGuideDone?.()} />
      )}
      {levelUp && !arranging && !(village.pending >= 1) && (
        <LevelUp
          reward={levelUp}
          friend={avatarSource(village, rescued)}
          sound={soundEnabled}
          onCollect={() => { onCollectLevelUp?.(); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }}
        />
      )}

      {milestone && !arranging && (
        <MilestoneCard milestone={milestone} onCollect={(id) => { onCollectMilestone?.(id, rescued); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }} />
      )}

      {notice && (
        <View style={[styles.notice, { top: insets.top + 64 }]} pointerEvents="none">
          <Text style={styles.noticeText}>
            {notice.startsWith('🎁 ') ? <><Icon name="gift" size={20} /> {notice.slice(3)}</> : notice}
          </Text>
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
    background: { flex: 1, backgroundColor: '#8F76C4', overflow: 'hidden' },
    // Top right, leaving the corner opposite for the menu button.
    counters: { position: 'absolute', left: 58, right: 8, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 },
    badge: { position: 'absolute', left: 4, width: 62, height: 68, alignItems: 'center' },
    badgeLevel: { position: 'absolute', bottom: 0, minWidth: 30, alignItems: 'center', paddingHorizontal: 6, borderRadius: 11, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#FFD36B' },
    badgeText: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: ink },
    badgeDot: { position: 'absolute', top: 2, right: 2, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: paper, backgroundColor: '#C4402C' },
    noAdsBtn: { flexShrink: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 14, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 4, backgroundColor: paper },
    noAdsText: { fontFamily: DISPLAY_FONT, fontSize: 12, lineHeight: lineHeightFor(12), color: ink, textAlign: 'center' },
    earnTip: { position: 'absolute', right: 10, maxWidth: 260, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#FFF8EC', zIndex: 5 },
    earnText: { flexShrink: 1, fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: '#3C2D28' },
    counter: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: paper, borderRadius: 18, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 4, paddingHorizontal: 10, paddingVertical: 5 },
    counterIcon: { width: 22, height: 22 },
    counterValue: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
    footer: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 6 },
    heading: { alignSelf: 'center', backgroundColor: paper, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 6, marginHorizontal: 16 },
    shopRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 4 },
    shopTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', borderColor: '#A89684' },
    shopOpen: { borderStyle: 'solid', borderColor: '#4F7A2E', backgroundColor: '#D8EEC4' },
    story: { fontFamily: DISPLAY_FONT, fontSize: 14, lineHeight: lineHeightFor(14), color: ink, textAlign: 'center' },
    arrangeBtn: { position: 'absolute', right: 8, minWidth: 124, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 5, paddingRight: 14, borderRadius: 24, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5, backgroundColor: '#FFF1D2' },
    disc: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: '#FFE7A8', alignItems: 'center', justifyContent: 'center' },
    sprig: { position: 'absolute', top: -11, right: 2, fontSize: 15 },
    arrangeOn: { backgroundColor: '#FFD36B' },
    gone: { display: 'none' },
    tools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginHorizontal: 8 },
    tool: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: paper },
    roadUp: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    roadArt: { width: 39, height: 20 },
    tile: { minHeight: 52, minWidth: 76, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 16, backgroundColor: paper },
    tileName: { fontFamily: DISPLAY_FONT, fontSize: 12, lineHeight: lineHeightFor(12), color: ink },
    toolOff: { opacity: 0.45 },
    boostBtn: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#FFD36B', marginHorizontal: 16 },
    boostOn: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, backgroundColor: paper },
    buyText: { fontFamily: DISPLAY_FONT, fontSize: 15, lineHeight: lineHeightFor(15), color: ink },
    notice: { position: 'absolute', alignSelf: 'center', backgroundColor: '#FFD36B', borderWidth: 2, borderColor: ink, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8 },
    noticeText: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
  });
}
