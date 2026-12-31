import Icon from './Icon';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, Image, Animated, Easing, PanResponder, Dimensions, StyleSheet } from 'react-native';
import { colorForType } from '../animals';
import { faceFor } from '../faces';
import { findHint, hintCells, swapCells } from '../gameLogic';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useSway } from '../hooks/useSway';
import MatchBurst, { MATCH_FX_LIFETIME_MS } from './MatchFX';
import AbilityFX, { ABILITY_FX_MS } from './AbilityFX';
import AbilityIcon from './AbilityIcon';
import { t } from '../i18n';

const PADDING = 16;
const GAP = 4;
const SWAP_SETTLE_MS = 220;
const POP_MS = 180;
const FALL_SETTLE_MS = 260;
const INVALID_REVERT_MS = 160;
// After a move that matches nothing, the right one is shown almost at once.
const HINT_AFTER_MISS_MS = 500;

const WATER_MOVE_MS = 450;
// Ice: a pale pane over the tile. Rock: a boulder that hides it.
const twistStyles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  ice: { ...StyleSheet.absoluteFillObject, margin: 2, borderRadius: 10, borderWidth: 3, borderColor: '#E8FBFF', backgroundColor: 'rgba(150, 220, 250, 0.5)' },
  shine: { position: 'absolute', top: '14%', left: '16%', width: '34%', height: 4, borderRadius: 2, backgroundColor: '#FFFFFF', transform: [{ rotate: '-40deg' }] },
  rock: { width: '88%', height: '80%', borderRadius: 16, borderTopLeftRadius: 24, borderWidth: 3, borderColor: '#4C4A50', borderBottomWidth: 6, backgroundColor: '#97959C', alignItems: 'center', justifyContent: 'center' },
  crack: { width: 3, height: '45%', borderRadius: 2, backgroundColor: '#5E5C63', transform: [{ rotate: '28deg' }] },
});

// Driftwood: two crossed logs over a pinned tile.
const logStyles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  log: { position: 'absolute', width: '112%', height: '26%', borderRadius: 8, backgroundColor: '#9A6532', borderWidth: 2, borderColor: '#4A2E12', transform: [{ rotate: '32deg' }], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 3 },
  second: { transform: [{ rotate: '-32deg' }] },
  end: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#D9A86C' },
  grain: { flex: 1, height: 2, marginHorizontal: 4, backgroundColor: 'rgba(74, 46, 18, 0.5)' },
});

const CREST = 26; // width of one wave on the surface
const WATER_TICK_MS = 260; // a hair over the 250 ms clock tick, so the rise never stalls

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function boardToTiles(board, enterRowMap) {
  const tiles = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const cell = board[r][c];
      if (cell) tiles.push({ id: cell.id, type: cell.type, special: cell.special, log: cell.log, ice: cell.ice, rock: cell.rock, row: r, col: c, enterFromRow: enterRowMap?.get(cell.id) });
    }
  }
  return tiles;
}

function Tile({ id, type, special, log, ice, rock, row, col, tileSize, slowMo = 1, popping, shakeNonce, active, reduceMotion, enterFromRow, onSwipe, target, targetPulse, sway, featured, worried, nudge, blink }) {
  const pos = useRef(new Animated.ValueXY({ x: col * (tileSize + GAP), y: (enterFromRow ?? row) * (tileSize + GAP) })).current;
  const scale = useRef(new Animated.Value(1)).current;
  // Two tiles swapping places move in a straight line directly toward each
  // other and, being the same size, would fully overlap/clip through one
  // another at the midpoint. Shrinking briefly while in transit (any position
  // change - swap, fall, or revert) leaves a visible gap between tiles even
  // when their centers coincide, so they can touch without visually colliding.
  const transitScale = useRef(new Animated.Value(1)).current;
  // Built once - a fresh Animated.multiply node every render can leave a
  // natively-driven tile showing a stale mid-animation scale until its next
  // re-render (seen as tiles stuck small on the level intro until Start).
  const combinedScale = useRef(Animated.multiply(scale, transitScale)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const shakeX = useRef(new Animated.Value(0)).current;
  // A stuck player's hint: the two tiles lean towards each other and back.
  const lean = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!nudge || reduceMotion) {
      lean.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(lean, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.timing(lean, { toValue: 0, duration: 320, useNativeDriver: true }),
      Animated.delay(500),
    ]));
    loop.start();
    return () => loop.stop();
  }, [!!nudge, reduceMotion]);
  const leanX = lean.interpolate({ inputRange: [0, 1], outputRange: [0, (nudge?.x ?? 0) * tileSize * 0.22] });
  const leanY = lean.interpolate({ inputRange: [0, 1], outputRange: [0, (nudge?.y ?? 0) * tileSize * 0.22] });
  // And the animals that will line up blink. Held steady with reduced motion.
  const flash = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    flash.setValue(1);
    if (!blink || reduceMotion) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(flash, { toValue: 0, duration: 380, useNativeDriver: true }),
      Animated.timing(flash, { toValue: 1, duration: 380, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [blink, reduceMotion]);
  const activeRef = useRef(active);
  activeRef.current = active;

  // tileSize can change after mount (e.g. the objective bar/timer above the
  // board settling its height, which shrinks the height budget). Snap every
  // tile to its new grid slot immediately - otherwise only tiles whose row/col
  // later change would pick up the new spacing, leaving stationary tiles at
  // their old pixel positions and the grid visibly out of line.
  const prevTileSizeRef = useRef(tileSize);
  useEffect(() => {
    if (prevTileSizeRef.current === tileSize) return;
    prevTileSizeRef.current = tileSize;
    pos.stopAnimation();
    pos.setValue({ x: col * (tileSize + GAP), y: row * (tileSize + GAP) });
    // Stopping `pos` also stops the in-transit shrink running in parallel with
    // it (Animated.parallel stops together), which would otherwise leave the
    // tile frozen part-shrunk until it next moves - visible on level open,
    // where this resize lands mid-way through the tiles' mount animation.
    transitScale.stopAnimation();
    transitScale.setValue(1);
  }, [tileSize]);

  const mountedRef = useRef(false);
  useEffect(() => {
    // A tile that mounts already in its slot (a fresh board) has nowhere to
    // travel, so skip the in-transit shrink entirely. Tiles dropping in from
    // above (enterFromRow) still animate.
    if (!mountedRef.current) {
      mountedRef.current = true;
      if (enterFromRow == null) return;
    }
    const duration = reduceMotion ? 1 : SWAP_SETTLE_MS * slowMo;
    Animated.parallel([
      Animated.timing(pos, {
        toValue: { x: col * (tileSize + GAP), y: row * (tileSize + GAP) },
        duration,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(transitScale, { toValue: 0.78, duration: duration * 0.4, useNativeDriver: true }),
        Animated.timing(transitScale, { toValue: 1, duration: duration * 0.6, useNativeDriver: true }),
      ]),
    ]).start();
  }, [row, col]);

  useEffect(() => {
    if (!popping) {
      scale.setValue(1);
      opacity.setValue(1);
      return;
    }
    Animated.parallel([
      Animated.timing(scale, { toValue: 0, duration: reduceMotion ? 1 : POP_MS * slowMo, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: reduceMotion ? 1 : POP_MS * slowMo, useNativeDriver: true }),
    ]).start();
  }, [popping]);

  useEffect(() => {
    if (!shakeNonce || reduceMotion) return;
    Animated.sequence([
      Animated.timing(shakeX, { toValue: 6, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: -6, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 4, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 0, duration: 45, useNativeDriver: true }),
    ]).start();
  }, [shakeNonce]);

  // The PanResponder below is created once (useRef) and never rebuilt, so its
  // handlers must read row/col/tileSize/onSwipe through refs kept current on
  // every render - otherwise a tile that has since fallen to a new row (which
  // happens constantly during cascades) would keep reporting its stale
  // mount-time position/swap-handler forever, silently breaking swipes on any
  // tile that has ever moved.
  const rowRef = useRef(row);
  rowRef.current = row;
  const colRef = useRef(col);
  colRef.current = col;
  const tileSizeRef = useRef(tileSize);
  tileSizeRef.current = tileSize;
  const onSwipeRef = useRef(onSwipe);
  onSwipeRef.current = onSwipe;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => activeRef.current,
      onMoveShouldSetPanResponder: (_, g) => activeRef.current && (Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4),
      onPanResponderRelease: (_, g) => {
        const THRESH = tileSizeRef.current * 0.25;
        let dir = null;
        if (Math.abs(g.dx) > Math.abs(g.dy)) {
          if (Math.abs(g.dx) > THRESH) dir = g.dx > 0 ? [0, 1] : [0, -1];
        } else if (Math.abs(g.dy) > THRESH) {
          dir = g.dy > 0 ? [1, 0] : [-1, 0];
        }
        if (dir) onSwipeRef.current(rowRef.current, colRef.current, dir);
      },
    })
  ).current;

  const swatchSize = tileSize - 4;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.tile,
        {
          width: tileSize,
          height: tileSize,
          transform: [...pos.getTranslateTransform(), { translateX: shakeX }, { translateX: leanX }, { translateY: leanY }, { scale: combinedScale }],
          opacity,
        },
      ]}
    >
      <View
        style={[
          styles.swatch,
          { width: swatchSize, height: swatchSize, borderRadius: swatchSize * 0.22, backgroundColor: colorForType(type) },
        ]}
      >
        {/* Glossy highlight across the top half - gives the flat swatches a
            candy-like shine. Absolutely positioned so it doesn't affect the
            icon's centering. */}
        <View
          pointerEvents="none"
          style={[styles.shine, { height: swatchSize * 0.42, borderRadius: swatchSize * 0.2 }]}
        />
        {/* Only the animal tilts - the swatch stays square so the grid
            reads cleanly. Phase follows the diagonal, so the sway ripples
            across the board. */}
        <Animated.Image
          source={faceFor(type, popping ? 'happy' : worried ? 'scared' : null)}
          style={{
            width: tileSize * 0.72,
            height: tileSize * 0.72,
            transform: sway ? [{ rotate: sway[(row + col) % sway.length] }] : [],
          }}
          resizeMode="contain"
          accessible={false}
        />
      </View>
      {ice && <View pointerEvents="none" style={twistStyles.ice}><View style={twistStyles.shine} /></View>}
      {rock && (
        <View pointerEvents="none" style={twistStyles.wrap}>
          <View style={twistStyles.rock}><View style={twistStyles.crack} /></View>
        </View>
      )}
      {log && (
        <View pointerEvents="none" style={logStyles.wrap}>
          <View style={logStyles.log}><View style={logStyles.end} /><View style={logStyles.grain} /></View>
          <View style={[logStyles.log, logStyles.second]}><View style={logStyles.grain} /><View style={logStyles.end} /></View>
        </View>
      )}
      {special && (
        <>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.targetRing,
              { width: tileSize, height: tileSize, borderRadius: tileSize * 0.26, borderColor: '#FFFFFF', shadowColor: '#FFFFFF', opacity: targetPulse },
            ]}
          />
          <AbilityIcon
            kind={special}
            size={tileSize * 0.52}
            style={[styles.featuredStar, { bottom: -tileSize * 0.04, right: -tileSize * 0.04 }]}
          />
        </>
      )}
      {featured && (
        <Icon
          name="star"
          size={tileSize * 0.34}
          style={[styles.featuredStar, { top: -tileSize * 0.06, right: -tileSize * 0.04 }]}
        />
      )}
      {blink && <Animated.View pointerEvents="none" style={[styles.hintRing, { width: tileSize, height: tileSize, borderRadius: tileSize * 0.26, opacity: flash }]} />}
      {target && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.targetRing,
            { width: tileSize, height: tileSize, borderRadius: tileSize * 0.26, opacity: targetPulse },
          ]}
        />
      )}
    </Animated.View>
  );
}

// Rising Flood overlay: translucent water over the bottom `waterRows` rows
// (tiles stay visible and swipeable - pointerEvents none), a bobbing surface
// line, and a dashed danger line with the trapped animal's marker at
// `animalRow` (counted from the bottom). Step 2 turns that marker into the
// trapped baby animal.
function FloodLayer({ frozen, waterRows, animalRow, numRows, tileSize, width, slowMo, reduceMotion, paused }) {
  const pitch = tileSize + GAP;
  const height = useRef(new Animated.Value(waterRows * pitch)).current;
  const bob = useRef(new Animated.Value(0)).current;

  // The water creeps up a little every clock tick (linear, so it reads as a
  // steady rise) but a drain or a bad-swipe jump is a bigger move and gets a
  // proper eased splash.
  const prevRows = useRef(waterRows);
  useEffect(() => {
    const jump = Math.abs(waterRows - prevRows.current);
    prevRows.current = waterRows;
    const steady = jump < 0.3;
    Animated.timing(height, {
      toValue: waterRows * pitch,
      duration: reduceMotion ? 1 : steady ? WATER_TICK_MS : WATER_MOVE_MS,
      easing: steady ? Easing.linear : Easing.inOut(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [waterRows, pitch, reduceMotion]);

  useEffect(() => {
    if (reduceMotion || paused) {
      bob.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(bob, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(bob, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, paused]);

  // Waves rolling along the surface, two rows going opposite ways.
  const roll = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion || paused || frozen) return;
    roll.setValue(0);
    const loop = Animated.loop(Animated.timing(roll, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, paused, frozen]);
  const crests = Array.from({ length: Math.ceil(width / CREST) + 2 }, (_, i) => i);

  // The animal's row sits (numRows - animalRow) rows from the top; the line
  // marks that row's bottom edge - the water touching it is game over.
  const dangerTop = (numRows - animalRow + 1) * pitch - GAP / 2;
  const danger = numRows - animalRow >= 0;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.floodClip]}>
      {danger && (
        <View style={[styles.dangerLine, { top: dangerTop - 1, width }]}>
          <Icon name="sos" size={tileSize * 0.42} style={styles.dangerMarker} />
        </View>
      )}
      <Animated.View style={[styles.water, { height, width }, frozen && styles.waterFrozen]}>
        {[['back', [-CREST, 0]], ['front', [0, -CREST]]].map(([row, slide]) => (
          <Animated.View
            key={row}
            style={[
              styles.waves,
              row === 'back' && styles.wavesBack,
              { transform: [
                { translateX: roll.interpolate({ inputRange: [0, 1], outputRange: slide }) },
                { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: row === 'back' ? [3, -3] : [-3, 3] }) },
              ] },
            ]}
          >
            {crests.map(i => <View key={i} style={[styles.crest, row === 'back' && styles.crestBack, frozen && styles.crestFrozen]} />)}
          </Animated.View>
        ))}
      </Animated.View>
    </View>
  );
}

export default function Board({ board, waterRows = null, frozen = false, animalRow = 0, slowMo = 1, phase, paused, pendingResolution, onSwap, onResolutionDone, onCascadeStep, maxWidth, maxHeight, highlightType = null, featuredType = null, calm = false, worried = false, hintAfter = 4000 }) {
  const reduceMotion = useReduceMotion();
  // During the flood's last chance every board animation runs slower, so the
  // final move plays out dramatically.
  const pace = (ms) => (reduceMotion ? 1 : ms * slowMo);
  // One shared value drives every highlighted tile's ring (Species Rescue's
  // target animal), so a board full of targets is still a single animation.
  const targetPulse = useRef(new Animated.Value(1)).current;
  // Idle sway for the animals - stilled while paused so the pause menu is calm.
  const sway = useSway({ enabled: !paused, reduceMotion, phases: 6, degrees: 6, period: 2600 });

  useEffect(() => {
    if (highlightType == null || reduceMotion) {
      targetPulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(targetPulse, { toValue: 0.35, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(targetPulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [highlightType, reduceMotion]);
  const [fx, setFx] = useState([]);
  const [powerFx, setPowerFx] = useState([]);
  const fxKeyRef = useRef(0);
  const [optimisticBoard, setOptimisticBoard] = useState(null);
  const [poppingKeys, setPoppingKeys] = useState(new Set());
  const [shakeInfo, setShakeInfo] = useState(null);
  const shakeNonceRef = useRef(0);
  const enterRowMapRef = useRef(null);

  const numRows = board ? board.length : 0;
  const numCols = board && board[0] ? board[0].length : 0;
  // maxWidth/maxHeight come from the parent measuring its actual on-screen
  // container, so the board can be a true rectangle (more rows than columns)
  // sized to fill both dimensions independently, instead of being capped to a
  // square by whichever is smaller. Before that measurement lands (first
  // paint), fall back to the old width-only guess for both.
  const fallbackWidth = Dimensions.get('window').width - PADDING * 2;
  const widthBudget = maxWidth > 0 ? maxWidth : fallbackWidth;
  const heightBudget = maxHeight > 0 ? maxHeight : fallbackWidth;
  // Floored to a whole pixel - a fractional size can round differently between
  // a tile's width/height style and its transform: translate position on some
  // devices, opening tiny inconsistent seams across the grid instead of one
  // uniform gap.
  const tileSize = (numRows && numCols)
    ? Math.floor(Math.min(
        (widthBudget - GAP * (numCols - 1)) / numCols,
        (heightBudget - GAP * (numRows - 1)) / numRows
      ))
    : 0;
  const boardPixelWidth = tileSize * numCols + GAP * (numCols - 1);
  const boardPixelHeight = tileSize * numRows + GAP * (numRows - 1);
  const active = phase === 'playing' && !paused;

  const displayBoard = optimisticBoard ?? board;

  // After a pause, or a swipe that matches nothing, one move is pointed out.
  const [hint, setHint] = useState(null);
  const [swipes, setSwipes] = useState({ n: 0, missed: false });
  const swiped = (missed) => setSwipes(s => ({ n: s.n + 1, missed }));
  useEffect(() => {
    setHint(null);
    if (!active || !board) return;
    const timer = setTimeout(() => {
      const move = findHint(board);
      setHint(move && { ...move, cells: hintCells(board, move) });
    }, swipes.missed ? HINT_AFTER_MISS_MS : hintAfter);
    return () => clearTimeout(timer);
  }, [board, active, swipes, hintAfter]);
  // Which way the tile at (row, col) leans, if it is half of the hint.
  const nudgeAt = (row, col) => {
    if (!hint) return null;
    const { a, b } = hint;
    if (row === a.row && col === a.col) return { x: b.col - a.col, y: b.row - a.row };
    if (row === b.row && col === b.col) return { x: a.col - b.col, y: a.row - b.row };
    return null;
  };

  const trySwap = useCallback((row, col, dir) => {
    if (!active) return;
    const a = { row, col };
    const b = { row: row + dir[0], col: col + dir[1] };
    if (b.row < 0 || b.row >= numRows || b.col < 0 || b.col >= numCols) return swiped(true);

    setOptimisticBoard(swapCells(board, a, b));
    const valid = onSwap(a, b);
    swiped(!valid);
    if (!valid) {
      shakeNonceRef.current += 1;
      setShakeInfo({ a: [a.row, a.col], b: [b.row, b.col], nonce: shakeNonceRef.current });
      setTimeout(() => setOptimisticBoard(null), INVALID_REVERT_MS);
    }
  }, [board, numRows, numCols, active, onSwap]);

  useEffect(() => {
    if (!pendingResolution) return;
    let cancelled = false;

    (async () => {
      enterRowMapRef.current = null;
      setOptimisticBoard(pendingResolution.swappedBoard);
      await wait(pace(SWAP_SETTLE_MS));

      let before = pendingResolution.swappedBoard;
      for (const step of pendingResolution.steps) {
        if (cancelled) return;
        setPoppingKeys(new Set(step.matchedCells.map(([r, c]) => `${r},${c}`)));

        const key = ++fxKeyRef.current;
        const cells = step.matchedCells.map(([r, c]) => ({
          x: c * (tileSize + GAP) + tileSize / 2,
          y: r * (tileSize + GAP) + tileSize / 2,
          // Rescued target animals burst in gold so rescues stand out.
          color: before[r][c].type === highlightType ? '#FFD60A' : colorForType(before[r][c].type),
        }));
        setFx(list => [...list, { key, cells, value: step.scoreGained, cascadeIndex: step.cascadeIndex }]);
        // Not tied to `cancelled` - an effect that's already on screen should
        // finish and clean itself up even if the resolution gets interrupted.
        setTimeout(() => setFx(list => list.filter(f => f.key !== key)), MATCH_FX_LIFETIME_MS);
        // Each power that fired gets its own show (two at most, to keep the
        // board readable).
        const shows = (step.fired ?? []).slice(0, 2).map((f, i) => ({
          key: `${key}-${i}`,
          type: f.type,
          index: i,
          cells: f.cells.map(([r, c]) => ({ x: c * (tileSize + GAP) + tileSize / 2, y: r * (tileSize + GAP) + tileSize / 2 })),
        }));
        if (shows.length) {
          setPowerFx(list => [...list, ...shows]);
          setTimeout(() => setPowerFx(list => list.filter(f => !shows.includes(f))), ABILITY_FX_MS);
        }
        onCascadeStep?.(step);
        before = step.boardAfter;

        await wait(pace(POP_MS));
        if (cancelled) return;

        const enterMap = new Map();
        for (const fm of step.fallMoves) {
          if (fm.isNew) {
            const cell = step.boardAfter[fm.toRow][fm.col];
            if (cell) enterMap.set(cell.id, fm.fromRow);
          }
        }
        enterRowMapRef.current = enterMap;
        setOptimisticBoard(step.boardAfter);
        setPoppingKeys(new Set());
        await wait(pace(FALL_SETTLE_MS));
      }

      if (cancelled) return;
      enterRowMapRef.current = null;
      setOptimisticBoard(null);
      onResolutionDone();
    })();

    return () => { cancelled = true; };
    // tileSize/onCascadeStep deliberately left out - a change to either must not
    // restart (and so replay) a cascade that's already animating.
  }, [pendingResolution, reduceMotion, onResolutionDone]);

  if (!displayBoard) return null;

  const tiles = boardToTiles(displayBoard, enterRowMapRef.current);

  return (
    <View
      style={[styles.grid, { width: boardPixelWidth, height: boardPixelHeight }]}
      accessible={true}
      accessibilityLabel={waterRows == null ? t('board.a11yNoFlood') : t('board.a11y', { n: Math.max(0, Math.ceil(animalRow - waterRows)) })}
      accessibilityRole="image"
    >
      {tiles.map(t => (
        <Tile
          key={t.id}
          id={t.id}
          type={t.type}
          row={t.row}
          col={t.col}
          tileSize={tileSize}
          slowMo={slowMo}
          reduceMotion={reduceMotion}
          active={active}
          target={t.type === highlightType}
          targetPulse={targetPulse}
          sway={sway}
          featured={t.type === featuredType}
          worried={worried}
          nudge={nudgeAt(t.row, t.col)}
          blink={!!hint?.cells.has(`${t.row},${t.col}`)}
          special={t.special}
          log={t.log}
          ice={t.ice}
          rock={t.rock}
          enterFromRow={t.enterFromRow}
          popping={poppingKeys.has(`${t.row},${t.col}`)}
          shakeNonce={
            shakeInfo && shakeInfo.nonce === shakeNonceRef.current &&
            ((shakeInfo.a[0] === t.row && shakeInfo.a[1] === t.col) || (shakeInfo.b[0] === t.row && shakeInfo.b[1] === t.col))
              ? shakeInfo.nonce
              : 0
          }
          onSwipe={trySwap}
        />
      ))}
      {waterRows != null && (
        <FloodLayer
          frozen={frozen}
          waterRows={waterRows}
          animalRow={animalRow}
          numRows={numRows}
          tileSize={tileSize}
          width={boardPixelWidth}
          slowMo={slowMo}
          reduceMotion={reduceMotion}
          paused={paused}
        />
      )}
      {powerFx.map(({ key, ...show }) => (
        <AbilityFX key={key} {...show} width={boardPixelWidth} height={boardPixelHeight} size={tileSize} reduceMotion={reduceMotion} />
      ))}
      {fx.map(f => (
        <MatchBurst
              calm={calm}
          key={f.key}
          cells={f.cells}
          value={f.value}
          cascadeIndex={f.cascadeIndex}
          tileSize={tileSize}
          reduceMotion={reduceMotion}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    alignSelf: 'center',
  },
  tile: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    // Darker bottom lip + light top rim reads as a raised, glossy tile.
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(0, 0, 0, 0.22)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.45)',
  },
  hintRing: { position: 'absolute', borderWidth: 4, borderColor: '#FFE14D', backgroundColor: 'rgba(255, 255, 255, 0.45)' },
  targetRing: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderWidth: 2.5,
    borderColor: '#FFD60A',
    shadowColor: '#FFD60A',
    shadowOpacity: 0.9,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 0 },
  },
  featuredStar: {
    position: 'absolute',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  floodClip: {
    overflow: 'hidden',
  },
  water: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    backgroundColor: 'rgba(30, 144, 255, 0.38)',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  waterFrozen: {
    backgroundColor: 'rgba(190, 235, 255, 0.5)',
  },
  waves: { position: 'absolute', top: -10, left: 0, flexDirection: 'row' },
  wavesBack: { top: -14, left: CREST / 2 },
  crest: { width: CREST, height: 11, borderTopLeftRadius: CREST / 2, borderTopRightRadius: CREST / 2, borderTopWidth: 3, borderColor: '#FFFFFF', backgroundColor: 'rgba(96, 180, 255, 0.75)' },
  crestBack: { borderTopWidth: 0, backgroundColor: 'rgba(170, 220, 255, 0.6)' },
  crestFrozen: { backgroundColor: 'rgba(205, 240, 255, 0.85)' },
  dangerLine: {
    position: 'absolute',
    left: 0,
    height: 0,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 69, 58, 0.9)',
  },
  dangerMarker: {
    position: 'absolute',
    right: -2,
    top: -14,
  },
  shine: {
    position: 'absolute',
    top: 2,
    left: '12%',
    right: '12%',
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
});
