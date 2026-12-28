// A Floodling or resident out for a stroll: walks a few steps, rests, walks
// again, with a gentle bob. Tapping one stops them to say who they are. With
// Reduce Motion they stand still.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLoop } from './Effects';
import { workerArt, workerName } from './names';
import { VILLAGE } from '../../village/config';
import { jobOf } from '../../village/logic';
import { WALK, nextSpot, startSpot } from '../../village/walk';
import { ART } from '../../village/art';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const SIZE = 86;
const TALK_MS = 3000;

export default function Walker({ id, village, positions, anchor, index }) {
  const reduceMotion = useReduceMotion();
  const [start] = useState(() => startSpot(positions, anchor, index));
  const at = useRef({ ...start });
  const x = useRef(new Animated.Value(start.x)).current;
  const y = useRef(new Animated.Value(start.y)).current;
  // Who is in front depends on how far down the field they are.
  const [depth, setDepth] = useState(start.y);
  const [talking, setTalking] = useState(false);
  const bob = useLoop(900, index * 170);

  const ground = useRef(positions);
  ground.current = positions;

  useEffect(() => {
    if (!talking) return;
    const timer = setTimeout(() => setTalking(false), TALK_MS);
    return () => clearTimeout(timer);
  }, [talking]);

  useEffect(() => {
    if (reduceMotion || talking) return;
    let timer = null;
    let stopped = false;
    const rest = () => {
      const [min, max] = WALK.restMs;
      timer = setTimeout(step, min + Math.random() * (max - min));
    };
    const step = () => {
      const from = at.current;
      const to = nextSpot(ground.current, from, anchor);
      if (to === from) { rest(); return; }
      const duration = (Math.hypot(to.x - from.x, to.y - from.y) / WALK.speed) * 1000;
      const move = (value, toValue) => Animated.timing(value, { toValue, duration, easing: Easing.linear, useNativeDriver: true });
      setDepth(Math.max(from.y, to.y));
      move(y, to.y).start();
      move(x, to.x).start(({ finished }) => {
        if (!finished || stopped) return;
        at.current = to;
        setDepth(to.y);
        rest();
      });
    };
    rest();
    // Stopping part way keeps them where they've got to.
    return () => {
      stopped = true;
      clearTimeout(timer);
      x.stopAnimation?.((value) => { at.current = { ...at.current, x: value }; });
      y.stopAnimation?.((value) => { at.current = { ...at.current, y: value }; });
    };
  }, [reduceMotion, talking, anchor.x, anchor.y]);

  const name = workerName(id);
  const job = jobOf(village, id);
  const doing = job
    ? t('village.atShop', { name: t(`village.shop.${job}`) })
    : t(VILLAGE.floodlings.includes(id) ? 'village.free' : 'village.lookingForWork');

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.spot, { zIndex: talking ? 99999 : Math.round(depth), transform: [{ translateX: x }, { translateY: y }] }]}
    >
      {talking && (
        <View style={styles.bubbleRow} pointerEvents="none">
          <View style={styles.bubble}>
            <Text style={styles.name} allowFontScaling={false}>{name}</Text>
            <Text style={styles.doing} allowFontScaling={false}>{doing}</Text>
          </View>
        </View>
      )}
      <TouchableOpacity
        style={styles.body}
        onPress={() => setTalking(true)}
        accessibilityRole="button"
        accessibilityLabel={`${name}. ${doing}`}
      >
        <Animated.Image
          source={ART[workerArt(id)]}
          style={[styles.art, bob && { transform: [{ translateY: bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -7, 0] }) }] }]}
        />
      </TouchableOpacity>
    </Animated.View>
  );
}

const ink = '#3C2D28';
const styles = StyleSheet.create({
  // A zero-sized mark at the walker's feet, which the rest hangs from.
  spot: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  body: { position: 'absolute', left: -SIZE / 2, top: -SIZE, width: SIZE, height: SIZE },
  art: { width: SIZE, height: SIZE },
  bubbleRow: { position: 'absolute', left: -200, width: 400, bottom: SIZE + 8, alignItems: 'center' },
  bubble: { backgroundColor: '#FFF8EC', borderRadius: 24, borderWidth: 3, borderColor: '#E0A100', paddingHorizontal: 20, paddingVertical: 6, alignItems: 'center' },
  name: { fontFamily: DISPLAY_FONT, fontSize: 32, lineHeight: lineHeightFor(32), color: ink },
  doing: { fontFamily: DISPLAY_FONT, fontSize: 26, lineHeight: lineHeightFor(26), color: ink },
});
