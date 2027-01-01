import Icon from '../Icon';
import AbilityIcon from '../AbilityIcon';
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, View, Text, Image, StyleSheet, useWindowDimensions } from 'react-native';
import { TouchableOpacity } from '../Tap';
import PowerPreview from './PowerPreview';
import { Chunky, LIFT, Trim } from './Tactile';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ANIMALS, BAKERS, rescueLevelFor } from '../../animals';
import VillagerStats, { Favourites } from '../VillagerStats';
import { statOf } from '../../villagers';
import { abilityFor, FAN_TILES, POWER, STASH_POINTS } from '../../abilities';
import { VILLAGE } from '../../village/config';
import { FLOOD } from '../../constants';
import { extraTiles, withResearch } from '../../research';
import { ART } from '../../village/art';
import { nextLibrary, nextResearch, researchLevel } from '../../village/logic';
import { t } from '../../i18n';
import { BOOSTER_ART } from '../../boosterArt';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// A small picture in the row below the slides, and the gap after it.
const STEP = 62;
const BASE = { bucket: 'bucketDrainRows', freeze: 'freezeSeconds', float: 'floatDrainRows' };
// The numbers each ability's description mentions.
const NUMBERS = {
  fan: FAN_TILES,
  stash: STASH_POINTS,
  feast: POWER.feastTiles,
  drain: POWER.drainRows,
  shield: POWER.shieldRows,
  slow: POWER.slowSeconds,
  iceberg: POWER.icebergSeconds,
};
// Abilities with a research track of their own; other clearing powers share
// Power Boost ('blast'). Water and score powers can't be researched.
const OWN_TRACK = ['row', 'freeze', 'float'];
const CLEARS = ['claws', 'blast', 'column', 'fan', 'plus', 'mimic', 'tall', 'stomp', 'wave', 'corners', 'checker', 'dig', 'iceberg'];
const trackFor = (kind) => (OWN_TRACK.includes(kind) ? kind : CLEARS.includes(kind) ? 'blast' : null);

// What a power does, with the levels already researched counted.
function about(kind, research) {
  const value = BASE[kind] ? withResearch(kind, FLOOD[BASE[kind]], research) : NUMBERS[kind];
  return t(`powers.${kind}.desc`, { n: value?.toLocaleString() });
}

// What a track does at a level, in words.
function effect(id, level) {
  if (id === 'blast' || id === 'row') {
    return id === 'row' && level === 3 ? t('village.research.twoRows') : t('village.research.tiles', { n: extraTiles(level) });
  }
  const n = withResearch(id, FLOOD[BASE[id]], { [id]: level }).toLocaleString();
  return t(id === 'freeze' ? 'village.research.freezes' : 'village.research.drains', { n });
}

// One research track: where it stands and what the next level buys.
function Research({ styles, village, rescued, id, onResearch }) {
  const level = researchLevel(village, id);
  const next = nextResearch(village, id, rescued);
  const name = t(`village.research.name.${id}`);
  return (
    <View style={styles.research}>
      <Text style={styles.name}>
        {name} <Text style={styles.stars} accessibilityLabel={t('common.levelN', { n: level })}>{'★'.repeat(level)}{'☆'.repeat(3 - level)}</Text>
      </Text>
      {id === 'blast' && <Text style={styles.note}>{t('village.research.boostAbout')}</Text>}
      <Text style={styles.note}>{level ? effect(id, level) : t('village.research.none')}</Text>
      {next && !next.lock && <Text style={styles.next}>➜ {effect(id, next.level)}</Text>}
      {!next && <Text style={styles.next}>{t('village.research.max')}</Text>}
      {next && !next.lock && (village.spheres ?? 0) < next.spheres && <Text style={styles.note}>{t('village.brew.where')}</Text>}
      {next?.lock === 'library' && <Text style={styles.lock}><Icon name="lock" size={15} /> {t('village.research.needLibrary')}</Text>}
      {next && !next.lock && (
        <Chunky
          style={[styles.unlock, !next.affordable && styles.off]}
          onPress={() => onResearch(id)}
          disabled={!next.affordable}
          accessibilityRole="button"
          accessibilityState={{ disabled: !next.affordable }}
          accessibilityLabel={`${t('village.research.buyA11y', { name, effect: effect(id, next.level), n: next.cost })} ${t('village.brew.count', { n: next.spheres })}`}
        >
          <Text style={styles.unlockText}>{t(level ? 'village.upgradeCost' : 'village.research.unlock')}</Text>
          <Image source={ART.icon_leaf} style={styles.coin} />
          <Text style={styles.unlockText}>{next.cost.toLocaleString()}</Text>
          <Text style={styles.unlockText}><Icon name="sphere" size={18} /> {next.spheres}</Text>
        </Chunky>
      )}
    </View>
  );
}

// What it takes to bring a villager home.
function Requirement({ styles, index }) {
  const level = rescueLevelFor(index);
  if (level != null) return <Text style={styles.lock}><Icon name="lock" size={15} /> {t('village.villager.atLevel', { n: level })}</Text>;
  const mission = VILLAGE.missions[index - BAKERS];
  const items = Object.entries(mission.items).map(([id, n]) => `${n} × ${t(`village.item.${id}`)}`).join(', ');
  return (
    <View>
      <Text style={styles.lock}><Icon name="lock" size={15} /> {t('village.villager.mission', { n: mission.level })}</Text>
      <Text style={styles.line}>{t('village.villager.cost', { items })}</Text>
      {mission.shops && <Text style={styles.note}>{t('village.villager.shops', { names: mission.shops.map(id => t(`village.shop.${id}`)).join(', ') })}</Text>}
    </View>
  );
}

// The Library's panel: a slide for each villager, with a preview of its power,
// then the bucket and the Library's own upgrade.
export default function LibraryResearch({ village, rescued, onResearch, onUpgrade }) {
  const styles = useMemo(createStyles, []);
  const next = nextLibrary(village);
  const [index, setIndex] = useState(0);
  const nameOf = (i) => t('animal.name', { type: i });
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // As big a preview as leaves the whole slide on one screen.
  const cell = Math.max(20, Math.min(34, Math.floor((window.height - insets.top - insets.bottom - 600) / 7)));
  const [extras, setExtras] = useState(false); // the bucket and the Library itself
  // The sheet's inside, until it has been measured.
  const [width, setWidth] = useState(Math.min(600, window.width) - 28);
  const pager = useRef(null);
  const strip = useRef(null);
  const last = ANIMALS.length - 1;

  // Shows villager `i`, keeping its small picture in view in the row below.
  const mark = (i) => {
    setIndex(i);
    strip.current?.scrollTo?.({ x: Math.max(0, i * STEP - width / 2 + STEP / 2), animated: true });
  };
  const go = (i) => {
    mark(i);
    pager.current?.scrollTo?.({ x: i * width, animated: false });
  };
  const settle = (e) => mark(Math.max(0, Math.min(last, Math.round(e.nativeEvent.contentOffset.x / width))));
  const arrow = (to, sign, label) => (
    <Chunky
      style={[styles.arrow, (to < 0 || to > last) && styles.off]}
      onPress={() => go(to)}
      disabled={to < 0 || to > last}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.arrowSign} allowFontScaling={false}>{sign}</Text>
    </Chunky>
  );

  const slide = (i) => {
    const { kind } = abilityFor(i);
    const unlocked = i < rescued;
    const track = trackFor(kind);
    return (
      <View style={styles.card}>
        <Trim radius={20} corners />
        <View style={styles.cardTop}>
          <Image source={ANIMALS[i].icon} style={[styles.portrait, !unlocked && styles.shaded]} resizeMode="contain" />
          <View style={styles.cardText}>
            <Text style={styles.who}>{nameOf(i)}</Text>
            <View style={styles.powerRow}>
              <AbilityIcon kind={kind} size={24} />
              <Text style={styles.title}>{t(`powers.${kind}.name`)}</Text>
            </View>
            <Text style={styles.about}>{about(kind, village.research)}</Text>
          </View>
        </View>
        <PowerPreview type={i} research={village.research} cell={cell} />
        <View style={styles.divider} />
        {unlocked && <VillagerStats villagers={village.villagers} type={i} compact />}
        {!unlocked && <Requirement styles={styles} index={i} />}
        {/* Only the slide in view can be bought from. */}
        {unlocked && track && i === index && (
          <>
            <View style={styles.divider} />
            <Research styles={styles} village={village} rescued={rescued} id={track} onResearch={onResearch} />
          </>
        )}
      </View>
    );
  };

  // Swaps between the villagers and everything else the Library sells.
  const toggle = (
    <Chunky style={styles.toggle} onPress={() => setExtras(!extras)} accessibilityRole="button">
      <Text style={styles.name}>{t(extras ? 'village.library.villagers' : 'village.library.extras')}</Text>
    </Chunky>
  );

  if (extras) {
    return (
      <View style={styles.list}>
        <ScrollView style={styles.grow} contentContainerStyle={styles.more}>
          <Favourites villagers={village.villagers} />

          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Image source={BOOSTER_ART.moves} style={styles.portrait} resizeMode="contain" />
              <View style={styles.cardText}>
                <Text style={styles.line}>{t('village.research.bucketAbout')}</Text>
              </View>
            </View>
            <Research styles={styles} village={village} rescued={rescued} id="bucket" onResearch={onResearch} />
          </View>

          {next && (
            <View style={styles.upgrade}>
              <Text style={styles.note}>{t('village.research.opens', { n: next.researchMax })}</Text>
              {next.locked && <Text style={styles.lock}><Icon name="lock" size={15} /> {t('village.account.needs', { n: next.account })}</Text>}
              <Chunky
                style={[styles.button, !next.affordable && styles.off]}
                onPress={onUpgrade}
                disabled={!next.affordable}
                accessibilityRole="button"
                accessibilityState={{ disabled: !next.affordable }}
                accessibilityLabel={t('village.research.upgradeA11y', { n: next.cost })}
              >
                <Text style={styles.name}>{t('village.upgradeCost')}</Text>
                <Image source={ART.icon_coin} style={styles.coin} />
                <Text style={styles.name}>{next.cost.toLocaleString()}</Text>
              </Chunky>
            </View>
          )}
        </ScrollView>
        {toggle}
      </View>
    );
  }

  return (
    <View style={styles.list}>
      <Text style={styles.note}>{t('village.library.how')}</Text>

      <View style={styles.grow} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <ScrollView ref={pager} contentOffset={{ x: index * width, y: 0 }} horizontal pagingEnabled nestedScrollEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={settle}>
          {/* Only the neighbours are drawn: there are too many to draw at once. */}
          {ANIMALS.map((animal, i) => (
            <ScrollView key={animal.id} style={{ width }} contentContainerStyle={styles.page} nestedScrollEnabled showsVerticalScrollIndicator={false}>
              {Math.abs(i - index) <= 1 && slide(i)}
            </ScrollView>
          ))}
        </ScrollView>
      </View>
      <View style={styles.bar}>
        <View style={styles.pages}>
          {arrow(index - 1, '‹', t('village.showcase.previous'))}
          <Text style={styles.count} accessibilityLiveRegion="polite">{index + 1} / {ANIMALS.length}</Text>
          {arrow(index + 1, '›', t('village.showcase.next'))}
        </View>
        {toggle}
      </View>

      <ScrollView ref={strip} style={styles.fixed} contentOffset={{ x: Math.max(0, index * STEP - width / 2 + STEP / 2), y: 0 }} horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {ANIMALS.map((animal, i) => {
          const home = i < rescued;
          const { level } = statOf(village.villagers, i);
          return (
            <TouchableOpacity
              key={animal.id}
              style={[styles.cell, !home && styles.cellLocked, level === 10 && styles.cellGold, i === index && styles.cellOn]}
              onPress={() => go(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: i === index }}
              accessibilityLabel={`${nameOf(i)}: ${t(`powers.${abilityFor(i).kind}.name`)}${home ? '' : ' 🔒'}`}
            >
              <Image source={animal.icon} style={[styles.thumb, !home && styles.shaded]} resizeMode="contain" />
              {home && <Text style={styles.cellLevel} allowFontScaling={false}>{level}</Text>}
              {home
                ? <AbilityIcon kind={abilityFor(i).kind} size={24} style={styles.badge} />
                : <Text style={styles.badge} allowFontScaling={false}><Icon name="lock" size={16} /></Text>}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const timber = '#6B3E26';
  const name = { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink };
  const line = { ...name, fontSize: 15, lineHeight: lineHeightFor(15), textAlign: 'center' };
  return StyleSheet.create({
    list: { flex: 1, gap: 8 },
    grow: { flex: 1 },
    fixed: { flexGrow: 0 },
    more: { gap: 14, paddingVertical: 4 },
    toggle: { flexShrink: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#FFF8EC' },
    name,
    line,
    note: { ...line, fontSize: 13, lineHeight: lineHeightFor(13), color: '#6B564C' },
    next: { ...line, color: '#4F7A2E' },
    lock: { ...line, color: '#A8392A' },
    title: { ...name, flexShrink: 1, fontSize: 20, lineHeight: lineHeightFor(20) },
    research: { alignItems: 'center', gap: 2 },
    card: { gap: 8, padding: 12, marginBottom: 6, borderRadius: 20, borderWidth: 2, borderColor: timber, backgroundColor: '#FFF8EC', ...LIFT },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    cardText: { flex: 1, gap: 1 },
    who: { ...name, fontSize: 13, lineHeight: lineHeightFor(13), color: '#6B564C' },
    powerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    about: { ...name, fontSize: 14, lineHeight: lineHeightFor(14) },
    divider: { height: 2, borderRadius: 1, backgroundColor: 'rgba(107, 62, 38, 0.18)' },
    portrait: { width: 64, height: 64 },
    shaded: { opacity: 0.3 },
    stars: { fontSize: 16, color: '#D89A1E' },
    page: { flexGrow: 1, paddingHorizontal: 2 },
    bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    pages: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    arrow: { width: 48, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#FFD36B' },
    arrowSign: { ...name, fontSize: 26, lineHeight: lineHeightFor(26) },
    count: { ...name, minWidth: 54, textAlign: 'center' },
    strip: { gap: 6, paddingTop: 6, paddingBottom: 6, paddingHorizontal: 4 },
    cell: { width: 56, height: 56, borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#F7E6CC', alignItems: 'center', justifyContent: 'center' },
    cellLocked: { backgroundColor: '#CBBFB2' },
    cellOn: { borderWidth: 4, borderColor: '#C4402C', backgroundColor: '#FFF8EC', transform: [{ translateY: -4 }], shadowColor: '#FFD36B', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 7 },
    cellGold: { borderWidth: 4, borderColor: '#E0A100', backgroundColor: '#FFF3CF' },
    cellLevel: { position: 'absolute', left: 1, top: 1, minWidth: 17, textAlign: 'center', borderRadius: 8, borderWidth: 1.5, borderColor: timber, overflow: 'hidden', backgroundColor: '#FFF8EC', fontFamily: DISPLAY_FONT, fontSize: 12, lineHeight: lineHeightFor(12), color: ink },
    thumb: { width: 40, height: 40 },
    badge: { position: 'absolute', right: 0, bottom: 0, fontSize: 14 },
    unlock: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 16, borderWidth: 2, borderColor: timber, borderBottomWidth: 5, backgroundColor: '#C4402C' },
    unlockText: { ...name, fontSize: 19, lineHeight: lineHeightFor(19), color: '#FFFFFF' },
    upgrade: { gap: 6, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#F7E6CC' },
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: 14, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    coin: { width: 22, height: 22 },
  });
}
