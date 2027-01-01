// The level up celebration, in the village's look: a wooden medallion in a leaf
// wreath with a friend peeking over it, an awning ribbon and falling leaves.
import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Image, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '../Tap';
import { useAudioPlayer } from 'expo-audio';
import { sfxGain } from '../../sound';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ART } from '../../village/art';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const RAYS = Array.from({ length: 8 }, (_, i) => i * 22.5);
// Around the medallion: angle from the top, in degrees.
const WREATH = [55, 80, 105, 130, 155].flatMap(a => [a, -a]);
// Falling bits: how far across (%), how far down (%), and which.
const FALLING = [[6, 8, '🍃'], [18, 30, '🌸'], [88, 12, '🍂'], [76, 26, '🍃'], [10, 62, '🌼'], [90, 55, '🌸'], [30, 6, '🍂'], [64, 4, '🌼'], [82, 76, '🍃'], [14, 84, '🍂']];

export default function LevelUp({ reward, friend = null, onCollect }) {
  const chime = useAudioPlayer(require('../../../assets/sounds/levelup.mp3'));
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const enter = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const { level, levels, leaves, coins } = reward;

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility?.(t('village.levelUp.a11y', { n: level }));
    if (!sfxGain()) return;
    try { chime.volume = Math.min(1, sfxGain()); } catch {}
    try { chime.seekTo(0); chime.play(); } catch {}
  }, [level]);

  useEffect(() => {
    if (reduceMotion) {
      enter.setValue(1);
      return undefined;
    }
    Animated.timing(enter, { toValue: 1, duration: 450, useNativeDriver: true }).start();
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(drift, { toValue: 1, duration: 1800, useNativeDriver: true }),
      Animated.timing(drift, { toValue: 0, duration: 1800, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion]);

  const pop = enter.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.5, 1.08, 1] });
  const fall = drift.interpolate({ inputRange: [0, 1], outputRange: [-10, 18] });
  const turn = drift.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '8deg'] });

  return (
    <View style={[styles.backdrop, { paddingTop: insets.top, paddingBottom: insets.bottom }]} accessibilityViewIsModal>
      {FALLING.map(([x, y, glyph], i) => (
        <Animated.Text key={i} accessible={false} allowFontScaling={false}
          style={[styles.falling, { left: `${x}%`, top: `${y}%`, transform: [{ translateY: fall }, { rotate: turn }] }]}>{glyph}</Animated.Text>
      ))}
      <Animated.View style={[styles.stage, { opacity: enter, transform: [{ scale: pop }] }]}>
        <View style={styles.crest}>
          <Animated.View style={[styles.rays, { transform: [{ rotate: turn }] }]} pointerEvents="none">
            {RAYS.map(a => <View key={a} style={[styles.ray, { transform: [{ rotate: `${a}deg` }] }]} />)}
          </Animated.View>
          <View style={styles.medal}>
            <View style={styles.medalInner}>
              <Text style={styles.number} allowFontScaling={false}>{level}</Text>
            </View>
          </View>
          {WREATH.map(a => (
            <Text key={a} accessible={false} allowFontScaling={false}
              style={[styles.leafBit, { transform: [{ rotate: `${a}deg` }, { translateY: -112 }] }]}>🌿</Text>
          ))}
          <View style={styles.friend}>
            {friend
              ? <Image source={friend} style={styles.friendArt} resizeMode="contain" />
              : <Text style={styles.friendPaw} allowFontScaling={false}>🐾</Text>}
          </View>
          <View style={styles.ribbon}>
            <View style={[styles.tail, styles.leftTail]} />
            <View style={[styles.tail, styles.rightTail]} />
            <View style={styles.band}>
              <Text style={styles.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>{t('village.levelUp.title')}</Text>
            </View>
          </View>
        </View>
        {levels > 1 && <Text style={styles.note} maxFontSizeMultiplier={1.3}>{t('village.levelUp.several', { n: levels })}</Text>}
        <View style={styles.rewards} accessible accessibilityLabel={t('village.levelUp.rewards', { leaves, coins })}>
          <Image source={ART.icon_leaf} style={styles.icon} />
          <Text style={styles.amount} maxFontSizeMultiplier={1.2}>+{leaves.toLocaleString()}</Text>
          <Image source={ART.icon_coin} style={[styles.icon, styles.second]} />
          <Text style={styles.amount} maxFontSizeMultiplier={1.2}>+{coins.toLocaleString()}</Text>
        </View>
        <TouchableOpacity style={styles.collect} onPress={onCollect} accessibilityRole="button" accessibilityLabel={t('village.levelUp.collect')}>
          <Text style={styles.collectText} maxFontSizeMultiplier={1.2}>{t('village.levelUp.collect')}</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const text = (size, color = '#3C2D28') => ({ fontFamily: DISPLAY_FONT, fontSize: size, lineHeight: lineHeightFor(size), color });
const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(35, 52, 30, 0.88)', alignItems: 'center', justifyContent: 'center', zIndex: 40 },
  falling: { position: 'absolute', fontSize: 26 },
  stage: { alignItems: 'center', gap: 14, paddingHorizontal: 20, alignSelf: 'stretch' },
  crest: { width: 300, height: 300, alignItems: 'center', justifyContent: 'center' },
  rays: { position: 'absolute', width: 360, height: 360, alignItems: 'center', justifyContent: 'center' },
  ray: { position: 'absolute', width: 26, height: 360, borderRadius: 13, backgroundColor: 'rgba(255, 226, 122, 0.13)' },
  medal: { width: 196, height: 196, borderRadius: 98, backgroundColor: '#8A5A30', borderWidth: 8, borderColor: '#F4C14A', alignItems: 'center', justifyContent: 'center' },
  medalInner: { width: 158, height: 158, borderRadius: 79, backgroundColor: '#FFF1D2', borderWidth: 5, borderColor: '#6B3E26', alignItems: 'center', justifyContent: 'center' },
  number: text(68, '#C4402C'),
  leafBit: { position: 'absolute', fontSize: 30 },
  friend: { position: 'absolute', top: 6, width: 92, height: 92, borderRadius: 46, backgroundColor: '#FFF8EC', borderWidth: 5, borderColor: '#F4C14A', alignItems: 'center', justifyContent: 'center' },
  friendArt: { width: 70, height: 70 },
  friendPaw: { fontSize: 44 },
  ribbon: { position: 'absolute', top: 216, width: 290, alignItems: 'center' },
  band: { width: 250, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#C4402C', borderWidth: 3, borderColor: '#FBF0DC', alignItems: 'center' },
  tail: { position: 'absolute', top: 14, width: 44, height: 38, backgroundColor: '#96301F', borderRadius: 6 },
  leftTail: { left: 0, transform: [{ rotate: '-8deg' }] },
  rightTail: { right: 0, transform: [{ rotate: '8deg' }] },
  title: { ...text(32, '#FFF8EC'), letterSpacing: 2, textTransform: 'uppercase' },
  note: text(16, '#FFF8EC'),
  rewards: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, paddingVertical: 10, borderRadius: 18, backgroundColor: '#FFF8EC', borderWidth: 3, borderColor: '#6B3E26' },
  icon: { width: 30, height: 30 },
  second: { marginLeft: 14 },
  amount: text(24),
  collect: { minWidth: 220, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 34, borderRadius: 30, backgroundColor: '#4F7A2E', borderWidth: 3, borderColor: '#FFE7A8', borderBottomWidth: 7, borderBottomColor: '#2F4D1A' },
  collectText: { ...text(22, '#FFFFFF'), letterSpacing: 2, textTransform: 'uppercase' },
});
