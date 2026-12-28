import React, { useMemo, useRef, useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ANIMALS, rescueLevelFor } from '../../animals';
import { FLOOD } from '../../constants';
import { TRACKS, extraTiles, withResearch } from '../../research';
import { ART } from '../../village/art';
import { nextLibrary, nextResearch, researchLevel } from '../../village/logic';
import { t } from '../../i18n';
import { BOOSTER_ART } from '../../boosterArt';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

// Each power's picture. Blast has none yet, so it shows an emoji.
const PICTURE = { bucket: BOOSTER_ART.moves, row: ANIMALS[6].icon, freeze: ANIMALS[7].icon, float: ANIMALS[21].icon };
const BASE = { bucket: 'bucketDrainRows', freeze: 'freezeSeconds', float: 'floatDrainRows' };

// What the power itself does, with the levels already researched counted.
function about(id, level) {
  if (id === 'bucket') return t('village.research.bucketAbout');
  const n = BASE[id] ? withResearch(id, FLOOD[BASE[id]], { [id]: level }).toLocaleString() : undefined;
  return t(`powers.${id}.desc`, { n });
}

// What a track does at a level, in words.
function effect(id, level) {
  if (id === 'blast' || id === 'row') {
    return id === 'row' && level === 3 ? t('village.research.twoRows') : t('village.research.tiles', { n: extraTiles(level) });
  }
  const n = withResearch(id, FLOOD[BASE[id]], { [id]: level }).toLocaleString();
  return t(id === 'freeze' ? 'village.research.freezes' : 'village.research.drains', { n });
}

// One power's page.
function Track({ styles, village, rescued, track, width, onResearch }) {
  const { id, animal } = track;
  const level = researchLevel(village, id);
  const next = nextResearch(village, id, rescued);
  const name = t(`village.research.name.${id}`);
  return (
    <View style={[styles.page, { width }]}>
      {/* The bucket's picture brings its own wooden frame. */}
      <View style={id === 'bucket' ? styles.framed : styles.frame}>
        {PICTURE[id]
          ? <Image source={PICTURE[id]} style={id === 'bucket' ? styles.framed : styles.picture} resizeMode="contain" />
          : <Text style={styles.emoji} allowFontScaling={false}>💥</Text>}
      </View>
      <Text style={styles.title}>{name}</Text>
      <Text style={styles.stars} accessibilityLabel={t('common.levelN', { n: level })}>{'★'.repeat(level)}{'☆'.repeat(3 - level)}</Text>
      <Text style={styles.line}>{about(id, level)}</Text>
      <Text style={styles.note}>{level ? effect(id, level) : t('village.research.none')}</Text>
      {next && !next.lock && <Text style={styles.next}>➜ {effect(id, next.level)}</Text>}
      {!next && <Text style={styles.next}>{t('village.research.max')}</Text>}
      {next?.lock === 'animal' && (
        <Text style={styles.lock}>🔒 {rescueLevelFor(animal) == null ? t('village.research.needMission', { type: animal }) : t('village.research.needAnimal', { type: animal, n: rescueLevelFor(animal) })}</Text>
      )}
      {next?.lock === 'library' && <Text style={styles.lock}>🔒 {t('village.research.needLibrary')}</Text>}
      {next && !next.lock && (
        <TouchableOpacity
          style={[styles.unlock, !next.affordable && styles.off]}
          onPress={() => onResearch(id)}
          disabled={!next.affordable}
          accessibilityRole="button"
          accessibilityState={{ disabled: !next.affordable }}
          accessibilityLabel={t('village.research.buyA11y', { name, effect: effect(id, next.level), n: next.cost })}
        >
          <Text style={styles.unlockText}>{t(level ? 'village.research.improve' : 'village.research.unlock')}</Text>
          <View style={styles.price}>
            <Image source={ART.icon_leaf} style={styles.coin} />
            <Text style={styles.unlockText}>{next.cost.toLocaleString()}</Text>
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
}

// The Library's panel: one power to a page, swiped sideways, then the
// Library's own upgrade.
export default function LibraryResearch({ village, rescued, onResearch, onUpgrade }) {
  const styles = useMemo(createStyles, []);
  const next = nextLibrary(village);
  const { width: windowW } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // The width inside the Sheet's card (see Sheet.js).
  const width = Math.min(360, windowW - insets.left - insets.right - 48) - 40;
  const pager = useRef(null);
  const [index, setIndex] = useState(0);
  const goTo = (i) => {
    pager.current?.scrollTo({ x: i * width, animated: true });
    setIndex(i);
  };
  const onScroll = (e) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index && i >= 0 && i < TRACKS.length) setIndex(i);
  };
  const arrow = (to, label, mark) => {
    const off = to < 0 || to >= TRACKS.length;
    return (
      <TouchableOpacity style={[styles.arrow, off && styles.off]} disabled={off} onPress={() => goTo(to)} accessibilityRole="button" accessibilityLabel={label}>
        <Text style={styles.arrowText} allowFontScaling={false}>{mark}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.list}>
      <Text style={styles.note}>{t('village.research.where')}</Text>
      <View style={styles.leaves} accessible accessibilityLabel={t('village.leavesA11y', { n: village.leaves })}>
        <Image source={ART.icon_leaf} style={styles.coin} />
        <Text style={styles.name}>{village.leaves.toLocaleString()}</Text>
      </View>
      <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={32} style={{ width, alignSelf: 'center' }}>
        {TRACKS.map(track => (
          <Track key={track.id} styles={styles} village={village} rescued={rescued} track={track} width={width} onResearch={onResearch} />
        ))}
      </ScrollView>
      <View style={styles.nav}>
        {arrow(index - 1, t('village.research.prev'), '‹')}
        <View style={styles.dots} accessible accessibilityLabel={t('powers.page', { n: index + 1, total: TRACKS.length })}>
          {TRACKS.map((track, i) => <View key={track.id} style={[styles.dot, i === index && styles.dotOn]} />)}
        </View>
        {arrow(index + 1, t('village.research.nextPage'), '›')}
      </View>
      {next && (
        <View style={styles.upgrade}>
          <Text style={styles.note}>{t('village.research.opens', { n: next.researchMax })}</Text>
          {next.locked && <Text style={styles.lock}>🔒 {t('village.account.needs', { n: next.account })}</Text>}
          <TouchableOpacity
            style={[styles.button, !next.affordable && styles.off]}
            onPress={onUpgrade}
            disabled={!next.affordable}
            accessibilityRole="button"
            accessibilityState={{ disabled: !next.affordable }}
            accessibilityLabel={t('village.research.upgradeA11y', { n: next.cost })}
          >
            <Text style={styles.name}>{t('village.research.upgrade')}</Text>
            <Image source={ART.icon_coin} style={styles.coin} />
            <Text style={styles.name}>{next.cost.toLocaleString()}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const timber = '#6B3E26';
  const name = { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink };
  const line = { ...name, fontSize: 15, lineHeight: lineHeightFor(15), textAlign: 'center' };
  return StyleSheet.create({
    list: { gap: 8 },
    name,
    line,
    note: { ...line, fontSize: 13, lineHeight: lineHeightFor(13), color: '#6B564C' },
    next: { ...line, color: '#4F7A2E' },
    lock: { ...line, color: '#A8392A' },
    title: { ...line, fontSize: 24, lineHeight: lineHeightFor(24) },
    leaves: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    page: { alignItems: 'center', gap: 4, paddingHorizontal: 4 },
    frame: { width: 140, height: 140, borderRadius: 24, borderWidth: 3, borderColor: timber, backgroundColor: '#F7E6CC', alignItems: 'center', justifyContent: 'center' },
    framed: { width: 140, height: 140 },
    picture: { width: 112, height: 112 },
    emoji: { fontSize: 76, textAlign: 'center' },
    stars: { fontSize: 22, color: '#D89A1E' },
    unlock: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 72, marginTop: 6, borderRadius: 18, borderWidth: 2, borderColor: timber, borderBottomWidth: 6, backgroundColor: '#C4402C' },
    unlockText: { ...name, fontSize: 22, lineHeight: lineHeightFor(22), color: '#FFFFFF' },
    price: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: timber, alignItems: 'center', justifyContent: 'center' },
    arrowText: { fontSize: 28, lineHeight: 32, fontWeight: '900', color: '#FFFFFF' },
    dots: { flexDirection: 'row', gap: 6 },
    dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: 'rgba(107, 62, 38, 0.3)' },
    dotOn: { width: 24, backgroundColor: timber },
    upgrade: { gap: 6, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#F7E6CC' },
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: 14, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    coin: { width: 22, height: 22 },
  });
}
