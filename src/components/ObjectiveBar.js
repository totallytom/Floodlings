import React, { useRef, useEffect, useMemo } from 'react';
import { View, Text, Animated, Easing, StyleSheet, Dimensions } from 'react-native';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useTheme } from '../hooks/useTheme';
import { t } from '../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../fonts';

const NORMAL_HEIGHT = 12;
const URGENT_HEIGHT = 18;
const CALM_OPACITY = 0.55;
// The window less the card's margins, padding and border.
const TRACK_WIDTH = Dimensions.get('window').width - 48;

export default function ObjectiveBar({ levelScore, targetScore, urgent = false }) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const reduceMotion = useReduceMotion();
  const progress = useRef(new Animated.Value(0)).current;
  const height = useRef(new Animated.Value(NORMAL_HEIGHT)).current;
  const opacity = useRef(new Animated.Value(CALM_OPACITY)).current;
  const pulseLoopRef = useRef(null);

  const isUrgent = urgent;
  const fraction = Math.min(1, levelScore / targetScore);

  useEffect(() => {
    Animated.timing(progress, {
      toValue: fraction,
      duration: 350,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [fraction]);

  useEffect(() => {
    if (pulseLoopRef.current) {
      pulseLoopRef.current.stop();
      pulseLoopRef.current = null;
    }

    Animated.timing(height, {
      toValue: isUrgent ? URGENT_HEIGHT : NORMAL_HEIGHT,
      duration: 250,
      useNativeDriver: false,
    }).start();

    if (isUrgent && !reduceMotion) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, { toValue: 0.4, duration: 350, useNativeDriver: false }),
          Animated.timing(opacity, { toValue: 1, duration: 350, useNativeDriver: false }),
        ])
      );
      pulseLoopRef.current = loop;
      loop.start();
    } else {
      // Reduce Motion: skip the pulse and just hold it fully opaque so urgency is
      // still conveyed (taller + solid) without the rhythmic flashing.
      Animated.timing(opacity, { toValue: isUrgent ? 1 : CALM_OPACITY, duration: 250, useNativeDriver: false }).start();
    }

    return () => {
      if (pulseLoopRef.current) pulseLoopRef.current.stop();
    };
  }, [isUrgent, reduceMotion]);

  const width = progress.interpolate({
    inputRange: [0, 0.25, 0.5, 1],
    outputRange: [0, TRACK_WIDTH * 0.25, TRACK_WIDTH * 0.5, TRACK_WIDTH],
  });

  const backgroundColor = progress.interpolate({
    inputRange: [0, 0.25, 0.5, 1],
    outputRange: ['#FF2D55', '#FF2D55', '#FF9F0A', '#30D158'],
  });

  return (
    <View style={styles.container}>
      {/* The bar's accessibilityLabel below already carries these numbers to
          screen readers - this Text is the same info made visible for sighted
          players, who otherwise only had the fill's proportion to go on. */}
      <View style={styles.numbers}>
        <Text accessible={false} style={styles.toGo} maxFontSizeMultiplier={1.2}>
          {t('objective.toGo', { n: Math.max(0, targetScore - levelScore).toLocaleString() })}
        </Text>
        <Text accessible={false} style={styles.progressText} maxFontSizeMultiplier={1.5}>
          {levelScore.toLocaleString()} / {targetScore.toLocaleString()}
        </Text>
      </View>
      <Animated.View
        style={[styles.track, { height, opacity }]}
        accessible={true}
        accessibilityRole="progressbar"
        accessibilityLabel={t('objective.a11y', { score: levelScore.toLocaleString(), target: targetScore.toLocaleString() })}
        accessibilityValue={{ min: 0, max: targetScore, now: Math.min(levelScore, targetScore) }}
      >
        <Animated.View accessible={false} style={[styles.fill, { width, backgroundColor }]} />
      </Animated.View>
    </View>
  );
}

function createStyles(theme) {
  return StyleSheet.create({
    // A solid card, so the numbers read over the busy artwork.
    container: {
      marginHorizontal: 12,
      marginTop: 4,
      paddingHorizontal: 10,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: '#6B3E26',
      backgroundColor: theme.card,
    },
    numbers: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
    },
    toGo: {
      fontFamily: DISPLAY_FONT,
      fontSize: 28,
      lineHeight: lineHeightFor(28),
      color: theme.hudValue,
    },
    progressText: {
      fontFamily: DISPLAY_FONT,
      fontSize: 16,
      lineHeight: lineHeightFor(16),
      color: theme.hudValue,
      marginBottom: 3,
    },
    track: {
      backgroundColor: '#6B3E26',
      borderRadius: 6,
      marginVertical: 4,
      overflow: 'hidden',
    },
    fill: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      borderRadius: 6,
    },
  });
}
