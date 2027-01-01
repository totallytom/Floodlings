import React, { useMemo } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { TouchableOpacity } from '../Tap';
import Sheet from './Sheet';
import Showcase from './Showcase';
import { Board, Scene } from './Fancy';
import { VILLAGE } from '../../village/config';
import { ownedDecor, storedDecor } from '../../village/grid';
import { MILESTONE_REWARDS } from '../../village/milestones';
import { REQUEST_REWARDS } from '../../village/requests';
import { limits } from '../../village/logic';
import { ART } from '../../village/art';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export const decorName = (kind) => t(`village.decor.${kind}`);

// A decoration's page: what it looks like, how many there are, and buying it or
// putting a stored one back. Nothing here is sold for real money; milestone
// rewards and items no longer sold can still be placed.
export default function DecorPanel({ village, onBuy, onPlace, onClose }) {
  const styles = useMemo(createStyles, []);
  const max = limits(village).decorMax;
  const costs = new Map(VILLAGE.decorations.list.map(d => [d.id, d.cost]));
  const owned = [...MILESTONE_REWARDS, ...REQUEST_REWARDS, ...VILLAGE.decorations.retired].filter(id => ownedDecor(village, id).length > 0);
  const kinds = [...new Set([...costs.keys(), ...owned])];

  const page = (id) => {
    const name = decorName(id);
    const cost = costs.get(id); // undefined for an item of a pack
    const have = ownedDecor(village, id).length;
    const stored = storedDecor(village, id).length;
    const full = have >= max;
    const enabled = !full && cost != null && village.coins >= cost;
    return (
      <View style={styles.card}>
        <Scene source={ART[id]} height={170} />
        <Board>{name}</Board>
        <Text style={styles.about}>{t(`village.decor.about.${id}`)}</Text>
        <Text style={styles.note}>{t('village.decor.owned', { n: have, max })}</Text>
        {stored > 0 && (
          <TouchableOpacity style={styles.button} onPress={() => onPlace(id)} accessibilityRole="button" accessibilityLabel={t('village.placeA11y', { name, n: stored })}>
            <Text style={styles.label}>{t('village.place', { n: stored })}</Text>
          </TouchableOpacity>
        )}
        {cost != null && (full ? (
          <Text style={styles.label}>{t('village.decorMax')}</Text>
        ) : (
          <TouchableOpacity
            style={[styles.button, !enabled && styles.off]}
            onPress={() => onBuy(id)}
            disabled={!enabled}
            accessibilityRole="button"
            accessibilityState={{ disabled: !enabled }}
            accessibilityLabel={t('village.buyA11y', { name, n: cost })}
          >
            <Image source={ART.icon_coin} style={styles.coin} />
            <Text style={styles.label}>{cost.toLocaleString()}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  return (
    <Sheet awning>
      <Board size={24}>{t('village.store.decorations')}</Board>
      <Showcase keys={kinds} renderPage={page} />
      <TouchableOpacity style={styles.plain} onPress={onClose} accessibilityRole="button">
        <Text style={styles.label}>{t('modes.close')}</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function createStyles() {
  const ink = '#3C2D28';
  const text = (size) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color: ink, textAlign: 'center' });
  return StyleSheet.create({
    card: { gap: 8, padding: 10, borderRadius: 18, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#F7E6CC' },
    about: text(15),
    note: text(13),
    button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 48, borderRadius: 14, borderWidth: 2, borderColor: '#6B3E26', borderBottomWidth: 5, backgroundColor: '#FFD36B' },
    off: { opacity: 0.45 },
    coin: { width: 20, height: 20 },
    label: text(18),
    plain: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  });
}
