// The top Endless Flood runs, with the one just played picked out. A run that
// didn't make the top few is listed under them with its own rank.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const SHOWN = 5;
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function RunList({ runs, currentId = null }) {
  if (!runs?.length) return null;
  const ranked = runs.map((run, i) => ({ ...run, rank: i + 1 }));
  const current = ranked.find(r => r.id === currentId);
  const rows = ranked.slice(0, SHOWN);
  if (current && current.rank > SHOWN) rows.push(current);
  return (
    <View style={styles.box}>
      <Text style={styles.title} accessibilityRole="header">{t('endless.records')}</Text>
      {rows.map(run => {
        // A best saved before runs were kept has no date or time.
        const date = run.id ? new Date(run.id).toLocaleDateString() : '—';
        const time = run.seconds ? clock(run.seconds) : '—';
        return (
          <View key={run.id} style={[styles.row, run.id === currentId && styles.current]} accessible>
            <Text style={[styles.text, styles.rank]}>{run.rank}</Text>
            <Text style={[styles.text, styles.score]}>{run.score.toLocaleString()}</Text>
            <Text style={[styles.note, styles.time]}>{time}</Text>
            <Text style={[styles.note, styles.date]}>{date}</Text>
          </View>
        );
      })}
    </View>
  );
}

const text = (size, color = '#3C2D28') => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color });
const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', minWidth: 250, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: '#6B3E26', backgroundColor: '#FFF8EC' },
  title: { ...text(15), textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6, borderRadius: 8 },
  current: { backgroundColor: '#FFE7A8' },
  text: text(15),
  note: text(12, '#6B564C'),
  rank: { width: 22 },
  score: { flex: 1 },
  time: { width: 42, textAlign: 'right' },
  date: { width: 74, textAlign: 'right' },
});
