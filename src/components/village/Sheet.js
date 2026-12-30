import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Awning } from '../Cozy';

// A card over the village screen. A plain view rather than a Modal, so it can't
// collide with the app's other modals.
// `awning` hangs a striped shop awning across the top.
export default function Sheet({ children, cardStyle, awning = false }) {
  // Padded by the safe area, so the card stays clear of the notch and home bar.
  const insets = useSafeAreaInsets();
  const safe = { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12, paddingLeft: insets.left + 24, paddingRight: insets.right + 24 };
  return (
    <View style={[styles.backdrop, safe]} accessibilityViewIsModal>
      <View style={[styles.card, awning && styles.shopfront, cardStyle]}>
        {awning && <View style={styles.awning}><Awning inset={20} /></View>}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(40, 28, 22, 0.55)', alignItems: 'center', justifyContent: 'center' },
  shopfront: { borderWidth: 4, borderColor: '#6B3E26', overflow: 'hidden' },
  awning: { marginTop: -20 },
  card: { width: '100%', maxWidth: 360, maxHeight: '100%', backgroundColor: '#FFF8EC', borderRadius: 24, padding: 20, gap: 10, alignItems: 'stretch' },
});
