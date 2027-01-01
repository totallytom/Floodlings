import Icon from '../Icon';
import { DEV_TOOLS } from '../../shots';
import React, { useMemo } from 'react';
import { ScrollView, View, Text, Image, StyleSheet } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import { VILLAGE } from '../../village/config';
import { requestPay, ticketsToNext, weekRequests } from '../../village/requests';
import { accountLevel, activeGoals, nextMission, totalXp, xpFor } from '../../village/account';
import { ANIMALS } from '../../animals';
import Avatar, { avatarChoices, avatarSource } from './Avatar';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export function goalText(goal) {
  const name = goal.item ? t(`village.item.${goal.item}`) : goal.shop ? t(`village.shop.${goal.shop}`) : '';
  return t(`village.goal.${goal.kind}`, { n: goal.target, name, at: goal.at });
}

// What the upgrades ask for, lowest first.
const GATES = [['city', VILLAGE.cityLevels], ['library', VILLAGE.libraryLevels]]
  .flatMap(([what, levels]) => levels.slice(1).map((l, i) => ({ what, n: i + 2, at: l.account })))
  .sort((a, b) => a.at - b.at);

// The account level, the goals on offer and what levels open.
export default function AccountPanel({ village, rescued, onPickAvatar, onClaim, onClaimRequest, onPreviewRequests, onOpenMission, onPlayMission, onClose }) {
  const styles = useMemo(createStyles, []);
  const level = accountLevel(village);
  const top = level >= VILLAGE.account.maxLevel;
  const have = totalXp(village) - xpFor(level);
  const need = xpFor(level + 1) - xpFor(level);
  const goals = activeGoals(village);
  const requests = weekRequests(village);
  const pay = requestPay(village);
  const mission = nextMission(village, rescued);

  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t('village.account.title', { n: level })}</Text>
      <View style={styles.bar}>
        <View style={[styles.fill, { width: `${top ? 100 : Math.round((have / need) * 100)}%` }]} />
      </View>
      <Text style={styles.note}>{top ? t('village.account.max') : t('village.account.xp', { n: have, max: need })}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {avatarChoices(village, rescued).length > 0 && (
          <>
            <Text style={styles.heading} accessibilityRole="header">{t('village.avatar.title')}</Text>
            <ScrollView horizontal contentContainerStyle={styles.avatars} showsHorizontalScrollIndicator={false}>
              {avatarChoices(village, rescued).map(({ id, source, name: petName }, i) => {
                const chosen = source === avatarSource(village, rescued);
                const name = petName ?? t('animal.name', { type: i });
                return (
                  <TouchableOpacity key={id} style={[styles.pick, chosen && styles.picked]} onPress={() => onPickAvatar?.(id)}
                    accessibilityRole="button" accessibilityState={{ selected: chosen }} accessibilityLabel={t('village.avatar.pick', { name })}>
                    <Avatar source={source} size={52} />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        )}
        <Text style={styles.heading} accessibilityRole="header">{t('village.mission.title')}</Text>
        {!mission && <Text style={styles.note}>{t('village.mission.done')}</Text>}
        {mission && (
          <View style={styles.mission}>
            <Image source={ANIMALS[mission.animal].icon} style={[styles.animal, !mission.open && styles.shadow]} />
            <Text style={styles.name}>{t('village.mission.rescue', { n: mission.target })}</Text>
            {!!mission.blasts && <Text style={styles.sub}>💥 {t('mission.blasts')}: {mission.blasts}</Text>}
            {mission.noBucket && <Text style={styles.sub}>🚫 {t('mission.noBucket')}</Text>}
            {!!mission.rise && <Text style={styles.sub}><Icon name="fast" size={15} /> {t('mission.fast')}</Text>}
            {!mission.open && (
              <View style={styles.costs}>
                {mission.items.map(item => (
                  <View key={item.id} style={styles.cost} accessible accessibilityLabel={`${t(`village.item.${item.id}`)}: ${item.have}/${item.need}`}>
                    <Image source={ART[`item_${item.id}`]} style={styles.item} />
                    <Text style={styles.itemName} numberOfLines={2}>{t(`village.item.${item.id}`)}</Text>
                    <Text style={[styles.sub, item.have < item.need && styles.short]}>{Math.min(item.have, item.need)}/{item.need}</Text>
                  </View>
                ))}
              </View>
            )}
            {!mission.open && mission.items.some(item => item.have < item.need) && (
              <Text style={styles.how}><Icon name="baked" /> {t(village.shops.bakery.level > 0 ? 'village.mission.howBake' : 'village.mission.howBuild')}</Text>
            )}
            {mission.needBakers && <Text style={styles.sub}><Icon name="lock" size={16} /> {t('village.mission.needBakers')}</Text>}
            {!mission.open && mission.needShops.map(id => (
              <Text key={id} style={styles.sub}><Icon name="lock" size={16} /> {t('village.mission.needShop', { name: t(`village.shop.${id}`) })}</Text>
            ))}
            {mission.needLevel && !mission.open && <Text style={styles.sub}><Icon name="lock" size={16} /> {t('village.account.needs', { n: mission.level })}</Text>}
            <TouchableOpacity
              style={[styles.button, !mission.open && !mission.ready && styles.off]}
              onPress={() => (mission.open ? onPlayMission(mission.animal) : onOpenMission())}
              disabled={!mission.open && !mission.ready}
              accessibilityRole="button"
              accessibilityState={{ disabled: !mission.open && !mission.ready }}
              accessibilityLabel={t(mission.open ? 'village.mission.playA11y' : 'village.mission.startA11y')}
            >
              <Text style={styles.buttonText}>{t(mission.open ? 'village.mission.play' : 'village.mission.start')}</Text>
            </TouchableOpacity>
            <Text style={styles.note}>{t('village.mission.free')}</Text>
          </View>
        )}

        <Text style={styles.heading} accessibilityRole="header">{t('village.account.goals')}</Text>
        {!goals.length && <Text style={styles.note}>{t('village.account.noGoals')}</Text>}
        {goals.map(goal => (
          <View key={goal.id} style={styles.row}>
            <View style={styles.grow}>
              <Text style={styles.name}>{goalText(goal)}</Text>
              <Text style={styles.sub}>{goal.have}/{goal.target} · +{goal.xp} XP{goal.leaves ? ` · +${goal.leaves} 🍃` : ''}</Text>
            </View>
            {goal.met && (
              <TouchableOpacity style={styles.button} onPress={() => onClaim(goal.id)} accessibilityRole="button" accessibilityLabel={`${t('village.account.claimA11y', { n: goal.xp, goal: goalText(goal) })}${goal.leaves ? ` ${t('village.leavesEarned', { n: goal.leaves })}` : ''}`}>
                <Text style={styles.buttonText}>{t('village.account.claim')}</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        {requests.length > 0 && (
          <>
            <Text style={styles.heading} accessibilityRole="header">{t('village.requests.title')}</Text>
            <Text style={styles.sub}>{t('village.requests.tickets', { n: ticketsToNext(village) })}</Text>
            {requests.map(request => (
              <View key={request.id} style={styles.row}>
                <View style={styles.grow}>
                  <Text style={styles.name}>{t(`village.requests.${request.id}`, { n: request.target })}</Text>
                  <Text style={styles.sub}>
                    {request.claimed ? <Icon name="done" size={16} /> : `${request.have}/${request.target} · +${pay.leaves} 🍃 · +${pay.coins.toLocaleString()} 🪙`}
                  </Text>
                </View>
                {request.met && (
                  <TouchableOpacity style={styles.button} onPress={() => onClaimRequest(request.id)} accessibilityRole="button" accessibilityLabel={`${t('village.account.claim')}: ${t(`village.requests.${request.id}`, { n: request.target })}`}>
                    <Text style={styles.buttonText}>{t('village.account.claim')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </>
        )}
        {DEV_TOOLS && !requests.length && (
          <TouchableOpacity style={styles.button} onPress={onPreviewRequests} accessibilityRole="button">
            <Text style={styles.buttonText}>Preview town requests (debug)</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.heading} accessibilityRole="header">{t('village.account.unlocks')}</Text>
        {GATES.map(gate => (
          <Text key={gate.what + gate.n} style={styles.sub}>
            <Icon name={level >= gate.at ? 'done' : 'lock'} size={16} /> {t('village.account.a11y', { n: gate.at })}: {t(`village.account.${gate.what}Gate`, { n: gate.n })}
          </Text>
        ))}
        <Text style={styles.note}>{t('village.account.how')}</Text>
      </ScrollView>
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.name}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const timber = '#6B3E26';
  const name = { fontFamily: DISPLAY_FONT, fontSize: 16, lineHeight: lineHeightFor(16), color: ink };
  return StyleSheet.create({
    title: { ...name, fontSize: 22, lineHeight: lineHeightFor(22), textAlign: 'center' },
    heading: { ...name, color: timber, textAlign: 'center', marginTop: 4 },
    name,
    sub: { ...name, fontSize: 14, lineHeight: lineHeightFor(14), color: '#6B564C' },
    note: { ...name, fontSize: 13, lineHeight: lineHeightFor(13), color: '#6B564C', textAlign: 'center' },
    bar: { height: 16, borderRadius: 8, borderWidth: 2, borderColor: timber, overflow: 'hidden', backgroundColor: '#F7E6CC' },
    fill: { height: '100%', backgroundColor: '#FFC933' },
    scroll: { flexGrow: 0, flexShrink: 1 },
    content: { gap: 8 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#F7E6CC' },
    grow: { flex: 1 },
    button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 14, borderWidth: 2, borderColor: timber, borderBottomWidth: 5, backgroundColor: '#C4402C' },
    buttonText: { ...name, color: '#FFFFFF' },
    mission: { alignItems: 'center', gap: 6, padding: 10, borderRadius: 14, borderWidth: 2, borderColor: timber, backgroundColor: '#F7E6CC' },
    animal: { width: 80, height: 80 },
    avatars: { gap: 6 },
    pick: { padding: 3, borderRadius: 32, borderWidth: 3, borderColor: 'transparent' },
    picked: { borderColor: '#4F7A2E' },
    shadow: { tintColor: '#3C2D28' },
    costs: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
    cost: { alignItems: 'center', width: 84 },
    itemName: { ...name, fontSize: 12, lineHeight: lineHeightFor(12), textAlign: 'center' },
    how: { ...name, fontSize: 14, lineHeight: lineHeightFor(14), textAlign: 'center', alignSelf: 'stretch', padding: 8, borderRadius: 10, overflow: 'hidden', backgroundColor: '#FFE7A8' },
    item: { width: 36, height: 36 },
    short: { color: '#A3301E' },
    off: { opacity: 0.45 },
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
