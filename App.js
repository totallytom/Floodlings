import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { shopPerks } from './src/village/logic';
import { AppState, Image } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import MobileAds, { AdsConsent } from 'react-native-google-mobile-ads';
import { requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { useSettings } from './src/hooks/useSettings';
import { useLanguage } from './src/hooks/useLanguage';
import { useRewards } from './src/hooks/useRewards';
import { useReminders } from './src/hooks/useReminders';
import { ANIMALS, featuredAnimalFor } from './src/animals';
import PuzzleHome from './src/screens/PuzzleHome';
import { applyAnalyticsConsent } from './src/analytics';
import { ThemeProvider, CozyScope } from './src/hooks/useTheme';
import { LEAF_PACKS, usePurchases } from './src/hooks/usePurchases';
import { applyRemoteConfig, FLAGS } from './src/remoteConfig';
import { FLOOD } from './src/constants';
import { track } from './src/analytics';
import ShopModal from './src/components/ShopModal';import useGame from './src/hooks/useGame';
import { useBackgroundMusic } from './src/hooks/useBackgroundMusic';
import { setGains } from './src/sound';
import { useAdCaps } from './src/hooks/useAdCaps';
import { useTips } from './src/hooks/useTips';
import { useVillage } from './src/hooks/useVillage';
import { allReadyAt } from './src/village/baking';
import { withResearch } from './src/research';
import VillageScreen from './src/screens/VillageScreen';
import HomeScreen from './src/screens/HomeScreen';
import GoalCardScreen from './src/screens/GoalCardScreen';
import { dayNumber } from './src/hooks/useRewards';
import { endlessPaid } from './src/village/logic';
import { resultOf, totalXp } from './src/village/account';
import GameScreen from './src/screens/GameScreen';
import GameOverScreen from './src/screens/GameOverScreen';

const DEV_PRODUCTS = {
  leaves_500: { priceString: '$0.99' },
  leaves_1500: { priceString: '$2.99' },
  leaves_4000: { priceString: '$6.99' },
  remove_ads_v2: { priceString: '$3.99' },
  buckets_small: { priceString: '$0.99' },
  buckets_large: { priceString: '$2.99' },
  starter_pack_v2: { priceString: '$1.99' },
  map_crystal_v1: { priceString: '$1.99' },
  map_kingdom_v1: { priceString: '$1.99' },
  map_carnival_v1: { priceString: '$1.99' },
};

export default function App() {
  const settings = useSettings();
  const language = useLanguage();
  const fontsLoaded = language.ready;
  const [adsReady, setAdsReady] = useState(false);
  // Lives here rather than in HomeScreen so the Settings sheet stays open when
  // a language switch remounts the screens.
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [adBucket, setAdBucket] = useState(false); // earned on the goal card, used at Start

  // Warm the image cache with the animal art at launch, so the first board and
  // the Rescue mission portrait don't wait on it. Matters most in dev builds,
  // where each image is fetched from the Metro server on first use; in release
  // builds they're local files and this is near-instant.
  useEffect(() => {
    for (const animal of ANIMALS) {
      const { uri } = Image.resolveAssetSource(animal.icon);
      Image.prefetch(uri).catch(() => {});
    }
  }, []);
  // The village is created further down, so gifts reach it through this ref.
  const earnRef = useRef(null);
  const onMoney = useCallback((money) => earnRef.current?.(money), []);
  const rewards = useRewards({ onMoney });
  const creditRef = useRef(null); // the village's, once there is one
  const purchases = usePurchases({ grant: rewards.grant, creditLeaves: (order, n) => !!creditRef.current?.(order, n) });
  const [shopOpen, setShopOpen] = useState(false);
  // Remote Config: apply last session's fetched values once at launch. The shop
  // flag defaults ON (App Review has to find the purchases on a first launch);
  // shop_enabled=false in the console is only an emergency off switch.
  const [shopFlag, setShopFlag] = useState(FLAGS.shopEnabled);
  useEffect(() => {
    applyRemoteConfig().then(() => setShopFlag(FLAGS.shopEnabled));
  }, []);
  // The shop shows whenever this build can sell (RevenueCat configured), even
  // before the products have loaded: the shop itself retries and says when the
  // store is unreachable. Debug builds without RevenueCat show made-up prices so
  // the layout can still be checked.
  const shopVisible = (shopFlag && purchases.configured) || __DEV__;
  const shopProducts = purchases.configured ? purchases.products : (__DEV__ ? DEV_PRODUCTS : {});
  // Opened mid-level, the game pauses so the water doesn't rise while shopping.
  const pausedByShop = useRef(false);
  const openShop = (from) => {
    track.shopOpen(from);
    if (from === 'game' && !game.paused) { pausedByShop.current = true; game.togglePause(); }
    if (purchases.configured && !purchases.available) purchases.reload();
    setShopOpen(true);
  };
  const closeShop = () => {
    setShopOpen(false);
    if (pausedByShop.current) { pausedByShop.current = false; game.togglePause(); }
  };
  // The daily gift opens by itself once per app session (not again after a
  // language switch remounts the home screen).
  const [giftAutoShown, setGiftAutoShown] = useState(false);
  // The village is created after the game (it needs the level progress), so the
  // game reaches it through this ref.
  const addLeavesRef = useRef(null);
  const perksRef = useRef(null);
  const villagersRef = useRef(null);
  const teamRef = useRef(null);
  const useVillagersRef = useRef(null);
  const rewardPlayRef = useRef(null);
  const gamePlayedRef = useRef(null);
  const researchRef = useRef(null);
  const game = useGame({
    onLeaves: (n) => addLeavesRef.current?.(n),
    onPlayReward: (fills, endless) => rewardPlayRef.current?.(fills, endless),
    onGamePlayed: () => gamePlayedRef.current?.(),
    getResearch: () => researchRef.current,
    getPerks: () => perksRef.current,
    getVillagers: () => villagersRef.current,
    getTeam: () => teamRef.current,
    onVillagerUse: (tiles, fired) => useVillagersRef.current?.(tiles, fired),
    adsReady,
    adsRemoved: purchases.adsRemoved,
    rewards,
    resultScreen: true,
    puzzleOnly: !!settings.puzzleOnly,
  });
  useEffect(() => { setGains(settings.musicGain, settings.sfxGain); }, [settings.musicGain, settings.sfxGain]);
  useBackgroundMusic({ volume: settings.musicGain, screen: game.screen, phase: game.phase, panic: game.panic });
  const featuredAnimal = featuredAnimalFor(rewards.today, game.zoo.rescued);
  const village = useVillage({ completedLevels: game.completedLevels, cleared: game.cleared, rescued: game.zoo.rescued });
  creditRef.current = village.addBought;
  // A leaf purchase that never arrived is picked up once the village is read.
  const villageRead = !!village.village;
  useEffect(() => { if (villageRead) purchases.recover(); }, [villageRead, purchases.recover]);
  const tips = useTips({ completedLevels: game.completedLevels, village: village.village, villageFailed: village.failed });
  const reminders = useReminders({
    claimedToday: rewards.loaded && !rewards.status.available,
    rescued: game.zoo.rescued,
    language: language.active,
    bakedAt: settings.puzzleOnly ? null : allReadyAt(village.village, Date.now()),
  });
  // XP and zoo as they were before the level, so the result can say what moved.
  const beforeRef = useRef({ xp: 0, rescued: 0 });
  if (game.screen !== 'game' && village.village) beforeRef.current = { xp: totalXp(village.village), rescued: game.zoo.rescued };
  const result = game.phase === 'result' && village.village ? resultOf(village.village, beforeRef.current, game.zoo.rescued) : null;
  addLeavesRef.current = village.addLeaves;
  perksRef.current = village.village ? shopPerks(village.village) : null;
  villagersRef.current = village.village?.villagers ?? null;
  teamRef.current = village.village?.team ?? null;
  useVillagersRef.current = village.useVillagers;
  rewardPlayRef.current = village.rewardPlay;
  gamePlayedRef.current = village.playedGame;
  earnRef.current = village.earn;
  researchRef.current = village.village?.research ?? null;
  // What a bucket drains on the board being played.
  const bucketRows = game.mode === 'levels' || game.mode === 'rescue'
    ? withResearch('bucket', FLOOD.bucketDrainRows, researchRef.current)
    : FLOOD.bucketDrainRows;

  // Game Over offers (never both, never to someone who already owns it): the
  // Starter Pack after losing the same level as many times as the quiet assist
  // needs, else Remove Ads once 3 interstitials have shown this session.
  const gameOverOffer = !shopVisible || game.screen !== 'gameover' ? null
    : (!purchases.starterBought && !purchases.adsRemoved && game.lossCount() >= FLOOD.assist.afterLosses) ? 'starter'
    : (!purchases.adsRemoved && game.interstitialsShown >= 3) ? 'noads'
    : null;

  // Optional rewarded offers, each capped per day (see useAdCaps). They only
  // appear when an ad is actually loaded, so offline players never see a dead button.
  const caps = useAdCaps();
  const adBoost = {
    canDoubleGift: game.rewLoaded && caps.canUse('giftDouble'),
    doubleGift: (gift, done) => game.watchAd(() => {
      caps.markUsed('giftDouble');
      track.bonusAd('gift_double');
      rewards.grant(gift);
      done();
    }),
    canStartBucket: game.rewLoaded && caps.canUse('startBucket'),
    startBucket: (done) => game.watchAd(() => {
      caps.markUsed('startBucket');
      track.bonusAd('start_bucket');
      game.addStartBucket();
      done();
    }),
  };

  useEffect(() => {
    // Wait until the app's window is actually visible before asking for ATT -
    // requesting it while still on the fontsLoaded splash (rendering null) can
    // cause iOS to silently skip the permission dialog instead of showing it.
    if (!fontsLoaded) return;

    let cancelled = false;
    let appStateSub = null;

    // iOS only presents the ATT prompt while the app is in the "active" state.
    // Right after the splash the app can still be "inactive" for a beat; if we
    // ask then, iOS returns "denied" without ever showing the dialog - which is
    // exactly what App Review sees. Resolve once we're genuinely active.
    const waitForActive = () => new Promise((resolve) => {
      if (AppState.currentState === 'active') return resolve();
      appStateSub = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          appStateSub?.remove();
          appStateSub = null;
          resolve();
        }
      });
    });

    (async () => {
      await waitForActive();
      if (cancelled) return;
      // Small settle delay after becoming active - the very first active frame
      // can still be too early for iOS to surface the system dialog.
      await new Promise((r) => setTimeout(r, 350));
      if (cancelled) return;

      // Request ATT first and wait for the user's answer BEFORE any AdMob/UMP
      // call, so tracking permission is resolved before ads are configured.
      try {
        await requestTrackingPermissionsAsync();
      } catch (e) {
        // Non-iOS or unavailable; carry on.
      }
      if (cancelled) return;

      // Google UMP: gather EEA/UK consent (or confirm it isn't required) before
      // requesting any ads, per AdMob policy.
      let canRequestAds = true;
      try {
        const consentInfo = await AdsConsent.gatherConsent();
        canRequestAds = consentInfo.canRequestAds;
        // Analytics storage follows the same consent (see src/analytics.js).
        let choices = null;
        if (consentInfo.status !== 'NOT_REQUIRED') {
          try { choices = await AdsConsent.getUserChoices(); } catch (e) {}
        }
        applyAnalyticsConsent(consentInfo, choices);
      } catch (e) {
        // Consent SDK unavailable (e.g. offline on first launch); default to requesting
        // ads rather than losing revenue for the vast majority of non-regulated users.
      }
      if (cancelled) return;
      if (canRequestAds) await MobileAds().initialize();
      // Only start loading ads once the SDK has actually finished initializing -
      // loading before that tends to fail and (pre-fix) never retried.
      if (!cancelled) setAdsReady(canRequestAds);
    })();

    return () => {
      cancelled = true;
      appStateSub?.remove();
    };
  }, [fontsLoaded]);

  if (!fontsLoaded || settings.puzzleOnly === null) return null;

  const homeMenu = (
    <HomeScreen
      puzzleOnly={!!settings.puzzleOnly}
      onTogglePuzzleOnly={settings.togglePuzzleOnly}
      onReplayTips={tips.replay}
      onOpenMap={() => setCardOpen(true)}
      onPlayEndless={game.startEndlessGame}
      endlessBest={game.endlessBest}
      onOpenShop={shopVisible ? () => openShop('home') : null}
      highScore={game.highScore}
      bestLevel={game.bestLevel}
      onPlay={game.startGame}
      onRestart={game.restartGame}
      levelsProgress={game.levelsProgress}
      levelsStars={game.levelsStars}
      freeBestScore={game.freeBestScore}
      onPlayFree={game.startFreeGame}
      zenBestScore={game.zenBestScore}
      onPlayZen={game.startZenGame}
      rescueBestScore={game.rescueBestScore}
      rescueBestLevel={game.rescueBestLevel}
      onPlayRescue={game.startRescueGame}
      onRestartRescue={game.restartRescueGame}
      rescueProgress={game.rescueProgress}
      rescueStars={game.rescueStars}
      villagers={village.village?.villagers}
      audio={settings.audio}
      changeAudio={settings.changeAudio}
      settingsOpen={settingsOpen}
      setSettingsOpen={setSettingsOpen}
      languageChoice={language.choice}
      onChangeLanguage={language.changeLanguage}
      zooRescued={game.zoo.rescued}
      zooTotal={ANIMALS.length}
    puzzleAt={game.zoo.puzzleAt}
      levelsCleared={game.cleared?.levels ?? 0}
      rewards={rewards}
      adBoost={adBoost}
      giftAutoShown={giftAutoShown}
      onGiftAutoShown={() => setGiftAutoShown(true)}
      reminders={reminders}
      featuredAnimal={featuredAnimal}
      research={village.village?.research}
    />
  );

  return (
    <ThemeProvider>
      {/* initialWindowMetrics gives the real notch/home-indicator insets on the
          very first frame. Without it insets start at 0 and arrive a frame
          later, so the game screen's board area shrinks after its first
          layout and every tile visibly slides into its final row. */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <ShopModal
          visible={shopOpen}
          onClose={closeShop}
          products={shopProducts}
          adsRemoved={purchases.adsRemoved}
          starterBought={purchases.starterBought}
          busy={purchases.busy}
          loading={purchases.loading}
          onRetry={purchases.configured ? purchases.reload : null}
          onBuy={purchases.buy}
          onRestore={purchases.restore}
        />
        <StatusBar style="light" />
        {/* Keyed on the language so switching it remounts every screen with
            fresh text and fonts; game state lives in useGame above, so it's
            unaffected. */}
        <Fragment key={language.active}>
        {game.screen === 'home' && cardOpen && (
          <GoalCardScreen
            village={village.village}
            puzzleOnly={!!settings.puzzleOnly}
            puzzleAt={game.zoo.puzzleAt}
            level={game.levelsProgress.level}
            rescued={game.zoo.rescued}
            inventory={rewards.inventory}
            bucketAdded={adBucket}
            onAdBucket={adBoost.canStartBucket ? () => game.watchAd(() => {
              caps.markUsed('startBucket');
              track.bonusAd('start_bucket');
              setAdBucket(true);
            }) : null}
            onBuyItem={(id) => { if (village.payItem(id)) rewards.grant({ [id]: 1 }); }}
            featured={featuredAnimal}
            onStart={(team) => { setCardOpen(false); village.pickTeam(team); game.startFromCard(adBucket, team); setAdBucket(false); }}
            onPlayMission={(animal) => { setCardOpen(false); game.startMission(animal); }}
            onBack={() => setCardOpen(false)}
          />
        )}
        {/* The village is the home screen; the menu is drawn over it. */}
        {game.screen === 'home' && !cardOpen && !settings.puzzleOnly && (
          <VillageScreen
            tips={tips}
            village={village.village}
            failed={village.failed}
            onShown={village.markOpened}
            onUpgradeCity={village.upgradeCity}
            onResearch={(id) => {
              const level = village.research(id, game.zoo.rescued);
              if (level) track.researched(id, level);
              return level;
            }}
            onUpgradeLibrary={village.upgradeLibrary}
            rescued={game.zoo.rescued}
            onCollect={village.collect}
            onAssign={village.assign}
            onClaim={(multiplier) => {
              const coins = village.claimPending(multiplier);
              if (coins > 0) track.offlineCollected(coins, multiplier > 1);
            }}
            adReady={game.rewLoaded}
            onDoubleAd={() => game.watchAd(() => {
              track.adCompleted('offline_double');
              const coins = village.claimPending(2);
              if (coins > 0) track.offlineCollected(coins, true);
            })}
            onBoostAd={() => game.watchAd(() => {
              track.adCompleted('income_boost');
              village.boost();
            })}
            onOpenShop={shopVisible ? () => openShop('home') : null}
            onRemoveAds={shopVisible && !purchases.adsRemoved ? () => openShop('remove_ads') : null}
            onMove={village.move}
            onPutAway={village.putAway}
            onClaimGoal={village.takeGoal}
            onUnlockSpecial={village.unlockFriend}
            inventory={rewards.inventory}
            onCollectLevelUp={village.takeLevelUp}
            onCollectMilestone={village.takeMilestone}
            onClaimRequest={village.takeRequest}
            onPreviewRequests={village.previewRequests}
            onPickAvatar={village.pickAvatar}
            onGuideDone={village.endGuide}
            onUpgradeRoad={village.upgradeRoad}
            onBuyItem={(id) => { if (village.payItem(id)) rewards.grant({ [id]: 1 }); }}
            onOpenMission={() => village.startRescue(game.zoo.rescued)}
            onPlayMission={game.startMission}
            onBake={(id) => village.bake(id, game.zoo.rescued)}
            onTakeBake={village.takeBake}
            onBrew={village.brew}
            onTakeBrew={village.takeBrew}
            onUpgradeHouse={village.betterHouse}
            onBuyExtra={village.addExtra}
            onRepairCastle={village.fixCastle}
            onBuyMap={village.purchaseMap}
            onUseMap={village.chooseMap}
            onSwapVillager={(slot, type) => village.swap(slot, type, game.zoo.rescued)}
            onSail={village.sail}
            onTakeVoyage={village.takeVoyage}
            onCollectPlanks={village.takePlanks}
            onSellFood={village.sell}
            onTakeLessons={village.takeLessons}
            onStudy={village.study}
            onSkipVoyage={(dockId) => game.watchAd(() => {
              caps.markUsed('bakeSkip');
              track.bonusAd('voyage_skip');
              village.skipVoyage(dockId);
            })}
            canSkipBake={game.rewLoaded && caps.canUse('bakeSkip')}
            onSkipBake={(index) => game.watchAd(() => {
              caps.markUsed('bakeSkip');
              track.bonusAd('bake_skip');
              village.skipBake(index);
            })}
            onDrawPaths={village.paint}
            onRestorePaths={village.restorePaths}
            onTakeOut={village.takeOut}
            packs={purchases.packs}
            // Packs on sale: empty if the store is off or hasn't loaded.
            // Development builds also offer it before the product exists.
            packProducts={__DEV__ ? { ...DEV_PRODUCTS, ...shopProducts } : shopVisible ? shopProducts : {}}
            packsBusy={purchases.busy}
            onBuyPack={purchases.buy}
            leafPacks={shopVisible ? LEAF_PACKS.map(p => ({ ...p, price: (shopProducts[p.id] ?? (__DEV__ ? DEV_PRODUCTS[p.id] : null))?.priceString })).filter(p => p.price) : []}
            onBuyLeaves={purchases.buy}
            onRestorePurchases={shopVisible ? purchases.restore : null}
            onBuyDecor={(kind, near) => {
              const id = village.buyDecoration(kind, near);
              if (id) track.decorBought(kind);
              return id;
            }}
            onBuyHouse={(residentId, near) => {
              const id = village.house(residentId, near);
              if (id) track.houseBought(residentId);
              return id;
            }}
            canBuy={rewards.loaded}
            onBuy={(shopId) => {
              const { bought, level, reward } = village.buy(shopId);
              if (bought) {
                if (level === 1) track.shopUnlocked(shopId);
                else track.shopUpgraded(shopId, level);
              }
              if (reward) rewards.grant(reward);
              return reward;
            }}
            menu={homeMenu}
          />
        )}
        {game.screen === 'home' && !cardOpen && settings.puzzleOnly && <PuzzleHome>{homeMenu}</PuzzleHome>}
        {game.screen === 'game' && (
          <CozyScope>
            <GameScreen
              tips={tips}
              mode={game.mode}
              level={game.level}
              score={game.score}
              board={game.board}
              flood={game.flood}
              levelScore={game.levelScore}
              missionBlasts={game.missionBlasts}
              rescueCount={game.rescueCount}
              freeTimeLeft={game.freeTimeLeft}
              freeBestScore={game.freeBestScore}
              zenBestScore={game.zenBestScore}
              combo={game.combo}
              streak={game.streak}
              phase={game.phase}
              config={game.config}
              pendingResolution={game.pendingResolution}
              celebration={game.celebration}
              zooRescued={game.zoo.rescued}
              onFinishCelebration={game.finishCelebration}
              result={settings.puzzleOnly ? null : result}
              puzzleOnly={!!settings.puzzleOnly}
              onNext={() => game.leaveResult(() => setCardOpen(true))}
              onVillage={() => game.leaveResult()}
              shuffles={rewards.inventory.shuffle}
              onShuffle={game.applyShuffle}
              buckets={game.buckets}
              bucketRows={bucketRows}
              rewardMeter={game.rewardMeter}
              endlessLeaves={village.village ? endlessPaid(village.village, dayNumber()) : null}
              charges={game.charges}
              playReward={game.playReward}
              playLeaves={game.playLeaves}
              giftBuckets={rewards.inventory.moves}
              onBucket={game.pourBucket}
              onBucketAd={game.mode === 'endless' && game.rewLoaded ? game.drainByAd : null}
              rushEvent={game.rushEvent}
              rushMult={game.rushMult}
              endlessBest={game.endlessBest}
              onOpenShop={shopVisible ? () => openShop('game') : null}
              revivePrompt={game.revivePrompt}
              canWatchAd={game.canContinue && game.rewLoaded}
              onRevive={game.onContinue}
              onReviveBooster={game.continueWithBooster}
              onDeclineRevive={game.declineRevive}
              featuredType={game.config.featured ?? null}
              featuredBonus={game.featuredBonus}
              taunt={game.taunt}
              levelStats={game.levelStats}
              leavesEarned={game.leavesEarned}
              startPlaying={game.startPlaying}
              adBoost={adBoost}
              attemptSwap={game.attemptSwap}
              finishResolution={game.finishResolution}
              paused={game.paused}
              togglePause={game.togglePause}
              returnToMenu={game.returnToMenu}
            />
          </CozyScope>
        )}
        {game.screen === 'gameover' && (
          <CozyScope>
            <GameOverScreen
              mode={game.mode}
              score={game.score}
              highScore={
                game.mode === 'endless' ? game.endlessBest.score :
                game.mode === 'free' ? game.freeBestScore :
                game.mode === 'rescue' ? game.rescueBestScore :
                game.highScore
              }
              level={game.level}
              leavesEarned={game.leavesEarned}
              playReward={game.playReward}
              playLeaves={game.playLeaves}
              mission={!!game.config.mission && game.mode === 'rescue'}
              friend={game.config.targetType ?? game.config.featured}
              onPlayAgain={game.config.mission && game.mode === 'rescue' ? () => game.startMission(game.config.mission.animal) : game.mode === 'endless' ? game.startEndlessGame : game.mode === 'free' ? game.startFreeGame : game.mode === 'rescue' ? game.startRescueGame : game.startGame}
              onHome={() => game.setScreen('home')}
              onContinue={game.onContinue}
              canContinue={!(game.mode === 'rescue' && game.config.mission?.noBucket) && (game.mode === 'levels' || game.mode === 'rescue' || game.mode === 'endless') && game.canContinue && game.rewLoaded}
              runSeconds={game.runSeconds}
              runs={game.endlessBest.runs}
              runId={game.runId}
              boosterMoves={!(game.mode === 'rescue' && game.config.mission?.noBucket) && (game.mode === 'levels' || game.mode === 'rescue' || game.mode === 'endless') ? rewards.inventory.moves : 0}
              onUseBoosterMoves={game.continueWithBooster}
              offer={gameOverOffer}
              onOffer={gameOverOffer ? () => openShop(gameOverOffer === 'starter' ? 'starter_offer' : 'remove_ads_offer') : null}
            />
          </CozyScope>
        )}
        </Fragment>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
