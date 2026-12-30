// A painted icon (assets/village/icon_*.png) where an emoji used to be. It can
// sit inside a <Text> line. The words beside it say what it means, so screen
// readers skip it.
import React from 'react';
import { Image } from 'react-native';
import { ART } from '../village/art';

export default function Icon({ name, size = 18, style }) {
  return <Image source={ART[`icon_${name}`]} style={[{ width: size, height: size }, style]} resizeMode="contain" accessible={false} />;
}
