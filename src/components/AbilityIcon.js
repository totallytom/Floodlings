// A power's painted icon. One without art yet shows its emoji. Kept out of
// abilities.js, which also runs under Node.
import React from 'react';
import { Image, Text } from 'react-native';
import { glyphFor } from '../abilities';

const ART = {
  float: require('../../assets/img/powers/power_float.png'),
  claws: require('../../assets/img/powers/power_claws.png'),
  blast: require('../../assets/img/powers/power_blast.png'),
  column: require('../../assets/img/powers/power_column.png'),
  fan: require('../../assets/img/powers/power_fan.png'),
  plus: require('../../assets/img/powers/power_plus.png'),
  mimic: require('../../assets/img/powers/power_mimic.png'),
  row: require('../../assets/img/powers/power_row.png'),
  freeze: require('../../assets/img/powers/power_freeze.png'),
  feast: require('../../assets/img/powers/power_feast.png'),
  tall: require('../../assets/img/powers/power_tall.png'),
  shield: require('../../assets/img/powers/power_shield.png'),
  double: require('../../assets/img/powers/power_double.png'),
  stomp: require('../../assets/img/powers/power_stomp.png'),
  drain: require('../../assets/img/powers/power_drain.png'),
  wave: require('../../assets/img/powers/power_wave.png'),
  corners: require('../../assets/img/powers/power_corners.png'),
  stash: require('../../assets/img/powers/power_stash.png'),
  slow: require('../../assets/img/powers/power_slow.png'),
  checker: require('../../assets/img/powers/power_checker.png'),
  dig: require('../../assets/img/powers/power_dig.png'),
  iceberg: require('../../assets/img/powers/power_iceberg.png'),
};

export default function AbilityIcon({ kind, size, style }) {
  if (!ART[kind]) return <Text allowFontScaling={false} style={[{ fontSize: size * 0.82 }, style]}>{glyphFor(kind)}</Text>;
  return <Image source={ART[kind]} style={[{ width: size, height: size }, style]} resizeMode="contain" accessible={false} />;
}
