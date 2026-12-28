import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// A card over the village screen. A plain view rather than a Modal, so it can't
// collide with the app's other modals.
export default function Sheet({ children }) {
  // Padded by the safe area, so the card stays clear of the notch and home bar.
  const insets = useSafeAreaInsets();
  const safe = { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12, paddingLeft: insets.left + 24, paddingRight: insets.right + 24 };
  return (
    <View style={[styles.backdrop, safe]} accessibilityViewIsModal>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(40, 28, 22, 0.55)', alignItems: 'center', justifyContent: 'center' },
  card: { width: '100%', maxWidth: 360, maxHeight: '100%', backgroundColor: '#FFF8EC', borderRadius: 24, padding: 20, gap: 10, alignItems: 'stretch' },
});
