# Baking, rescue missions and account levels

## Goal

Give match-3 a purpose beyond coins and the village a purpose beyond decorating: win levels to get bakers, bake their goods over hours, and spend those goods on missions that bring more animals home. All numbers here are starting points, to be tuned with a simulator.

## The loop

1. Win levels to unlock the six bakers.
2. Each baker makes one item in the Bakery, which takes hours.
3. At the right account level, spend items to open a **rescue mission**.
4. Complete the mission in match-3 and the animal joins your village.

## The six bakers

They are the first six animals in the roster, so match-3 works as it does today up to level 6. Boards never use more than six kinds of animal, so holding the others back breaks no level.

| Baker | Joins | Item | Bake time |
|---|---|---|---|
| Tiger | From the start | Cinnamon roll | 1 h |
| Panda | From the start | Bamboo bun | 2 h |
| Flamingo | From the start | Strawberry macaron | 3 h |
| Peacock | From the start | Blueberry tart | 4 h |
| Zebra | Level 3 | Marble cake | 6 h |
| Chameleon | Level 6 | Rainbow cookie | 8 h |

## Baking

- Tap the Bakery, pick a baker, and they start in a free **oven**.
- Ovens: 2 at Bakery level 1, one more per level, 6 at level 5.
- Finished items wait in the oven until collected, then go to the **pantry**. Nothing spoils.
- Baking is free. The wait and the number of ovens are the limit.
- The very first cinnamon roll takes 1 minute, so a new player sees the whole loop.
- Once a day, an optional ad takes an hour off one oven. The hour is given only after the ad finishes, and the button is hidden when no ad has loaded. No paid skipping.
- The Bakery keeps earning coins as it does now, and its Floodling and resident jobs don't change.

## Account level

A level for the whole game, separate from the map level. It decides which missions and goals are open. It never goes down.

| XP from | Amount |
|---|---|
| Clearing a Levels or Species Rescue level for the first time | 10 |
| Collecting a baked item | 1 per hour of bake time |
| Completing a village goal | 30 to 100 |
| Completing a rescue mission | 100 |

Level 2 needs 50 XP, and each level after needs 25 more than the one before. Level 30, the last for now, is 11,600 XP in total: roughly two months for someone winning 8 levels a day and baking regularly.

Zen and Endless Flood give no XP and no objectives. They stay relaxed side games. Replaying a cleared level gives nothing, so XP can't be farmed on level 1.

### What a level opens

The other upgrades you have now move behind account level, so there is one main gate and not four.

| Account level | Opens |
|---|---|
| 1 | Baking, village goals |
| 3 to 28 | Rescue missions (table below) |
| 6 | Library level 2 (still costs coins) |
| 8 | City Hall level 2 (still costs coins) |
| 15 | Library level 3 |
| 18 | City Hall level 3 |

## Rescue missions

A mission is one special Species Rescue board where the target is the new animal. Items are spent once, when the mission opens. It stays open and retries are free, so losing never costs hours of baking.

Missions come in roster order, one at a time.

| Animal | Account level | Items |
|---|---|---|
| Lion | 3 | 2 rolls, 1 bun |
| Penguin | 5 | 3 rolls, 2 buns |
| Pig | 7 | 3 buns, 2 macarons |
| Giraffe | 8 | 3 macarons, 2 tarts |
| Koala | 10 | 4 rolls, 3 tarts |
| Owl | 11 | 3 tarts, 2 cakes |
| Bear | 13 | 4 buns, 3 cakes |
| Duck | 14 | 4 macarons, 2 cookies |
| Seal | 16 | 5 tarts, 2 cakes, 1 cookie |
| Red panda | 17 | 6 buns, 3 cookies |
| Hamster | 19 | 8 rolls, 4 cakes |
| Sloth | 20 | 5 cakes, 3 cookies |
| Raccoon | 22 | 6 macarons, 6 tarts |
| Dog | 24 | 6 cakes, 4 cookies |
| Polar bear | 26 | 8 tarts, 5 cookies |
| Capybara | 28 | 4 of every item |

The objective gets harder as the list goes on:

- **Early:** rescue a number of the target animal.
- **Middle:** rescue them and also fire a number of power tiles.
- **Late:** rescue them without using a bucket, or with faster water.

## Village goals

Small objectives outside match-3, three at a time, a new one replacing each you finish. Examples: place 10 decorations, house two residents, lay 30 path squares, bake 5 tarts. A goal you have already met counts at once, and each can be completed only once.

## Players who already have progress

- They keep every animal they have rescued. Missions start from the next one.
- They keep their City Hall and Library levels, whatever their account level.
- Their account level starts from the levels they have cleared (10 XP each), and is at least high enough for what they own.
- Library research keeps working for animals they have.

## Saves

The village save gains the ovens, pantry, XP, open mission and finished goals. The zoo's own save stays as it is. As before, an older app version leaves a newer save alone.

## Art

| What | Need |
|---|---|
| Items | 6 pictures: roll, bun, macaron, tart, cake, cookie |
| Account level | 1 badge |

Each 1024 x 1024 PNG with a transparent background, in `art-source/icons/`. Placeholders are drawn by script until then. The bakers use the animal pictures you already have.

## Stages

Each stage ends with tests, a report and your go-ahead.

1. **Baking:** bakers, ovens, timers, pantry and the optional ad.
2. **Account level:** XP, the badge, the gates and village goals.
3. **Rescue missions:** the mission boards, holding animals back for new players, and keeping existing players' animals.
4. **Art, translations, balance and a phone check.** The simulator has to show how long each animal takes to get.

Until stage 3, animals keep arriving from levels as they do today, so the game is never half-gated between stages.

## Decide before starting

1. **Existing players' animals.** Assumed they keep them all.
2. **Skipping the wait.** Assumed no paid skip, and one optional ad a day.
3. **The gates.** Assumed City Hall and Library upgrades wait for an account level as well as costing coins.
4. **A "your baking is ready" notification.** Assumed yes, only if reminders are already on. No new SDK.
5. **Release.** Assumed this ships as a later update and does not hold up the first village release.

## Changes made during stage 3

- Shop levels also wait for an account level (see `shops` in `src/village/config.js`).
- Residents are Floodlings animals, in roster order. An animal has to be rescued before it can move in.
- The field is taller, and the river moves south at each City Hall level.
- Mission numbers were eased after simulating them: at most 2 power tiles, and lower targets with no buckets.
