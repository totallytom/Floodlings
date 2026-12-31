# Endgame plan

Status: all five stages built, not yet checked on a phone.

## Aim

A player should always know what they are working towards, reach a real ending, and have a reason to come back after it.

## Where the game runs out today

Days are for a casual player (3 wins a day), from `node scripts/simulate-village.js`.

| What | Runs out |
|---|---|
| Village goals | Player level 24 (the last goal needs level 22 to start) |
| Player level | 30, about day 52 |
| Villagers to rescue | About day 58. 17 of the 33 missions need level 29 or 30, so they bunch up at the end |
| Houses at level 3 | About day 66 |
| Job buildings | About day 93 |
| Puzzle levels | Never, but the target stops rising after level 13 and nothing new appears after level 14 |

Nothing marks any of these as an ending.

## The shape: four milestones

The milestones name what is already there, so the player sees one next thing. No new currency and no story text.

| Milestone | Done when | Reward |
|---|---|---|
| 1. Three shops | Bakery, Tea House and Boat Dock are open | Decoration |
| 2. Six villagers | The first six villagers are home | Decoration |
| 3. City Hall 2 | The town reaches City Hall 2 | Decoration |
| 4. All villagers | All 39 villagers are home | Monument |

The monument stays on the map and marks the game as complete. A player who already meets a milestone gets its reward once on their next visit, one at a time.

## Stages

Each stage can ship on its own. Stop after each for a phone check.

### 1. Measure the long goals (done; proposed goals applied)

`node scripts/simulate-flood.js 1800 30 stats` gives what a game really does; `node scripts/simulate-village.js` now ends with a run on those figures, to day 720.

A win clears about 44 tiles early and 77 from level 13. The older village figures assumed up to 100 leaves a win, though the milestone days come out close to the same.

Day each pet is earned, without Endless Flood:

| Pet | Goal now | Casual (3 wins) | Regular (8) | Keen (20) |
|---|---|---|---|---|
| Uyu | 500 games | 103 | 39 | 16 |
| Kkami | 10,000,000 coins | 18 | 17 | 15 |
| Louie | 100,000 leaves | 273 | 106 | 43 |
| Dooyoo | 10 villagers at level 10 | 105 | 40 | 16 |

Agreed and set in `config.js`, aiming at day 60 to 180 for a casual player:

| Pet | New goal | Casual | Regular | Keen |
|---|---|---|---|---|
| Uyu | keep 500 games | 103 | 39 | 16 |
| Kkami | 140,000,000 coins (lowered for the Coin Vault limit) | 114 | 105 | 106 |
| Louie | 60,000 leaves | 154 | 60 | 25 |
| Dooyoo | keep | 105 | 40 | 16 |

The village is not released, so changing a target now takes nothing from any player but the tester.

Limits of these figures:
- Games are played by the simulator's "aware" bot, not measured from real players.
- Coins assume the village is collected three times a day.
- Dooyoo assumes the team is swapped as each villager maxes, and ignores the School.
- With Endless Flood paying its full 600 leaves every day, a casual player earns Louie around day 98 at the current goal. That takes long runs, so it is a best case.

### 2. No empty stretches (done; waiting for a phone check)
- Add goals from level 24 to 30, at least one per level: research complete, villagers at level 5 and 10, all ten houses, all job buildings.
- Spread the level 29 and 30 missions so the last weeks are not one long queue. Missions already completed stay completed.
- "All goals done for now" then only appears once everything is finished.

Done when: the simulator shows an unclaimed goal on every day until the last milestone.

Result: nine long goals from level 25 to 30, each paying leaves as well as XP; the 33 missions now spread over levels 3 to 30; and the next goal shows early when none is open. Before, a casual player first had no goal on day 20. Now never. All villagers are home sooner than before: day 56 casual (was 61), 40 regular (was 53), 26 keen (was 38). Goal leaves also bring Louie forward to day 125 for a casual player.

### 3. Milestones (done with placeholder art; waiting for a phone check)
- A progress line on the village screen: "Villagers home: 4 / 6".
- Milestone rewards and the monument.
- Art needed: the monument and three decorations.

Done when: an old save and a new one both get each reward exactly once.

### 4. After the last milestone (done with placeholder art; waiting for a phone check)
- **Town requests:** three a week, such as bake 10, win 15 levels, send 3 voyages. Paid in leaves and coins, and a town ticket.
- Every few tickets unlock a decoration that can't be bought.
- No streaks and no penalty for a missed week, to keep it cozy.

Done when: requests reset weekly, work offline and can't be claimed twice.

### 5. Puzzle endgame (also for Puzzle only) (done; waiting for a phone check)
- A badge every 10 levels, shown on the home screen with the next one.
- One new board twist around levels 25 and 40. Design and simulate these separately.
- Puzzle-only players get a final badge when their last villager arrives.

Done when: a puzzle-only player always sees their next milestone.

Result: a badge card on the puzzle-only page and in the Play pop-up, with the final badge for puzzle-only players; iced tiles from level 25 and rocks from level 40, Levels only. Simulated win rates stay in the usual band (41-61% for the aware bot, levels 26-50), close to the rates without the twists.

## Later change: leaves

Each power set off now adds 15 leaves to a level payment, later leaf prices are up to 50% higher, and Louie needs 80,000 leaves. With measured income, a casual player has all villagers home on day 58 (was 56) and earns Louie on day 133 (was 125).

## Rules that hold throughout

- Never lose existing progress.
- No forced ads, no new SDK, no timed purchase pressure.
- All text in the six languages.

## Decided

- Weekly requests follow the last milestone (stage 4).
- The monument is a free reward.
