import React, { useMemo } from 'react';
import { ScrollView, View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import Sheet from './Sheet';
import { VILLAGE } from '../../village/config';
import { cityLevel, jobOf, limits, nextResident } from '../../village/logic';
import { ART, residentArt } from '../../village/art';
import { residentName } from './names';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

function Price({ styles, icon, cost, enabled, onPress, label, text }) {
  return (
    <TouchableOpacity
      style={[styles.button, !enabled && styles.off]}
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

// Who has come home, what they still need, and who could be next.
export default function ResidentsPanel({ village, rescued = Infinity, onInvite, onBuyHouse, onClose }) {
  const styles = useMemo(createStyles, []);
  const { arrived, housed } = village.residents;
  const next = nextResident(village);

  return (
    <Sheet>
      <Text style={styles.title} accessibilityRole="header">{t('village.residents')}</Text>
      <Text style={styles.body}>{t('village.residentCount', { n: arrived, max: limits(village).residents })}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
        {VILLAGE.residents.slice(0, arrived).map(({ id, house }) => {
          const name = residentName(id);
          const home = housed.includes(id);
          const job = jobOf(village, id);
          return (
            <View key={id} style={styles.row}>
              <Image source={ART[residentArt(id)]} style={styles.art} />
              <View style={styles.rowText}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.note}>
                  {!home ? t('village.needsHouse') : job ? t('village.atShop', { name: t(`village.shop.${job}`) }) : t('village.lookingForWork')}
                </Text>
              </View>
              {!home && (
                <Price styles={styles} icon={ART.icon_coin} cost={house} enabled={village.coins >= house} onPress={() => onBuyHouse(id)}
                  text={t('village.buyHouse')} label={t('village.buyHouseA11y', { name, n: house })} />
              )}
            </View>
          );
        })}
      </ScrollView>
      {next && arrived >= rescued ? (
        <Text style={styles.body}>🔒 {t('village.residentFirst')}</Text>
      ) : next ? (
        <Price styles={styles} icon={ART.icon_leaf} cost={next.leaves} enabled={village.leaves >= next.leaves} onPress={onInvite}
          text={t('village.invite')} label={t('village.inviteA11y', { n: next.leaves })} />
      ) : (
        <Text style={styles.body}>{t(cityLevel(village) < VILLAGE.cityLevels.length ? 'village.moreHomes' : 'village.allHome')}</Text>
      )}
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.label}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const text = (size) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color: ink });
  return StyleSheet.create({
    title: { ...text(22), textAlign: 'center' },
    body: { ...text(14), textAlign: 'center' },
    scroll: { flexGrow: 0, flexShrink: 1 },
    list: { gap: 8 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    art: { width: 48, height: 48 },
    rowText: { flex: 1 },
    name: text(17),
    note: text(13),
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 44, paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    icon: { width: 18, height: 18 },
    label: text(15),
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
