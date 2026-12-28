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
    { id: 'resident_2', leaves: 150, house: 3000, art: 'house_2' },
    { id: 'resident_3', leaves: 500, house: 20000, art: 'house_3' },
    { id: 'resident_4', leaves: 1200, house: 100000, art: 'house_1' },
    { id: 'resident_5', leaves: 2400, house: 300000, art: 'house_2' },
    { id: 'resident_6', leaves: 4000, house: 600000, art: 'house_3' },
    // These need City Hall level 2 (7 and 8) or 3 (9 and 10).
    { id: 'resident_7', leaves: 6000, house: 750000, art: 'house_1' },
    { id: 'resident_8', leaves: 8000, house: 900000, art: 'house_2' },
    { id: 'resident_9', leaves: 10000, house: 1200000, art: 'house_3' },
    { id: 'resident_10', leaves: 12000, house: 1500000, art: 'house_1' },
  ],

  // Baking. Each baker is one of the first six animals (`animal` is its roster
  // index, see animals.js) and makes one item, taking real hours. The Bakery
  // has one oven more than its level.
  baking: {
    items: [
      { id: 'roll', animal: 0, hours: 1 },     // tiger
      { id: 'bun', animal: 1, hours: 2 },      // panda
      { id: 'macaron', animal: 2, hours: 3 },  // flamingo
      { id: 'tart', animal: 3, hours: 4 },     // peacock
      { id: 'cake', animal: 4, hours: 6 },     // zebra
      { id: 'cookie', animal: 5, hours: 8 },   // chameleon
    ],
    quick: { item: 'roll', ms: 60000 }, // the first one only, to show how it goes
    adCutMs: 3600000,                   // what the rewarded ad takes off
  },

  // The account level (see account.js). Level 2 takes firstLevelXp, and each
  // level after takes stepXp more than the one before.
  account: {
    maxLevel: 30,
    firstLevelXp: 50,
    stepXp: 25,
    clearXp: 10,     // a Levels or Species Rescue level, the first time
    bakeXpPerHour: 1,
    goalsShown: 3,
    // Offered in this order, each once. `level` is the account level it needs.
    goals: [
      { id: 'decor_3', kind: 'decor', target: 3, level: 1, xp: 30 },
      { id: 'house_1', kind: 'house', target: 1, level: 1, xp: 30 },
      { id: 'bun_3', kind: 'bake', item: 'bun', target: 3, level: 1, xp: 30 },
      { id: 'path_40', kind: 'path', target: 40, level: 1, xp: 30 },
      { id: 'bakery_3', kind: 'shop', shop: 'bakery', target: 3, level: 2, xp: 40 },
      { id: 'job_2', kind: 'job', target: 2, level: 2, xp: 30 },
      { id: 'decor_10', kind: 'decor', target: 10, level: 3, xp: 50 },
      { id: 'tart_5', kind: 'bake', item: 'tart', target: 5, level: 3, xp: 50 },
      { id: 'tea_1', kind: 'shop', shop: 'teahouse', target: 1, level: 4, xp: 40 },
      { id: 'house_2', kind: 'house', target: 2, level: 4, xp: 50 },
      { id: 'macaron_8', kind: 'bake', item: 'macaron', target: 8, level: 5, xp: 50 },
      { id: 'path_80', kind: 'path', target: 80, level: 6, xp: 50 },
      { id: 'dock_1', kind: 'shop', shop: 'dock', target: 1, level: 7, xp: 50 },
      { id: 'decor_20', kind: 'decor', target: 20, level: 8, xp: 70 },
      { id: 'house_4', kind: 'house', target: 4, level: 9, xp: 70 },
      { id: 'cake_6', kind: 'bake', item: 'cake', target: 6, level: 10, xp: 70 },
      { id: 'cookie_6', kind: 'bake', item: 'cookie', target: 6, level: 12, xp: 70 },
      { id: 'shops_3', kind: 'shops', target: 3, level: 13, xp: 80 },
      { id: 'house_6', kind: 'house', target: 6, level: 15, xp: 80 },
      { id: 'decor_40', kind: 'decor', target: 40, level: 18, xp: 100 },
      { id: 'baked_100', kind: 'baked', target: 100, level: 20, xp: 100 },
      { id: 'path_200', kind: 'path', target: 200, level: 22, xp: 80 },
      { id: 'house_8', kind: 'house', target: 8, level: 22, xp: 100 },
      { id: 'shops_5', kind: 'shops', target: 5, level: 24, xp: 100 },
    ],
  },

  // Rescue missions, in roster order from the seventh animal. `level` is the
  // account level and `items` what opening costs. On the board: rescue
  // `target`, at the speed of Rescue level `board` (times `rise`), firing
  // `blasts` power tiles, or with no buckets.
  missionXp: 100,
  missions: [
    { level: 3, items: { roll: 2, bun: 1 }, board: 10, target: 14 }, // lion
    { level: 5, items: { roll: 3, bun: 2 }, board: 11, target: 15 }, // penguin
    { level: 7, items: { bun: 3, macaron: 2 }, board: 12, target: 16 }, // pig
    { level: 8, items: { macaron: 3, tart: 2 }, board: 13, target: 16 }, // giraffe
    { level: 10, items: { roll: 4, tart: 3 }, board: 14, target: 17 }, // koala
    { level: 11, items: { tart: 3, cake: 2 }, board: 16, target: 16, blasts: 2 }, // owl
    { level: 13, items: { bun: 4, cake: 3 }, board: 17, target: 16, blasts: 2 }, // bear
    { level: 14, items: { macaron: 4, cookie: 2 }, board: 18, target: 17, blasts: 2 }, // duck
    { level: 16, items: { tart: 5, cake: 2, cookie: 1 }, board: 19, target: 17, blasts: 2 }, // seal
    { level: 17, items: { bun: 6, cookie: 3 }, board: 21, target: 17, blasts: 2 }, // red panda
    { level: 19, items: { roll: 8, cake: 4 }, board: 22, target: 18, blasts: 2 }, // hamster
    { level: 20, items: { cake: 5, cookie: 3 }, board: 23, target: 12, noBucket: true }, // sloth
    { level: 22, items: { macaron: 6, tart: 6 }, board: 24, target: 17, rise: 1.25 }, // raccoon
    { level: 24, items: { cake: 6, cookie: 4 }, board: 26, target: 13, noBucket: true }, // dog
    { level: 26, items: { tart: 8, cookie: 5 }, board: 27, target: 18, rise: 1.25 }, // polar bear
    { level: 28, items: { roll: 4, bun: 4, macaron: 4, tart: 4, cake: 4, cookie: 4 }, board: 28, target: 13, noBucket: true }, // capybara
  ],

  // City Hall: the town's level. `cost` is the coins to reach it, the rest are
  // that level's limits. Level 1 is what every village starts with.
  cityLevels: [
    { account: 1, cost: 0, residents: 6, decorMax: 20, pathMax: 150, offlineHours: 8 },
    { account: 8, cost: 300000, residents: 8, decorMax: 30, pathMax: 250, offlineHours: 10 },
    { account: 18, cost: 3000000, residents: 10, decorMax: 40, pathMax: 350, offlineHours: 12 },
  ],

  // The Library's own levels: how far research can go (see research.js), and
  // what it costs in coins to get there.
  libraryLevels: [
    { account: 1, cost: 0, researchMax: 1 },
    { account: 6, cost: 100000, researchMax: 2 },
    { account: 15, cost: 1000000, researchMax: 3 },
  ],

  // A shop's jobs grow with its level: the first entry that the level reaches.
  jobs: [{ fromLevel: 5, slots: 3 }, { fromLevel: 3, slots: 2 }, { fromLevel: 1, slots: 1 }],

  // In screen order. `levels[0]` is shop level 1; `upgradeCost` is the coins to
  // reach that level (level 1 is bought with `unlockLeaves` instead).
  // Tuned with scripts/simulate-village.js: first upgrade inside 2 minutes, and
  // for someone winning 8 levels a day, everyone home after about two weeks and
  // the shops finished after about two and a half.
  shops: [
    {
      id: 'bakery',
      floodling: 'baker',
      unlockLeaves: 20,
      levels: [
        { account: 1, coinsPerMinute: 10 },
        { account: 1, coinsPerMinute: 15, upgradeCost: 15 },
        { account: 2, coinsPerMinute: 22, upgradeCost: 120 },
        { account: 4, coinsPerMinute: 32, upgradeCost: 30000 },
        { account: 7, coinsPerMinute: 45, upgradeCost: 800000 },
      ],
    },
    {
      id: 'teahouse',
      floodling: 'tea',
      unlockLeaves: 600,
      levels: [
        { account: 3, coinsPerMinute: 20 },
        { account: 3, coinsPerMinute: 30, upgradeCost: 3000 },
        { account: 4, coinsPerMinute: 44, upgradeCost: 20000 },
        { account: 6, coinsPerMinute: 64, upgradeCost: 200000 },
        { account: 9, coinsPerMinute: 90, upgradeCost: 1500000 },
      ],
    },
    {
      id: 'dock',
      floodling: 'boat',
      unlockLeaves: 2000,
      levels: [
        { account: 5, coinsPerMinute: 40 },
        { account: 5, coinsPerMinute: 60, upgradeCost: 10000 },
        { account: 6, coinsPerMinute: 88, upgradeCost: 60000 },
        { account: 8, coinsPerMinute: 128, upgradeCost: 500000 },
        { account: 11, coinsPerMinute: 180, upgradeCost: 3000000 },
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
  // Decorations, bought with coins. How many of one kind a player can own is
  // City Hall's `decorMax`, so the field can't be filled up or slowed down.
  decorations: {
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
  // Themed decoration sets sold for real money (see usePurchases). Each is
  // bought once; its items then cost no coins and are limited like any other
  // decoration. Cosmetic only.
  packs: [
    { id: 'winter', product: 'winter_pack_v1', items: ['snowman', 'snowpine', 'sled', 'igloo'] },
  ],
  // Away for less than this and the coins are simply added, with no
  // "Welcome back" screen.
  welcomeBackAfterMinutes: 5,
  incomeBoost: { multiplier: 2, minutes: 30 },
};
