import React from 'react';
import { View, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Awning } from '../Cozy';
import { Pattern } from './Tactile';

// A card over the village screen. A plain view rather than a Modal, so it can't
// collide with the app's other modals.
// `awning` hangs a striped shop awning across the top; `full` fills the screen
// instead of floating as a card.
export default function Sheet({ children, cardStyle, awning = false, full = false }) {
  // Padded by the safe area, so the card stays clear of the notch and home bar.
  const insets = useSafeAreaInsets();
  const safe = { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12, paddingLeft: insets.left + 24, paddingRight: insets.right + 24 };
  const edges = { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8, paddingLeft: insets.left + 14, paddingRight: insets.right + 14 };
  return (
    <View style={[styles.backdrop, full ? styles.screen : safe]} accessibilityViewIsModal>
      {/* The full screens are pale, so the clock and battery go dark. */}
      {full && <StatusBar style="dark" />}
      <View style={[styles.card, awning && styles.shopfront, full && [styles.page, edges], cardStyle]}>
        {full && <Pattern />}
        {awning && <View style={styles.awning}><Awning inset={20} /></View>}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(40, 28, 22, 0.55)', alignItems: 'center', justifyContent: 'center' },
  screen: { backgroundColor: '#FFF8EC' },
  page: { flex: 1, maxWidth: 600, borderRadius: 0 },
  shopfront: { borderWidth: 4, borderColor: '#6B3E26', overflow: 'hidden' },
  awning: { marginTop: -20 },
  card: { width: '100%', maxWidth: 360, maxHeight: '100%', backgroundColor: '#FFF8EC', borderRadius: 24, padding: 20, gap: 10, alignItems: 'stretch' },
});
