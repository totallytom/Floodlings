# Town buildings: library, city hall and store

## Goal

Give players long-term things to work towards in the village, and tie the village back to the match-3 game. All numbers here are starting points, to be tuned with the simulators.

## The three buildings

All three are free, on the field from the start, and 3 x 3 squares like the shops. Players can move them but not put them away. Tapping one opens its panel.

On an existing village they go into free space. Nothing the player has placed moves. If a field is too full, some decorations go to storage, free to place again.

## Library: research

Spend **leaves** to improve powers in match-3. Leaves are spent on residents and shop unlocks today and have no use once those are done, so research gives them one.

| Research | Level 1 | Level 2 | Level 3 | Available |
|---|---|---|---|---|
| Blast (most animals) | +2 tiles | +4 tiles | +6 tiles | From the start |
| Bucket | Drains 2.1 rows | 2.2 rows | 2.3 rows | From the start |
| Lion (clears a row) | +2 tiles beside it | +4 tiles | Two full rows | Lion rescued (level 9) |
| Penguin (freeze, now 6 s) | 7 s | 8 s | 9 s | Penguin rescued (level 12) |
| Capybara (saves you once, draining 3 rows) | 3.5 rows | 4 rows | 4.5 rows | Capybara rescued (level 54) |

- **Cost per track:** 500, 1,500 and 4,000 leaves. All five come to 30,000, about six weeks for someone winning 8 levels a day.
- **Library building:** three levels, one for each of your pictures, and each allows research up to its own level. Level 2 costs 100,000 coins and level 3 costs 1,000,000.
- **Where it applies:** Levels and Species Rescue. Not Endless Flood, so best scores stay comparable, and not Zen.
- **Balance:** research only makes levels easier, and some levels are already too easy in `npm run sim:flood`. The simulator has to learn research, and those levels get fixed, before this ships.
- **Later:** swapping two special tiles together to do something new. It is a new game mechanic, so it is a stage of its own.

## City hall: the town's level

Your three pictures are the three levels. Upgrading costs coins and opens land.

| | Level 1 (start) | Level 2 | Level 3 |
|---|---|---|---|
| Cost | Free | 300,000 | 3,000,000 |
| Residents | 6 | 8 | 10 |
| Each decoration | up to 20 | up to 30 | up to 40 |
| Offline earnings | 8 hours | 10 hours | 12 hours |
| New land | None | Animal sanctuary | Across the river |

- **Nothing is ever taken away:** level 1 keeps today's limits.
- **Animal sanctuary:** the animals the player has rescued live and roam there. It uses the zoo pictures you already have.
- **Across the river:** a bridge to a new area with room for more houses.
- **Saved layouts:** land is added around the current field, so everything stays where the player put it.
- **Later:** a farm or garden to harvest, habitat districts, and more buildings (windmill, school, market).

## Store: decorations and exclusive packs

- **Decorations:** the decoration shop moves in here, paid with coins as now.
- **Exclusive packs (real money):** themed sets such as Winter or Blossom. Each is bought once, can be restored on a new phone, and its items are placed like any decoration.
- **No paid currency for now.** The village is saved only on the phone, so bought coins and what they bought would be lost on reinstall.
- **Cosmetic only:** no random items and nothing that changes match-3.
- **If the store can't load:** coin decorations still work and the packs are hidden.

No new SDK. The packs need new products in App Store Connect and RevenueCat.

## Art

| What | Have | Need |
|---|---|---|
| City hall (3 levels), library (3), store | All 7 | Remove the sparkle marks |
| Sanctuary | Zoo animals | A fence or gate |
| Across the river | | A bridge |
| Four new residents | | 4 pictures (on top of the 6 still missing) |
| Each pack | | About 4 decorations |

## Saves

Research levels, library level and city level are added to the village save, and leaves, coins, shops, residents and layout carry over. As before, an older app version leaves a newer save alone.

## Stages

Each stage ends with tests, a report and your go-ahead.

1. **The buildings and the store:** all three on the field, with the decoration shop inside the store.
2. **City hall and land:** levels, limits, sanctuary, then across the river.
3. **Library research:** including the simulator and balance work.
4. **Exclusive packs:** store products, purchase and restore.

## Decide before starting

1. **Decorate button.** Keep it as a shortcut to the store (assumed), or remove it.
2. **Release timing.** You chose to release nothing until the builder was ready. Do these buildings have to be in that first release, or can they follow as updates?
3. **First pack theme and price.** Assumed: Winter, at $1.99. Only needed by stage 4.

## Setting up the Winter pack

Needed before anyone can buy it. The code is ready for these exact names.

1. App Store Connect: create a **non-consumable** in-app purchase with the product ID `winter_pack_v1`, price $1.99, with a name, description and review screenshot.
2. RevenueCat: add the product `winter_pack_v1` to the app. It needs no entitlement.
3. Test on a phone with a sandbox account: buy, reinstall, restore.
4. Apple reviews a first-time product together with an app version, so attach it to that version.
