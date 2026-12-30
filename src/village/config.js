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

  // What each full reward meter gives during a game, in every mode. No items:
  // buckets and shuffles come from gifts, the item shop and purchases.
  play: { xp: 1, coins: 20, leaves: 5 },

  // Hours a Tea House takes to brew a magic sphere.
  brewing: { hours: 4 },

  // Boat Dock voyages: each dock's boat brings back planks, for house upgrades.
  // `fromLevel` is the dock level that opens it.
  voyages: [
    { id: 'hop', hours: 1, planks: 2, fromLevel: 1 },
    { id: 'river', hours: 4, planks: 6, fromLevel: 3 },
    { id: 'sail', hours: 8, planks: 11, fromLevel: 5 },
  ],

  // Endless Flood has no end and pays no leaves per tile, so its meter pays
  // more the longer a run lasts, up to a daily limit. [seconds, leaves a fill]
  endless: { leaves: [[0, 10], [180, 15], [360, 20]], dailyCap: 600 },

  // Paid for each account level reached, times that level's number.
  levelUp: { leaves: 20, coins: 250 },

  // The item shop in the Store: one item for village money.
  items: [
    { id: 'moves', currency: 'leaves', cost: 60 },
    { id: 'shuffle', currency: 'coins', cost: 2500 },
  ],

  // Residents come home one at a time, in this order: leaves bring them, coins
  // buy their house (`art` is its picture), and then they can take a job.
  residents: [
    { id: 'resident_1', leaves: 40, house: 500, art: 'house_1' },
    { id: 'resident_2', leaves: 150, house: 3000, art: 'house_2' },
    { id: 'resident_3', leaves: 500, house: 25000, art: 'house_3' },
    { id: 'resident_4', leaves: 1200, house: 150000, art: 'house_1' },
    { id: 'resident_5', leaves: 2400, house: 500000, art: 'house_2' },
    { id: 'resident_6', leaves: 4000, house: 1000000, art: 'house_3' },
    // These need City Hall level 2 (7 and 8) or 3 (9 and 10).
    { id: 'resident_7', leaves: 6000, house: 1500000, art: 'house_1' },
    { id: 'resident_8', leaves: 8000, house: 2200000, art: 'house_2' },
    { id: 'resident_9', leaves: 10000, house: 3000000, art: 'house_3' },
    { id: 'resident_10', leaves: 12000, house: 4000000, art: 'house_1' },
  ],

  // Upgrading a villager's house, from level 1 (as bought): planks from the
  // Boat Dock, plus a share of what the house cost in coins (one per step).
  houseUpgrades: { planks: [20, 90], coinShare: [0.3, 1] },

  // Villagers at work (see work.js). Speed is time taken off bakes, brews and
  // voyages: by house level, plus by puzzle level ([from level, share]). The
  // specialists are roster numbers (animals.js); only the first ten have houses.
  work: {
    house: [0, 0.1, 0.2],
    level: [[10, 0.15], [6, 0.1], [3, 0.05]],
    maxSpeed: 0.4,
    skillLevel: 5,
    batchEvery: 5, // Extra batch and Fine brew: every 5th gives two
    fullHold: 0.25, // more planks from a voyage
    cheer: 0.1, // more coins where they work
    specialists: { batch: [1, 8], brew: [3, 2], hold: [7, 4] },
  },

  // Job buildings at work, by their level. The Garden takes this share of the
  // time off a bake; the Carpenter makes a plank every so many hours and holds
  // up to `hold` of them.
  garden: { cut: [0.1, 0.15, 0.2] },
  carpenter: { hours: [4, 3, 2], hold: 8 },
  // The Market Stall pays so much for each hour a food took to bake, for this
  // many foods a day; a cheerful worker there gets `cheer` more.
  market: { perHour: [1000, 1500, 2000], daily: [10, 15, 20], cheer: 0.1 },
  // The Lifeguard Tower takes this share off how fast the water rises. The
  // School's student gains `xp` for each hour's lesson; up to `hold` wait.
  lifeguard: { slow: [0.03, 0.05, 0.07] },
  school: { xp: [5, 8, 12], hold: 8 },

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
  // `blasts` power tiles, or with no buckets. `shops` must be built first; the
  // missions come in order, so the ones after wait too.
  missionXp: 100,
  missions: [
    { level: 3, items: { roll: 2, bun: 1 }, board: 10, target: 9 }, // lion
    { level: 5, items: { roll: 3, bun: 2 }, board: 11, target: 9 }, // penguin
    { level: 7, items: { bun: 3, macaron: 2 }, board: 12, target: 8 }, // pig
    { level: 8, items: { macaron: 3, tart: 2 }, board: 13, target: 9 }, // giraffe
    { level: 10, items: { roll: 4, tart: 3 }, board: 14, target: 9 }, // koala
    { level: 11, items: { tart: 3, cake: 2 }, board: 16, target: 9, blasts: 1 }, // owl
    { level: 13, items: { bun: 4, cake: 3 }, board: 17, target: 9, blasts: 1 }, // bear
    { level: 14, items: { macaron: 4, cookie: 2 }, board: 18, target: 9, blasts: 1 }, // duck
    { level: 16, items: { tart: 5, cake: 2, cookie: 1 }, board: 19, target: 9, blasts: 1 }, // seal
    { level: 17, items: { bun: 6, cookie: 3 }, board: 21, target: 9, blasts: 1 }, // red panda
    { level: 19, items: { roll: 8, cake: 4 }, board: 22, target: 9, blasts: 1 }, // hamster
    { level: 20, items: { cake: 5, cookie: 3 }, board: 23, target: 12, noBucket: true, shops: ['teahouse', 'dock'] }, // sloth
    { level: 22, items: { macaron: 6, tart: 6 }, board: 24, target: 11, rise: 1.25 }, // raccoon
    { level: 24, items: { cake: 6, cookie: 4 }, board: 26, target: 13, noBucket: true }, // dog
    { level: 26, items: { tart: 8, cookie: 5 }, board: 27, target: 12, rise: 1.25, shops: ['teahouse', 'dock'] }, // polar bear
    { level: 28, items: { roll: 4, bun: 4, macaron: 4, tart: 4, cake: 4, cookie: 4 }, board: 28, target: 13, noBucket: true }, // capybara
  ],

  // A special friend, not one of the roster: unlocked once, with leaves, by a
  // player who has reached this Levels mode level.
  special: { id: 'dooyoo', name: 'Dooyoo', level: 500, leaves: 150000 },

  // Road upgrades, for every square at once: dirt, cobblestone, brick.
  roads: [
    { account: 1, cost: 0 },
    { account: 5, cost: 100000 },
    { account: 12, cost: 1000000 },
  ],

  // City Hall: the town's level. `cost` is the coins to reach it, the rest are
  // that level's limits. Level 1 is what every village starts with.
  cityLevels: [
    { account: 1, cost: 0, residents: 6, decorMax: 20, pathMax: 150, offlineHours: 8 },
    { account: 8, cost: 800000, residents: 8, decorMax: 30, pathMax: 250, offlineHours: 10 },
    { account: 18, cost: 8000000, residents: 10, decorMax: 40, pathMax: 350, offlineHours: 12 },
  ],

  // The Library's own levels: how far research can go (see research.js), and
  // what it costs in coins to get there.
  libraryLevels: [
    { account: 1, cost: 0, researchMax: 1 },
    { account: 6, cost: 250000, researchMax: 2 },
    { account: 15, cost: 2500000, researchMax: 3 },
  ],

  // A shop's jobs grow with its level: the first entry that the level reaches.
  jobs: [{ fromLevel: 5, slots: 3 }, { fromLevel: 3, slots: 2 }, { fromLevel: 1, slots: 1 }],

  // In screen order. `levels[0]` is shop level 1; `upgradeCost` is the coins to
  // reach that level (level 1 is bought with `unlockLeaves` instead).
  // Tuned with scripts/simulate-village.js: the first upgrades come in minutes,
  // the top ones take weeks of saving.
  shops: [
    {
      id: 'bakery',
      floodling: 'baker',
      unlockLeaves: 20,
      levels: [
        { account: 1, coinsPerMinute: 10 },
        { account: 1, coinsPerMinute: 15, upgradeCost: 15 },
        { account: 2, coinsPerMinute: 22, upgradeCost: 120 },
        { account: 4, coinsPerMinute: 32, upgradeCost: 50000 },
        { account: 7, coinsPerMinute: 45, upgradeCost: 1500000 },
      ],
    },
    {
      id: 'teahouse',
      floodling: 'tea',
      unlockLeaves: 300,
      levels: [
        { account: 3, coinsPerMinute: 20 },
        { account: 3, coinsPerMinute: 30, upgradeCost: 3000 },
        { account: 4, coinsPerMinute: 44, upgradeCost: 40000 },
        { account: 6, coinsPerMinute: 64, upgradeCost: 400000 },
        { account: 9, coinsPerMinute: 90, upgradeCost: 3000000 },
      ],
    },
    {
      id: 'dock',
      floodling: 'boat',
      unlockLeaves: 800,
      levels: [
        { account: 5, coinsPerMinute: 40 },
        { account: 5, coinsPerMinute: 60, upgradeCost: 20000 },
        { account: 6, coinsPerMinute: 88, upgradeCost: 200000 },
        { account: 8, coinsPerMinute: 128, upgradeCost: 1000000 },
        { account: 11, coinsPerMinute: 180, upgradeCost: 5000000 },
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
      { id: 'tree', cost: 750 },
      { id: 'lantern', cost: 2500 },
      { id: 'bench', cost: 10000 },
      { id: 'mailbox', cost: 30000 },
      { id: 'picnic', cost: 120000 },
      { id: 'fountain', cost: 500000 },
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

// Extra Bakeries, Tea Houses and Boat Docks, bought in the Store after the
// first of each. A copy is a shop of its own (levels, jobs, a place on the
// field) with the same earnings; `leaves` opens it, `account` gates it, and its
// upgrades cost `dearer` times as much. Leaf prices climb one step at a time.
const EXTRA = {
  bakery: [{ leaves: 1200, account: 10, dearer: 1.5 }, { leaves: 3500, account: 18, dearer: 2 }],
  teahouse: [{ leaves: 1800, account: 8, dearer: 1.5 }, { leaves: 4500, account: 16, dearer: 2 }],
  dock: [{ leaves: 2500, account: 11, dearer: 1.5 }, { leaves: 6000, account: 20, dearer: 2 }],
};
for (const [type, copies] of Object.entries(EXTRA)) {
  const base = VILLAGE.shops.find(s => s.id === type);
  VILLAGE.shops.push(...copies.map(({ leaves, account, dearer }, i) => ({
    ...base,
    id: `${type}${i + 2}`,
    type,
    after: i ? `${type}${i + 1}` : type, // bought in order
    unlockLeaves: leaves,
    levels: base.levels.map(l => ({ ...l, account: Math.max(l.account, account), ...(l.upgradeCost && { upgradeCost: l.upgradeCost * dearer }) })),
  })));
}

// Job buildings (docs/village-jobs-plan.md): one of each, bought once with
// leaves, upgraded twice with coins. They earn no coins; a worker there helps in
// another way. `workshop` keeps them out of the three shops' counts.
const WORKSHOPS = [
  { id: 'garden', account: 4, leaves: 500, upgrades: [50000, 500000] },
  { id: 'market', account: 9, leaves: 1200, upgrades: [125000, 1250000] },
  { id: 'carpenter', account: 12, leaves: 2200, upgrades: [250000, 2500000] },
  { id: 'lifeguard', account: 16, leaves: 3500, upgrades: [500000, 5000000] },
  { id: 'school', account: 21, leaves: 5000, upgrades: [1000000, 10000000] },
];
VILLAGE.shops.push(...WORKSHOPS.map(({ id, account, leaves, upgrades }) => ({
  id,
  workshop: true,
  unlockLeaves: leaves,
  levels: [0, ...upgrades].map(upgradeCost => ({ account, coinsPerMinute: 0, ...(upgradeCost && { upgradeCost }) })),
})));

// What each Tea House and Boat Dock owned does in the puzzle. A Bakery copy
// adds an oven instead.
export const PERKS = {
  teaSlow: 0.04, // the water rises this much slower per Tea House
  dockRows: 0.25, // extra rows a bucket drains per Boat Dock
  docksForBucket: 3, // this many docks start each level with one more bucket
};
