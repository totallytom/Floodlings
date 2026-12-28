// Every village number lives here: costs, income, rewards and limits.
//
// Stage 1 uses only the unlock level and the starting coins. The shop, leaf,
// offline and boost numbers are a first draft that gets tuned by simulation
// when those systems are built (stages 2-5).

export const VILLAGE = {
  // The village opens once this level has been cleared (Levels or Species Rescue).
  unlockAfterLevel: 3,

  // One-time gift for players who already had progress when the village arrived.
  startingCoins: { perCompletedLevel: 5, max: 300 },

  leaves: {
    perTileCleared: 1,
    lossShare: 0.4, // a lost level still pays this much of what was earned
  },

  // In screen order. `levels[0]` is shop level 1; `upgradeCost` is the coins to
  // reach that level (level 1 is bought with `unlockLeaves` instead).
  shops: [
    {
      id: 'bakery',
      floodling: 'baker',
      unlockLeaves: 30,
      levels: [
        { coinsPerMinute: 10 },
        { coinsPerMinute: 15, upgradeCost: 15 },
        { coinsPerMinute: 22, upgradeCost: 300 },
        { coinsPerMinute: 32, upgradeCost: 3000 },
        { coinsPerMinute: 45, upgradeCost: 12000 },
      ],
    },
    {
      id: 'teahouse',
      floodling: 'tea',
      unlockLeaves: 250,
      levels: [
        { coinsPerMinute: 20 },
        { coinsPerMinute: 30, upgradeCost: 800 },
        { coinsPerMinute: 44, upgradeCost: 3000 },
        { coinsPerMinute: 64, upgradeCost: 9000 },
        { coinsPerMinute: 90, upgradeCost: 24000 },
      ],
    },
    {
      id: 'dock',
      floodling: 'boat',
      unlockLeaves: 700,
      levels: [
        { coinsPerMinute: 40 },
        { coinsPerMinute: 60, upgradeCost: 2500 },
        { coinsPerMinute: 88, upgradeCost: 9000 },
        { coinsPerMinute: 128, upgradeCost: 24000 },
        { coinsPerMinute: 180, upgradeCost: 60000 },
      ],
    },
  ],

  // Reaching one of these shop levels gives boosters. Keys match the existing
  // inventory: 'moves' is the drain bucket.
  upgradeRewards: { 3: { shuffle: 1 }, 5: { moves: 1 } },

  floodlingBonus: 0.5,
  offlineCapHours: 8,
  incomeBoost: { multiplier: 2, minutes: 30 },
};
