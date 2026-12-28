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

// What each store product gives. `moves` is the inventory key buckets live under.
export const PRODUCTS = {
  remove_ads_v2: { kind: 'noads' },
  buckets_small: { kind: 'items', items: { moves: 5 } },
  buckets_large: { kind: 'items', items: { moves: 15 }, best: true },
  // Non-consumable in the stores: they enforce one purchase per account and
  // restore it on any device. Items are granted on the purchase only, never on
  // a restore or a launch-time check.
  starter_pack_v2: { kind: 'items', items: { moves: 8, shuffle: 3 }, once: true },
};
export const PRODUCT_IDS = Object.keys(PRODUCTS);

function hasNoAds(info) {
  if (!info) return false;
  if (info.entitlements?.active?.[NO_ADS_ENTITLEMENT]) return true;
  return (info.nonSubscriptionTransactions ?? []).some(tx => tx.productIdentifier === 'remove_ads_v2');
}

export function usePurchases({ grant }) {
  const [available, setAvailable] = useState(false);
  // Cached so ads stay off in the first seconds of an offline launch.
  const [adsRemoved, setAdsRemoved] = useState(false);
  const [starterBought, setStarterBought] = useState(false);
  const [products, setProducts] = useState({}); // id -> StoreProduct
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const grantRef = useRef(grant);
  grantRef.current = grant;

  const applyInfo = useCallback((info) => {
    if (info?.allPurchasedProductIdentifiers?.includes('starter_pack_v2')) {
      setStarterBought(true);
      AsyncStorage.setItem(STARTER_KEY, '1');
    }
    const removed = hasNoAds(info);
    setAdsRemoved(removed);
    AsyncStorage.setItem(ADS_REMOVED_KEY, removed ? '1' : '0');
  }, []);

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
  }, [applyInfo, reload]);

  // Resolves to 'ok' | 'cancelled' | 'error'.
  const buy = useCallback(async (id) => {
    const product = products[id];
    const def = PRODUCTS[id];
    if (!Purchases || !product || !def || busy) return 'error';
    setBusy(true);
    try {
      const { customerInfo } = await Purchases.purchaseStoreProduct(product);
      track.purchase(id);
      if (def.kind === 'noads') applyInfo(customerInfo);
      else grantRef.current(def.items);
      if (def.once) {
        setStarterBought(true);
        AsyncStorage.setItem(STARTER_KEY, '1');
      }
      return 'ok';
    } catch (e) {
      return e?.userCancelled ? 'cancelled' : 'error';
    } finally {
      setBusy(false);
    }
  }, [products, busy, applyInfo]);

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

  return { configured: CONFIGURED, available, loading, adsRemoved, starterBought, products, busy, buy, restore, reload };
}
