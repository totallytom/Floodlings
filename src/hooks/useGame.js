import { addRun } from '../endless';
import { useState, useEffect, useCallback, useRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { generateBoard, isAdjacent, swapCells, wouldMatch, resolveBoard, shuffleBoard, tilesCleared, isPinned, addDriftwood, addCharges } from '../gameLogic';
import { getLevelConfig, getFreeModeConfig, getZenModeConfig, getRescueLevelConfig, FREE_MODE_SECONDS, starsForScore, isGreatMove, FLOOD, floodHeadroom, RUSH, rushSpeed, surgesOn, driftwoodOn, twistOn } from '../constants';
import { t } from '../i18n';
import { withResearch } from '../research';
import { VILLAGE } from '../village/config';
import { BOOST, POWER } from '../abilities';
import { tierOf } from '../villagers';
import { chargeNeed, teamTypes } from '../team';
import { ANIMALS, BAKERS, powerFor, STARTING_ANIMALS, paletteFor, rescuedCountFor, earnedBeforeMissions, RESCUE_STEP, featuredAnimalFor, withFeatured, FEATURED_BONUS_PER_TILE } from '../animals';
import { dayNumber } from './useRewards';
import { track } from '../analytics';
import { useGameSounds } from './useGameSounds';
import { useAds } from './useAds';
import { leavesDue } from '../village/logic';

const HS_KEY = 'cf_highscore';
const FREE_HS_KEY = 'cf_free_highscore';
const ENDLESS_KEY = 'cf_endless_best'; // JSON { score, seconds, runs }
const ZEN_HS_KEY = 'cf_zen_highscore';
const RESCUE_HS_KEY = 'cf_rescue_highscore';
const BEST_LEVEL_KEY = 'cf_best_level';
const RESCUE_BEST_LEVEL_KEY = 'cf_rescue_best_level';
// Checkpoints for the two level-based modes: the level the player is on and the
// run score they had when it started, so Continue picks up exactly there.
const LEVELS_PROGRESS_KEY = 'cf_levels_progress';
const RESCUE_PROGRESS_KEY = 'cf_rescue_progress';
// Best star rating per level number, e.g. { "1": 3, "2": 1 }.
const LEVELS_STARS_KEY = 'cf_levels_stars';
const RESCUE_STARS_KEY = 'cf_rescue_stars';
const START_PROGRESS = { level: 1, score: 0 };
// The zoo: how many roster animals are rescued (see animals.js), and how many of
// those the player has already seen the welcome celebration for. A gap between
// the two (e.g. after an update adds animals a player is already past) is shown
// one celebration per level clear.
const ZOO_KEY = 'cf_zoo';
// How long the FLOODED! overlay waits for a revive decision before Game Over.
const REVIVE_PROMPT_MS = 7000;
// Consecutive losses on the same level, per mode: { levels: { level, n }, rescue: {...} }.
// Drives the quiet assist in FLOOD.assist; cleared on a win.
const FAIL_STREAK_KEY = 'cf_fail_streak';
const NO_STREAK = { levels: { level: 0, n: 0 }, rescue: { level: 0, n: 0 } };
const START_ZOO = { rescued: STARTING_ANIMALS, celebrated: STARTING_ANIMALS };

function parseJSON(raw, fallback) {
  try { return raw ? JSON.parse(raw) : fallback; } catch { return fallback; }
}

// accessibilityLiveRegion (used elsewhere for the same announcements) is Android-only;
// iOS VoiceOver needs an explicit announcement instead. Android already gets these via
// the live-region props in JSX, so this only fires on iOS to avoid double-announcing.
function announceIOS(message) {
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
}

export default function useGame({ soundEnabled = true, adsReady = false, adsRemoved = false, rewards = null, onLeaves = null, onPlayReward = null, onGamePlayed = null, getResearch = null, getPerks = null, getVillagers = null, onVillagerUse = null, getTeam = null, resultScreen = false, puzzleOnly = false } = {}) {
  const { playSwap, playCombo, playClear, playFailed, playWrong, playCorrect, playZen, playLowMoves, playWaterRise, playDrain, playLastChance, playHeartbeat, setWaterAmbience } = useGameSounds(soundEnabled);
  const { trackLevelClear, showInterstitial, showRewarded, rewLoaded, interstitialsShown } = useAds({ adsReady, adsRemoved });
  const [screen, setScreen] = useState('home');
  const [mode, setMode] = useState('levels'); // levels | free | zen | rescue
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [board, setBoard] = useState(null);
  // Rising Flood (Levels / Rescue only - null in Free and Zen): `rows` is how
  // many rows from the bottom are underwater; `lastChance` is 'none' until the
  // water first reaches the animal, 'active' while the player's final move plays
  // out, then 'used'. An object so later features (frozen water, a one-time
  // float save) can add fields without reshaping it.
  const [flood, setFlood] = useState(null);
  // Buckets earned on the board (drain the water), and how full the meter that
  // earns the next one is (0..1).
  // The "keep playing?" ad offer shown over the FLOODED! overlay.
  const [revivePrompt, setRevivePrompt] = useState(false);
  const failTimerRef = useRef(null);
  const canContinueRef = useRef(true);
  const rewLoadedRef = useRef(false);
  const [buckets, setBuckets] = useState(0);
  const [rewardMeter, setRewardMeter] = useState(0);
  // Tiles cleared per animal toward its next power tile.
  const [charges, setCharges] = useState({});
  const chargesRef = useRef({});
  const [levelScore, setLevelScore] = useState(0);
  const [rescueCount, setRescueCount] = useState(0);
  const [missionBlasts, setMissionBlasts] = useState(0);
  const [combo, setCombo] = useState(0);
  const [streak, setStreak] = useState(0);
  const [levelsProgress, setLevelsProgress] = useState(START_PROGRESS);
  const [rescueProgress, setRescueProgress] = useState(START_PROGRESS);
  const [levelsStars, setLevelsStars] = useState({});
  const [rescueStars, setRescueStars] = useState({});
  const [phase, setPhase] = useState('playing'); // intro | playing | resolving | cleared | celebrate | failed
  const [paused, setPaused] = useState(false);
  const [highScore, setHighScore] = useState(0);
  const [freeBestScore, setFreeBestScore] = useState(0);
  const [zenBestScore, setZenBestScore] = useState(0);
  const [rescueBestScore, setRescueBestScore] = useState(0);
  const [bestLevel, setBestLevel] = useState(1);
  const [rescueBestLevel, setRescueBestLevel] = useState(1);
  // Furthest level reached according to the save; null until it has been read.
  const [savedFurthest, setSavedFurthest] = useState(null);
  const [freeTimeLeft, setFreeTimeLeft] = useState(FREE_MODE_SECONDS);
  const [canContinue, setCanContinue] = useState(true);
  const [levelStats, setLevelStats] = useState({ stars: 3 });
  const [pendingResolution, setPendingResolution] = useState(null);
  const [zoo, setZoo] = useState(START_ZOO);
  // Roster index of the animal being welcomed (phase 'celebrate'), else null.
  const [celebration, setCelebration] = useState(null);
  // The active level/session config, including `types` - the animals its board
  // draws from - which depends on the zoo, so it's set when a level starts
  // rather than re-derived from the level number.
  const [config, setConfig] = useState(() => {
    const base = getLevelConfig(1);
    return { ...base, types: paletteFor(1, base.numTypes, STARTING_ANIMALS) };
  });

  // Refs to break stale closures in callbacks
  const modeRef = useRef('levels');
  const levelRef = useRef(1);
  const scoreRef = useRef(0);
  const boardRef = useRef(null);
  const floodRef = useRef(null);
  const bucketsRef = useRef(0);
  const failStreakRef = useRef(NO_STREAK);
  // Per-level numbers sent with level_end (see levelExtras).
  const statsRef = useRef({ seconds: 0, lastChances: 0, bucketsUsed: 0, specials: 0, badSwipes: 0, assisted: false });
  // Power effects (freeze / float) from the swap now animating, applied when it
  // finishes so they land with the cascade.
  const pendingEffectsRef = useRef([]);
  const pendingTiersRef = useRef({});
  const meterTilesRef = useRef(0);
  const levelsProgressRef = useRef(START_PROGRESS);
  // Swaps made this level - analytics only, now that there's no move limit.
  const movesUsedRef = useRef(0);
  const levelScoreRef = useRef(0);
  const rescueCountRef = useRef(0);
  const freeTimeLeftRef = useRef(FREE_MODE_SECONDS);
  const streakRef = useRef(0);
  const starsRef = useRef({ levels: {}, rescue: {} });
  const configRef = useRef(config);
  const zooRef = useRef(START_ZOO);
  // What to do once the player taps through a rescue celebration (advance to the
  // next level, via the usual ad check).
  const afterCelebrationRef = useRef(null);
  const rewardsRef = useRef(rewards);
  rewardsRef.current = rewards;
  // Village leaves: the latest payment, shown on the level-end screens.
  const [leavesEarned, setLeavesEarned] = useState(0);
  const onLeavesRef = useRef(onLeaves);
  const onPlayRewardRef = useRef(onPlayReward);
  onPlayRewardRef.current = onPlayReward;
  const puzzleOnlyRef = useRef(puzzleOnly);
  puzzleOnlyRef.current = puzzleOnly;
  const onGamePlayedRef = useRef(onGamePlayed);
  onGamePlayedRef.current = onGamePlayed;
  // Once a game: a board that's flooded, revived and then won is still one.
  const countGame = () => {
    if (statsRef.current.counted) return;
    statsRef.current.counted = true;
    onGamePlayedRef.current?.();
  };
  const [playReward, setPlayReward] = useState(0); // full meters this game
  const [playLeaves, setPlayLeaves] = useState(0); // and the leaves they paid
  onLeavesRef.current = onLeaves;
  const getResearchRef = useRef(getResearch);
  getResearchRef.current = getResearch;
  // What the town's Tea Houses and Boat Docks do (see shopPerks), in any mode.
  // Villager levels: what's saved, and where each move's play is sent.
  const villagersRef = useRef({ get: getVillagers, use: onVillagerUse });
  villagersRef.current = { get: getVillagers, use: onVillagerUse };
  // The team picked on the goal card (else the saved one) is who's on the board
  // in every mode. With none, the usual mix.
  const teamRef = useRef(null);
  const getTeamRef = useRef(getTeam);
  getTeamRef.current = getTeam;
  const boardTypes = (palette, size, rescued, featured, required = []) =>
    teamTypes(teamRef.current ?? getTeamRef.current?.(), size, rescued, palette, required)
      ?? withFeatured(palette, featured, rescued, required);
  const getPerksRef = useRef(getPerks);
  getPerksRef.current = getPerks;
  const perks = () => getPerksRef.current?.() ?? { water: 1, bucketRows: 0, startBuckets: 0 };
  // Library research counts in Levels and Species Rescue only, so Endless best
  // scores stay comparable.
  const research = () => (modeRef.current === 'levels' || modeRef.current === 'rescue'
    ? getResearchRef.current?.() ?? null
    : null);
  // Bonus points from today's star animal on the last move, for the HUD pop.
  const [featuredBonus, setFeaturedBonus] = useState(null);
  // A swipe that didn't make a match: which animal gets to taunt the player.
  const [taunt, setTaunt] = useState(null);
  const tauntNonce = useRef(0);
  const featuredBonusNonce = useRef(0);

  // Today's star animal, from the rescued ones (see featuredAnimalFor).
  const featuredToday = useCallback(
    () => featuredAnimalFor(rewardsRef.current?.today ?? dayNumber(), zooRef.current.rescued),
    [],
  );

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { levelRef.current = level; }, [level]);
  useEffect(() => { scoreRef.current = score; }, [score]);
  useEffect(() => { boardRef.current = board; }, [board]);
  useEffect(() => { levelScoreRef.current = levelScore; }, [levelScore]);
  useEffect(() => { rescueCountRef.current = rescueCount; }, [rescueCount]);
  useEffect(() => { freeTimeLeftRef.current = freeTimeLeft; }, [freeTimeLeft]);
  useEffect(() => { streakRef.current = streak; }, [streak]);
  useEffect(() => { canContinueRef.current = canContinue; }, [canContinue]);
  useEffect(() => { rewLoadedRef.current = rewLoaded; }, [rewLoaded]);

  useEffect(() => {
    AsyncStorage.getItem(FAIL_STREAK_KEY).then(raw => {
      const saved = parseJSON(raw, null);
      if (saved?.levels && saved?.rescue) failStreakRef.current = saved;
    });
    AsyncStorage.getItem(HS_KEY).then(val => {
      if (val) setHighScore(parseInt(val, 10));
    });
    AsyncStorage.getItem(FREE_HS_KEY).then(val => {
      if (val) setFreeBestScore(parseInt(val, 10));
    });
    AsyncStorage.getItem(ZEN_HS_KEY).then(val => {
      if (val) setZenBestScore(parseInt(val, 10));
    });
    AsyncStorage.getItem(RESCUE_HS_KEY).then(val => {
      if (val) setRescueBestScore(parseInt(val, 10));
    });
    AsyncStorage.getItem(BEST_LEVEL_KEY).then(val => {
      if (val) setBestLevel(parseInt(val, 10));
    });
    AsyncStorage.getItem(RESCUE_BEST_LEVEL_KEY).then(val => {
      if (val) setRescueBestLevel(parseInt(val, 10));
    });
    // Players from before checkpoints existed only have cf_best_level (saved on
    // every level start, so it's the level they were on) - resume them there.
    AsyncStorage.multiGet([LEVELS_PROGRESS_KEY, BEST_LEVEL_KEY, RESCUE_PROGRESS_KEY, RESCUE_BEST_LEVEL_KEY, LEVELS_STARS_KEY, RESCUE_STARS_KEY, ZOO_KEY])
      .then(([[, lp], [, bl], [, rp], [, rbl], [, ls], [, rs], [, zs]]) => {
        const levels = parseJSON(lp, null) ?? { level: bl ? parseInt(bl, 10) : 1, score: 0 };
        const rescue = parseJSON(rp, null) ?? { level: rbl ? parseInt(rbl, 10) : 1, score: 0 };
        levelsProgressRef.current = levels;
        setLevelsProgress(levels);
        setRescueProgress(rescue);
        starsRef.current = { levels: parseJSON(ls, {}), rescue: parseJSON(rs, {}) };
        setLevelsStars(starsRef.current.levels);
        setRescueStars(starsRef.current.rescue);
        // Rescues follow the furthest level cleared in either mode, so players
        // from before the zoo existed (or past newly added animals) catch up.
        const furthest = Math.max(levels.level, rescue.level, bl ? parseInt(bl, 10) : 1, rbl ? parseInt(rbl, 10) : 1);
        const saved = parseJSON(zs, {});
        // A zoo saved before rescue missions keeps everything levels had
        // earned by then. Marked straight away, so that happens only once.
        const owed = saved.missions ? rescuedCountFor(furthest - 1) : earnedBeforeMissions(furthest - 1);
        const rescued = Math.min(ANIMALS.length, Math.max(saved.rescued ?? STARTING_ANIMALS, owed));
        const z = { rescued, celebrated: Math.min(rescued, saved.celebrated ?? STARTING_ANIMALS), missions: true, puzzleAt: saved.puzzleAt ?? 0 };
        if (!saved.missions) AsyncStorage.setItem(ZOO_KEY, JSON.stringify(z));
        zooRef.current = z;
        setZoo(z);
        setSavedFurthest(Number.isFinite(furthest) ? furthest : 1);
      });
  }, []);

  const saveZoo = useCallback((z) => {
    zooRef.current = z;
    setZoo(z);
    AsyncStorage.setItem(ZOO_KEY, JSON.stringify(z));
  }, []);

  // Called on every level clear (Levels or Rescue). Rescues whatever clearing
  // `lvl` earns, and returns the next animal still waiting for its celebration
  // (roster index), or null.
  const recordClear = useCallback((lvl) => {
    const z = zooRef.current;
    let rescued = Math.max(z.rescued, rescuedCountFor(lvl));
    let { puzzleAt = 0 } = z;
    // Without the village there are no missions, so levels bring the rest.
    if (puzzleOnlyRef.current && z.rescued >= BAKERS && lvl % RESCUE_STEP === 0 && lvl > puzzleAt && z.rescued < ANIMALS.length) {
      rescued = z.rescued + 1;
      puzzleAt = lvl;
    }
    if (rescued !== z.rescued) {
      saveZoo({ ...z, rescued, puzzleAt });
      for (let i = z.rescued; i < rescued; i++) track.animalRescued(ANIMALS[i].id, i + 1);
    }
    return rescued > z.celebrated ? z.celebrated : null;
  }, [saveZoo]);

  // Ends the rescue celebration: marks the animal as welcomed, then advances.
  const finishCelebration = useCallback(() => {
    const z = zooRef.current;
    saveZoo({ ...z, celebrated: Math.min(z.rescued, z.celebrated + 1) });
    setCelebration(null);
    const next = afterCelebrationRef.current;
    afterCelebrationRef.current = null;
    next?.();
  }, [saveZoo]);

  const applyConfig = useCallback((cfg) => {
    configRef.current = cfg;
    setConfig(cfg);
    // A new level/session drops any celebration left pending by quitting
    // mid-way; it's shown again on the next clear since it was never finished.
    setCelebration(null);
    // Pop-ups from the previous level/session must not replay when the game
    // screen opens again.
    setTaunt(null);
    setFeaturedBonus(null);
    afterCelebrationRef.current = null;
  }, []);

  const saveProgress = useCallback((which, lvl, runScore) => {
    const progress = { level: lvl, score: runScore };
    if (which === 'rescue') {
      setRescueProgress(progress);
      AsyncStorage.setItem(RESCUE_PROGRESS_KEY, JSON.stringify(progress));
    } else {
      levelsProgressRef.current = progress;
      setLevelsProgress(progress);
      AsyncStorage.setItem(LEVELS_PROGRESS_KEY, JSON.stringify(progress));
    }
  }, []);

  const setFailStreak = useCallback((which, level, n) => {
    failStreakRef.current = { ...failStreakRef.current, [which]: { level, n } };
    AsyncStorage.setItem(FAIL_STREAK_KEY, JSON.stringify(failStreakRef.current));
  }, []);
  // A real Game Over (not a revived fail) counts toward the assist.
  const recordLoss = useCallback((which) => {
    const cur = failStreakRef.current[which];
    const level = levelRef.current;
    setFailStreak(which, level, cur.level === level ? cur.n + 1 : 1);
  }, [setFailStreak]);
  const lossesOn = (which, level) => {
    const cur = failStreakRef.current[which];
    return cur.level === level ? cur.n : 0;
  };
  // Consecutive Game Overs on the level being played (0 outside Levels / Rescue).
  const lossCount = () => (!configRef.current?.mission && modeRef.current === 'levels' || modeRef.current === 'rescue') ? lossesOn(modeRef.current, levelRef.current) : 0;
  const isAssisted = (which, level) => lossesOn(which, level) >= FLOOD.assist.afterLosses;

  // Numbers sent with level_end: how the run went, for balancing from real play.
  const levelExtras = () => {
    const cfg = configRef.current;
    const progress = modeRef.current === 'rescue'
      ? rescueCountRef.current / (cfg.targetCount || 1)
      : levelScoreRef.current / (cfg.targetScore || 1);
    const st = statsRef.current;
    const which = modeRef.current === 'rescue' ? 'rescue' : 'levels';
    return {
      seconds: Math.round(st.seconds),
      moves: movesUsedRef.current,
      progress_pct: Math.min(100, Math.round(progress * 100)),
      near_miss: progress >= 0.85 && progress < 1 ? 1 : 0,
      last_chances: st.lastChances,
      rewards: st.rewards || 0,
      buckets_used: st.bucketsUsed,
      specials: st.specials,
      bad_swipes: st.badSwipes,
      assisted: st.assisted ? 1 : 0,
      losses_in_row: lossesOn(which, levelRef.current),
    };
  };

  // Pays this attempt's leaves, at a win or a Game Over. Quitting pays nothing.
  const payLeaves = useCallback((won) => {
    const st = statsRef.current;
    const due = leavesDue(st.tiles, won, st.leavesPaid, st.specials);
    st.leavesPaid = (st.leavesPaid || 0) + due;
    setLeavesEarned(due);
    if (due > 0) onLeavesRef.current?.(due);
  }, []);

  // True while replaying a level already cleared (opened from the level map):
  // those runs must never move the saved checkpoint backwards.
  const isReplay = useCallback(
    () => modeRef.current === 'levels' && levelRef.current < levelsProgressRef.current.level,
    [],
  );

  // Keeps the best rating per level - replaying a level for fewer stars never
  // lowers it.
  const saveStars = useCallback((which, lvl, stars) => {
    const current = starsRef.current[which];
    if ((current[lvl] || 0) >= stars) return;
    const next = { ...current, [lvl]: stars };
    starsRef.current = { ...starsRef.current, [which]: next };
    if (which === 'rescue') {
      setRescueStars(next);
      AsyncStorage.setItem(RESCUE_STARS_KEY, JSON.stringify(next));
    } else {
      setLevelsStars(next);
      AsyncStorage.setItem(LEVELS_STARS_KEY, JSON.stringify(next));
    }
  }, []);

  const saveHighScore = useCallback(async (newScore) => {
    const raw = await AsyncStorage.getItem(HS_KEY);
    const current = raw ? parseInt(raw, 10) : 0;
    if (newScore > current) {
      await AsyncStorage.setItem(HS_KEY, String(newScore));
      setHighScore(newScore);
    }
  }, []);

  const saveFreeBestScore = useCallback(async (newScore) => {
    const raw = await AsyncStorage.getItem(FREE_HS_KEY);
    const current = raw ? parseInt(raw, 10) : 0;
    if (newScore > current) {
      await AsyncStorage.setItem(FREE_HS_KEY, String(newScore));
      setFreeBestScore(newScore);
    }
  }, []);

  const saveZenBestScore = useCallback(async (newScore) => {
    const raw = await AsyncStorage.getItem(ZEN_HS_KEY);
    const current = raw ? parseInt(raw, 10) : 0;
    if (newScore > current) {
      await AsyncStorage.setItem(ZEN_HS_KEY, String(newScore));
      setZenBestScore(newScore);
    }
  }, []);

  const saveRescueBestScore = useCallback(async (newScore) => {
    const raw = await AsyncStorage.getItem(RESCUE_HS_KEY);
    const current = raw ? parseInt(raw, 10) : 0;
    if (newScore > current) {
      await AsyncStorage.setItem(RESCUE_HS_KEY, String(newScore));
      setRescueBestScore(newScore);
    }
  }, []);

  const saveBestLevel = useCallback(async (lvl) => {
    const raw = await AsyncStorage.getItem(BEST_LEVEL_KEY);
    const current = raw ? parseInt(raw, 10) : 0;
    if (lvl > current) {
      await AsyncStorage.setItem(BEST_LEVEL_KEY, String(lvl));
      setBestLevel(lvl);
    }
  }, []);

  const saveRescueBestLevel = useCallback(async (lvl) => {
    const raw = await AsyncStorage.getItem(RESCUE_BEST_LEVEL_KEY);
    const current = raw ? parseInt(raw, 10) : 0;
    if (lvl > current) {
      await AsyncStorage.setItem(RESCUE_BEST_LEVEL_KEY, String(lvl));
      setRescueBestLevel(lvl);
    }
  }, []);

  const setFloodState = useCallback((f) => {
    floodRef.current = f;
    setFlood(f);
  }, []);

  // "Tetris intensity": one-off events for the screen to flash, the current
  // combo-rush multiplier, and the quick-match chain behind it.
  const [rushEvent, setRushEvent] = useState(null);
  const [rushMult, setRushMult] = useState(1);
  const rushNonce = useRef(0);
  const chainRef = useRef({ n: 0, at: -99 });
  const emitRush = useCallback((kind) => setRushEvent({ kind, nonce: ++rushNonce.current }), []);
  const resetChain = useCallback(() => {
    chainRef.current = { n: 0, at: -99 };
    setRushMult(1);
  }, []);

  // Endless Flood personal best.
  const [endlessBest, setEndlessBest] = useState({ score: 0, seconds: 0 });
  const [runSeconds, setRunSeconds] = useState(0);
  const [runId, setRunId] = useState(null); // the Endless run just saved
  useEffect(() => {
    AsyncStorage.getItem(ENDLESS_KEY).then(raw => {
      if (!raw) return;
      try { setEndlessBest(JSON.parse(raw)); } catch (e) {}
    });
  }, []);
  const saveEndlessBest = useCallback(async (newScore, seconds) => {
    const id = statsRef.current.runId ?? (statsRef.current.runId = Date.now());
    setRunId(id);
    let saved = null;
    try { saved = JSON.parse(await AsyncStorage.getItem(ENDLESS_KEY)); } catch (e) {}
    const next = addRun(saved, { id, score: newScore, seconds });
    await AsyncStorage.setItem(ENDLESS_KEY, JSON.stringify(next));
    setEndlessBest(next);
  }, []);

  // A fresh level starts with the water at FLOOD.startRows; Free/Zen have none.
  const resetFlood = useCallback((on, extraBuckets = 0) => {
    movesUsedRef.current = 0;
    statsRef.current = { seconds: 0, lastChances: 0, bucketsUsed: 0, specials: 0, badSwipes: 0, assisted: extraBuckets > 0, speedSteps: 0, driftIn: RUSH.driftwood.everySeconds, iceIn: RUSH.ice.everySeconds, rockIn: RUSH.rock.everySeconds, tiles: 0, leavesPaid: 0 };
    setLeavesEarned(0);
    setPlayReward(0);
    setPlayLeaves(0);
    resetChain();
    setRushEvent(null);
    const start = on ? FLOOD.startBuckets + extraBuckets + perks().startBuckets : 0;
    bucketsRef.current = start;
    meterTilesRef.current = 0;
    setBuckets(start);
    setRewardMeter(0);
    chargesRef.current = {};
    setCharges({});
    setFloodState(on ? { rows: FLOOD.startRows, lastChance: 'none', lastChanceLeft: 0, frozenLeft: 0, floatSave: false, shield: false, shieldDrain: 0, floatBoost: 0, slowLeft: 0, surgeIn: RUSH.surge.everySeconds, surgeWarn: 0, seconds: 0, speed: 0 } : null);
  }, [setFloodState, resetChain]);

  const startNewLevel = useCallback((lvl, runScore = scoreRef.current) => {
    const base = getLevelConfig(lvl);
    const rescued = zooRef.current.rescued;
    const featured = featuredToday();
    const assisted = isAssisted('levels', lvl);
    const cfg = {
      ...base,
      riseScale: base.riseScale * (assisted ? FLOOD.assist.riseScale : 1),
      featured,
      types: boardTypes(paletteFor(lvl, base.numTypes, rescued), base.numTypes, rescued, featured),
    };
    applyConfig(cfg);
    const newBoard = generateBoard(cfg.rows, cfg.cols, cfg.types);
    setLevel(lvl);
    setBoard(newBoard);
    resetFlood(true, assisted ? FLOOD.assist.extraBuckets : 0);
    setLevelScore(0);
    setCombo(0);
    setStreak(0);
    // 'intro' holds the board (Board.js only accepts swipes during 'playing')
    // until the player has seen this level's target score/move count and taps
    // Start - levels vary a lot in what they demand, so that's worth reading
    // before the timer on your attention starts.
    setPhase('intro');
    setPendingResolution(null);
    setCanContinue(true); // the +moves continue is offered once per level
    if (lvl >= levelsProgressRef.current.level) {
      saveBestLevel(lvl);
      saveProgress('levels', lvl, runScore);
    }
  }, [saveBestLevel, saveProgress, applyConfig, resetFlood]);

  const startPlaying = useCallback(() => {
    const m = modeRef.current;
    track.levelStart(m, m === 'levels' || m === 'rescue' ? levelRef.current : 0);
    setPhase('playing');
  }, []);

  // Free/Zen get a fresh mix of rescued animals every session.
  const startFreeGame = useCallback(() => {
    const base = getFreeModeConfig();
    const rescued = zooRef.current.rescued;
    const featured = featuredToday();
    const cfg = { ...base, featured, types: boardTypes(paletteFor(Date.now(), base.numTypes, rescued), base.numTypes, rescued, featured) };
    applyConfig(cfg);
    const newBoard = generateBoard(cfg.rows, cfg.cols, cfg.types);
    setMode('free');
    setBoard(newBoard);
    resetFlood(false);
    setScore(0);
    setLevelScore(0);
    setCombo(0);
    setStreak(0);
    setFreeTimeLeft(FREE_MODE_SECONDS);
    // Same 'intro' hold as startNewLevel - see the target/moves comment there;
    // here it's so the player sees the 3:30 budget and their best before it starts.
    setPhase('intro');
    setPendingResolution(null);
    setPaused(false);
    setScreen('game');
  }, [applyConfig, resetFlood]);

  const startZenGame = useCallback(() => {
    const base = getZenModeConfig();
    const rescued = zooRef.current.rescued;
    const featured = featuredToday();
    const cfg = { ...base, featured, types: boardTypes(paletteFor(Date.now(), base.numTypes, rescued), base.numTypes, rescued, featured) };
    applyConfig(cfg);
    const newBoard = generateBoard(cfg.rows, cfg.cols, cfg.types);
    setMode('zen');
    setBoard(newBoard);
    resetFlood(false);
    setScore(0);
    setLevelScore(0);
    setCombo(0);
    setStreak(0);
    // Zen has no clock and no fail state - the only way out is Return to Menu
    // (via the pause overlay), which saves the score same as any other mode.
    setPhase('intro');
    setPendingResolution(null);
    setPaused(false);
    setScreen('game');
    playZen();
  }, [applyConfig, resetFlood, playZen]);

  const startRescueLevel = useCallback((lvl, runScore = scoreRef.current) => {
    const base = getRescueLevelConfig(lvl);
    // Offset seed so Rescue level N doesn't mirror Levels level N's animals.
    const rescued = zooRef.current.rescued;
    const featured = featuredToday();
    const palette = paletteFor(lvl + 1000, base.numTypes, rescued);
    // Target picked before the star animal is mixed in, so a Rescue level asks
    // for the same species every day.
    const targetType = palette[base.targetSlot];
    const types = boardTypes(palette, base.numTypes, rescued, featured, [targetType]);
    const assisted = isAssisted('rescue', lvl);
    const cfg = { ...base, riseScale: base.riseScale * (assisted ? FLOOD.assist.riseScale : 1), featured, types, targetType };
    applyConfig(cfg);
    const newBoard = generateBoard(cfg.rows, cfg.cols, cfg.types);
    setLevel(lvl);
    setBoard(newBoard);
    resetFlood(true, assisted ? FLOOD.assist.extraBuckets : 0);
    setLevelScore(0);
    setRescueCount(0);
    setCombo(0);
    setStreak(0);
    // Same 'intro' hold as startNewLevel - lets the player see which animal and
    // how many they need before the move count starts ticking down.
    setPhase('intro');
    setPendingResolution(null);
    setCanContinue(true); // the +moves continue is offered once per level
    saveRescueBestLevel(lvl);
    saveProgress('rescue', lvl, runScore);
  }, [saveRescueBestLevel, saveProgress, applyConfig, resetFlood]);

  // A rescue mission: one Species Rescue board where the target is the next
  // animal to come home. It has no checkpoint, so retries are free.
  const startMission = useCallback((animal) => {
    const def = VILLAGE.missions[animal - BAKERS];
    const rescued = zooRef.current.rescued;
    if (!def || animal !== rescued) return;
    const base = getRescueLevelConfig(def.board);
    const featured = featuredToday();
    const palette = [animal, ...paletteFor(animal + 5000, base.numTypes - 1, rescued)];
    const types = boardTypes(palette, base.numTypes, rescued, featured, [animal]);
    const mission = { animal, blasts: def.blasts ?? 0, noBucket: !!def.noBucket, fast: !!def.rise };
    applyConfig({ ...base, targetCount: def.target, riseScale: base.riseScale * (def.rise ?? 1) * FLOOD.missionEase, featured, types, targetType: animal, mission });
    setMode('rescue');
    modeRef.current = 'rescue';
    levelRef.current = animal - BAKERS + 1;
    setLevel(levelRef.current);
    setBoard(generateBoard(base.rows, base.cols, types));
    resetFlood(true);
    setScore(0);
    scoreRef.current = 0;
    setLevelScore(0);
    setRescueCount(0);
    setMissionBlasts(0);
    setCombo(0);
    setStreak(0);
    setPhase('intro');
    setPendingResolution(null);
    setCanContinue(true);
    setPaused(false);
    setScreen('game');
  }, [applyConfig, resetFlood]);

  // Resumes from the saved checkpoint (level 1 on a fresh install).
  const startRescueGame = useCallback(() => {
    setMode('rescue');
    setScore(rescueProgress.score);
    setCanContinue(true);
    setPaused(false);
    startRescueLevel(rescueProgress.level, rescueProgress.score);
    setScreen('game');
  }, [startRescueLevel, rescueProgress]);

  const restartRescueGame = useCallback(() => {
    setMode('rescue');
    setScore(0);
    setCanContinue(true);
    setPaused(false);
    startRescueLevel(1, 0);
    setScreen('game');
  }, [startRescueLevel]);

  // A failed run keeps its level but not its score - Try Again (or Continue from
  // home) replays that same level from 0, while the rewarded-ad Continue keeps the
  // score (it's still in memory and gets re-checkpointed by startNewLevel).
  const endGame = useCallback(() => {
    countGame();
    saveHighScore(scoreRef.current);
    payLeaves(false);
    recordLoss('levels');
    if (!isReplay()) saveProgress('levels', levelRef.current, 0);
    setScreen('gameover');
  }, [saveHighScore, saveProgress, isReplay, recordLoss, payLeaves]);

  const endFreeGame = useCallback(() => {
    track.sessionEnd('free', scoreRef.current);
    saveFreeBestScore(scoreRef.current);
    showInterstitial(() => setScreen('gameover'));
  }, [saveFreeBestScore, showInterstitial]);

  // Endless Flood: no target, the water keeps getting faster; survive.
  const startEndlessGame = useCallback(() => {
    const rescued = zooRef.current.rescued;
    const featured = featuredToday();
    const base = { ...getFreeModeConfig(), numTypes: RUSH.endless.numTypes, riseScale: 1 };
    const cfg = { ...base, featured, types: boardTypes(paletteFor(Date.now(), base.numTypes, rescued), base.numTypes, rescued, featured) };
    applyConfig(cfg);
    setMode('endless');
    modeRef.current = 'endless';
    setBoard(generateBoard(cfg.rows, cfg.cols, cfg.types));
    resetFlood(true);
    setScore(0);
    scoreRef.current = 0;
    setLevelScore(0);
    setCombo(0);
    setStreak(0);
    setPhase('intro');
    setPendingResolution(null);
    setCanContinue(true);
    setPaused(false);
    setScreen('game');
  }, [applyConfig, resetFlood]);

  const endEndlessGame = useCallback(() => {
    countGame();
    const seconds = Math.floor(statsRef.current.seconds);
    setRunSeconds(seconds);
    track.sessionEnd('endless', scoreRef.current);
    saveEndlessBest(scoreRef.current, seconds);
    showInterstitial(() => setScreen('gameover'));
  }, [saveEndlessBest, showInterstitial]);

  const endRescueGame = useCallback(() => {
    countGame();
    if (configRef.current?.mission) {
      payLeaves(false);
      setScreen('gameover');
      return;
    }
    saveRescueBestScore(scoreRef.current);
    payLeaves(false);
    recordLoss('rescue');
    saveProgress('rescue', levelRef.current, 0);
    setScreen('gameover');
  }, [saveRescueBestScore, saveProgress, recordLoss, payLeaves]);

  const handleFreeTimeUp = useCallback(() => {
    playFailed();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    setPhase('failed');
    announceIOS(t('end.timesUpA11y'));
    setTimeout(() => endFreeGame(), 1500);
  }, [endFreeGame, playFailed]);

  // Free Mode countdown - only ticks while actually playing a free-mode session.
  useEffect(() => {
    if (mode !== 'free' || screen !== 'game' || phase !== 'playing' || paused) return;
    const interval = setInterval(() => {
      setFreeTimeLeft(t => (t <= 1 ? 0 : t - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [mode, screen, phase, paused]);

  useEffect(() => {
    if (mode === 'free' && freeTimeLeft === 0 && phase === 'playing' && screen === 'game') {
      handleFreeTimeUp();
    }
  }, [freeTimeLeft, mode, phase, screen, handleFreeTimeUp]);

  // Resumes from the saved checkpoint (level 1 on a fresh install).
  const startGame = useCallback(() => {
    setMode('levels');
    setScore(levelsProgress.score);
    setCanContinue(true);
    setPaused(false);
    startNewLevel(levelsProgress.level, levelsProgress.score);
    setScreen('game');
  }, [startNewLevel, levelsProgress]);

  // From the goal card, which has said what the level asks: no "Start" card.
  const startFromCard = useCallback((bonusBucket, team) => {
    if (team) teamRef.current = team;
    startGame();
    modeRef.current = 'levels';
    levelRef.current = levelsProgress.level;
    if (bonusBucket) addStartBucket();
    startPlaying();
  }, [startGame, startPlaying, levelsProgress]);

  const restartGame = useCallback(() => {
    setMode('levels');
    setScore(0);
    setCanContinue(true);
    setPaused(false);
    startNewLevel(1, 0);
    setScreen('game');
  }, [startNewLevel]);

  // Rewarded continue: drains FLOOD.reviveDrainRows of water on the SAME board,
  // keeping this level's score/rescue count, so the player can finish the level
  // they nearly beat. The last chance is re-armed too. Works for Levels and
  // Rescue alike - the board, levelScore and rescueCount are all still in state
  // after a fail. Only spent once the reward is actually earned, so closing the
  // ad early keeps the offer; startNewLevel/startRescueLevel re-arm it, making it
  // once per level.
  const resumeWithDrain = useCallback((n) => {
    clearTimeout(failTimerRef.current);
    setRevivePrompt(false);
    setTaunt(null);
    setFeaturedBonus(null);
    const f = floodRef.current;
    setFloodState({
      ...(f ?? { rows: FLOOD.startRows }),
      rows: Math.max(FLOOD.floorRows, (f?.rows ?? FLOOD.startRows) - n),
      lastChance: 'none',
      lastChanceLeft: 0,
      surgeWarn: 0,
      surgeIn: RUSH.surge.everySeconds,
    });
    playDrain();
    resetChain();
    setCombo(0);
    setStreak(0);
    streakRef.current = 0;
    setPendingResolution(null);
    setPaused(false);
    setPhase('playing');
    setScreen('game');
  }, [setFloodState, playDrain, resetChain]);

  const onContinue = useCallback(() => {
    const placement = screen === 'gameover' ? 'revive_gameover' : 'revive';
    showRewarded(() => {
      track.adCompleted(placement);
      track.reviveAd(modeRef.current, levelRef.current);
      // Levels / Rescue: once per level. Endless Flood: as often as an ad is ready.
      if (modeRef.current !== 'endless') setCanContinue(false);
      resumeWithDrain(FLOOD.reviveDrainRows);
    });
  }, [showRewarded, resumeWithDrain, screen]);

  // The Game Over screen's revive button, logged once each time it appears.
  const gameOverOfferLogged = useRef(false);
  useEffect(() => {
    if (screen !== 'gameover') { gameOverOfferLogged.current = false; return; }
    const revivable = modeRef.current === 'levels' || modeRef.current === 'rescue' || modeRef.current === 'endless';
    if (!gameOverOfferLogged.current && revivable && canContinue && rewLoaded) {
      gameOverOfferLogged.current = true;
      track.adOffered('revive_gameover');
    }
  }, [screen, canContinue, rewLoaded]);

  // Endless Flood, out of buckets mid-run: watch an ad to drain. The game pauses
  // so the water can't rise behind the ad; closing it early leaves it paused.
  // Rewarded "start with +1 bucket" offer on the level intro card.
  const addStartBucket = useCallback(() => {
    bucketsRef.current = Math.min(FLOOD.maxBuckets, bucketsRef.current + 1);
    setBuckets(bucketsRef.current);
  }, []);

  const drainByAd = useCallback(() => {
    if (modeRef.current !== 'endless' || !floodRef.current) return;
    setPaused(true);
    showRewarded(() => {
      track.reviveAd('endless', 0);
      resumeWithDrain(FLOOD.reviveDrainRows);
    });
  }, [showRewarded, resumeWithDrain]);

  // Drain booster from the daily gift (inventory key 'moves', kept from when it
  // gave +5 moves so saved inventories carry over): same as the rewarded
  // continue, but paid with a booster instead of an ad. Doesn't use up the
  // once-per-level ad offer - they're separate.
  const continueWithBooster = useCallback(() => {
    if (!rewards?.spend('moves')) return;
    track.boosterUse('moves', modeRef.current, levelRef.current);
    resumeWithDrain(FLOOD.reviveDrainRows);
  }, [rewards, resumeWithDrain]);

  // Shuffle booster: rearranges the board in place (tiles slide to new spots).
  // Costs no move. Levels and Rescue only - Free/Zen scores stay comparable.
  const applyShuffle = useCallback(() => {
    const m = modeRef.current;
    if ((m !== 'levels' && m !== 'rescue') || phase !== 'playing' || paused || !boardRef.current) return false;
    if (!rewards?.spend('shuffle')) return false;
    track.boosterUse('shuffle', m, levelRef.current);
    const next = shuffleBoard(boardRef.current, configRef.current.types);
    boardRef.current = next;
    setBoard(next);
    setCombo(0);
    playSwap();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    announceIOS(t('booster.shuffledA11y'));
    return true;
  }, [rewards, phase, paused, playSwap]);

  const togglePause = useCallback(() => {
    setPaused(p => !p);
  }, []);

  const returnToMenu = useCallback(() => {
    if (modeRef.current === 'zen') {
      // Zen has no timer and no fail state, so Return to Menu is the only point
      // in a session that can ever show an ad - without this, a Zen session
      // (how ever long) would generate zero ad revenue.
      saveZenBestScore(scoreRef.current);
      track.sessionEnd('zen', scoreRef.current);
      setPaused(false);
      showInterstitial(() => setScreen('home'));
      return;
    }
    // Quitting an Endless run is an ad break too, like finishing one (unless the
    // run never actually started).
    if (modeRef.current === 'endless') {
      saveEndlessBest(scoreRef.current, Math.floor(statsRef.current.seconds));
      setPaused(false);
      if (statsRef.current.seconds > 0) {
        track.sessionEnd('endless', scoreRef.current);
        showInterstitial(() => setScreen('home'));
      } else {
        setScreen('home');
      }
      return;
    }
    if (modeRef.current === 'free') saveFreeBestScore(scoreRef.current);
    else if (configRef.current?.mission) { /* missions keep no best score */ }
    else if (modeRef.current === 'rescue') saveRescueBestScore(scoreRef.current);
    else saveHighScore(scoreRef.current);
    setPaused(false);
    setScreen('home');
  }, [saveHighScore, saveFreeBestScore, saveZenBestScore, saveRescueBestScore, saveEndlessBest, showInterstitial]);

  // With the result screen on, a won level or mission waits there for Next or
  // Village instead of moving on by itself.
  const resultRef = useRef(false);
  const showResult = useCallback(() => {
    resultRef.current = true;
    setPhase('result');
  }, []);
  // Leaves the result for the village (then `then`), after the usual level-clear
  // ad break. A second tap does nothing.
  const leaveResult = useCallback((then) => {
    if (!resultRef.current) return;
    resultRef.current = false;
    trackLevelClear(() => { setScreen('home'); then?.(); });
  }, [trackLevelClear]);

  // After the level-complete stars: either advance straight away, or first show
  // the rescue celebration and advance when the player taps through it.
  const advanceAfterClear = useCallback((celebrate, next) => {
    if (celebrate === null) {
      next();
      return;
    }
    afterCelebrationRef.current = next;
    setCelebration(celebrate);
    setPhase('celebrate');
    playClear();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    announceIOS(t('celebrate.a11y', { type: celebrate }));
  }, [playClear]);

  const endRun = useCallback(() => {
    const m = modeRef.current;
    if (m === 'rescue') endRescueGame(); else if (m === 'endless') endEndlessGame(); else endGame();
  }, [endGame, endRescueGame, endEndlessGame]);

  // The water reached the animal in Levels / Rescue / Endless: the fail sequence, then
  // Game Over.
  const failFlooded = useCallback(() => {
    const m = modeRef.current;
    playFailed();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    setPhase('failed');
    announceIOS(t('end.floodedA11y'));
    if (m !== 'endless') track.levelEnd(m, levelRef.current, false, { reason: 'flooded', moves: movesUsedRef.current, ...levelExtras() });
    // If a revive is possible (ad loaded and not used yet on this level, or a gift
    // bucket in hand), hold the FLOODED! overlay a few seconds with a "keep
    // playing?" offer before heading to Game Over.
    // A no-bucket mission offers no rescue drain either.
    const offer = !configRef.current?.mission?.noBucket && ((canContinueRef.current && rewLoadedRef.current) || (rewardsRef.current?.inventory?.moves ?? 0) > 0);
    setRevivePrompt(offer);
    if (offer && canContinueRef.current && rewLoadedRef.current) track.adOffered('revive');
    clearTimeout(failTimerRef.current);
    failTimerRef.current = setTimeout(() => {
      setRevivePrompt(false);
      endRun();
    }, offer ? REVIVE_PROMPT_MS : 1500);
  }, [playFailed, endRun]);

  // "No thanks" on the keep-playing offer: straight to Game Over.
  const declineRevive = useCallback(() => {
    clearTimeout(failTimerRef.current);
    setRevivePrompt(false);
    endRun();
  }, [endRun]);

  // Pushes the water to `rows` (clamped), entering LAST CHANCE the first time it
  // gets within one row of the animal: the water then crawls the final row over
  // FLOOD.lastChanceSeconds, giving the player a moment to bucket it away. A
  // drain re-arms it. Returns true if the level is lost.
  const setWater = useCallback((rowsIn, extra = {}) => {
    const f = floodRef.current;
    if (!f) return false;
    const prev = f.rows;
    const rows = Math.max(FLOOD.floorRows, rowsIn);
    const trigger = FLOOD.animalRow - 1;
    if (f.lastChance === 'active') {
      setFloodState({ ...f, ...extra, rows: Math.max(rows, trigger) });
      return false;
    }
    if (rows >= trigger) {
      playLastChance();
      statsRef.current.lastChances += 1;
      track.lastChance(modeRef.current, levelRef.current, { buckets: bucketsRef.current, seconds: Math.round(statsRef.current.seconds) });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      announceIOS(t('flood.lastChanceA11y'));
      setFloodState({ ...f, ...extra, rows: trigger, lastChance: 'active', lastChanceLeft: FLOOD.lastChanceSeconds });
      return false;
    }
    if (floodHeadroom(rows) <= FLOOD.dangerRows && floodHeadroom(prev) > FLOOD.dangerRows) playLowMoves();
    setFloodState({ ...f, ...extra, rows });
    return false;
  }, [setFloodState, playLowMoves, playLastChance]);

  // Capybara's float: once per level the water would drown the animal, it floats
  // instead - drains a few rows and re-arms the last chance. True if it saved us.
  const floatSaves = useCallback((f) => {
    if (!f.floatSave) return false;
    playDrain();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    announceIOS(t('flood.floatA11y'));
    setFloodState({
      ...f,
      floatSave: false,
      rows: Math.max(FLOOD.floorRows, FLOOD.animalRow - 1 - withResearch('float', FLOOD.floatDrainRows, research()) - (f.floatBoost || 0)),
      lastChance: 'none',
      lastChanceLeft: 0,
    });
    return true;
  }, [setFloodState, playDrain]);

  // One step of the clock (dt seconds): the water climbs; in last chance it
  // crawls the final row and ends the level when it arrives.
  const tickWater = useCallback((dt) => {
    const f = floodRef.current;
    if (!f) return;
    const st = statsRef.current;
    st.seconds += dt;
    if (chainRef.current.n > 1 && st.seconds - chainRef.current.at > RUSH.combo.windowSeconds) resetChain();
    // Penguin's freeze: the water holds still, last chance included.
    if (f.frozenLeft > 0) {
      setFloodState({ ...f, seconds: st.seconds, frozenLeft: Math.max(0, f.frozenLeft - dt) });
      return;
    }
    if (f.lastChance === 'active') {
      const left = f.lastChanceLeft - dt;
      if (left <= 0) {
        if (floatSaves(f)) return;
        setFloodState({ ...f, rows: FLOOD.animalRow, lastChanceLeft: 0 });
        failFlooded();
        return;
      }
      const trigger = FLOOD.animalRow - 1;
      setFloodState({ ...f, seconds: st.seconds, rows: trigger + (1 - left / FLOOD.lastChanceSeconds), lastChanceLeft: left });
      return;
    }
    const m = modeRef.current;
    const lvl = levelRef.current;

    // The water speeds up as the round goes on.
    const speed = rushSpeed(m, lvl, st.seconds);
    if (speed.steps > st.speedSteps) {
      st.speedSteps = speed.steps;
      emitRush('faster');
    }

    // Surge waves: a warning, then a jump unless a great move cancels it.
    let { surgeIn, surgeWarn } = f;
    let jump = 0;
    if (surgesOn(m, lvl, st.seconds)) {
      if (surgeWarn > 0) {
        surgeWarn -= dt;
        if (surgeWarn <= 0) {
          surgeWarn = 0;
          surgeIn = RUSH.surge.everySeconds;
          jump = RUSH.surge.rows;
          playWaterRise();
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        }
      } else {
        surgeIn -= dt;
        if (surgeIn <= 0) {
          surgeWarn = RUSH.surge.warnSeconds;
          playLowMoves();
          announceIOS(t('rush.waveA11y'));
        }
      }
    }

    // Driftwood floats up and pins a tile.
    if (driftwoodOn(m, lvl, st.seconds)) {
      st.driftIn -= dt;
      if (st.driftIn <= 0) {
        st.driftIn = RUSH.driftwood.everySeconds;
        const next = boardRef.current && addDriftwood(boardRef.current, f.rows, RUSH.driftwood.max);
        if (next) {
          boardRef.current = next;
          setBoard(next);
          emitRush('driftwood');
        }
      }
    }

    // Ice and rocks arrive the same way, on their own clocks.
    for (const kind of ['ice', 'rock']) {
      if (!twistOn(kind, m, lvl)) continue;
      st[`${kind}In`] -= dt;
      if (st[`${kind}In`] > 0) continue;
      st[`${kind}In`] = RUSH[kind].everySeconds;
      const next = boardRef.current && addDriftwood(boardRef.current, f.rows, RUSH[kind].max, kind);
      if (next) {
        boardRef.current = next;
        setBoard(next);
        emitRush(kind);
      }
    }

    const scale = configRef.current?.riseScale ?? 1;
    // Sloth's slow: the water climbs at half speed for a while.
    const slowed = f.slowLeft > 0 ? POWER.slowFactor : 1;
    setWater(f.rows + FLOOD.risePerSecond * scale * speed.mult * slowed * perks().water * dt + jump, { surgeIn, surgeWarn, seconds: st.seconds, speed: speed.steps, slowLeft: Math.max(0, (f.slowLeft || 0) - dt) });
  }, [setFloodState, setWater, failFlooded, floatSaves, resetChain, emitRush, playWaterRise, playLowMoves]);

  // The clock only runs while the player can actually act: not during the
  // intro, pause, a cascade animation, or once the level has ended.
  const floodOn = flood != null;
  useEffect(() => {
    if (!floodOn || screen !== 'game' || phase !== 'playing' || paused) return;
    const TICK_MS = 250;
    const id = setInterval(() => tickWater(TICK_MS / 1000), TICK_MS);
    return () => clearInterval(id);
  }, [floodOn, screen, phase, paused, tickWater]);

  // Water ambience: on while the flood is on the board and being played, louder
  // the closer it gets to the animal.
  const floodRows = flood ? flood.rows : 0;
  useEffect(() => {
    const live = floodOn && screen === 'game' && phase === 'playing' && !paused;
    const intensity = floodOn ? 1 - Math.max(0, Math.min(1, floodHeadroom(floodRows) / FLOOD.animalRow)) : 0;
    setWaterAmbience(live, intensity);
  }, [floodOn, screen, phase, paused, Math.round(floodRows * 2) / 2, setWaterAmbience]);
  useEffect(() => () => setWaterAmbience(false), [setWaterAmbience]);

  // Panic mode: water close to the animal. A heartbeat and buzz until it's drained
  // (the screen also pulses red and the music speeds up).
  const panic = floodOn && screen === 'game' && (phase === 'playing' || phase === 'resolving') && !paused
    && (floodHeadroom(floodRows) <= FLOOD.dangerRows || flood.lastChance === 'active');
  useEffect(() => {
    if (!panic) return;
    const beat = () => {
      playHeartbeat();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    };
    beat();
    const id = setInterval(beat, 650);
    return () => clearInterval(id);
  }, [panic]);

  // Drains `n` rows and re-arms the last chance. Used by buckets, the gift
  // booster and the rewarded-ad revive.
  const drainWater = useCallback((n) => {
    const f = floodRef.current;
    if (!f) return;
    playDrain();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setFloodState({ ...f, rows: Math.max(FLOOD.floorRows, f.rows - n), lastChance: 'none', lastChanceLeft: 0 });
  }, [setFloodState, playDrain]);

  // Tap the bucket: earned buckets first, then ones from the daily gift.
  const pourBucket = useCallback(() => {
    if (!floodRef.current || phase !== 'playing' || paused || configRef.current?.mission?.noBucket) return false;
    if (bucketsRef.current > 0) {
      bucketsRef.current -= 1;
      statsRef.current.bucketsUsed += 1;
      setBuckets(bucketsRef.current);
      track.boosterUse('bucket', modeRef.current, levelRef.current);
    } else if (rewards?.spend('moves')) {
      track.boosterUse('moves', modeRef.current, levelRef.current);
    } else {
      return false;
    }
    const rows = Math.round((withResearch('bucket', FLOOD.bucketDrainRows, research()) + perks().bucketRows) * 100) / 100;
    drainWater(rows);
    announceIOS(t('flood.drainedA11y', { n: rows.toLocaleString() }));
    return true;
  }, [phase, paused, rewards, drainWater]);

  // Clearing tiles fills the reward meter; each full one pays XP, coins and
  // leaves (VILLAGE.play) there and then. It never gives items. Zen has no
  // flood but fills it too.
  const fillRewardMeter = useCallback((tiles) => {
    if (tiles <= 0) return;
    let total = meterTilesRef.current + tiles;
    let fills = 0;
    while (total >= FLOOD.bucketTiles) {
      total -= FLOOD.bucketTiles;
      fills += 1;
    }
    meterTilesRef.current = total;
    setRewardMeter(total / FLOOD.bucketTiles);
    if (fills > 0) {
      statsRef.current.rewards = (statsRef.current.rewards || 0) + fills;
      setPlayReward(statsRef.current.rewards);
      const endless = modeRef.current === 'endless' ? { seconds: statsRef.current.seconds, day: dayNumber() } : null;
      statsRef.current.playLeaves = (statsRef.current.playLeaves || 0) + (onPlayRewardRef.current?.(fills, endless) || 0);
      setPlayLeaves(statsRef.current.playLeaves);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, []);

  const finishResolution = useCallback(() => {
    setPendingResolution(null);
    const replay = isReplay();
    // Animal powers that fired during this move.
    const effects = pendingEffectsRef.current;
    pendingEffectsRef.current = [];
    // Pig's feast fills the reward meter, flood or no flood.
    const tiers = pendingTiersRef.current;
    const extra = (kind) => (BOOST[kind] ?? 0) * (tiers[kind] ?? 0);
    fillRewardMeter((POWER.feastTiles + extra('feast')) * effects.filter(e => e === 'feast').length);
    if (effects.length && floodRef.current) {
      const f = floodRef.current;
      const next = { ...f };
      const freeze = effects.includes('freeze') ? withResearch('freeze', FLOOD.freezeSeconds, research()) + extra('freeze')
        : effects.includes('iceberg') ? POWER.icebergSeconds + extra('iceberg') : 0;
      next.frozenLeft = Math.max(f.frozenLeft, freeze);
      next.floatSave = f.floatSave || effects.includes('float');
      next.shield = f.shield || effects.includes('shield');
      if (effects.includes('shield')) next.rows = Math.max(FLOOD.floorRows, next.rows - POWER.shieldRows);
      if (effects.includes('float')) next.floatBoost = extra('float');
      if (effects.includes('shield')) next.shieldDrain = extra('shield');
      if (effects.includes('slow')) next.slowLeft = POWER.slowSeconds + extra('slow');
      if (effects.includes('drain')) {
        playDrain();
        next.rows = Math.max(FLOOD.floorRows, f.rows - POWER.drainRows - extra('drain'));
        next.lastChance = 'none';
        next.lastChanceLeft = 0;
      }
      setFloodState(next);
    }

    if (modeRef.current === 'free' || modeRef.current === 'zen' || modeRef.current === 'endless') {
      // No target/moves gate in Free or Zen Mode - Free's countdown effect (or,
      // for Zen, nothing at all) is the only thing that ends a session, so every
      // resolved swap just returns to 'playing'.
      setPhase('playing');
      return;
    }

    const cfg = configRef.current;

    if (cfg.mission) {
      const { animal, blasts } = cfg.mission;
      if (rescueCountRef.current < cfg.targetCount || statsRef.current.specials < blasts) {
        setPhase('playing');
        return;
      }
      setLevelStats({ stars: starsForScore(rescueCountRef.current, cfg.targetCount) });
      payLeaves(true);
      countGame();
      track.levelEnd('mission', levelRef.current, true, levelExtras());
      const z = zooRef.current;
      if (z.rescued === animal) {
        saveZoo({ ...z, rescued: animal + 1 });
        track.animalRescued(ANIMALS[animal].id, animal + 1);
      }
      const celebrate = zooRef.current.rescued > z.celebrated ? z.celebrated : null;
      setPhase('cleared');
      playClear();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      announceIOS(t('rescue.clearedA11y', { type: animal }));
      setTimeout(() => {
        advanceAfterClear(celebrate, resultScreen ? showResult : () => trackLevelClear(() => setScreen('home')));
      }, 1200);
      return;
    }

    if (modeRef.current === 'rescue') {
      if (rescueCountRef.current >= cfg.targetCount) {
        const stars = starsForScore(rescueCountRef.current, cfg.targetCount);
        setLevelStats({ stars });
        saveStars('rescue', levelRef.current, stars);
        payLeaves(true);
        countGame();
        track.levelEnd('rescue', levelRef.current, true, { stars, ...levelExtras() });
        setFailStreak('rescue', 0, 0);
        const celebrate = recordClear(levelRef.current);
        // Checkpoint the next level now rather than when it starts, so quitting
        // during the clear celebration or the ad doesn't lose this clear.
        saveProgress('rescue', levelRef.current + 1, scoreRef.current);
        setPhase('cleared');
        playClear();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        announceIOS(t('end.levelCompleteA11y'));
        setTimeout(() => {
          advanceAfterClear(celebrate, () => trackLevelClear(() => startRescueLevel(levelRef.current + 1)));
        }, 1200);
      } else {
        setPhase('playing');
      }
      return;
    }

    if (levelScoreRef.current >= cfg.targetScore) {
      const stars = starsForScore(levelScoreRef.current, cfg.targetScore);
      setLevelStats({ stars });
      saveStars('levels', levelRef.current, stars);
      payLeaves(true);
      countGame();
      track.levelEnd('levels', levelRef.current, true, { stars, ...levelExtras() });
      setFailStreak('levels', 0, 0);
      const celebrate = recordClear(levelRef.current);
      if (!replay) saveProgress('levels', levelRef.current + 1, scoreRef.current);
      setPhase('cleared');
      playClear();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      announceIOS(t('end.levelCompleteA11y'));
      setTimeout(() => {
        advanceAfterClear(celebrate, resultScreen ? showResult : () => trackLevelClear(() => {
          const next = levelRef.current + 1;
          // Finishing a replay lands back on the real current level: pick the
          // run score up from the checkpoint, not from the replayed levels.
          if (replay && next >= levelsProgressRef.current.level) {
            scoreRef.current = levelsProgressRef.current.score;
            setScore(scoreRef.current);
          }
          startNewLevel(next);
        }));
      }, 1200);
    } else {
      setPhase('playing');
    }
  }, [startNewLevel, startRescueLevel, trackLevelClear, saveStars, saveProgress, recordClear, saveZoo, advanceAfterClear, playClear, isReplay, setFloodState, setFailStreak, payLeaves, fillRewardMeter, playDrain]);

  const attemptSwap = useCallback((a, b) => {
    const currentBoard = boardRef.current;
    if (!currentBoard || phase !== 'playing' || paused || !isAdjacent(a, b)) return false;

    // Driftwood: a pinned tile just won't budge (no water penalty).
    if (isPinned(currentBoard, a, b)) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
      return false;
    }

    if (!wouldMatch(currentBoard, a, b)) {
      playWrong();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      const m = modeRef.current;
      const raisesWater = floodRef.current != null;
      // Zen is the no-pressure mode - no taunting there.
      if (m !== 'zen') {
        setTaunt({ nonce: ++tauntNonce.current, type: currentBoard[a.row][a.col].type, waterUp: raisesWater ? FLOOD.badSwipeRows : 0 });
      }
      if (raisesWater) {
        resetChain();
        movesUsedRef.current += 1;
        setStreak(0);
        streakRef.current = 0;
        statsRef.current.badSwipes += 1;
        const f = floodRef.current;
        // Koala's shield soaks up one bad swipe.
        if (f.shield) {
          setFloodState({ ...f, shield: false, rows: Math.max(FLOOD.floorRows, f.rows - (f.shieldDrain || 0)) });
          return false;
        }
        playWaterRise();
        if (f.lastChance === 'active') {
          // No slack left: a bad swipe now floods the animal (unless a
          // capybara's float catches it).
          if (!floatSaves(f)) {
            setFloodState({ ...f, rows: FLOOD.animalRow });
            failFlooded();
          }
        } else {
          setWater(f.rows + FLOOD.badSwipeRows);
        }
      }
      return false;
    }

    const cfg = configRef.current;
    const swapped = swapCells(currentBoard, a, b);
    movesUsedRef.current += 1;
    setPhase('resolving');

    const { finalBoard: resolved, steps, totalScore, maxCascade, totalTypeCounts } = resolveBoard(swapped, cfg.types, {
      swap: { a, b },
      waterRows: Math.floor(floodRef.current?.rows ?? 0),
      powerOf: powerFor,
      research: research(),
      tierOf: (type) => tierOf(villagersRef.current.get?.(), type),
    });
    const charge = addCharges(resolved, chargesRef.current, totalTypeCounts, {
      powerOf: powerFor, need: chargeNeed(modeRef.current === 'levels' ? levelRef.current : null), waterRows: Math.floor(floodRef.current?.rows ?? 0),
    });
    const finalBoard = charge.board;
    chargesRef.current = charge.charges;
    setCharges(charge.charges);
    pendingEffectsRef.current = steps.flatMap(st => st.effects);
    const fired = steps.flatMap(st => st.fired);
    // The strongest tier of each power that went off.
    pendingTiersRef.current = fired.reduce((out, f) => ({ ...out, [f.kind]: Math.max(out[f.kind] ?? 0, f.tier) }), {});
    villagersRef.current.use?.(totalTypeCounts, fired);
    const powerFired = steps.some(st => st.fired.length > 0);
    statsRef.current.specials += steps.reduce((n, st) => n + st.fired.length, 0);
    if (cfg.mission) setMissionBlasts(statsRef.current.specials);
    // Combo rush: quick back-to-back matches fill the bucket meter faster.
    let rushed = 1;
    if (floodRef.current) {
      const now = statsRef.current.seconds;
      const chain = chainRef.current;
      chain.n = now - chain.at <= RUSH.combo.windowSeconds ? chain.n + 1 : 1;
      chain.at = now;
      rushed = Math.min(RUSH.combo.maxMultiplier, 1 + RUSH.combo.step * (chain.n - 1));
      setRushMult(rushed);
    }
    statsRef.current.tiles += tilesCleared(steps);
    // Matches never lower the water - they only fill the reward meter.
    fillRewardMeter(Math.round(tilesCleared(steps) * rushed));
    // A great move breaks an incoming wave.
    if (floodRef.current?.surgeWarn > 0 && isGreatMove(steps)) {
      setFloodState({ ...floodRef.current, surgeWarn: 0, surgeIn: RUSH.surge.everySeconds });
      emitRush('blocked');
    }
    const comboTier = Math.min(3, Math.max(0, maxCascade - 1));
    // Great moves (cascade or 4+ match) build the streak; any plain move breaks it.
    const newStreak = isGreatMove(steps) ? streakRef.current + 1 : 0;
    streakRef.current = newStreak;
    setStreak(newStreak);
    setCombo(comboTier);
    // Today's star animal scores double.
    const bonus = cfg.featured != null ? (totalTypeCounts[cfg.featured] || 0) * FEATURED_BONUS_PER_TILE : 0;
    if (bonus > 0) setFeaturedBonus({ amount: bonus, nonce: ++featuredBonusNonce.current });
    setScore(s => s + totalScore + bonus);
    setLevelScore(s => s + totalScore + bonus);
    if (modeRef.current === 'rescue') {
      const rescued = totalTypeCounts[cfg.targetType] || 0;
      if (rescued > 0) setRescueCount(c => c + rescued);
    }
    setBoard(finalBoard);
    setPendingResolution({ swappedBoard: swapped, steps, finalBoard, streak: newStreak });

    if (comboTier > 0 || powerFired) {
      playCombo();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      announceIOS(t(`combo.label.${comboTier}`));
    } else {
      playCorrect();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    return true;
  }, [phase, paused, playCorrect, playCombo, playWrong, playWaterRise, setWater, setFloodState, failFlooded, fillRewardMeter, floatSaves, resetChain, emitRush]);

  return {
    screen, setScreen,
    mode, level, score, board,
    flood, buckets, rewardMeter, charges, revivePrompt, declineRevive, levelScore, rescueCount, combo, streak,
    levelsProgress, rescueProgress, levelsStars, rescueStars,
    phase, highScore, freeBestScore, zenBestScore, rescueBestScore, freeTimeLeft,
    bestLevel, rescueBestLevel,
    // Levels cleared in either mode (the further one); null while loading.
    completedLevels: savedFurthest == null ? null
      : Math.max(savedFurthest, bestLevel, rescueBestLevel, levelsProgress.level, rescueProgress.level) - 1,
    // The same, counted for each mode.
    cleared: savedFurthest == null ? null : {
      levels: Math.max(levelsProgress.level, bestLevel) - 1,
      rescue: Math.max(rescueProgress.level, rescueBestLevel) - 1,
    },
    config, levelStats, pendingResolution,
    startGame, restartGame, pourBucket, startFreeGame, startZenGame, startRescueGame, restartRescueGame, startMission, missionBlasts, startPlaying, attemptSwap, finishResolution,
    togglePause, returnToMenu,
    paused, canContinue, onContinue, rewLoaded, watchAd: showRewarded, addStartBucket, interstitialsShown, lossCount,
    continueWithBooster, applyShuffle, startFromCard, leaveResult,
    featuredBonus, taunt, leavesEarned, playReward, playLeaves,
    zoo, celebration, finishCelebration,
    rushEvent, rushMult, panic, startEndlessGame, endlessBest, runSeconds, runId, drainByAd,
  };
}

