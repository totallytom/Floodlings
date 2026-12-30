# Draft plan: shop purposes, tutorials, house upgrades, villager skills

Status: stages 1 to 4 are built; stage 5 is done except the art and the phone check. All numbers are first guesses,
to be tuned with `scripts/simulate-village.js`.

## 1. One purpose per building

| Building | Makes | Used for | Already has |
|---|---|---|---|
| Bakery | Food | Unlocking the next villager | Built |
| Tea House | Magic spheres | Upgrading powers in the Library | Built |
| Boat Dock | Planks (new) | Upgrading villagers' houses | Coins only, plus a bucket perk |

All three still earn coins, and the Tea House and Dock keep their puzzle perks
(slower flood; stronger bucket).

**Tea House.** Stays as it is: each one brews a sphere in 4 hours. The new part is
only that the store and the tutorial say so clearly.

**Boat Dock.** Each dock has one boat you send on a voyage. It comes back with planks.

| Voyage | Time | Planks | Opens at |
|---|---|---|---|
| Short hop | 1 hour | 2 | Dock level 1 |
| River run | 4 hours | 6 | Dock level 3 |
| Long sail | 8 hours | 11 | Dock level 5 |

Voyages are free to send and never fail.

## 2. Tutorials for first-timers

Today there is a 5-card guide the first time the village opens. Add short tips that
appear **the first time each thing happens**, one card with a pointing hand:

1. First puzzle: swap to match; the water is rising.
2. First full charge: what a power tile does.
3. First Bakery: bake, wait, collect, and why food matters.
4. First Tea House: brew a sphere, spend it in the Library.
5. First Dock: send the boat, collect planks.
6. First house upgrade and first job: what gets faster.
7. First rescue mission.

Each shows once, can be skipped, and can be replayed from "How it works". Players
who already used a feature before the update don't get its tip.

## 3. House upgrades, one house at a time

Each villager's house has three levels. Tapping the house (or its row in Villagers)
shows the upgrade.

| House level | Cost | Gives that villager |
|---|---|---|
| 1 | Today's house price | Can take a job |
| 2 | 20 planks + coins | Works 10% faster; second skill slot |
| 3 | 90 planks + coins | Works 20% faster |

The coin part is half of that house's price. Houses already bought count as level 1.

## 4. Villagers that work faster and do more

A villager's level (earned by using them in the puzzle) starts to matter in the
village too. No second XP bar.

**Work speed.** A worker shortens the timers of their building: bakes, brews and
voyages.

| Source | Faster |
|---|---|
| House level 2 / 3 | 10% / 20% |
| Villager level 3 / 6 / 10 | 5% / 10% / 15% |

Several workers in one building add up, to at most 40% faster. The speed is set
when a timer starts, so changing jobs never alters something already running.

**What they can do.** From villager level 5, each has a job skill that works only
in the matching building:

| Building | Skill | Villagers |
|---|---|---|
| Bakery | Extra batch: every 5th bake gives two | Panda, pig |
| Tea House | Fine brew: every 5th brew gives two | Peacock, flamingo |
| Boat Dock | Full hold: +25% planks | Penguin, zebra |

Everyone else gets "Cheerful": +10% coins where they work. A level 2 house adds a
second skill, also Cheerful.

## Save data

New fields only (house levels, planks, voyages, tips seen). Existing coins, leaves,
spheres, houses, jobs and villager levels stay as they are.

## Stages (stop for your OK after each)

1. Tutorials for what already exists. **Done** (cards only, no pointing hand).
2. Dock voyages and planks, with its tip. **Done.** The "cut an hour" ad works on voyages, not yet on brews.
3. House upgrades, with its tip. **Done.** 
4. Work speed and job skills. **Done.** Changed from the draft: the specialists are all among the first ten villagers (only they have houses), "1 in 5" is every 5th, and the second skill slot gives Cheerful.
5. Art, translations, balance simulation and a phone check. Balance: house planks
   raised from 10/30 to 20/90, because the simulator showed every house maxed a day
   after it was built. With 20/90, all ten reach level 3 around day 30 (keen), 37 to
   45 (regular) and 56 to 67 (casual).

## Art you would need

- A plank icon and a boat (moored, and away on a voyage).
- Upgraded houses: 3 styles at levels 2 and 3 (6 images).
- A job skill icon for each of the four skills.

## Decisions for you

1. **Dock gives planks for houses.** The other option is that voyages bring back
   rare decorations: nicer to look at, but it gives less reason to keep sending boats.
2. **Villagers beyond the tenth** have no house today. Draft: they stay strollers.
3. **Ads.** Draft: the existing "cut an hour" ad also works on voyages and brews.

## Price rebalance (after stage 5)

Coin prices for high-end houses, upgrades, City Hall, Library, roads and
decorations went up; leaf prices came down. The house upgrade coin share is now
30% of the house's price for level 2 and 100% for level 3. The day numbers in
stage 5 above are from before this change: a regular player now maxes the three
first shops around day 38 and has all ten houses around day 55.

