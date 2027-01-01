// What the next level is for, shown when Play is tapped: the level's own goal,
// what a win counts toward, and a Start button. It takes the place of the level
// map and of the level's "Start" card.
import AbilityIcon from '../components/AbilityIcon';
import Icon from '../components/Icon';
import React, { useMemo, useState } from 'react';
import { ImageBackground, ScrollView, View, Text, Image, StyleSheet } from 'react-native';
import { TouchableOpacity } from '../components/Tap';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ANIMALS, BAKERS, puzzleLevelFor, rescueLevelFor } from '../animals';
import { FLOOD, floodHeadroom, getLevelConfig, isHardLevel, twistOn } from '../constants';
import { VILLAGE } from '../village/config';
import { accountLevel, activeGoals, nextMission, totalXp, xpFor } from '../village/account';
import { ART } from '../village/art';
import { BOOSTER_ART } from '../boosterArt';
import TeamPicker from '../components/TeamPicker';
import { recommendTeam, traitsFor } from '../team';
import StoreMenu from '../components/village/StoreMenu';
import { goalText } from '../components/village/AccountPanel';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const HARD_FROM = 16; // LEVELS_RHYTHM_FROM in constants.js
const GOALS_ON_CARD = 2;

function Section({ styles, title, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
}

export default function GoalCardScreen({ village, level, rescued, inventory, bucketAdded, onAdBucket, onBuyItem, onStart, onPlayMission, onBack, featured = null, puzzleOnly = false, puzzleAt = 0 }) {
  const styles = useMemo(createStyles, []);
  const [shopping, setShopping] = useState(false);
  const config = getLevelConfig(level);
  const score = config.targetScore.toLocaleString();
  const size = Math.min(config.numTypes, rescued);
  const traits = traitsFor(level);
  const [picked, setPicked] = useState(null); // null: the suggestion
  const [picking, setPicking] = useState(false);
  const team = picked ?? recommendTeam({ size, rescued, traits, saved: village?.team, featured, villagers: village?.villagers });

  // Puzzle-only hides everything about the village; the team still uses it.
  const town = puzzleOnly ? null : village;
  const account = town && accountLevel(town);
  const top = account >= VILLAGE.account.maxLevel;
  const have = town ? totalXp(town) - xpFor(account) : 0;
  const need = town && !top ? xpFor(account + 1) - xpFor(account) : 1;
  const goals = town ? activeGoals(town).slice(0, GOALS_ON_CARD) : [];
  // Levels bring home the bakers; missions bring the rest.
  const joinsAt = puzzleOnly
    ? (rescued < ANIMALS.length ? puzzleLevelFor(rescued, rescued, level, puzzleAt) : null)
    : (rescued < BAKERS ? rescueLevelFor(rescued) : null);
  const mission = town && joinsAt == null ? nextMission(town, rescued) : null;
  const buckets = FLOOD.startBuckets + inventory.moves + (bucketAdded ? 1 : 0);

  return (
    <ImageBackground source={require('../../assets/village/village_bg_moonshroom.png')} style={styles.fill} resizeMode="cover">
      <SafeAreaView style={styles.safe}>
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Text style={styles.title} accessibilityRole="header">{t('common.levelN', { n: level })}</Text>
            {isHardLevel(level, HARD_FROM) && <Text style={styles.hard}>{t('goal.hard')}</Text>}
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            <View style={styles.main}>
              <Text style={styles.goal}>{t('goal.main', { score })}</Text>
              <Text style={styles.note}>{t('intro.water')}: <AbilityIcon kind="wave" size={16} /> {floodHeadroom(FLOOD.startRows)}</Text>
              {['ice', 'rock'].filter(kind => twistOn(kind, 'levels', level)).map(kind => (
                <Text key={kind} style={styles.note}>{t(`goal.${kind}`)}</Text>
              ))}
            </View>

            <TeamPicker team={team} size={size} rescued={rescued} traits={traits} villagers={village?.villagers} featured={featured}
              open={picking} onToggleOpen={() => setPicking(v => !v)} onPick={setPicked} />

            {town && (
              <Section styles={styles} title={t('goal.counts')}>
                <Text style={styles.text}>{t('village.account.title', { n: account })}{top ? '' : ` · +${VILLAGE.account.clearXp} XP`}</Text>
                <View style={styles.track} accessible accessibilityLabel={top ? t('village.account.max') : t('village.account.xp', { n: have, max: need })}>
                  <View style={[styles.bar, { width: `${top ? 100 : Math.min(100, (have / need) * 100)}%` }]} />
                </View>
              </Section>
            )}

            {joinsAt != null && (
              <Section styles={styles} title={t('goal.nextVillager')}>
                <View style={styles.row}>
                  <Image source={ANIMALS[rescued].icon} style={styles.animal} />
                  <Text style={[styles.text, styles.grow]}>{t('goal.joins', { name: t('animal.name', { type: rescued }), n: joinsAt })}</Text>
                </View>
              </Section>
            )}

            {mission && (
              <Section styles={styles} title={t('goal.nextVillager')}>
                <View style={styles.row}>
                  <Image source={ANIMALS[mission.animal].icon} style={styles.animal} />
                  <View style={styles.grow}>
                    <Text style={styles.text}>{t('animal.name', { type: mission.animal })}</Text>
                    {!mission.open && (
                      <View style={styles.row}>
                        {mission.items.map(item => (
                          <View key={item.id} style={styles.row} accessible accessibilityLabel={`${t(`village.item.${item.id}`)}: ${item.have}/${item.need}`}>
                            <Image source={ART[`item_${item.id}`]} style={styles.item} />
                            <Text style={styles.note}>{Math.min(item.have, item.need)}/{item.need}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                  {mission.open && (
                    <TouchableOpacity style={styles.small} onPress={() => onPlayMission(mission.animal)} accessibilityRole="button" accessibilityLabel={t('village.mission.playA11y')}>
                      <Text style={styles.text}>{t('village.mission.play')}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </Section>
            )}

            {goals.length > 0 && (
              <Section styles={styles} title={t('goal.village')}>
                {goals.map(goal => (
                  <View key={goal.id} style={styles.row}>
                    <Text style={[styles.text, styles.grow]}>{goalText(goal)}</Text>
                    <Text style={styles.note}>{goal.met ? <><Icon name="done" size={14} /> {t('village.account.claim')}</> : `${goal.have}/${goal.target}`}</Text>
                  </View>
                ))}
              </Section>
            )}

            <Section styles={styles} title={t('goal.brought')}>
              <View style={styles.row}>
                {[['moves', buckets, 'inv.buckets'], ['shuffle', inventory.shuffle, 'inv.shuffles']].map(([id, n, name]) => (
                  <View key={id} style={styles.row} accessible accessibilityLabel={`${t(name)}: ${n}`}>
                    <Image source={BOOSTER_ART[id]} style={styles.item} />
                    <Text style={styles.text}>×{n}</Text>
                  </View>
                ))}
                <View style={styles.grow} />
                {town && (
                  <TouchableOpacity style={styles.small} onPress={() => setShopping(true)} accessibilityRole="button">
                    <Text style={styles.text}>{t('village.store.items')}</Text>
                  </TouchableOpacity>
                )}
              </View>
              {bucketAdded && <Text style={styles.note} accessibilityLiveRegion="polite"><Image source={BOOSTER_ART.moves} style={{ width: 18, height: 18 }} /> {t('ad.bucketAdded')}</Text>}
              {!bucketAdded && onAdBucket && (
                <TouchableOpacity style={styles.small} onPress={onAdBucket} accessibilityRole="button" accessibilityLabel={t('ad.startBucket')}>
                  <Text style={styles.text}><Icon name="ad" /> {t('ad.startBucket')}</Text>
                </TouchableOpacity>
              )}
            </Section>
          </ScrollView>
          <TouchableOpacity style={[styles.start, team.length < size && styles.off]} onPress={() => onStart(team)} disabled={team.length < size} accessibilityState={{ disabled: team.length < size }} accessibilityRole="button" accessibilityLabel={t('intro.startLevel')}>
            <Text style={styles.startText}>{t('common.start')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.back} onPress={onBack} accessibilityRole="button">
            <Text style={styles.text}>{t('village.store.back')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
      {shopping && village && (
        <StoreMenu village={village} inventory={inventory} onBuyItem={onBuyItem} startPage="items" onClose={() => setShopping(false)} />
      )}
    </ImageBackground>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const timber = '#6B3E26';
  const text = (size, color = ink) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color });
  return StyleSheet.create({
    fill: { flex: 1 },
    safe: { flex: 1, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 8 },
    card: { flexShrink: 1, gap: 8, padding: 14, borderRadius: 22, borderWidth: 3, borderColor: timber, borderBottomWidth: 7, backgroundColor: '#FFF1D2' },
    titleRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 },
    title: { ...text(28), textTransform: 'uppercase' },
    hard: { ...text(14, '#FFFFFF'), paddingHorizontal: 10, borderRadius: 10, overflow: 'hidden', backgroundColor: '#C4402C' },
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { gap: 8 },
    main: { alignItems: 'center', padding: 10, borderRadius: 16, backgroundColor: '#FFD36B' },
    goal: { ...text(20), textAlign: 'center' },
    section: { gap: 4, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#F7E6CC' },
    heading: text(13, timber),
    text: text(15),
    note: text(13, '#6B564C'),
    row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    grow: { flex: 1 },
    animal: { width: 40, height: 40 },
    item: { width: 30, height: 30 },
    track: { height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: '#E6CFA8' },
    bar: { height: '100%', backgroundColor: '#4F7A2E' },
    small: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#FFE7A8' },
    start: { minHeight: 56, justifyContent: 'center', alignItems: 'center', borderRadius: 18, borderWidth: 2, borderColor: timber, borderBottomWidth: 6, backgroundColor: '#C4402C' },
    off: { opacity: 0.45 },
    startText: text(24, '#FFFFFF'),
    back: { minHeight: 40, justifyContent: 'center', alignItems: 'center' },
  });
}
