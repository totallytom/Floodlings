# Villager wishes: plan

## Why

Leaves only unlock shops (20 + 250 + 700 = 970). After that, playing match-3 gives the village nothing. Coins run out of uses once every shop is at level 5. Wishes give players a reason to come back, play levels and make the village their own.

## How it plays

1. A villager walks home and asks for something: "I used to sit by the river. Could we have a bench again?"
2. The player pays leaves and picks one of two styles.
3. The item appears on its spot and the villager moves in.
4. The next wish arrives the following day. Up to 3 can wait, so missing a day loses nothing.
5. A built spot can be tapped to change style. The second style costs 30 leaves once; after that, switching is free.

No ads, timers or penalties are attached to wishes.

## The first six wishes

Positions are approximate, in the background picture's pixels (756 x 1344), and need checking on a phone.

| # | Wish | Spot | Leaves | Bonus |
|---|---|---|---|---|
| 1 | Lantern by the path | 165, 455 | 30 | |
| 2 | Flower bed | 620, 830 | 60 | |
| 3 | Bench by the river | 380, 1180 | 90 | 1 shuffle booster |
| 4 | Mailbox | 150, 790 | 120 | |
| 5 | Little fountain | 640, 450 | 160 | |
| 6 | Picnic table | 650, 1140 | 200 | 1 drain booster |

Total: 660 leaves, plus 180 if a player buys all six second styles.

## What a level pays

Simulated with the game's level rules (200 games per level, average player):

| Level | Leaves for a win | Leaves for a loss |
|---|---|---|
| 1 to 5 | about 30 | rarely lost |
| 10 | about 75 | about 30 |
| 15 to 20 | about 100 to 115 | about 35 |

So the first wish costs one early level, and the last about two or three later ones. A player who has saved up leaves is still held to the one-a-day pace.

## Art you would need

18 pictures, PNG with a transparent background, square, in the same style as the shops.

- **Items, 2 styles each (12):** `lantern_a`, `lantern_b`, `flowerbed_a`, `flowerbed_b`, `bench_a`, `bench_b`, `mailbox_a`, `mailbox_b`, `fountain_a`, `fountain_b`, `picnic_a`, `picnic_b`
- **Villagers (6):** `villager_1` to `villager_6`, in the style of the three Floodlings

The work can start with placeholders. `lantern.png` and `flowers.png` can stand in, and would no longer be fixed decorations.

## Technical changes

| File | Change |
|---|---|
| `src/village/config.js` | Wish list: costs, spots, bonuses, pace |
| `src/village/logic.js` | When a wish arrives, paying for it, changing style |
| `src/village/store.js` | Save the wishes, keeping all existing village progress |
| `src/screens/VillageScreen.js` | Wish bubble, style picker, items on their spots |
| `src/components/village/` | New wish and style picker panel |
| `src/village/art.js` | New pictures |
| `src/i18n/locales/*.js` | Wish text in all six languages |
| `src/analytics.js` | `wish_fulfilled` event, using the existing Firebase setup |
| `scripts/test-village.js` | Tests for the rules and the save |

No new SDK or native package.

- **Saves:** the village save moves to version 2. Older app versions already leave a newer save untouched.
- **Clock changes:** moving the clock backward brings no new wish. Moving it forward would bring one early, which is accepted since nothing is paid for with money.

## Stages

1. Rules, save and tests.
2. Screen, with placeholder art.
3. Your art, translations, and a check on your phone.

## Choices to confirm

The plan assumes these unless you change them:

- One new wish a day, with up to 3 waiting.
- Six wishes and two styles each.
- Boosters on wishes 3 and 6.
- New villagers, separate from the zoo animals.

## Limits

- Six wishes last about six days. A second area across the river would be the next thing to add.
- Coins still have no use after the shops are maxed. A later version could let coins buy extra styles.
