# Village builder: plan

## Goal

Turn the village from one fixed picture into a place players build and arrange: they unlock residents, give them homes and jobs, and decorate. The story, characters and art stay Floodlings' own.

## The loop

1. Win levels to earn **leaves**.
2. Leaves bring a **resident** home.
3. Coins buy them a **house**, and they move in.
4. Residents take **jobs** at the bakery, tea house or boat dock, which raises coin income.
5. Coins pay for upgrades, houses and **decorations**.
6. Players move everything around as they like.

## How it plays

- **The field:** grass with the river along the bottom, scrolling up and down. No zoom in the first version.
- **Grid:** diamond-shaped, to match the angle of the building art. It shows only while arranging.
- **Arranging:** tap **Arrange**, drag an item, and release on a free space. Green means it fits, red means it doesn't. Items can also be put away and placed again for free.
- **Sizes:** shops 3 x 3 squares, houses 2 x 2, decorations 1 x 1.
- **Residents:** they stroll near their home or shop with a gentle bob. Tap one to see their name and job.
- **Jobs:** a shop has 1 job at level 1, 2 at level 3 and 3 at level 5. The first worker adds 50% income, each extra one 25%.

## Prices

These are starting figures, to be tuned with the village simulator before release.

**Residents** (in leaves), one at a time in this order:

| Resident | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Leaves | 40 | 70 | 110 | 160 | 220 | 300 |
| Their house (coins) | 500 | 1,500 | 4,000 | 10,000 | 20,000 | 40,000 |

That is 900 leaves in total. In simulation a level win pays about 30 leaves early on and about 100 by levels 15 to 20.

The three Floodlings you already have can work from the start and need no house.

**Decorations** (in coins):

| Item | Coins |
|---|---|
| Flowers | 200 |
| Fence piece | 100 |
| Tree | 500 |
| Lantern | 800 |
| Bench | 1,500 |
| Mailbox | 2,000 |
| Picnic table | 3,500 |
| Fountain | 8,000 |

Shop unlocks and upgrades keep their current prices. Nothing is sold for real money, and no new SDK or paid service is needed.

## Art list

**Already done:** the bakery, tea house and boat dock at three levels each, the three Floodlings, tree, lantern, flowers and the icons.

**16 new pictures:**

| What | Files | Count |
|---|---|---|
| Ground | `ground_grass`, `ground_river` (both tile edge to edge) | 2 |
| Houses | `house_1`, `house_2`, `house_3` (each used twice) | 3 |
| Decorations | `bench`, `mailbox`, `fountain`, `picnic`, `fence` | 5 |
| Residents | `villager_1` to `villager_6`, in the style of your Floodlings | 6 |

**Rules for every picture**

- PNG, 1024 x 1024, transparent background (except the two ground pictures).
- The same viewing angle and lighting as your bakery.
- The item centred, its base near the bottom.
- No painted smoke, ground shadow or sparkle mark.

Placeholders are enough for stages 1 to 3.

## What happens to what we have

| Current | In the new version |
|---|---|
| Shops, levels, income, offline earnings | Kept |
| Floodlings | Kept, now the first workers |
| Match-3 leaves, boosters, ads | Kept |
| Villager wishes | Replaced by residents arriving. The one-a-day pace is dropped |
| Painted background and fixed spots | Replaced by the movable field |

**Saves:** leaves, coins, shop levels and Floodling jobs carry over. Shops start in set places that players can change. A decoration already granted as a wish is kept as an owned decoration.

## Stages

Each stage ends with tests, a report and your go-ahead.

1. **Arrange:** the field, dragging the shops and existing decorations, and saving positions.
2. **Shop for decorations:** buying, placing and putting away.
3. **Residents:** arrivals, houses and jobs.
4. **Roaming.**
5. **Art, translations, balance and a phone check.**

Stage 1 is the test of the whole idea. If dragging doesn't feel good on your phone, we find out before building the rest.

## Risks

- **Dragging and scrolling** can interfere with each other. A separate Arrange mode is there to prevent this.
- **Older phones** may stutter with many moving characters. There are at most nine.
- **Balance** changes a lot, because extra workers raise income and coins gain new uses.
- **Small screens** limit how much fits. Larger areas of land would be a later addition.

## Decide before starting

1. **Release timing.** Recommended: release the current village first, without the wishes, and learn whether players visit it. The other choice is to hold the release until the builder is ready.
2. **Resident style.** Heads like your current Floodlings (assumed here), or full bodies, which would look better walking but take more art.
3. **Art.** Hold off on the 18 wish pictures, since this plan replaces them.
