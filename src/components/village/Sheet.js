import React from 'react';
import { View, StyleSheet } from 'react-native';

// A card over the village screen. A plain view rather than a Modal, so it can't
// collide with the app's other modals.
export default function Sheet({ children }) {
  return (
    <View style={styles.backdrop} accessibilityViewIsModal>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(40, 28, 22, 0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, maxHeight: '100%', backgroundColor: '#FFF8EC', borderRadius: 24, padding: 20, gap: 10, alignItems: 'stretch' },
});
