// Every village number lives here: costs, income, rewards and limits.
//

export const VILLAGE = {
  // The village opens once this level has been cleared (Levels or Species Rescue).
  unlockAfterLevel: 3,

  // One-time gift for players who already had progress when the village arrived.
  startingCoins: { perCompletedLevel: 5, max: 300 },

  leaves: {
    perTileCleared: 1,
    lossShare: 0.4, // a lost level still pays this much of what was earned
  },

  // Residents come home one at a time, in this order: leaves bring them, coins
  // buy their house (`art` is its picture), and then they can take a job.
  residents: [
    { id: 'resident_1', leaves: 40, house: 500, art: 'house_1' },
    { id: 'resident_2', leaves: 70, house: 1500, art: 'house_2' },
    { id: 'resident_3', leaves: 110, house: 4000, art: 'house_3' },
    { id: 'resident_4', leaves: 160, house: 10000, art: 'house_1' },
    { id: 'resident_5', leaves: 220, house: 20000, art: 'house_2' },
    { id: 'resident_6', leaves: 300, house: 40000, art: 'house_3' },
  ],

  // A shop's jobs grow with its level: the first entry that the level reaches.
  jobs: [{ fromLevel: 5, slots: 3 }, { fromLevel: 3, slots: 2 }, { fromLevel: 1, slots: 1 }],

  // In screen order. `levels[0]` is shop level 1; `upgradeCost` is the coins to
  // reach that level (level 1 is bought with `unlockLeaves` instead).
  // Tuned with scripts/simulate-village.js: first upgrade inside 2 minutes,
  // bakery level 5 after about 2 days.
  shops: [
    {
      id: 'bakery',
      floodling: 'baker',
      unlockLeaves: 20,
      levels: [
        { coinsPerMinute: 10 },
        { coinsPerMinute: 15, upgradeCost: 15 },
        { coinsPerMinute: 22, upgradeCost: 120 },
        { coinsPerMinute: 32, upgradeCost: 4000 },
        { coinsPerMinute: 45, upgradeCost: 100000 },
      ],
    },
    {
      id: 'teahouse',
      floodling: 'tea',
      unlockLeaves: 250,
      levels: [
        { coinsPerMinute: 20 },
        { coinsPerMinute: 30, upgradeCost: 1200 },
        { coinsPerMinute: 44, upgradeCost: 5000 },
        { coinsPerMinute: 64, upgradeCost: 20000 },
        { coinsPerMinute: 90, upgradeCost: 80000 },
      ],
    },
    {
      id: 'dock',
      floodling: 'boat',
      unlockLeaves: 700,
      levels: [
        { coinsPerMinute: 40 },
        { coinsPerMinute: 60, upgradeCost: 4000 },
        { coinsPerMinute: 88, upgradeCost: 16000 },
        { coinsPerMinute: 128, upgradeCost: 60000 },
        { coinsPerMinute: 180, upgradeCost: 180000 },
      ],
    },
  ],

  // Reaching one of these shop levels gives boosters. Keys match the existing
  // inventory: 'moves' is the drain bucket.
  upgradeRewards: { 3: { shuffle: 1 }, 5: { moves: 1 } },

  // The three villagers. Any one of them can work in any shop; a staffed shop
  // earns this much more (0.5 = +50%).
  floodlings: ['baker', 'tea', 'boat'],
  floodlingBonus: 0.5,
  // ...and this much for each worker after the first.
  extraWorkerBonus: 0.25,
  // Decorations, bought with coins. `max` is how many of one kind a player can
  // own, so the field can't be filled up or slowed down.
  decorations: {
    max: 20,
    list: [
      { id: 'flowers', cost: 200 },
      { id: 'fence', cost: 100 },
      { id: 'tree', cost: 500 },
      { id: 'lantern', cost: 800 },
      { id: 'bench', cost: 1500 },
      { id: 'mailbox', cost: 2000 },
      { id: 'picnic', cost: 3500 },
      { id: 'fountain', cost: 8000 },
    ],
  },
  offlineCapHours: 8,
  // Away for less than this and the coins are simply added, with no
  // "Welcome back" screen.
  welcomeBackAfterMinutes: 5,
  incomeBoost: { multiplier: 2, minutes: 30 },
};
