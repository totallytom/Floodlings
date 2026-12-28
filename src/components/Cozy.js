import React from 'react';
import { View, StyleSheet } from 'react-native';

// The village's look, shared by the pop-ups: cream paper, timber frames, the
// store's red awning.
export const COZY = {
  scrim: 'rgba(40, 28, 22, 0.6)',
  paper: '#FFF8EC',
  panel: '#F7E6CC',
  timber: '#6B3E26',
  ink: '#3C2D28',
  soft: '#6B564C',
  roof: '#C4402C',
  amber: '#F4A93C',
  teal: '#1F7F78',
  leaf: '#4F7A2E',
};

// The same look under the names the older pop-ups' styles use. It replaces the
// light and dark themes there.
export const COZY_THEME = {
  background: COZY.paper,
  card: COZY.paper,
  cardAlt: '#F1DCB6',
  border: COZY.timber,
  textPrimary: COZY.ink,
  textSecondary: COZY.soft,
  textOnCard: COZY.ink,
  overlayMedium: 'rgba(107, 62, 38, 0.18)',
};

const STRIPES = Array.from({ length: 11 }, (_, i) => (i % 2 ? '#FBF0DC' : '#D84A35'));

// A striped awning across the top of a card. `inset` is the card's side
// padding, so the awning reaches its edges.
export function Awning({ inset = 0 }) {
  return (
    <View style={[styles.awning, { marginHorizontal: -inset }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {STRIPES.map((color, i) => <View key={i} style={[styles.stripe, { backgroundColor: color }]} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  awning: { flexDirection: 'row', alignSelf: 'stretch', height: 24 },
  stripe: { flex: 1, height: 24, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, borderBottomWidth: 2, borderColor: COZY.timber },
});
