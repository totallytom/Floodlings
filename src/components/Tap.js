// TouchableOpacity that makes a sound when pressed. `sound` picks which one
// (see sound.js); null keeps it quiet.
import React, { forwardRef } from 'react';
import { TouchableOpacity as Touchable } from 'react-native';
import { play } from '../sound';

export const TouchableOpacity = forwardRef(function TouchableOpacity({ sound = 'tap', onPress, ...props }, ref) {
  const press = onPress && ((event) => {
    if (sound) play(sound);
    onPress(event);
  });
  return <Touchable ref={ref} {...props} onPress={press} />;
});
