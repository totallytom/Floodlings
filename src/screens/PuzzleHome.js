// The home screen without the village: the same menu and Play button over a
// still picture.
import React from 'react';
import { ImageBackground, StyleSheet } from 'react-native';

export default function PuzzleHome({ children }) {
  return (
    <ImageBackground source={require('../../assets/village/village_bg_moonshroom.png')} style={styles.fill} resizeMode="cover">
      {children}
    </ImageBackground>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
