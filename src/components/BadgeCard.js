// The latest puzzle badge and the next one to earn. Puzzle-only players also
// see the final badge, for bringing every friend home.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { badgeProgress } from '../badges';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

function Medal({ label, earned }) {
  return (
    <View style={[styles.medal, !earned && styles.locked]}>
      <Text style={styles.number} allowFontScaling={false}>{label}</Text>
    </View>
  );
}

export default function BadgeCard({ cleared, friends }) {
  const { have, latest, next } = badgeProgress(cleared);
  const all = friends && friends.have >= friends.total;
  return (
    <View style={styles.card}>
      <View style={styles.row} accessible>
        {have > 0 && <Medal label={latest} earned />}
        <Medal label={next} />
        <View style={styles.words}>
          {have > 0 && <Text style={styles.title} maxFontSizeMultiplier={1.2}>{t('badge.earned', { n: have })}</Text>}
          <Text style={styles.line} maxFontSizeMultiplier={1.2}>{t('badge.next', { n: next })}</Text>
        </View>
      </View>
      {friends && (
        <View style={styles.row} accessible>
          <Medal label="♥" earned={all} />
          <View style={styles.words}>
            <Text style={styles.line} maxFontSizeMultiplier={1.2}>
              {all ? t('badge.finalDone') : t('badge.final', { have: friends.have, total: friends.total })}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const ink = '#3C2D28';
const text = (size) => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color: ink });
const styles = StyleSheet.create({
  card: { alignSelf: 'stretch', gap: 8, padding: 10, borderRadius: 16, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#FFF4DC' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  medal: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: '#A86A12', backgroundColor: '#FFD36B', alignItems: 'center', justifyContent: 'center' },
  locked: { borderColor: '#A89C90', backgroundColor: '#E8DFD2', opacity: 0.8 },
  number: text(16),
  words: { flex: 1 },
  title: text(16),
  line: text(14),
});
