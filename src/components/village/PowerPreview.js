// A little board showing what a villager's power tile does: the tiles it clears
// blink, or the water it changes is drawn.
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { ANIMALS, colorForType, iconForType } from '../../animals';
import { abilityFor, POWER, shapeCells, STASH_POINTS } from '../../abilities';
import { extraCells, withResearch } from '../../research';
import { FLOOD } from '../../constants';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const SIZE = 7;
// Where the power tile sits, for powers that reach downwards or upwards.
const ROW = { dig: 1, stomp: 2, tall: 5 };
const WATER = 3; // rows flooded in the water previews
const drained = (kind, research) => (kind === 'drain' ? POWER.drainRows : kind === 'shield' ? POWER.shieldRows
  : kind === 'float' ? withResearch('float', FLOOD.floatDrainRows, research) : 0);

// The same "random" board every time for a villager.
const even = () => {
  let s = 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

export function demoBoard(type) {
  const random = even();
  const others = ANIMALS.slice(0, 6).map((_, i) => i).filter(i => i !== type);
  const board = Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => ({ type: others[Math.floor(random() * 4)] })));
  const { kind } = abilityFor(type);
  const at = [ROW[kind] ?? 3, 3];
  board[at[0]][at[1]] = { type };
  return { board, at, kind };
}

// The "r,c" squares the power clears, research included.
export function demoHits(type, research) {
  const { board, at, kind } = demoBoard(type);
  const shape = shapeCells(kind, board, at[0], at[1], even());
  if (shape.length) shape.push(...extraCells(kind === 'row' ? 'row' : 'blast', research, at[0], at[1], SIZE, SIZE));
  return new Set(shape.filter(([r, c]) => r >= 0 && r < SIZE && c >= 0 && c < SIZE).map(([r, c]) => `${r},${c}`));
}

export default function PowerPreview({ type, research, cell: size = 30 }) {
  const square = { width: size, height: size };
  const face = { width: size - 9, height: size - 9 };
  const { board, at, kind } = useMemo(() => demoBoard(type), [type]);
  const hits = demoHits(type, research);
  const reduceMotion = useReduceMotion();
  const blink = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion) {
      blink.setValue(1);
      return;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(blink, { toValue: 0.25, duration: 600, useNativeDriver: true }),
      Animated.timing(blink, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion]);

  const drain = drained(kind, research);
  const still = kind === 'freeze' || kind === 'iceberg' || kind === 'slow';
  const water = drain || still;
  const badge = kind === 'double' ? '×3' : kind === 'stash' ? `+${STASH_POINTS.toLocaleString()}` : kind === 'feast' ? `+${POWER.feastTiles}` : null;
  const caption = hits.size ? t('village.preview.clears', { n: hits.size }) : drain ? t('village.preview.water') : null;

  return (
    <View style={styles.box} accessible accessibilityLabel={caption ?? t(`powers.${kind}.name`)}>
      <View style={styles.board}>
        {board.map((row, r) => (
          <View key={r} style={styles.row}>
            {row.map((cell, c) => {
              const power = r === at[0] && c === at[1];
              return (
                <View key={c} style={[styles.cell, square]}>
                  <View style={[styles.tile, { width: size - 3, height: size - 3, backgroundColor: colorForType(cell.type) }, power && styles.power]}>
                    <Image source={iconForType(cell.type)} style={face} resizeMode="contain" />
                  </View>
                  {hits.has(`${r},${c}`) && <Animated.View style={[styles.hit, { opacity: blink }]} />}
                </View>
              );
            })}
          </View>
        ))}
        {water ? (
          <>
            {/* The part that drains away, then the water that's left. */}
            {!!drain && <Animated.View style={[styles.gone, { bottom: (WATER - drain) * size + 3, height: drain * size, opacity: blink }]} />}
            <View style={[styles.water, still && styles.frozen, { height: (WATER - drain) * size + 3 }]} />
          </>
        ) : null}
        {still && <Text style={[styles.big, { top: size * 1.5 }]} allowFontScaling={false}>{kind === 'slow' ? '🐢' : '❄️'}</Text>}
        {badge && <Text style={[styles.big, { top: size * 1.5 }]} allowFontScaling={false}>{badge}</Text>}
      </View>
      {caption && <Text style={styles.caption}>{caption}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 4 },
  board: { padding: 3, borderRadius: 12, borderWidth: 3, borderColor: '#6B3E26', backgroundColor: '#3A2418', overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cell: { alignItems: 'center', justifyContent: 'center' },
  tile: { borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  power: { borderWidth: 3, borderColor: '#FFFFFF' },
  hit: { ...StyleSheet.absoluteFillObject, borderRadius: 7, borderWidth: 3, borderColor: '#FFE45C', backgroundColor: 'rgba(255, 228, 92, 0.55)' },
  water: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(60, 150, 230, 0.65)' },
  frozen: { backgroundColor: 'rgba(190, 235, 255, 0.75)' },
  gone: { position: 'absolute', left: 0, right: 0, borderWidth: 2, borderStyle: 'dashed', borderColor: '#BFE6FF', backgroundColor: 'rgba(60, 150, 230, 0.3)' },
  big: { position: 'absolute', alignSelf: 'center', fontFamily: DISPLAY_FONT, fontSize: 44, lineHeight: lineHeightFor(44), color: '#FFFFFF', textShadowColor: '#3C2D28', textShadowRadius: 6, textShadowOffset: { width: 0, height: 2 } },
  caption: { fontFamily: DISPLAY_FONT, fontSize: 13, lineHeight: lineHeightFor(13), color: '#6B564C', textAlign: 'center' },
});
