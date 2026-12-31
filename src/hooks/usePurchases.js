// In-app purchases through RevenueCat. Kept fail-safe like analytics.js: with no
// API key (or a build without the native module) `configured` is false, the
// shop stays hidden and the game plays exactly as before.
//
// Setup outside the code (see the plan in the notes folder):
//   - create the products below in App Store Connect and Play Console and in
//     RevenueCat, with an entitlement "no_ads" attached to remove_ads_v2;
//   - set EXPO_PUBLIC_RC_IOS_KEY / EXPO_PUBLIC_RC_ANDROID_KEY (RevenueCat's public
//     SDK keys) in eas.json env or an .env file.
import { useState, useEffect, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { track } from '../analytics';

let Purchases = null;
try {
  Purchases = require('react-native-purchases').default;
} catch (e) {
  Purchases = null;
}

const API_KEY = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_RC_IOS_KEY : process.env.EXPO_PUBLIC_RC_ANDROID_KEY;
// True when this build can sell: native module present and an API key baked in.
const CONFIGURED = !!(Purchases && API_KEY);
const NO_ADS_ENTITLEMENT = 'no_ads';
const ADS_REMOVED_KEY = 'cf_ads_removed';
const STARTER_KEY = 'cf_starter_bought';
// A leaf purchase that hasn't reached the village yet: { order, id, before }.
const LEAF_ORDER_KEY = 'cf_leaf_order';
// JSON list of owned decoration pack product ids, so they work offline.
const PACKS_KEY = 'cf_packs';

// What each store product gives. `moves` is the inventory key buckets live under.
export const PRODUCTS = {
  remove_ads_v2: { kind: 'noads' },
  buckets_small: { kind: 'items', items: { moves: 5 } },
  buckets_large: { kind: 'items', items: { moves: 15 }, best: true },
  // Non-consumable in the stores: they enforce one purchase per account and
  // restore it on any device. Items are granted on the purchase only, never on
  // a restore or a launch-time check.
  starter_pack_v2: { kind: 'items', items: { moves: 8, shuffle: 3 }, once: true },
  // Village decorations (VILLAGE.packs). Non-consumable: owning it is all that
  // matters, so a restore brings it back.
  winter_pack_v1: { kind: 'pack' },
  // Special town maps (village/maps.js), non-consumable like the packs.
  map_crystal_v1: { kind: 'pack' },
  map_kingdom_v1: { kind: 'pack' },
  map_carnival_v1: { kind: 'pack' },
  // Leaves for the village. Consumables: bought as often as the player likes.
  leaves_500: { kind: 'leaves', leaves: 500 },
  leaves_1500: { kind: 'leaves', leaves: 1500 },
  leaves_4000: { kind: 'leaves', leaves: 4000, best: true },
};
export const LEAF_PACKS = Object.entries(PRODUCTS).filter(([, p]) => p.kind === 'leaves').map(([id, p]) => ({ id, ...p }));

// How many times the store says this account has bought a product.
const timesBought = (info, id) => (info?.nonSubscriptionTransactions ?? []).filter(tx => tx.productIdentifier === id).length;
export const PRODUCT_IDS = Object.keys(PRODUCTS);

function hasNoAds(info) {
  if (!info) return false;
  if (info.entitlements?.active?.[NO_ADS_ENTITLEMENT]) return true;
  return (info.nonSubscriptionTransactions ?? []).some(tx => tx.productIdentifier === 'remove_ads_v2');
}

// `creditLeaves(order, n)` adds bought leaves to the village once per order, and
// says false if the village can't take them yet.
export function usePurchases({ grant, creditLeaves }) {
  const [available, setAvailable] = useState(false);
  // Cached so ads stay off in the first seconds of an offline launch.
  const [adsRemoved, setAdsRemoved] = useState(false);
  const [starterBought, setStarterBought] = useState(false);
  const [products, setProducts] = useState({}); // id -> StoreProduct
  const [packs, setPacks] = useState([]); // owned pack product ids
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const grantRef = useRef(grant);
  grantRef.current = grant;
  const creditRef = useRef(creditLeaves);
  creditRef.current = creditLeaves;

  // The order is forgotten only once the village has the leaves.
  const settle = useCallback((order) => {
    if (creditRef.current?.(order.order, PRODUCTS[order.id].leaves)) AsyncStorage.removeItem(LEAF_ORDER_KEY).catch(() => {});
  }, []);

  // A purchase that went through without the leaves arriving (the app closed, or
  // a parent approved it later) is credited when the store reports it.
  const recover = useCallback(async (known) => {
    try {
      const order = JSON.parse(await AsyncStorage.getItem(LEAF_ORDER_KEY));
      if (!order || !PRODUCTS[order.id] || !Purchases || !API_KEY) return;
      const info = known ?? await Purchases.getCustomerInfo();
      if (timesBought(info, order.id) > order.before) settle(order);
    } catch (e) {}
  }, [settle]);

  // Only ever adds: an offline or partial answer must not take a pack away.
  const ownedRef = useRef([]);
  const ownPacks = useCallback((ids, save = true) => {
    const added = ids.filter(id => PRODUCTS[id]?.kind === 'pack' && !ownedRef.current.includes(id));
    if (!added.length) return;
    ownedRef.current = [...ownedRef.current, ...added];
    setPacks(ownedRef.current);
    if (save) AsyncStorage.setItem(PACKS_KEY, JSON.stringify(ownedRef.current));
  }, []);

  const applyInfo = useCallback((info) => {
    ownPacks(info?.allPurchasedProductIdentifiers ?? []);
    if (info?.allPurchasedProductIdentifiers?.includes('starter_pack_v2')) {
      setStarterBought(true);
      AsyncStorage.setItem(STARTER_KEY, '1');
    }
    const removed = hasNoAds(info);
    setAdsRemoved(removed);
    AsyncStorage.setItem(ADS_REMOVED_KEY, removed ? '1' : '0');
    recover(info);
  }, [ownPacks, recover]);

  // Fetches the store products. Runs at launch and again whenever the shop is
  // opened with nothing loaded (offline launch, slow store), so a failed first
  // fetch never leaves the shop empty for the rest of the session.
  const loadingRef = useRef(false);
  const reload = useCallback(async () => {
    if (!Purchases || !API_KEY || loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const list = await Purchases.getProducts(PRODUCT_IDS);
      setProducts(Object.fromEntries(list.map(p => [p.identifier, p])));
      setAvailable(list.length > 0);
    } catch (e) {
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    AsyncStorage.multiGet([ADS_REMOVED_KEY, STARTER_KEY]).then(([[, ads], [, starter]]) => {
      if (ads === '1') setAdsRemoved(true);
      if (starter === '1') setStarterBought(true);
    });
    AsyncStorage.getItem(PACKS_KEY).then(raw => {
      try { ownPacks(JSON.parse(raw) ?? [], false); } catch (e) {}
    });
    if (!Purchases || !API_KEY) return;
    let listener = null;
    try {
      Purchases.configure({ apiKey: API_KEY });
      listener = (info) => applyInfo(info);
      Purchases.addCustomerInfoUpdateListener(listener);
      Purchases.getCustomerInfo().then(applyInfo).catch(() => {});
    } catch (e) {}
    reload();
    return () => { try { if (listener) Purchases.removeCustomerInfoUpdateListener(listener); } catch (e) {} };
  }, [applyInfo, reload, ownPacks]);

  // Resolves to 'ok' | 'cancelled' | 'error'.
  const buy = useCallback(async (id) => {
    const product = products[id];
    const def = PRODUCTS[id];
    // Development builds only: a pack the store can't sell yet unlocks free and
    // unsaved, so it can be tried before the product exists.
    if (__DEV__ && !product && def?.kind === 'pack') {
      ownPacks([id], false);
      return 'ok';
    }
    // Likewise leaves: free in a development build until the store sells them.
    if (__DEV__ && !product && def?.kind === 'leaves') {
      return creditRef.current?.(`dev@${Date.now()}`, def.leaves) ? 'ok' : 'error';
    }
    if (!Purchases || !product || !def || busy) return 'error';
    setBusy(true);
    let order = null;
    try {
      if (def.kind === 'leaves') {
        // Written down before paying, so the leaves can't be lost on the way.
        const before = timesBought(await Purchases.getCustomerInfo(), id);
        order = { order: `${id}@${Date.now()}`, id, before };
        await AsyncStorage.setItem(LEAF_ORDER_KEY, JSON.stringify(order));
      }
      const { customerInfo } = await Purchases.purchaseStoreProduct(product);
      track.purchase(id);
      if (def.kind === 'leaves') settle(order);
      else if (def.kind === 'noads') applyInfo(customerInfo);
      else if (def.kind === 'pack') ownPacks([id]);
      else grantRef.current(def.items);
      if (def.once) {
        setStarterBought(true);
        AsyncStorage.setItem(STARTER_KEY, '1');
      }
      return 'ok';
    } catch (e) {
      // Other failures keep the order: the payment may still come through.
      if (order && e?.userCancelled) AsyncStorage.removeItem(LEAF_ORDER_KEY).catch(() => {});
      return e?.userCancelled ? 'cancelled' : 'error';
    } finally {
      setBusy(false);
    }
  }, [products, busy, applyInfo, ownPacks, settle]);

  // Required by Apple: lets a player re-claim remove_ads_v2 on a new device.
  const restore = useCallback(async () => {
    if (!Purchases || busy) return 'error';
    setBusy(true);
    try {
      applyInfo(await Purchases.restorePurchases());
      return 'ok';
    } catch (e) {
      return 'error';
    } finally {
      setBusy(false);
    }
  }, [busy, applyInfo]);

  return { configured: CONFIGURED, available, loading, adsRemoved, starterBought, packs, products, busy, buy, restore, reload, recover };
}
