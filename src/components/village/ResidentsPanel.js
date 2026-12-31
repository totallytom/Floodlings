// The town hub: the ten homes and who lives in them, everyone else who's out
// and about, and the special friends.
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import Showcase from './Showcase';
import Icon from '../Icon';
import { Board } from './Fancy';
import { homeArt } from './HousePanel';
import { shopName } from './shopName';
import { VILLAGE } from '../../village/config';
import { skillsOf, speedOf } from '../../village/work';
import { houseLevel, jobOf, limits, nextHouse, specialFriends } from '../../village/logic';
import { slotOf, typeIn } from '../../village/homes';
import { ART } from '../../village/art';
import { ANIMALS } from '../../animals';
import { faceFor, petFace } from '../../faces';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const MOST = VILLAGE.residents.length;
const PAGES = ['town', 'friends'];
// Each home gets its own paint: [walls, trim].
const PAINTS = [
  ['#FFE1E1', '#E5636B'], ['#FFEBCB', '#F09A2E'], ['#FFF6BF', '#D9B100'], ['#E2F6D3', '#6FAE45'], ['#D7F3EE', '#2FA59A'],
  ['#DCEEFF', '#3F8FD6'], ['#E6E3FF', '#7A6BD1'], ['#F6E0FA', '#B45FC4'], ['#FFE0EF', '#D9588F'], ['#F1E4D6', '#A8744A'],
];

function Price({ styles, color, icon, cost, enabled, onPress, label, text }) {
  return (
    <TouchableOpacity
      style={[styles.button, { backgroundColor: color }, !enabled && styles.off]}
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !enabled }}
      accessibilityLabel={label}
    >
      <Text style={styles.label}>{text}</Text>
      <Image source={icon} style={styles.icon} />
      <Text style={styles.label}>{cost.toLocaleString()}</Text>
    </TouchableOpacity>
  );
}

export default function ResidentsPanel({ village, rescued = 0, onBuyHouse, onUpgradeHouse, onSwap, startSwap = null, first = null, onUnlockSpecial, onClose }) {
  const styles = useMemo(createStyles, []);
  const [swapping, setSwapping] = useState(startSwap);
  const { arrived, housed } = village.residents;
  const friends = specialFriends(village);
  const count = Math.max(rescued, arrived);
  const allowed = limits(village).residents;
  const nextCity = VILLAGE.cityLevels.findIndex(c => c.residents > allowed) + 1; // 0 when all are open
  const cityFor = (i) => VILLAGE.cityLevels.findIndex(c => c.residents > i) + 1;
  const homes = VILLAGE.residents.map((home, i) => ({ ...home, i }))
    // The home that was tapped comes first.
    .sort((a, b) => (b.id === first) - (a.id === first));
  const lodged = new Set(VILLAGE.residents.slice(0, arrived).map(r => typeIn(village, r.id)));
  const others = ANIMALS.slice(0, count).map((animal, type) => ({ animal, type })).filter(v => !lodged.has(v.type));

  if (swapping) {
    const current = typeIn(village, swapping);
    return (
      <Sheet awning>
        <Board>{t('village.hub.choose')}</Board>
        <Text style={styles.body}>{t('village.hub.keeps')}</Text>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.grid}>
          {ANIMALS.slice(0, count).map((animal, type) => {
            const at = slotOf(village, type);
            const name = t('animal.name', { type });
            const note = housed.includes(at) ? t('village.hub.livesIn', { n: Number(at.split('_')[1]) }) : '';
            const [wall, trim] = PAINTS[type % PAINTS.length];
            return (
              <TouchableOpacity
                key={animal.id}
                style={[styles.pick, { backgroundColor: wall, borderColor: trim }, type === current && styles.picked]}
                onPress={() => { onSwap(swapping, type); setSwapping(null); }}
                accessibilityRole="button"
                accessibilityState={{ selected: type === current }}
                accessibilityLabel={`${name}. ${note}`}
              >
                <Image source={animal.icon} style={styles.face} resizeMode="contain" />
                <Text style={styles.label} numberOfLines={1}>{name}</Text>
                {!!note && <Text style={styles.small}>{note}</Text>}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        <TouchableOpacity style={styles.plain} onPress={() => setSwapping(null)} accessibilityRole="button">
          <Text style={styles.label}>{t('village.hub.back')}</Text>
        </TouchableOpacity>
      </Sheet>
    );
  }

  return (
    <Sheet awning>
      <Board size={24}>{t('village.residents')}</Board>
      {/* The town first; swipe for the special friends. */}
      <Showcase keys={PAGES} renderPage={page => (page === 'town' ? (
        <View style={styles.list}>
        <View style={styles.banner}>
          <Text style={styles.big}>{t('village.hub.homes', { n: housed.length, max: MOST })}</Text>
          {/* Ten roofs: lived in, open, or still to unlock. */}
          <View style={styles.roofs} accessible={false}>
            {VILLAGE.residents.map((home, i) => (
              <View key={home.id} style={[styles.roof, { backgroundColor: housed.includes(home.id) ? PAINTS[i][1] : i < allowed ? '#FFFFFF' : '#B9AFA6' }]} />
            ))}
          </View>
          <Text style={styles.small}>{t('village.hub.most', { max: MOST })}</Text>
          {nextCity > 0 && <Text style={styles.small}>{t('village.hub.cityHall', { level: nextCity, n: VILLAGE.cityLevels[nextCity - 1].residents })}</Text>}
          {(village.planks > 0 || housed.length > 0) && <Text style={styles.body}><Icon name="plank" /> {t('village.voyage.planks', { n: village.planks ?? 0 })}</Text>}
        </View>

        <View style={styles.grid}>
          {homes.map(({ id, i, house }) => {
            const [wall, trim] = PAINTS[i];
            if (i >= arrived) {
              return (
                <View key={id} style={[styles.card, styles.shut]}>
                  <Text style={styles.small}>{t('village.hub.home', { n: i + 1 })}</Text>
                  <Icon name="lock" size={34} />
                  <Text style={styles.small}>{i >= allowed ? t('village.hub.needCity', { level: cityFor(i) }) : t('village.hub.rescue')}</Text>
                </View>
              );
            }
            const type = typeIn(village, id);
            const name = t('animal.name', { type });
            const home = housed.includes(id);
            const job = home ? jobOf(village, id) : null;
            const up = nextHouse(village, id);
            const level = home ? houseLevel(village, id) : 1;
            const speed = speedOf(village, id);
            return (
              <View key={id} style={[styles.card, { backgroundColor: wall, borderColor: trim }]}>
                <Text style={styles.small}>{t('village.hub.home', { n: i + 1 })}{level > 1 ? ` ${'★'.repeat(level)}` : ''}</Text>
                <View style={styles.pictures}>
                  <Image source={homeArt(id, level)} style={[styles.house, !home && styles.faded]} resizeMode="contain" />
                  <Image source={faceFor(type, !home ? 'crying' : job ? 'happy' : 'sleepy')} style={styles.lodger} resizeMode="contain" />
                </View>
                <Text style={styles.name} numberOfLines={1}>{name}</Text>
                <Text style={styles.small}>{job ? t('village.atShop', { name: shopName(job) }) : home ? t('village.lookingForWork') : t('village.needsHouse')}</Text>
                {speed > 0 && <Text style={styles.small}>{t('village.work.faster', { n: Math.round(speed * 100) })}</Text>}
                {home && skillsOf(village, id).map((skill, n) => (
                  <Text key={n} style={styles.small}><Icon name={skill} size={16} /> {t(`village.skill.${skill}`, { n: Math.round(VILLAGE.work.cheer * 100) })}</Text>
                ))}
                <View style={styles.actions}>
                  {!home && (
                    <Price styles={styles} color="#FFD36B" icon={ART.icon_coin} cost={house} enabled={village.coins >= house} onPress={() => onBuyHouse(id)}
                      text={t('village.buyHouse')} label={t('village.buyHouseA11y', { name, n: house })} />
                  )}
                  {up && (
                    <Price styles={styles} color="#FFD36B" icon={ART.icon_coin} cost={up.coins} enabled={up.affordable} onPress={() => onUpgradeHouse(id)}
                      text={<><Icon name="plank" /> {up.planks}</>} label={t('village.house.upgradeA11y', { name, level: up.level, planks: up.planks, coins: up.coins })} />
                  )}
                  <TouchableOpacity style={[styles.button, { backgroundColor: '#FFFFFF' }]} onPress={() => setSwapping(id)}
                    accessibilityRole="button" accessibilityLabel={t('village.hub.changeA11y', { name })}>
                    <Text style={styles.small}>{t('village.hub.change')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>

        {others.length > 0 && (
          <>
            <Board size={18}>{t('village.hub.others')}</Board>
            <View style={styles.grid}>
              {others.map(({ animal, type }) => (
                <View key={animal.id} style={[styles.guest, { backgroundColor: PAINTS[type % PAINTS.length][0], borderColor: PAINTS[type % PAINTS.length][1] }]}>
                  <Image source={animal.icon} style={styles.face} resizeMode="contain" />
                  <Text style={styles.small} numberOfLines={1}>{t('animal.name', { type })}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        </View>
      ) : (
        <View style={styles.list}>
        <Board size={18}>{t('village.special.title')}</Board>
        {friends.map(friend => (
          <View key={friend.id} style={styles.special}>
            <Image source={friend.owned ? petFace(friend.id, 'happy', ART[friend.id]) : ART[friend.id]} style={[styles.face, !friend.owned && styles.shadow]} />
            <View style={styles.rowText}>
              <Text style={styles.name}>{friend.name}</Text>
              <Text style={styles.note}>
                {friend.owned ? t('village.special.here') : t(`village.special.goal.${friend.kind}`, { n: friend.target.toLocaleString() })}
              </Text>
              {!friend.owned && (
                <>
                  <View style={styles.track}><View style={[styles.fill, { width: `${(friend.have / friend.target) * 100}%` }]} /></View>
                  <Text style={styles.note}>{friend.have.toLocaleString()} / {friend.target.toLocaleString()}</Text>
                </>
              )}
            </View>
            {friend.met && (
              <TouchableOpacity style={[styles.button, { backgroundColor: '#FFD36B' }]} onPress={() => onUnlockSpecial(friend.id)} accessibilityRole="button"
                accessibilityLabel={t('village.special.a11y', { name: friend.name })}>
                <Text style={styles.label}>{t('village.special.unlock')}</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        </View>
      ))} />
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.label}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const text = (size) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color: ink });
  const centred = (size) => ({ ...text(size), textAlign: 'center' });
  return StyleSheet.create({
    body: centred(14),
    big: centred(22),
    name: text(17),
    note: text(13),
    small: centred(12),
    label: centred(15),
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 10 },
    banner: { alignItems: 'center', gap: 4, padding: 10, borderRadius: 18, borderWidth: 3, borderColor: '#3F8FD6', backgroundColor: '#BFE6F5' },
    roofs: { flexDirection: 'row', gap: 4 },
    roof: { width: 18, height: 18, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, borderWidth: 2, borderColor: ink },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
    card: { width: '48%', alignItems: 'center', gap: 3, padding: 8, borderRadius: 18, borderWidth: 3 },
    shut: { justifyContent: 'center', minHeight: 130, borderColor: '#B9AFA6', borderStyle: 'dashed', backgroundColor: '#F2EDE8' },
    pictures: { alignSelf: 'stretch', height: 84 },
    house: { width: '100%', height: '100%' },
    lodger: { position: 'absolute', right: -2, bottom: -4, width: 44, height: 44 },
    faded: { opacity: 0.35 },
    actions: { alignSelf: 'stretch', gap: 5, marginTop: 4 },
    button: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44, paddingHorizontal: 6, borderRadius: 14, borderWidth: 2, borderColor: '#6B3E26' },
    off: { opacity: 0.45 },
    icon: { width: 18, height: 18 },
    guest: { width: '31%', alignItems: 'center', padding: 6, borderRadius: 16, borderWidth: 2 },
    pick: { width: '31%', alignItems: 'center', padding: 6, borderRadius: 16, borderWidth: 3 },
    picked: { borderColor: ink, borderWidth: 4 },
    face: { width: 48, height: 48 },
    special: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: '#E0A100', backgroundColor: '#FFF3CF' },
    shadow: { tintColor: ink },
    rowText: { flex: 1 },
    track: { height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: '#F1DDB0', marginVertical: 2 },
    fill: { height: '100%', backgroundColor: '#E0A100' },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
