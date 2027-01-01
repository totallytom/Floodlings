import Icon from '../Icon';
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, Image, StyleSheet } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import Showcase from './Showcase';
import { Board, Scene } from './Fancy';
import { ABOUT, each } from './buildingAbout';
import { GIVES } from './buildingGives';
import { PERKS, VILLAGE } from '../../village/config';
import { cityLevel, jobSlots, nextPurchase, shopArtName, shopsOwned, shopType, extraFountains, extraVaults, fountainRate, fountainsRate, nextFountain, nextVault } from '../../village/logic';
import { buyExtra, buyShop } from '../../village/grid';
import { ART } from '../../village/art';
import { BOOSTER_ART } from '../../boosterArt';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// The item shop's names and price icons.
const ITEMS = {
  moves: { name: 'inv.buckets', icon: 'icon_leaf' },
  shuffle: { name: 'inv.shuffles', icon: 'icon_coin' },
};

// What can be built again and again (City Hall, the Library and the Store are
// one of a kind), and what owning each one does.
const TYPES = ['bakery', 'teahouse', 'dock', 'garden', 'market', 'carpenter', 'lifeguard', 'school'];
const MONUMENTS = ['coin_fountain', 'coin_vault'];
const PERK = {
  bakery: {},
  teahouse: { n: Math.round(PERKS.teaSlow * 100) },
  dock: { n: PERKS.dockRows, docks: PERKS.docksForBucket },
};

// One thing a building gives: its picture, and a number if there is one.
function Gift({ styles, art, value }) {
  return (
    <View style={styles.gift}>
      <Image source={art} style={styles.giftArt} resizeMode="contain" />
      {!!value && <Text style={styles.giftValue} maxFontSizeMultiplier={1.2}>{value}</Text>}
    </View>
  );
}

// One kind of building: what it does, what it takes and the next one to build.
function Building({ styles, village, type, onBuy }) {
  const all = VILLAGE.shops.filter(s => shopType(s.id) === type);
  const { levels, workshop } = all[0];
  const owned = shopsOwned(village, type);
  const nextId = all.find(s => !(village.shops[s.id]?.level > 0))?.id;
  const next = nextId && nextPurchase(village, nextId);
  const full = !!next?.affordable && !!buyShop(village, nextId, Date.now()).full;
  const enabled = !!next?.affordable && !full;
  const name = t(`village.shop.${type}`);
  return (
    <View style={styles.building}>
      <Scene source={ART[shopArtName(type, Math.max(1, village.shops[type]?.level ?? 0))]} />
      <Board>{name}</Board>
      <View
        style={styles.gives}
        accessible
        accessibilityLabel={[t(`village.shops.about.${type}`, ABOUT[type]()), !workshop && t(`village.shops.perk.${type}`, PERK[type])].filter(Boolean).join(' ')}
      >
        {GIVES[type]().map(({ art, value }, i) => <Gift key={i} styles={styles} art={art} value={value} />)}
        {!workshop && <Gift styles={styles} art={ART.icon_coin} value={`${levels[0].coinsPerMinute}–${levels[levels.length - 1].coinsPerMinute}/min`} />}
        <Gift styles={styles} art={ART.icon_residents} value={`×${jobSlots(levels.length)}`} />
      </View>
      <View style={styles.costs} accessible accessibilityLabel={t('village.shops.upgrades', { n: each(levels.slice(1).map(l => l.upgradeCost)) })}>
        <Image source={ART.icon_upgrade} style={styles.coin} />
        <Text style={styles.note}>{t('village.upgradeCost')}</Text>
        <Image source={ART.icon_coin} style={styles.coin} />
        <Text style={styles.note}>{each(levels.slice(1).map(l => l.upgradeCost))}</Text>
      </View>
      <Text style={styles.note}>{t('village.shops.owned', { n: owned, max: all.length })}</Text>
      {!next && <Text style={styles.note}>{t('village.shops.max')}</Text>}
      {next?.locked && <Text style={styles.lock}><Icon name="lock" size={15} /> {t('village.account.needs', { n: next.needs })}</Text>}
      {full && <Text style={styles.lock}>{t('village.shops.noRoom')}</Text>}
      {next && (
        <TouchableOpacity
          style={[styles.buy, styles.build, !enabled && styles.off]}
          onPress={() => onBuy(nextId)}
          disabled={!enabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: !enabled }}
          accessibilityLabel={t('village.shops.buyA11y', { name, n: next.cost })}
        >
          <Text style={styles.name}>{t('village.shops.buy')}</Text>
          <Image source={ART.icon_leaf} style={styles.coin} />
          <Text style={styles.name}>{next.cost.toLocaleString()}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// The coin fountain or vault: how many there are and building another.
function Monument({ styles, village, base, onBuy }) {
  const vault = base === 'coin_vault';
  const costs = VILLAGE[vault ? 'vault' : 'fountain'].extra.costs;
  const owned = 1 + (vault ? extraVaults : extraFountains)(village);
  const next = (vault ? nextVault : nextFountain)(village);
  const full = !!next?.affordable && !!buyExtra(village, base, Date.now()).full;
  const enabled = !!next?.affordable && !full;
  const name = t(`village.town.${base}`);
  return (
    <View style={styles.building}>
      <Scene source={ART[base]} />
      <Board>{name}</Board>
      <View style={styles.gives}>
        <Gift styles={styles} art={ART.icon_coin} value={vault ? `+${VILLAGE.vault.extra.share * 100}%` : `${fountainRate(village)}/min`} />
      </View>
      <Text style={styles.note}>{vault ? t('village.vault.note') : t('village.vault.fountain', { n: fountainsRate(village) })}</Text>
      <Text style={styles.note}>{t('village.shops.owned', { n: owned, max: costs.length + 1 })}</Text>
      {!next && <Text style={styles.note}>{t('village.shops.max')}</Text>}
      {next?.locked && <Text style={styles.lock}><Icon name="lock" size={15} /> {t('village.vault.needCity', { level: next.city })}</Text>}
      {full && <Text style={styles.lock}>{t('village.shops.noRoom')}</Text>}
      {next && (
        <TouchableOpacity
          style={[styles.buy, styles.build, !enabled && styles.off]}
          onPress={() => onBuy(base)}
          disabled={!enabled}
          accessibilityRole="button"
          accessibilityState={{ disabled: !enabled }}
          accessibilityLabel={t('village.shops.buyA11y', { name, n: next.cost })}
        >
          <Text style={styles.name}>{t('village.shops.buy')}</Text>
          <Image source={ART.icon_leaf} style={styles.coin} />
          <Text style={styles.name}>{next.cost.toLocaleString()}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// The store: a way to everything without finding it on the field.
export default function StoreMenu({ village, inventory, onBuyItem, onDecorations, onMaps, onShop, onBuyShop, onBuyExtra, onClose, leafPacks = [], onBuyLeaves, startPage = null }) {
  const [message, setMessage] = useState(null); // how the last leaf purchase went
  const [buying, setBuying] = useState(false);
  const buyLeaves = async (id) => {
    setBuying(true);
    setMessage(null);
    const result = await onBuyLeaves(id);
    setBuying(false);
    if (result === 'ok') setMessage('shop.thanks');
    else if (result === 'error') setMessage('shop.error');
  };
  const styles = useMemo(createStyles, []);
  const [page, setPage] = useState(startPage); // 'buildings' or 'items'
  const inner = page !== startPage; // Back returns to the store; otherwise it closes
  const listing = page === 'buildings';

  // A button that is mostly its picture, with the name under it.
  const tile = (key, art, name, onPress, size) => (
    <TouchableOpacity key={key} style={[styles.tile, size.tile]} onPress={onPress} accessibilityRole="button" accessibilityLabel={name}>
      <Image source={ART[art]} style={size.art} resizeMode="contain" />
      <Text style={[styles.name, size.name]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{name}</Text>
    </TouchableOpacity>
  );
  const big = { tile: null, art: styles.bigArt, name: styles.bigName };
  const half = { tile: styles.half, art: styles.halfArt, name: styles.halfName };

  return (
    <Sheet awning>
      <Board size={24}>{t(listing ? 'village.store.buildings' : page === 'items' ? 'village.store.items' : 'village.town.store')}</Board>
      {listing ? (
        <Showcase keys={[...TYPES, ...MONUMENTS]} renderPage={type => (MONUMENTS.includes(type)
          ? <Monument styles={styles} village={village} base={type} onBuy={onBuyExtra} />
          : <Building styles={styles} village={village} type={type} onBuy={onBuyShop} />)} />
      ) : (
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        {page === 'items' ? (
          <>
          {VILLAGE.items.map(({ id, currency, cost }) => {
            const name = t(ITEMS[id].name);
            const enough = village[currency] >= cost;
            return (
              <View key={id} style={styles.item}>
                <Image source={BOOSTER_ART[id]} style={styles.itemArt} />
                <View style={styles.itemText}>
                  <Text style={styles.name}>{name}</Text>
                  <Text style={styles.note}>{t('village.store.owned', { n: inventory[id] })}</Text>
                </View>
                <TouchableOpacity
                  style={[styles.buy, !enough && styles.off]}
                  onPress={() => onBuyItem(id)}
                  disabled={!enough}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !enough }}
                  accessibilityLabel={t(`village.store.buy.${currency}`, { name, n: cost })}
                >
                  <Image source={ART[ITEMS[id].icon]} style={styles.coin} />
                  <Text style={styles.name}>{cost.toLocaleString()}</Text>
                </TouchableOpacity>
              </View>
            );
          })}
          {onBuyLeaves && leafPacks.length > 0 && (
            <>
              <Text style={styles.leafHead} accessibilityRole="header">{t('village.store.leaves')}</Text>
              {leafPacks.map(({ id, leaves, price, best }) => (
                <View key={id} style={[styles.item, best && styles.best]}>
                  <Image source={ART.icon_leaf} style={styles.leafArt} />
                  <View style={styles.itemText}>
                    <Text style={styles.name}>{t('village.store.leafPack', { n: leaves.toLocaleString() })}</Text>
                    {best && <Text style={styles.note}>{t('shop.best')}</Text>}
                  </View>
                  <TouchableOpacity
                    style={[styles.buy, buying && styles.off]}
                    onPress={() => buyLeaves(id)}
                    disabled={buying}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: buying }}
                    accessibilityLabel={t('village.store.leafA11y', { n: leaves, price })}
                  >
                    <Text style={styles.name}>{price}</Text>
                  </TouchableOpacity>
                </View>
              ))}
              {message && <Text style={styles.message} accessibilityLiveRegion="polite">{t(message)}</Text>}
            </>
          )}
          </>
        ) : (
          <>
            {onShop && tile('shop', 'store', t('village.store.shop'), onShop, big)}
            <View style={styles.pair}>
              {tile('decor', 'flowers', t('village.store.decorations'), onDecorations, half)}
              {tile('buildings', `city_hall_${cityLevel(village)}`, t('village.store.buildings'), () => setPage('buildings'), half)}
              {onMaps && tile('maps', 'tree', t('village.maps.title'), onMaps, half)}
            </View>
            {onBuyItem && (
              <TouchableOpacity style={styles.itemShop} onPress={() => setPage('items')} accessibilityRole="button">
                <Image source={BOOSTER_ART.moves} style={styles.itemArt} />
                <Text style={styles.name}>{t('village.store.items')}</Text>
                <Image source={BOOSTER_ART.shuffle} style={styles.itemArt} />
              </TouchableOpacity>
            )}
          </>
        )}
      </ScrollView>
      )}
      <View>
        <TouchableOpacity style={styles.plain} onPress={inner ? () => setPage(null) : onClose} accessibilityRole="button">
          <Text style={styles.name}>{t(inner ? 'village.store.back' : 'modes.close')}</Text>
        </TouchableOpacity>
      </View>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const name = { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink };
  return StyleSheet.create({
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 10 },
    tile: { alignItems: 'center', justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 4, borderRadius: 18, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5, backgroundColor: '#F7E6CC' },
    building: { gap: 6, padding: 10, borderRadius: 18, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#F7E6CC' },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    build: { justifyContent: 'center', borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5 },
    lock: { ...name, fontSize: 13, lineHeight: lineHeightFor(13), color: '#A8392A', textAlign: 'center' },
    pair: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    half: { flexBasis: '45%', flexGrow: 1 },
    bigArt: { width: '100%', height: 170 },
    bigName: { fontSize: 36, lineHeight: lineHeightFor(36), letterSpacing: 2 },
    halfArt: { width: '100%', height: 100 },
    halfName: { fontSize: 20, lineHeight: lineHeightFor(20), textAlign: 'center' },
    name,
    gives: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
    gift: { minWidth: 62, alignItems: 'center', justifyContent: 'center', gap: 2, padding: 6, borderRadius: 14, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#F7E6CC' },
    giftArt: { width: 42, height: 42 },
    giftValue: { ...name, fontSize: 13, lineHeight: lineHeightFor(13), textAlign: 'center' },
    costs: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, flexWrap: 'wrap' },
    leafHead: { ...name, textAlign: 'center' },
    message: { ...name, fontSize: 14, lineHeight: lineHeightFor(14), textAlign: 'center' },
    leafArt: { width: 36, height: 36 },
    best: { borderColor: '#E0A100', backgroundColor: '#FFF3CF' },
    note: { ...name, fontSize: 13, lineHeight: lineHeightFor(13) },
    item: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 18, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#F7E6CC' },
    itemShop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 60, borderRadius: 18, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5, backgroundColor: '#FFE7A8' },
    itemArt: { width: 44, height: 44 },
    itemText: { flex: 1 },
    buy: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    coin: { width: 20, height: 20 },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
