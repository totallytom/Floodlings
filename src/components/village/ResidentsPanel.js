// The town hub, a full screen in three parts: the homes and who lives in them,
// the villagers waiting for a home, and the special friends.
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, Image, StyleSheet } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import { Chunky, LIFT, STROKE, Trim } from './Tactile';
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
const TABS = ['town', 'waiting', 'friends'];
// Each home gets its own paint: [walls, trim].
const PAINTS = [
  ['#FFE1E1', '#E5636B'], ['#FFEBCB', '#F09A2E'], ['#FFF6BF', '#D9B100'], ['#E2F6D3', '#6FAE45'], ['#D7F3EE', '#2FA59A'],
  ['#DCEEFF', '#3F8FD6'], ['#E6E3FF', '#7A6BD1'], ['#F6E0FA', '#B45FC4'], ['#FFE0EF', '#D9588F'], ['#F1E4D6', '#A8744A'],
];

// The main button on a home: what it does, then what it costs.
function Price({ styles, costs, enabled, onPress, label, text }) {
  return (
    <Chunky
      style={[styles.button, styles.primary, !enabled && styles.primaryOff]}
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !enabled }}
      accessibilityLabel={label}
    >
      <Text style={[styles.cta, !enabled && styles.ctaOff]}>{text}</Text>
      {costs.map(([icon, cost], n) => (
        <View key={n} style={styles.cost}>
          <Image source={icon} style={styles.icon} />
          <Text style={styles.costText}>{cost.toLocaleString()}</Text>
        </View>
      ))}
    </Chunky>
  );
}

export default function ResidentsPanel({ village, rescued = 0, onBuyHouse, onUpgradeHouse, onSwap, startSwap = null, first = null, onUnlockSpecial, onClose }) {
  const styles = useMemo(createStyles, []);
  const [swapping, setSwapping] = useState(startSwap);
  const { arrived, housed } = village.residents;
  // Tapping someone without a house opens where they're waiting.
  const [tab, setTab] = useState(first && !housed.includes(first) ? 'waiting' : 'town');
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
  const settled = homes.filter(h => housed.includes(h.id));
  const unhoused = homes.filter(h => h.i < arrived && !housed.includes(h.id));
  const waiting = unhoused.length + others.length;

  if (swapping) {
    const current = typeIn(village, swapping);
    return (
      <Sheet full cardStyle={styles.room}>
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
        <Chunky style={styles.close} onPress={() => setSwapping(null)} accessibilityRole="button">
          <Text style={styles.label}>{t('village.hub.back')}</Text>
        </Chunky>
      </Sheet>
    );
  }

  // One villager with a home slot: shown off in their house, or waiting for one.
  const card = ({ id, i, house }) => {
    const [wall, trim] = PAINTS[i];
    const type = typeIn(village, id);
    const name = t('animal.name', { type });
    const home = housed.includes(id);
    const job = home ? jobOf(village, id) : null;
    const up = nextHouse(village, id);
    const level = home ? houseLevel(village, id) : 1;
    const speed = speedOf(village, id);
    // What's still missing for the upgrade, so a greyed button explains itself.
    const short = up && !up.affordable ? [
      (village.planks ?? 0) < up.planks && t('village.house.planks', { have: village.planks ?? 0, need: up.planks }),
      village.coins < up.coins && t('village.house.coins', { have: village.coins.toLocaleString(), need: up.coins.toLocaleString() }),
    ].filter(Boolean).join(' · ') : '';
    return (
      <View key={id} style={[styles.card, { backgroundColor: wall }]}>
        <Trim corners />
        <View style={[styles.ribbon, { backgroundColor: trim }]}>
          <Text style={styles.heading}>{t('village.hub.home', { n: i + 1 })}{level > 1 ? ` ${'★'.repeat(level)}` : ''}</Text>
        </View>
        <View style={styles.pictures}>
          {home && (
            <View style={styles.plot}>
              <View style={styles.glow} />
              <View style={[styles.ground, styles.groundWide]} />
              <Image source={homeArt(id, level)} style={styles.house} resizeMode="contain" />
            </View>
          )}
          <View style={styles.stand}>
            <View style={styles.ground} />
            <Image source={faceFor(type, !home ? 'crying' : job ? 'happy' : 'sleepy')} style={styles.lodger} resizeMode="contain" />
          </View>
        </View>
        <View style={styles.info}>
          <Text style={styles.name}>{name} · {job ? t('village.atShop', { name: shopName(job) }) : home ? t('village.lookingForWork') : t('village.needsHouse')}</Text>
          {speed > 0 && (
            <View style={styles.buff}>
              <Icon name="fast" size={15} />
              <Text style={styles.buffText}>{t('village.work.faster', { n: Math.round(speed * 100) })}</Text>
            </View>
          )}
        </View>
        {home && skillsOf(village, id).map((skill, n) => (
          <Text key={n} style={styles.small}><Icon name={skill} size={16} /> {t(`village.skill.${skill}`, { n: Math.round(VILLAGE.work.cheer * 100) })}</Text>
        ))}
        <View style={styles.actions}>
          {!home && (
            <Price styles={styles} costs={[[ART.icon_coin, house]]} enabled={village.coins >= house} onPress={() => onBuyHouse(id)}
              text={t('village.buyHouse')} label={t('village.buyHouseA11y', { name, n: house })} />
          )}
          {up && (
            <Price styles={styles} costs={[[ART.icon_plank, up.planks], [ART.icon_coin, up.coins]]} enabled={up.affordable} onPress={() => onUpgradeHouse(id)}
              text={t('village.upgradeCost')} label={t('village.house.upgradeA11y', { name, level: up.level, planks: up.planks, coins: up.coins })} />
          )}
          {!!short && <Text style={styles.small}>{short}</Text>}
          <Chunky style={[styles.button, styles.secondary]} onPress={() => setSwapping(id)}
            accessibilityRole="button" accessibilityLabel={t('village.hub.changeA11y', { name })}>
            <Text style={styles.label}>{t('village.hub.change')}</Text>
          </Chunky>
        </View>
      </View>
    );
  };

  // The next home that's open but not built, and the next one still locked.
  const toBuy = unhoused[0];
  const toFill = !toBuy && arrived < Math.min(allowed, MOST) ? arrived : null;
  const locked = allowed < MOST ? Math.max(allowed, arrived) : null;
  const slot = (i, note, icon, onPress) => (
    <TouchableOpacity key={`slot${i}`} style={styles.slot} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : 'text'}>
      <Icon name={icon} size={30} />
      <View style={styles.rowText}>
        <Text style={styles.name}>{t('village.hub.home', { n: i + 1 })}</Text>
        <Text style={styles.note}>{note}</Text>
      </View>
      {!!onPress && <Text style={styles.name}>›</Text>}
    </TouchableOpacity>
  );

  const town = (
    <>
      <View style={styles.banner}>
        <Trim corners />
        <View style={styles.bannerTop}>
          <Text style={styles.big}>{t('village.hub.homes', { n: housed.length, max: MOST })}</Text>
          {(village.planks > 0 || housed.length > 0) && <Text style={styles.pill}><Icon name="plank" /> {t('village.voyage.planks', { n: village.planks ?? 0 })}</Text>}
        </View>
        {/* Ten roofs: lived in, open, or still to unlock. */}
        <View style={styles.roofs} accessible={false}>
          {VILLAGE.residents.map((home, i) => (
            <View key={home.id} style={[styles.roof, { backgroundColor: housed.includes(home.id) ? PAINTS[i][1] : i < allowed ? '#FFFFFF' : '#B9AFA6' }]} />
          ))}
        </View>
        <Text style={styles.small}>{t('village.hub.most', { max: MOST })}{nextCity > 0 ? ` ${t('village.hub.cityHall', { level: nextCity, n: VILLAGE.cityLevels[nextCity - 1].residents })}` : ''}</Text>
      </View>
      {!settled.length && <Text style={styles.body}>{t('village.hub.noHomes')}</Text>}
      {settled.map(card)}
      {toBuy && slot(toBuy.i, `${t('animal.name', { type: typeIn(village, toBuy.id) })} · ${t('village.needsHouse')}`, 'residents', () => setTab('waiting'))}
      {toFill != null && slot(toFill, t('village.hub.rescue'), 'residents')}
      {locked != null && locked < MOST && slot(locked, t('village.hub.needCity', { level: cityFor(locked) }), 'lock')}
    </>
  );

  // Put away until there's a house for them.
  const shed = (
    <View style={styles.shed}>
      <Text style={styles.shedNote}>{t(waiting ? 'village.hub.waitingNote' : 'village.hub.allHomed', { max: MOST })}</Text>
      {unhoused.map(card)}
      {others.length > 0 && (
        <View style={styles.grid}>
          {others.map(({ animal, type }) => (
            <View key={animal.id} style={styles.guest}>
              <Image source={faceFor(type, 'crying')} style={styles.face} resizeMode="contain" />
              <Text style={styles.small} numberOfLines={1}>{t('animal.name', { type })}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );

  const special = (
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
  );

  return (
    <Sheet full cardStyle={styles.room}>
      <Board size={24}>{t('village.residents')}</Board>
      <View style={styles.tabs}>
        {TABS.map(key => (
          <Chunky key={key} style={[styles.tab, tab === key && styles.tabOn]} onPress={() => setTab(key)}
            accessibilityRole="tab" accessibilityState={{ selected: tab === key }}>
            <Text style={styles.label}>{t(`village.hub.tab.${key}`, { n: waiting })}</Text>
          </Chunky>
        ))}
      </View>
      {/* Keyed, so each part starts at its own top. */}
      <ScrollView key={tab} style={styles.scroll} contentContainerStyle={styles.list}>
        {tab === 'town' ? town : tab === 'waiting' ? shed : special}
      </ScrollView>
      <Chunky style={styles.close} onPress={onClose} accessibilityRole="button">
        <Text style={styles.label}>{t('modes.close')}</Text>
      </Chunky>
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
    room: { backgroundColor: '#FDF0D8' },
    scroll: { flex: 1 },
    tabs: { flexDirection: 'row', gap: 6 },
    tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderRadius: 14, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#FFFFFF' },
    tabOn: { backgroundColor: '#FFD36B' },
    shed: { gap: 10, padding: 10, borderRadius: 18, borderWidth: 4, borderColor: '#6B3E26', backgroundColor: '#C9A57B' },
    shedNote: { ...centred(14), padding: 8, borderRadius: 12, overflow: 'hidden', backgroundColor: '#FFF8EC' },
    list: { gap: 10 },
    banner: { gap: 6, padding: 12, borderRadius: 18, borderWidth: 2, borderColor: STROKE, backgroundColor: '#BFE6F5', ...LIFT },
    bannerTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
    pill: { ...text(14), paddingHorizontal: 10, paddingVertical: 3, borderRadius: 14, borderWidth: 2, borderColor: STROKE, overflow: 'hidden', backgroundColor: '#FFF8EC' },
    roofs: { flexDirection: 'row', gap: 4 },
    roof: { flex: 1, height: 16, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, borderWidth: 2, borderColor: ink },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
    card: { alignSelf: 'stretch', gap: 6, marginTop: 8, padding: 12, paddingTop: 18, borderRadius: 18, borderWidth: 2, borderColor: STROKE, ...LIFT },
    heading: text(14),
    pictures: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20, height: 96 },
    house: { width: 120, height: 96 },
    lodger: { width: 80, height: 80 },
    info: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, borderWidth: 2, borderColor: STROKE, backgroundColor: '#FFF8EC' },
    buff: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 2, borderRadius: 12, borderWidth: 2, borderColor: STROKE, backgroundColor: '#FFD36B' },
    buffText: text(13),
    ribbon: { position: 'absolute', top: -12, left: 16, paddingHorizontal: 14, paddingVertical: 2, borderRadius: 12, borderWidth: 2, borderBottomWidth: 4, borderColor: STROKE },
    plot: { width: 130, height: 96, alignItems: 'center', justifyContent: 'center' },
    glow: { position: 'absolute', width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(255, 253, 246, 0.55)' },
    stand: { width: 88, height: 96, alignItems: 'center', justifyContent: 'center' },
    ground: { position: 'absolute', bottom: 4, width: 56, height: 12, borderRadius: 6, backgroundColor: 'rgba(92, 58, 33, 0.16)' },
    groundWide: { width: 104, bottom: 2 },
    actions: { gap: 6 },
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 46, paddingHorizontal: 10, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26' },
    primary: { borderBottomWidth: 5, backgroundColor: '#C4402C' },
    primaryOff: { backgroundColor: '#E6D9C8', borderColor: '#A89684' },
    secondary: { minHeight: 46, backgroundColor: '#FFF8EC' },
    cta: { ...text(17), color: '#FFFFFF' },
    ctaOff: { color: '#6B564C' },
    cost: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 2, borderRadius: 12, backgroundColor: '#FFF8EC' },
    costText: text(15),
    icon: { width: 18, height: 18 },
    slot: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, padding: 12, borderRadius: 18, borderWidth: 2, borderColor: STROKE, borderStyle: 'dashed', backgroundColor: '#F6EEE4' },
    guest: { width: '31%', alignItems: 'center', padding: 6, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#E9DFD2' },
    pick: { width: '31%', alignItems: 'center', padding: 6, borderRadius: 16, borderWidth: 3 },
    picked: { borderColor: ink, borderWidth: 4 },
    face: { width: 48, height: 48 },
    special: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: '#E0A100', backgroundColor: '#FFF3CF' },
    shadow: { tintColor: ink },
    rowText: { flex: 1 },
    track: { height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: '#F1DDB0', marginVertical: 2 },
    fill: { height: '100%', backgroundColor: '#E0A100' },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    close: { alignSelf: 'center', minWidth: 180, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 2, borderBottomWidth: 4, borderColor: '#6B3E26', backgroundColor: '#FFF8EC' },
  });
}
