// A dock's boat: pick a voyage, wait, and collect the planks.
import Icon from '../Icon';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '../Tap';
import { VILLAGE } from '../../village/config';
import { voyageLeft, voyageMs, voyagePlanks } from '../../village/voyages';
import { duration } from './BakingPanel';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

export default function Voyage({ village, dockId, canSkip, onSend, onCollect, onSkip }) {
  const trip = village.voyages?.[dockId];
  const left = trip ? voyageLeft(trip, Date.now()) : 0;
  const level = village.shops[dockId].level;
  return (
    <View style={styles.box}>
      <Text style={styles.text}><Icon name="plank" size={22} /> {t('village.voyage.planks', { n: village.planks ?? 0 })}</Text>
      {!trip && (
        <View style={styles.row}>
          {VILLAGE.voyages.map((offer) => {
            const { id, fromLevel } = offer;
            const locked = level < fromLevel;
            const name = t(`village.voyage.${id}`);
            const time = duration(voyageMs(village, dockId, offer));
            const planks = voyagePlanks(village, dockId, offer);
            return (
              <TouchableOpacity
                key={id}
                style={[styles.trip, locked && styles.off]}
                onPress={() => onSend(id)}
                disabled={locked}
                accessibilityRole="button"
                accessibilityState={{ disabled: locked }}
                accessibilityLabel={locked ? `${name}. ${t('common.levelN', { n: fromLevel })}` : t('village.voyage.sendA11y', { name, time, n: planks })}
              >
                <Icon name="boat" size={34} />
                <Text style={styles.note}>{name}</Text>
                <Text style={styles.text}><Icon name="plank" size={22} /> {planks}</Text>
                <Text style={styles.note}>{locked ? <><Icon name="lock" size={13} /> {t('common.levelN', { n: fromLevel })}</> : time}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
      {left > 0 && <Text style={styles.note}><Icon name="hourglass" size={15} /> {t('village.voyage.away', { time: duration(left) })}</Text>}
      {left > 0 && canSkip && (
        <TouchableOpacity style={styles.button} onPress={onSkip} accessibilityRole="button">
          <Text style={styles.note}><Icon name="ad" /> {t('village.bake.skip')}</Text>
        </TouchableOpacity>
      )}
      {trip && left === 0 && (
        <TouchableOpacity style={styles.button} onPress={onCollect} accessibilityRole="button">
          <Text style={styles.text}>{t('village.voyage.collect', { n: trip.planks })}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const text = (size, color = '#3C2D28') => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color, textAlign: 'center' });
const styles = StyleSheet.create({
  box: { gap: 6, padding: 10, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#F7E6CC' },
  text: text(17),
  note: text(13, '#6B564C'),
  row: { flexDirection: 'row', gap: 6 },
  trip: { flex: 1, minHeight: 72, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 2, paddingVertical: 4, borderRadius: 14, backgroundColor: '#FFD36B' },
  off: { opacity: 0.45 },
  button: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 16, backgroundColor: '#FFD36B' },
});
