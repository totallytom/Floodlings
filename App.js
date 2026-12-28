import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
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
import { applyAnalyticsConsent } from './src/analytics';
import { ThemeProvider } from './src/hooks/useTheme';
import { useBackgroundMusic } from './src/hooks/useBackgroundMusic';
import { usePurchases } from './src/hooks/usePurchases';
import { applyRemoteConfig, FLAGS } from './src/remoteConfig';
import { FLOOD } from './src/constants';
import { track } from './src/analytics';
import ShopModal from './src/components/ShopModal';import useGame from './src/hooks/useGame';
import { useAdCaps } from './src/hooks/useAdCaps';
import { useVillage } from './src/hooks/useVillage';
import { allReadyAt } from './src/village/baking';
import { withResearch } from './src/research';
import VillageScreen from './src/screens/VillageScreen';
import HomeScreen from './src/screens/HomeScreen';
import LevelMapScreen, { MAP_IMAGES } from './src/screens/LevelMapScreen';
import GameScreen from './src/screens/GameScreen';
import GameOverScreen from './src/screens/GameOverScreen';

const DEV_PRODUCTS = {
  remove_ads_v2: { priceString: '$3.99' },
  buckets_small: { priceString: '$0.99' },
  buckets_large: { priceString: '$2.99' },
  starter_pack_v2: { priceString: '$1.99' },
  winter_pack_v1: { priceString: '$1.99' },
};

export default function App() {
  const settings = useSettings();
  const language = useLanguage();
  const fontsLoaded = language.ready;
  const [adsReady, setAdsReady] = useState(false);
  // Lives here rather than in HomeScreen so the Settings sheet stays open when
  // a language switch remounts the screens.
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  // Warm the image cache with the animal art at launch, so the first board and
  // the Rescue mission portrait don't wait on it. Matters most in dev builds,
  // where each image is fetched from the Metro server on first use; in release
  // builds they're local files and this is near-instant.
  useEffect(() => {
    for (const animal of ANIMALS) {
      const { uri } = Image.resolveAssetSource(animal.icon);
      Image.prefetch(uri).catch(() => {});
    }
    // Map habitat art too, so opening the level map doesn't load it piece by piece.
    for (const src of MAP_IMAGES) {
      Image.prefetch(Image.resolveAssetSource(src).uri).catch(() => {});
    }
  }, []);
  // The village is created further down, so gifts reach it through this ref.
  const earnRef = useRef(null);
  const onMoney = useCallback((money) => earnRef.current?.(money), []);
  const rewards = useRewards({ onMoney });
  const purchases = usePurchases({ grant: rewards.grant });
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
  const researchRef = useRef(null);
  const game = useGame({
    onLeaves: (n) => addLeavesRef.current?.(n),
    getResearch: () => researchRef.current,
    soundEnabled: settings.soundEnabled,
    adsReady,
    adsRemoved: purchases.adsRemoved,
    rewards,
  });
  useBackgroundMusic({ soundEnabled: settings.soundEnabled, screen: game.screen, mode: game.mode, panic: game.panic });
  const featuredAnimal = featuredAnimalFor(rewards.today, game.zoo.rescued);
  const village = useVillage({ completedLevels: game.completedLevels, cleared: game.cleared, rescued: game.zoo.rescued });
  const reminders = useReminders({
    claimedToday: rewards.loaded && !rewards.status.available,
    rescued: game.zoo.rescued,
    language: language.active,
    bakedAt: allReadyAt(village.village, Date.now()),
  });
  addLeavesRef.current = village.addLeaves;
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

  if (!fontsLoaded) return null;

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
        {game.screen === 'home' && mapOpen && (
          <LevelMapScreen
            progress={game.levelsProgress}
            stars={game.levelsStars}
            onBack={() => setMapOpen(false)}
            onPlayCurrent={() => { setMapOpen(false); game.startGame(); }}
            onPlayLevel={game.startLevelAt ? (n) => { setMapOpen(false); game.startLevelAt(n); } : undefined}
            buckets={rewards.inventory.moves}
            shuffles={rewards.inventory.shuffle}
            onOpenShop={shopVisible ? () => openShop('map') : null}
          />
        )}
        {/* The village is the home screen; the menu is drawn over it. */}
        {game.screen === 'home' && !mapOpen && (
          <VillageScreen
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
            onOpenMission={() => village.startRescue(game.zoo.rescued)}
            onPlayMission={game.startMission}
            onBake={(id) => village.bake(id, game.zoo.rescued)}
            onTakeBake={village.takeBake}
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
            packProducts={__DEV__ ? { winter_pack_v1: DEV_PRODUCTS.winter_pack_v1, ...shopProducts } : shopVisible ? shopProducts : {}}
            packsBusy={purchases.busy}
            onBuyPack={purchases.buy}
            onRestorePurchases={shopVisible ? purchases.restore : null}
            onBuyDecor={(kind, near) => {
              const id = village.buyDecoration(kind, near, purchases.packs);
              if (id) track.decorBought(kind);
              return id;
            }}
            onInvite={() => {
              const id = village.invite(game.zoo.rescued);
              if (id) track.residentInvited(id);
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
            menu={
              <HomeScreen
                onOpenMap={() => setMapOpen(true)}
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
                soundEnabled={settings.soundEnabled}
                toggleSound={settings.toggleSound}
                settingsOpen={settingsOpen}
                setSettingsOpen={setSettingsOpen}
                languageChoice={language.choice}
                onChangeLanguage={language.changeLanguage}
                zooRescued={game.zoo.rescued}
                zooTotal={ANIMALS.length}
                rewards={rewards}
                adBoost={adBoost}
                giftAutoShown={giftAutoShown}
                onGiftAutoShown={() => setGiftAutoShown(true)}
                reminders={reminders}
                featuredAnimal={featuredAnimal}
                research={village.village?.research}
              />
            }
          />
        )}
        {game.screen === 'game' && (
          <GameScreen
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
            shuffles={rewards.inventory.shuffle}
            onShuffle={game.applyShuffle}
            buckets={game.buckets}
            bucketRows={bucketRows}
            bucketMeter={game.bucketMeter}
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
        )}
        {game.screen === 'gameover' && (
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
            mission={!!game.config.mission && game.mode === 'rescue'}
            onPlayAgain={game.config.mission && game.mode === 'rescue' ? () => game.startMission(game.config.mission.animal) : game.mode === 'endless' ? game.startEndlessGame : game.mode === 'free' ? game.startFreeGame : game.mode === 'rescue' ? game.startRescueGame : game.startGame}
            onHome={() => game.setScreen('home')}
            onContinue={game.onContinue}
            canContinue={!(game.mode === 'rescue' && game.config.mission?.noBucket) && (game.mode === 'levels' || game.mode === 'rescue' || game.mode === 'endless') && game.canContinue && game.rewLoaded}
            runSeconds={game.runSeconds}
            boosterMoves={!(game.mode === 'rescue' && game.config.mission?.noBucket) && (game.mode === 'levels' || game.mode === 'rescue' || game.mode === 'endless') ? rewards.inventory.moves : 0}
            onUseBoosterMoves={game.continueWithBooster}
            offer={gameOverOffer}
            onOffer={gameOverOffer ? () => openShop(gameOverOffer === 'starter' ? 'starter_offer' : 'remove_ads_offer') : null}
          />
        )}
        </Fragment>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
