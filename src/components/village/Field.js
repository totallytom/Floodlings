// The village field: grass, river and everything standing on it. One finger
// drags the view and two pinch to zoom; while arranging, a finger on an item
// moves it instead. Uses React Native's own touch handling.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Shimmer, Smoke, FloatingCoin } from './Effects';
import { nextPurchase, shopArtName } from '../../village/logic';
import { VILLAGE } from '../../village/config';
import { WORLD, cellNear, fits, footprint, itemFor } from '../../village/grid';
import { ART, residentArt } from '../../village/art';
import { residentName } from './names';
import Walker from './Walker';
import { anchorOf, walkers } from '../../village/walk';
import { t } from '../../i18n';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const MAX_ZOOM = 1.3;
const RIVER = [[90, 1520], [260, 1470], [430, 1540], [590, 1485], [760, 1550], [910, 1500]];
// Where the view was left, so coming back from a level doesn't move it.
let savedCamera = null;

// The world point in the middle of the view.
export function viewCentre(width, height) {
  const c = savedCamera;
  return c ? [(width / 2 - c.x) / c.zoom, (height / 2 - c.y) / c.zoom] : [WORLD.width / 2, WORLD.height / 2];
}

// The square a picture is drawn in: standing on its footprint.
function pictureBox(id, cell) {
  const { cells, art, kind } = itemFor(id);
  const f = footprint(cell, cells);
  return { left: f.x - art / 2, top: f.bottom - art * (kind === 'shop' ? 0.86 : 0.85), width: art, height: art };
}

// A diamond covering a footprint: a square turned 45 degrees and squashed.
function Diamond({ cell, cells, style }) {
  const f = footprint(cell, cells);
  const side = f.width / Math.SQRT2;
  return (
    <View
      pointerEvents="none"
      style={[styles.abs, style, { left: f.x - side / 2, top: f.y - side / 2, width: side, height: side, transform: [{ scaleY: WORLD.cellH / WORLD.cellW }, { rotate: '45deg' }] }]}
    />
  );
}

// Both sets of grid lines, shown while arranging.
const GridLines = React.memo(function GridLines() {
  const slope = WORLD.cellH / WORLD.cellW;
  const length = WORLD.width * Math.hypot(1, slope);
  const angle = `${(Math.atan(slope) * 180) / Math.PI}deg`;
  const lines = [];
  const reach = (WORLD.width / 2) * slope;
  for (let y = -Math.ceil(reach / WORLD.cellH) * WORLD.cellH; y <= WORLD.riverTop + reach; y += WORLD.cellH) {
    for (const turn of [angle, `-${angle}`]) {
      lines.push(<View key={`${y}${turn}`} style={[styles.line, { left: (WORLD.width - length) / 2, top: y, width: length, transform: [{ rotate: turn }] }]} />);
    }
  }
  return <View style={styles.lines} pointerEvents="none">{lines}</View>;
});

function Item({ id, cell, village, arranging, lifted, coinDelay, onShop, onResidents }) {
  const item = itemFor(id);
  // Depth: further down the field is in front, and a lifted item above all.
  const zIndex = lifted ? 100000 : Math.round(footprint(cell, item.cells).y);
  const box = { ...pictureBox(id, cell), zIndex };
  if (item.kind === 'decor') {
    return <Image source={ART[item.picture]} style={[styles.abs, box]} resizeMode="contain" />;
  }
  // A newcomer waiting for a house.
  if (item.kind === 'guest') {
    return (
      <TouchableOpacity
        style={[styles.abs, styles.centre, box]}
        onPress={onResidents}
        disabled={arranging}
        accessibilityRole="button"
        accessibilityLabel={t('village.guestA11y', { name: residentName(item.resident) })}
      >
        <View style={styles.bubble}>
          <Image source={ART[residentArt(item.resident)]} style={styles.bubbleArt} />
          <View style={styles.bang}><Text style={styles.bangText} allowFontScaling={false}>!</Text></View>
        </View>
      </TouchableOpacity>
    );
  }
  if (item.kind === 'house') {
    const art = VILLAGE.residents.find(r => r.id === item.resident).art;
    return (
      <TouchableOpacity
        style={[styles.abs, box]}
        activeOpacity={0.85}
        onPress={onResidents}
        disabled={arranging}
        accessibilityRole="button"
        accessibilityLabel={t('village.houseOf', { name: residentName(item.resident) })}
      >
        <Image source={ART[art]} style={styles.fill} resizeMode="contain" />
      </TouchableOpacity>
    );
  }

  const level = village.shops[id].level;
  const art = shopArtName(id, level);
  const name = t(`village.shop.${id}`);
  const next = nextPurchase(village, id);
  return (
    <TouchableOpacity
      style={[styles.abs, box]}
      activeOpacity={0.85}
      onPress={() => onShop(id)}
      disabled={arranging}
      accessibilityRole="button"
      accessibilityLabel={art ? `${name}. ${t('common.levelN', { n: level })}` : name}
    >
      <Image source={ART[art ?? 'plot_empty']} style={styles.fill} resizeMode="contain" />
      {art && <Smoke art={art} size={item.art} />}
      {art && !arranging && <FloatingCoin delay={coinDelay} size={item.art} />}
      <View style={styles.chipRow}>
        <View style={[styles.chip, next?.affordable && styles.chipReady]}>
          <Text style={styles.chipName} allowFontScaling={false}>{name}</Text>
          {!art && next && (
            <>
              <Image source={ART.icon_leaf} style={styles.chipIcon} />
              <Text style={styles.chipName} allowFontScaling={false}>{next.cost.toLocaleString()}</Text>
            </>
          )}
          {art && next?.affordable && <Text style={styles.chipName} allowFontScaling={false}>⬆</Text>}
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function Field({ village, positions, arranging, selected, width, height, onShop, onResidents, onMove, onSelect }) {
  const minZoom = Math.max(width / WORLD.width, height / WORLD.height);
  const maxZoom = Math.max(MAX_ZOOM, minZoom);
  // The camera: a world point p is on screen at p * zoom + (x, y).
  const clamp = ({ x, y, zoom }) => {
    const z = Math.min(maxZoom, Math.max(minZoom, zoom));
    return { zoom: z, x: Math.min(0, Math.max(width - WORLD.width * z, x)), y: Math.min(0, Math.max(height - WORLD.height * z, y)) };
  };
  const camera = useRef(null);
  if (!camera.current) {
    camera.current = clamp(savedCamera ?? { zoom: minZoom, x: (width - WORLD.width * minZoom) / 2, y: (height - WORLD.height * minZoom) / 2 });
  }
  // Animated values, so dragging doesn't re-render the village.
  const anim = useMemo(() => ({ x: new Animated.Value(0), y: new Animated.Value(0), zoom: new Animated.Value(1) }), []);
  const show = (next) => {
    camera.current = next;
    savedCamera = next;
    // The view is scaled about its centre, so shift by what that moves.
    anim.x.setValue(next.x - (WORLD.width / 2) * (1 - next.zoom));
    anim.y.setValue(next.y - (WORLD.height / 2) * (1 - next.zoom));
    anim.zoom.setValue(next.zoom);
  };
  useEffect(() => { show(clamp(camera.current)); }, [width, height]);

  // The item being moved: { id, cell, ok }.
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  const setDragging = (next) => { dragRef.current = next; setDrag(next); };
  useEffect(() => { if (!arranging) setDragging(null); }, [arranging]);

  // The handlers are created once; this is what they read.
  const live = useRef(null);
  live.current = { arranging, positions, onMove, onSelect, clamp };

  const responder = useMemo(() => {
    let base = null; // where the current finger (or pair) started
    const fingers = (e) => {
      const list = e.nativeEvent.touches?.length ? e.nativeEvent.touches : [e.nativeEvent];
      const [a, b] = list;
      return b
        ? { count: 2, x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2, gap: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) }
        : { count: 1, x: a.pageX, y: a.pageY, gap: 0 };
    };
    const toWorld = (p) => ({ x: (p.x - camera.current.x) / camera.current.zoom, y: (p.y - camera.current.y) / camera.current.zoom });
    // The front-most item whose picture is under the finger.
    const itemAt = (point) => Object.entries(live.current.positions)
      .map(([id, cell]) => ({ id, cell, box: pictureBox(id, cell), bottom: footprint(cell, itemFor(id).cells).bottom }))
      .sort((a, b) => b.bottom - a.bottom)
      .find(({ box }) => point.x > box.left + box.width * 0.2 && point.x < box.left + box.width * 0.8
        && point.y > box.top + box.height * 0.25 && point.y < box.top + box.height * 0.95);

    const start = (p, pick = false) => {
      base = { ...p, camera: camera.current, grab: null };
      if (pick && p.count === 1 && live.current.arranging) {
        const point = toWorld(p);
        const hit = itemAt(point);
        live.current.onSelect(hit?.id ?? null);
        if (!hit) return;
        const f = footprint(hit.cell, itemFor(hit.id).cells);
        base.grab = { dx: point.x - f.x, dy: point.y - f.y };
        setDragging({ id: hit.id, cell: hit.cell, ok: true });
      }
    };
    const move = (e) => {
      const p = fingers(e);
      if (!base || p.count !== base.count) {
        if (p.count === 2) setDragging(null); // a second finger means zooming
        start(p);
        return;
      }
      if (base.grab && dragRef.current) {
        const { id, cell } = dragRef.current;
        const point = toWorld(p);
        const next = cellNear(point.x - base.grab.dx, point.y - base.grab.dy, itemFor(id).cells);
        if (next[0] !== cell[0] || next[1] !== cell[1]) setDragging({ id, cell: next, ok: fits(live.current.positions, id, next) });
        return;
      }
      const from = base.camera;
      const zoom = p.count === 2 && base.gap > 0 ? from.zoom * (p.gap / base.gap) : from.zoom;
      const z = live.current.clamp({ ...from, zoom }).zoom;
      // Keep what was under the fingers under the fingers.
      show(live.current.clamp({ zoom: z, x: p.x - ((base.x - from.x) / from.zoom) * z, y: p.y - ((base.y - from.y) / from.zoom) * z }));
    };
    const release = () => {
      const moved = dragRef.current;
      if (moved?.ok) live.current.onMove(moved.id, moved.cell);
      setDragging(null);
      base = null;
    };
    return PanResponder.create({
      // Background touches, and every touch while arranging.
      onStartShouldSetPanResponder: () => true,
      // Takes over from a button once the finger travels, so taps still work.
      onMoveShouldSetPanResponderCapture: (e, g) => g.numberActiveTouches > 1 || Math.hypot(g.dx, g.dy) > 8,
      onPanResponderGrant: (e) => { base = null; start(fingers(e), true); },
      onPanResponderMove: move,
      onPanResponderRelease: release,
      onPanResponderTerminate: () => { setDragging(null); base = null; },
      onPanResponderTerminationRequest: () => false,
    });
  }, []);

  // Back to front, with the item being moved on top.
  const order = Object.entries(positions)
    .map(([id, cell]) => [id, drag?.id === id ? drag.cell : cell])
    .sort((a, b) => (a[0] === drag?.id) - (b[0] === drag?.id) || footprint(a[1], itemFor(a[0]).cells).bottom - footprint(b[1], itemFor(b[0]).cells).bottom);
  let shops = 0;

  return (
    <View style={StyleSheet.absoluteFill} {...responder.panHandlers}>
      <Animated.View
        pointerEvents={arranging ? 'none' : 'box-none'}
        style={[styles.world, { transform: [{ translateX: anim.x }, { translateY: anim.y }, { scale: anim.zoom }] }]}
      >
        <Image source={ART.ground_grass} style={styles.fill} resizeMode="repeat" />
        <View style={styles.river} pointerEvents="none">
          <Image source={ART.water_tile} style={styles.fill} resizeMode="repeat" />
        </View>
        <Shimmer points={RIVER} />
        {arranging && <GridLines />}
        {arranging && Object.entries(positions).map(([id, cell]) => (
          drag?.id === id ? null : <Diamond key={id} cell={cell} cells={itemFor(id).cells} style={id === selected ? styles.picked : styles.taken} />
        ))}
        {drag && <Diamond cell={drag.cell} cells={itemFor(drag.id).cells} style={drag.ok ? styles.free : styles.blocked} />}
        {village && order.map(([id, cell]) => (
          <Item
            key={id}
            id={id}
            cell={cell}
            village={village}
            arranging={arranging}
            lifted={drag?.id === id}
            coinDelay={itemFor(id).kind === 'shop' ? shops++ * 1200 : 0}
            onShop={onShop}
            onResidents={onResidents}
          />
        ))}
        {/* Out of the way while arranging. */}
        {village && !arranging && walkers(village, positions).map(({ id, near }, index) => {
          const anchor = anchorOf(positions, near);
          return <Walker key={`${id}:${anchor.x},${anchor.y}`} id={id} village={village} positions={positions} anchor={anchor} index={index} />;
        })}
      </Animated.View>
    </View>
  );
}

const paper = '#FFF8EC';
const ink = '#3C2D28';
const styles = StyleSheet.create({
  world: { position: 'absolute', left: 0, top: 0, width: WORLD.width, height: WORLD.height },
  abs: { position: 'absolute' },
  fill: { width: '100%', height: '100%' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  river: { position: 'absolute', left: 0, right: 0, top: WORLD.riverTop, bottom: 0, overflow: 'hidden', borderTopWidth: 14, borderColor: '#B98E5A' },
  lines: { position: 'absolute', left: 0, right: 0, top: 0, height: WORLD.riverTop, overflow: 'hidden' },
  line: { position: 'absolute', height: 2, backgroundColor: 'rgba(255, 255, 255, 0.35)' },
  taken: { backgroundColor: 'rgba(255, 255, 255, 0.28)' },
  picked: { backgroundColor: 'rgba(255, 211, 107, 0.85)' },
  free: { backgroundColor: 'rgba(70, 200, 80, 0.6)' },
  blocked: { backgroundColor: 'rgba(220, 70, 50, 0.65)' },
  bubble: { width: 88, height: 88, borderRadius: 44, backgroundColor: paper, borderWidth: 4, borderColor: '#E0A100', alignItems: 'center', justifyContent: 'center' },
  bubbleArt: { width: 68, height: 68 },
  bang: { position: 'absolute', top: -10, right: -10, width: 38, height: 38, borderRadius: 19, backgroundColor: '#D9503F', alignItems: 'center', justifyContent: 'center' },
  bangText: { fontSize: 26, lineHeight: 32, fontWeight: 'bold', color: '#FFFFFF' },
  // Sizes here are world units, so the label grows and shrinks with the zoom.
  chipRow: { position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: paper, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 4 },
  chipReady: { backgroundColor: '#FFD36B' },
  chipName: { fontFamily: DISPLAY_FONT, fontSize: 28, lineHeight: lineHeightFor(28), color: ink },
  chipIcon: { width: 28, height: 28 },
});
