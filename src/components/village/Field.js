// The village field: grass, river and everything standing on it. One finger
// drags the view and two pinch to zoom; while arranging, a finger on an item
// moves it instead. Uses React Native's own touch handling.
import Icon from '../Icon';
import { brewsReady } from '../../village/brewing';
import { voyageLeft } from '../../village/voyages';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, PanResponder, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from '../Tap';
import { useVillageAmbience } from '../../sound';
import { Shimmer, Smoke, FloatingCoin } from './Effects';
import { houseLevel, vaultFull, cityLevel, jobOf, nextCity, nextPurchase, shopArtName, castleStage, nextCastle, shopRate, fountainRate, isWorkshop, libraryLevel, nextLibrary, nextResearch } from '../../village/logic';
import { TRACKS } from '../../research';
import { carpentryAt, schoolAt } from '../../village/workshops';
import { VILLAGE } from '../../village/config';
import { WORLD, canPave, cellNear, fits, footprint, itemFor, land, riverTop, TOWN } from '../../village/grid';
import { readyCount } from '../../village/baking';
import { between, pathCell, pathKey, pathMask, TILES, newestTile } from '../../village/paths';
import { ART } from '../../village/art';
import { typeIn } from '../../village/homes';
import { residentName } from './names';
import Walker from './Walker';
import { ANIMALS } from '../../animals';
import Scenery from './Scenery';
import { scenery } from '../../village/scenery';
import { mapOf } from '../../village/maps';
import { FULL_CASTLE } from '../../shots';
import Night from './Night';
import { useThemeMode } from '../../hooks/useTheme';
import { SanctuaryAnimals, SanctuaryGround } from './Sanctuary';
import { workerArt, workerName } from './names';
import { petFace } from '../../faces';
import { anchorOf, strollers, walkers } from '../../village/walk';
import { t } from '../../i18n';
import { shopName } from './shopName';
import { DISPLAY_FONT, lineHeightFor } from '../../fonts';

const MAX_ZOOM = 1.75;
// Buildings and decorations are drawn at this share of their listed size, so
// more of the village shows at once. Their squares on the field don't change.
const ART_SCALE = 0.75;
// Glints on the water: x, and how far below the near bank.
const RIVER = [[90, 100], [260, 50], [430, 120], [590, 65], [760, 130], [910, 80], [1090, 110], [1270, 60], [1450, 125]];
const WIDE_RIVER = [...RIVER, [1610, 75], [1790, 115], [1960, 55], [2140, 100]];
// The view first shown is this big, however tall the field is.
const HOME_VIEW = { width: 1000, height: 1600 };
const BRIDGE_X = 500;
// Where the view was left, so coming back from a level doesn't move it.
let savedCamera = null;

// The world point in the middle of the view.
export function viewCentre(width, height) {
  const c = savedCamera;
  return c ? [(width / 2 - c.x) / c.zoom, (height / 2 - c.y) / c.zoom] : [WORLD.originX, 800];
}

// The square a picture is drawn in: standing on its footprint.
function pictureBox(id, cell) {
  const { cells, art: listed, kind, anchor } = itemFor(id);
  const art = listed * ART_SCALE;
  const f = footprint(cell, cells);
  return { left: f.x - art / 2, top: f.bottom - art * (anchor ?? (kind === 'shop' || kind === 'town' ? 0.86 : 0.85)), width: art, height: art };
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
const GridLines = React.memo(function GridLines({ width, left, right, top, bottom }) {
  const slope = WORLD.cellH / WORLD.cellW;
  // Lines are centred on a whole number of cells from the origin, so they fall
  // on cell edges however wide the field is.
  const cx = WORLD.originX + WORLD.cellW * Math.round((width / 2 - WORLD.originX) / WORLD.cellW);
  const half = Math.max(cx, width - cx);
  const length = 2 * half * Math.hypot(1, slope);
  const angle = `${(Math.atan(slope) * 180) / Math.PI}deg`;
  const lines = [];
  const reach = half * slope;
  for (let y = Math.floor((top - reach) / WORLD.cellH) * WORLD.cellH; y <= bottom + reach; y += WORLD.cellH) {
    for (const turn of [angle, `-${angle}`]) {
      lines.push(<View key={`${y}${turn}`} style={[styles.line, { left: cx - length / 2 - left, top: y - top, width: length, transform: [{ rotate: turn }] }]} />);
    }
  }
  return <View style={[styles.lines, { left, width: right - left, top, height: bottom - top }]} pointerEvents="none">{lines}</View>;
});

// One laid square. The picture overlaps its neighbours a hair so no seams show.
const Tile = React.memo(function Tile({ i, j, mask, art }) {
  const f = footprint([i, j], 1);
  return <Image source={ART[`${art}_${mask}`]} style={[styles.abs, { left: f.x - f.width / 2 - 1, top: f.top - 0.5, width: f.width + 2, height: f.height + 1 }]} />;
});

// All the laid paths. Only redrawn when they change.
const Paths = React.memo(function Paths({ paths, styles: picked, newest }) {
  const laid = new Set(paths);
  return paths.map((key) => {
    const [i, j] = pathCell(key);
    const id = picked?.[key] ?? newest;
    return <Tile key={key} i={i} j={j} mask={pathMask(laid, [i, j])} art={(TILES.find(t => t.id === id) ?? TILES[0]).art} />;
  });
});

// What a building earns, under its name.
function Rate({ perMinute }) {
  return (
    <View style={styles.rate}>
      <Image source={ART.icon_coin} style={styles.rateIcon} />
      <Text style={styles.rateText} allowFontScaling={false}>{t('village.perMin', { n: Math.round(perMinute).toLocaleString() })}</Text>
    </View>
  );
}

function Item({ id, cell, village, arranging, lifted, coinDelay, rescued, onShop, onResidents, onTown }) {
  const item = itemFor(id);
  // Depth: further down the field is in front, and a lifted item above all.
  const zIndex = lifted ? 100000 : Math.round(footprint(cell, item.cells).y);
  const box = { ...pictureBox(id, cell), zIndex };
  if (item.kind === 'decor') {
    return <Image source={ART[item.picture]} style={[styles.abs, box]} resizeMode="contain" />;
  }
  if (item.kind === 'house') {
    const art = VILLAGE.residents.find(r => r.id === item.resident).art;
    const level = houseLevel(village, item.resident);
    const job = jobOf(village, item.resident);
    const studying = village.school?.student === typeIn(village, item.resident);
    const picture = [level, level - 1].map(l => ART[`${art}_l${l}`]).find(Boolean) ?? ART[art];
    return (
      <TouchableOpacity
        style={[styles.abs, box]}
        activeOpacity={0.85}
        sound="building"
        onPress={() => onResidents(item.resident)}
        disabled={arranging}
        accessibilityRole="button"
        accessibilityLabel={t('village.houseOf', { name: residentName(village, item.resident) })}
      >
        <Image source={picture} style={styles.fill} resizeMode="contain" />
        {/* Who lives here and what they do; a star for each house level. */}
        <View style={styles.chipRow}>
          <View style={styles.tag}>
            <Text style={styles.tagName} allowFontScaling={false} numberOfLines={1}>{residentName(village, item.resident)}{level > 1 ? ` ${'★'.repeat(level)}` : ''}</Text>
            <Text style={styles.tagJob} allowFontScaling={false} numberOfLines={1}>{job ? shopName(job) : t(studying ? 'village.school.studying' : 'village.lookingForWork')}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // The city hall, library and store.
  if (item.kind === 'town') {
    const what = item.base ?? id; // a copy looks and opens like the first
    const name = t(`village.town.${what}`);
    // City Hall's and the Library's pictures grow with their level, and they
    // say when there's something to buy.
    const picture = what === 'city_hall' ? `city_hall_${cityLevel(village)}`
      : what === 'library' ? `library_${libraryLevel(village)}`
      : what === 'castle' ? `castle_${FULL_CASTLE ? VILLAGE.castle.repairs.length : castleStage(village)}`
      : item.picture;
    const full = (what === 'coin_vault' || what === 'coin_fountain') && vaultFull(village);
    const ready = what === 'city_hall' ? !!nextCity(village)?.affordable
      : what === 'castle' ? !!nextCastle(village)?.affordable
      : what === 'coin_vault' ? full
      : what === 'library' && (!!nextLibrary(village)?.affordable
        || TRACKS.some(track => nextResearch(village, track.id, rescued)?.affordable));
    return (
      <TouchableOpacity
        style={[styles.abs, box]}
        activeOpacity={0.85}
        sound="building"
        onPress={() => onTown(what)}
        disabled={arranging}
        accessibilityRole="button"
        accessibilityLabel={name}
      >
        <Image source={ART[picture]} style={styles.fill} resizeMode="contain" />
        {what === 'coin_fountain' && !full && !arranging && <FloatingCoin delay={coinDelay} size={box.width} />}
        <View style={styles.chipRow}>
          <View style={[styles.chip, ready && styles.chipReady]}>
            <Text style={styles.chipName} allowFontScaling={false}>{name}{what === 'coin_vault' && full ? ` · ${t('village.vault.full')}` : ''}</Text>
            {ready && what !== 'coin_vault' && <Text style={styles.chipName} allowFontScaling={false}><Icon name="upgrade" size={30} /></Text>}
          </View>
          {what === 'coin_fountain' && !arranging && <Rate perMinute={fountainRate(village)} />}
        </View>
      </TouchableOpacity>
    );
  }

  const level = village.shops[id]?.level ?? 0;
  const art = shopArtName(id, level);
  const name = shopName(id);
  const next = nextPurchase(village, id);
  const baked = (id === 'bakery' && readyCount(village, Date.now()) > 0)
    || (id === 'teahouse' && brewsReady(village, Date.now()) > 0);
  const trip = village.voyages?.[id];
  const docked = !!trip && voyageLeft(trip, Date.now()) === 0; // back with planks
  const planked = id === 'carpenter' && carpentryAt(village, Date.now()).held > 0;
  const taught = id === 'school' && schoolAt(village, Date.now()).held > 0;
  return (
    <TouchableOpacity
      style={[styles.abs, box]}
      activeOpacity={0.85}
      sound="building"
      onPress={() => onShop(id)}
      disabled={arranging}
      accessibilityRole="button"
      accessibilityLabel={art ? `${name}. ${t('common.levelN', { n: level })}` : name}
    >
      <Image source={ART[art ?? 'plot_empty']} style={styles.fill} resizeMode="contain" />
      {art && <Smoke art={art} size={box.width} />}
      {art && !arranging && !isWorkshop(id) && !vaultFull(village) && <FloatingCoin delay={coinDelay} size={box.width} />}
      <View style={styles.chipRow}>
        <View style={[styles.chip, (next?.affordable || baked || docked || planked || taught) && styles.chipReady]}>
          <Text style={styles.chipName} allowFontScaling={false}>{name}</Text>
          {!art && next && (
            <>
              <Image source={ART.icon_leaf} style={styles.chipIcon} />
              <Text style={styles.chipName} allowFontScaling={false}>{next.cost.toLocaleString()}</Text>
            </>
          )}
          {art && isWorkshop(id) && level > 1 && <Text style={styles.chipName} allowFontScaling={false}>{'★'.repeat(level)}</Text>}
          {art && next?.affordable && <Text style={styles.chipName} allowFontScaling={false}><Icon name="upgrade" size={30} /></Text>}
          {baked && <Text style={styles.chipName} allowFontScaling={false}><Icon name={id === 'teahouse' ? 'sphere' : 'baked'} size={30} /></Text>}
          {docked && <Text style={styles.chipName} allowFontScaling={false}><Icon name="boat" size={30} /></Text>}
          {planked && <Text style={styles.chipName} allowFontScaling={false}><Icon name="plank" size={30} /></Text>}
          {taught && <Text style={styles.chipName} allowFontScaling={false}><Icon name="star" size={30} /></Text>}
        </View>
        {art && !arranging && !isWorkshop(id) && <Rate perMinute={shopRate(village, id)} />}
      </View>
    </TouchableOpacity>
  );
}

export default function Field({ village, rescued = 0, positions, arranging, selected, width, height, onShop, onResidents, onTown, onMove, onSelect, pathTool = null, onStroke, preview = null }) {
  const level = village ? cityLevel(village) : 1;
  const roaming = village ? strollers(village, rescued, level) : { town: [], meadow: [] };
  const world = land(level);
  const map = mapOf(preview ?? village?.map);
  const night = useThemeMode().mode === 'dark';
  useVillageAmbience(night);
  const minZoom = Math.max(width / world.width, height / world.height);
  const maxZoom = Math.max(MAX_ZOOM, minZoom);
  // The camera: a world point p is on screen at p * zoom + (x, y).
  const clamp = ({ x, y, zoom }) => {
    const z = Math.min(maxZoom, Math.max(minZoom, zoom));
    return { zoom: z, x: Math.min(0, Math.max(width - world.width * z, x)), y: Math.min(0, Math.max(height - world.height * z, y)) };
  };
  const camera = useRef(null);
  if (!camera.current) {
    // First shown: the original town, however much land has been added.
    const zoom = Math.max(width / HOME_VIEW.width, height / HOME_VIEW.height);
    camera.current = clamp(savedCamera ?? { zoom, x: width / 2 - WORLD.originX * zoom, y: height / 2 - 800 * zoom });
  }
  // Animated values, so dragging doesn't re-render the village.
  const anim = useMemo(() => ({ x: new Animated.Value(0), y: new Animated.Value(0), zoom: new Animated.Value(1) }), []);
  const show = (next) => {
    camera.current = next;
    savedCamera = next;
    // The view is scaled about its centre, so shift by what that moves.
    anim.x.setValue(next.x - (world.width / 2) * (1 - next.zoom));
    anim.y.setValue(next.y - (world.height / 2) * (1 - next.zoom));
    anim.zoom.setValue(next.zoom);
  };
  useEffect(() => { show(clamp(camera.current)); }, [width, height, level]);

  // The item being moved: { id, cell, ok }.
  const [drag, setDrag] = useState(null);
  const dragRef = useRef(null);
  const setDragging = (next) => { dragRef.current = next; setDrag(next); };
  useEffect(() => { if (!arranging) setDragging(null); }, [arranging]);

  // The path stroke under the finger: its squares, in the order touched.
  const [stroke, setStrokeState] = useState([]);
  const strokeRef = useRef([]);
  const lastRef = useRef(null);
  const setStroke = (next) => { strokeRef.current = next; setStrokeState(next); };
  const dropStroke = () => { lastRef.current = null; if (strokeRef.current.length) setStroke([]); };
  useEffect(() => { if (!pathTool) dropStroke(); }, [pathTool]);

  // The handlers are created once; this is what they read.
  const live = useRef(null);
  live.current = { arranging, positions, onMove, onSelect, clamp, level, show, pathTool, onStroke };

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

    // Adds the square under the finger, and any it skipped over, to the stroke.
    const paintAt = (p) => {
      const point = toWorld(p);
      const cell = cellNear(point.x, point.y, 1);
      const from = lastRef.current ?? cell;
      lastRef.current = cell;
      const seen = new Set(strokeRef.current.map(pathKey));
      const added = between(from, cell).filter(c => !seen.has(pathKey(c)) && canPave(c, live.current.level));
      if (added.length) setStroke([...strokeRef.current, ...added]);
    };

    const start = (p, pick = false) => {
      base = { ...p, camera: camera.current, grab: null };
      if (live.current.pathTool) {
        // One finger draws; a second one turns the gesture into moving the view.
        if (p.count === 2) dropStroke();
        else if (pick) paintAt(p);
        base.drawing = p.count === 1 && pick;
        return;
      }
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
      if (live.current.pathTool && p.count === 1) {
        // Left over from a pinch, a lone finger draws nothing until lifted.
        if (base.drawing) paintAt(p);
        return;
      }
      if (base.grab && dragRef.current) {
        const { id, cell } = dragRef.current;
        const point = toWorld(p);
        const next = cellNear(point.x - base.grab.dx, point.y - base.grab.dy, itemFor(id).cells);
        if (next[0] !== cell[0] || next[1] !== cell[1]) setDragging({ id, cell: next, ok: fits(live.current.positions, id, next, live.current.level) });
        return;
      }
      const from = base.camera;
      const zoom = p.count === 2 && base.gap > 0 ? from.zoom * (p.gap / base.gap) : from.zoom;
      const z = live.current.clamp({ ...from, zoom }).zoom;
      // Keep what was under the fingers under the fingers.
      live.current.show(live.current.clamp({ zoom: z, x: p.x - ((base.x - from.x) / from.zoom) * z, y: p.y - ((base.y - from.y) / from.zoom) * z }));
    };
    const release = () => {
      const moved = dragRef.current;
      if (moved?.ok) live.current.onMove(moved.id, moved.cell);
      setDragging(null);
      if (strokeRef.current.length) live.current.onStroke(strokeRef.current);
      dropStroke();
      base = null;
    };
    return PanResponder.create({
      // Background touches, and every touch while arranging.
      onStartShouldSetPanResponder: () => true,
      // Takes over from a button once the finger travels, so taps still work.
      onMoveShouldSetPanResponderCapture: (e, g) => g.numberActiveTouches > 1 || Math.hypot(g.dx, g.dy) > 8,
      onPanResponderGrant: (e) => { base = null; lastRef.current = null; start(fingers(e), true); },
      onPanResponderMove: move,
      onPanResponderRelease: release,
      onPanResponderTerminate: () => { setDragging(null); dropStroke(); base = null; },
      onPanResponderTerminationRequest: () => false,
    });
  }, []);

  // Back to front, with the item being moved on top.
  const order = Object.entries(positions)
    .map(([id, cell]) => [id, drag?.id === id ? drag.cell : cell])
    .sort((a, b) => (a[0] === drag?.id) - (b[0] === drag?.id) || footprint(a[1], itemFor(a[0]).cells).bottom - footprint(b[1], itemFor(b[0]).cells).bottom);
  let shops = 0;
  // Where light shows after dark: windows of what is built, and lanterns.
  const lights = !night ? [] : order.flatMap(([id, cell]) => {
    const { kind, picture } = itemFor(id);
    const lantern = picture === 'lantern';
    const lit = lantern || kind === 'town' || kind === 'house' || (kind === 'shop' && village?.shops[id]?.level > 0);
    if (!lit) return [];
    const box = pictureBox(id, cell);
    return [{ id, x: box.left + box.width / 2, y: box.top + box.height * (lantern ? 0.45 : 0.62), radius: box.width * (lantern ? 0.75 : 0.34) }];
  });

  // The bulb plants and crystals glow after dark too.
  if (night && !map.edge) {
    scenery(level).edge.forEach(({ kind, x, y, size }, i) => {
      if (kind === 'bulbs' || kind === 'crystal') lights.push({ id: `glow${i}`, x, y: y - size * 0.4, radius: size * 0.6 });
    });
  }

  return (
    <View style={StyleSheet.absoluteFill} {...responder.panHandlers}>
      <Animated.View
        pointerEvents={arranging ? 'none' : 'box-none'}
        style={[styles.world, { backgroundColor: map.ground, width: world.width, height: world.height, transform: [{ translateX: anim.x }, { translateY: anim.y }, { scale: anim.zoom }] }]}
      >
        <View style={[styles.river, { top: riverTop(level) }, map.water && { backgroundColor: map.water, borderColor: map.bank }]} pointerEvents="none">
          {(map.pictures || !map.water) && <Image source={ART[map.pictures ? `${map.id}_water` : 'moon_water']} style={styles.fill} resizeMode="repeat" />}
        </View>
        <Shimmer points={(level >= 2 ? WIDE_RIVER : RIVER).map(([x, y]) => [x, riverTop(level) + y])} />
        {level >= 3 && (
          <View style={[styles.bridge, { top: riverTop(level) - 20 }]} pointerEvents="none">
            {Array.from({ length: 9 }, (_, i) => <View key={i} style={styles.plank} />)}
          </View>
        )}
        {level >= 2 && <SanctuaryGround />}
        <Scenery level={level} map={map} />
        {village && <Paths paths={village.paths} styles={village.pathStyles} newest={newestTile(village)} />}
        {arranging && world.areas.map(area => (
          <GridLines key={area.top} width={world.width} left={area.left - 40} right={area.right + 40} top={area.top - 20} bottom={area.bottom} />
        ))}
        {arranging && Object.entries(positions).map(([id, cell]) => (
          drag?.id === id ? null : <Diamond key={id} cell={cell} cells={itemFor(id).cells} style={id === selected ? styles.picked : styles.taken} />
        ))}
        {drag && <Diamond cell={drag.cell} cells={itemFor(drag.id).cells} style={drag.ok ? styles.free : styles.blocked} />}
        {stroke.map(cell => <Diamond key={pathKey(cell)} cell={cell} cells={1} style={pathTool === 'erase' ? styles.blocked : styles.picked} />)}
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
            onTown={onTown}
            rescued={rescued}
          />
        ))}
        {/* Out of the way while arranging. */}
        {village && !arranging && walkers(village, positions).map(({ id, near }, index) => {
          const anchor = anchorOf(positions, near);
          const job = jobOf(village, id);
          const doing = job
            ? t('village.atShop', { name: shopName(job) })
            : t(VILLAGE.floodlings.includes(id) ? 'village.free' : 'village.lookingForWork');
          return <Walker key={`${id}:${anchor.x},${anchor.y}`} source={workerArt(village, id, night ? 'sleepy' : null)} name={workerName(village, id)} doing={doing} positions={positions} anchor={anchor} index={index} areas={world.areas} paths={village.paths} />;
        })}
        {!arranging && positions.city_hall && VILLAGE.specials.filter(f => village?.specials.includes(f.id)).map((pet, i) => (
          <Walker key={pet.id} source={petFace(pet.id, night ? 'sleepy' : null, ART[pet.id])} name={pet.name} doing={t('village.special.title')} positions={positions} anchor={anchorOf(positions, 'city_hall')} index={3 + i} areas={world.areas} paths={village.paths} />
        ))}
        {/* Unlocked animals without a house, spread around the town's buildings. */}
        {village && !arranging && roaming.town.map((type, i) => {
          const spots = TOWN.concat('bakery', 'teahouse', 'dock').filter(id => positions[id]);
          if (!spots.length) return null;
          const anchor = anchorOf(positions, spots[i % spots.length]);
          return (
            <Walker key={`${ANIMALS[type].id}:${anchor.x},${anchor.y}`} source={ANIMALS[type].icon} name={t('animal.name', { type })}
              doing={t('village.stroll')} positions={positions} anchor={anchor} index={i + 1} areas={world.areas} paths={village.paths} />
          );
        })}
        {village && !arranging && <SanctuaryAnimals types={roaming.meadow} positions={positions} />}
        {night && <Night width={world.width} height={world.height} lights={lights} />}
      </Animated.View>
    </View>
  );
}

const paper = '#FFF8EC';
const ink = '#3C2D28';
const styles = StyleSheet.create({
  world: { position: 'absolute', left: 0, top: 0, backgroundColor: '#B9A3E3' },
  abs: { position: 'absolute' },
  fill: { width: '100%', height: '100%' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  river: { position: 'absolute', left: 0, right: 0, height: 180, overflow: 'hidden', borderTopWidth: 14, borderBottomWidth: 14, borderColor: '#E8C9D6', backgroundColor: '#9ED8F5' },
  bridge: { position: 'absolute', left: BRIDGE_X - 80, width: 160, height: 220, justifyContent: 'space-between', backgroundColor: '#7A522D', paddingVertical: 4, paddingHorizontal: 10 },
  plank: { height: 18, borderRadius: 4, backgroundColor: '#C69A66' },
  lines: { position: 'absolute', overflow: 'hidden' },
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
  tag: { alignItems: 'center', backgroundColor: paper, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 2 },
  tagName: { fontFamily: DISPLAY_FONT, fontSize: 24, lineHeight: lineHeightFor(24), color: ink },
  tagJob: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: lineHeightFor(18), color: ink },
  chipName: { fontFamily: DISPLAY_FONT, fontSize: 28, lineHeight: lineHeightFor(28), color: ink },
  chipIcon: { width: 28, height: 28 },
  rate: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, backgroundColor: '#FFF1C4', borderRadius: 16, borderWidth: 2, borderColor: '#E0A100', paddingHorizontal: 10 },
  rateIcon: { width: 22, height: 22 },
  rateText: { fontFamily: DISPLAY_FONT, fontSize: 22, lineHeight: lineHeightFor(22), color: ink },
});
