import Icon from '../Icon';
import AbilityIcon from '../AbilityIcon';
import React, { useMemo, useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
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
      {next?.lock === 'library' && <Text style={styles.lock}><Icon name="lock" size={15} /> {t('village.research.needLibrary')}</Text>}
      {next && !next.lock && (
        <TouchableOpacity
          style={[styles.unlock, !next.affordable && styles.off]}
          onPress={() => onResearch(id)}
          disabled={!next.affordable}
          accessibilityRole="button"
          accessibilityState={{ disabled: !next.affordable }}
          accessibilityLabel={`${t('village.research.buyA11y', { name, effect: effect(id, next.level), n: next.cost })} ${t('village.brew.count', { n: next.spheres })}`}
        >
          <Text style={styles.unlockText}>{t(level ? 'village.research.improve' : 'village.research.unlock')}</Text>
          <Image source={ART.icon_leaf} style={styles.coin} />
          <Text style={styles.unlockText}>{next.cost.toLocaleString()}</Text>
          <Text style={styles.unlockText}><Icon name="sphere" size={18} /> {next.spheres}</Text>
        </TouchableOpacity>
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

// The Library's panel: every villager in a grid, the chosen one's ability and
// its research above it, then the bucket and the Library's own upgrade.
export default function LibraryResearch({ village, rescued, onResearch, onUpgrade }) {
  const styles = useMemo(createStyles, []);
  const next = nextLibrary(village);
  const [index, setIndex] = useState(0);
  const nameOf = (i) => t('animal.name', { type: i });
  const { kind } = abilityFor(index);
  const unlocked = index < rescued;
  const track = trackFor(kind);

  return (
    <View style={styles.list}>
      <Text style={styles.note}>{t('powers.step1')} {t('powers.step2')} {t('village.research.where')}</Text>
      <View style={styles.leaves} accessible accessibilityLabel={t('village.leavesA11y', { n: village.leaves })}>
        <Image source={ART.icon_leaf} style={styles.coin} />
        <Text style={styles.name}>{village.leaves.toLocaleString()}</Text>
        <Text style={styles.name}><Icon name="sphere" size={20} /> {village.spheres ?? 0}</Text>
      </View>
      <Text style={styles.note}>{t('village.brew.where')}</Text>

      <View style={[styles.card, { borderColor: ANIMALS[index].color }]}>
        <View style={styles.cardTop}>
          <Image source={ANIMALS[index].icon} style={[styles.portrait, !unlocked && styles.shaded]} resizeMode="contain" />
          <View style={styles.cardText}>
            <Text style={styles.note}>{nameOf(index)}</Text>
            <Text style={styles.title}><AbilityIcon kind={kind} size={26} /> {t(`powers.${kind}.name`)}</Text>
            <Text style={styles.line}>{about(kind, village.research)}</Text>
          </View>
        </View>
        {unlocked && <VillagerStats villagers={village.villagers} type={index} />}
        {!unlocked && <Requirement styles={styles} index={index} />}
        {unlocked && track && <Research styles={styles} village={village} rescued={rescued} id={track} onResearch={onResearch} />}
      </View>

      <Favourites villagers={village.villagers} />

      <View style={styles.grid}>
        {ANIMALS.map((animal, i) => {
          const home = i < rescued;
          const { level } = statOf(village.villagers, i);
          return (
            <TouchableOpacity
              key={animal.id}
              style={[styles.cell, !home && styles.cellLocked, level === 10 && styles.cellGold, i === index && styles.cellOn]}
              onPress={() => setIndex(i)}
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
      </View>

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
    title: { ...line, fontSize: 20, lineHeight: lineHeightFor(20) },
    leaves: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
    research: { alignItems: 'center', gap: 2 },
    card: { gap: 6, padding: 8, borderRadius: 16, borderWidth: 3, borderColor: timber, backgroundColor: '#FFF8EC' },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    cardText: { flex: 1 },
    portrait: { width: 72, height: 72 },
    shaded: { opacity: 0.3 },
    stars: { fontSize: 16, color: '#D89A1E' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
    cell: { width: 56, height: 56, borderRadius: 14, borderWidth: 2, borderColor: 'rgba(107, 62, 38, 0.35)', backgroundColor: '#F7E6CC', alignItems: 'center', justifyContent: 'center' },
    cellLocked: { backgroundColor: '#CBBFB2' },
    cellOn: { borderWidth: 4, borderColor: '#C4402C' },
    cellGold: { borderWidth: 4, borderColor: '#E0A100', backgroundColor: '#FFF3CF' },
    cellLevel: { position: 'absolute', left: 4, top: 1, fontFamily: DISPLAY_FONT, fontSize: 12, lineHeight: lineHeightFor(12), color: ink },
    thumb: { width: 44, height: 44 },
    badge: { position: 'absolute', right: 0, bottom: 0, fontSize: 14 },
    unlock: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 16, borderWidth: 2, borderColor: timber, borderBottomWidth: 5, backgroundColor: '#C4402C' },
    unlockText: { ...name, fontSize: 19, lineHeight: lineHeightFor(19), color: '#FFFFFF' },
    upgrade: { gap: 6, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#F7E6CC' },
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, borderRadius: 14, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    coin: { width: 22, height: 22 },
  });
}
