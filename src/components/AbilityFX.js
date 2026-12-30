// What a fired power looks like: the villager pops up with the power's name,
// and its own glyph plays over the tiles it hits.
import AbilityIcon from './AbilityIcon';
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { abilityFor } from '../abilities';
import { colorForType, iconForType } from '../animals';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

export const ABILITY_FX_MS = 1100;

// Spots for powers that hit no tiles (water and score powers), as shares of
// the board.
const SCATTER = [[0.15, 0.2], [0.5, 0.12], [0.85, 0.22], [0.25, 0.75], [0.75, 0.72], [0.5, 0.88], [0.1, 0.5], [0.9, 0.52]];

const entrance = {
  burst: (p) => [{ scale: p.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.2, 1.5, 1] }) }],
  drop: (p) => [{ translateY: p.interpolate({ inputRange: [0, 0.6, 1], outputRange: [-70, 6, 0] }) }],
  rise: (p) => [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [50, -16] }) }],
  spin: (p) => [{ rotate: p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }, { scale: p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.4, 1.3, 1] }) }],
  sweep: (p) => [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) }],
  slash: (p) => [{ rotate: '-30deg' }, { scale: p.interpolate({ inputRange: [0, 0.3, 1], outputRange: [2.2, 1, 1] }) }],
};

export default function AbilityFX({ type, cells, index, width, height, size, reduceMotion }) {
  const ability = abilityFor(type);
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(p, { toValue: 1, duration: ABILITY_FX_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, []);
  const spots = cells.length ? cells : SCATTER.map(([x, y]) => ({ x: x * width, y: y * height }));
  const fade = p.interpolate({ inputRange: [0, 0.08, 0.75, 1], outputRange: [0, 1, 1, 0] });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {!reduceMotion && spots.map((spot, i) => (
        <Animated.View key={i} style={[styles.spot, { left: spot.x - size / 2, top: spot.y - size / 2, width: size, height: size, opacity: fade, transform: entrance[ability.motion](p) }]}>
          <AbilityIcon kind={ability.kind} size={size * 0.8} />
        </Animated.View>
      ))}
      <Animated.View
        style={[styles.banner, {
          top: height * 0.3 + index * 76,
          borderColor: colorForType(type),
          opacity: fade,
          transform: [{ scale: reduceMotion ? 1 : p.interpolate({ inputRange: [0, 0.2, 0.3, 1], outputRange: [0.3, 1.12, 1, 1] }) }],
        }]}
      >
        <Image source={iconForType(type)} style={styles.face} resizeMode="contain" />
        <Text style={styles.name} allowFontScaling={false}>{t(`powers.${ability.kind}.name`)}</Text>
        <AbilityIcon kind={ability.kind} size={34} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  spot: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  banner: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, paddingHorizontal: 12, borderRadius: 30, borderWidth: 4, backgroundColor: '#FFF8EC' },
  face: { width: 52, height: 52 },
  name: { fontFamily: DISPLAY_FONT, fontSize: 24, lineHeight: lineHeightFor(24), color: '#3C2D28' },
});
