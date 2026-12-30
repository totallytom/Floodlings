# Play goals: replacing the level map

Status: all three stages built, waiting for a phone check. The level map is deleted (its last version is in git). The result screen covers Levels and rescue missions; Species Rescue mode still moves on by itself. Later change: Levels puzzles use the Moonshroom Hollow picture instead of the habitat art.

## Aim

Tap Play, see what the puzzle is for, and start. The village shows progress, so the level map stops being a stop on the way.

## What the player sees

Play → **goal card** → puzzle → result → **Next** or **Village**.

The goal card, one screen with no scrolling:

| Line | Example | Where it comes from |
|---|---|---|
| Level | Level 12, "Hard" if it is | the Levels mode number |
| Main goal | Rescue 7 before the flood | the board's own target |
| Counts toward | Account XP bar, +10 XP | `clearXp` in `account.js` |
| Next villager | Before level 7: joins by clearing level 3 or 6. After that: the next rescue mission | `rescueLevelFor`, `nextMission` |
| Village goals (up to 2) | Lay 40 path squares, 12/40 | `activeGoals` |
| Brought along | 1 bucket, 0 shuffles | free bucket plus saved ones |

Buttons: **Start**, **Item Shop**, **Back**.

Village goals on the card are reminders: most are done in the village (bake, build, pave), not on the board. The card labels them "In your village" so nobody tries to lay paths inside a puzzle.

When a rescue mission is open, the card offers it beside the next level.

After a win, the result screen shows what moved: XP gained, villager arrived, goals now ready to claim.

## Rules that stay the same

- Level numbers, difficulty, rewards and every saved value. No save migration.
- Villagers still join at levels 3 and 6; later ones come from rescue missions.
- Species Rescue, Endless Flood and Zen Mode are still picked from the Play menu.
- No new SDK, no new ads.

## Buildings

No change in this work. Buildings stay bought with leaves and gated by account level. Only the two missions that already require the Tea House and Dock link the two.

## What goes away

| Lost | Proposed answer |
|---|---|
| Replaying a cleared level (and improving its stars) | Dropped. Stars still count on the result screen. |
| Habitat scenery (meadow, arctic, savanna, jungle) | Reused behind the puzzle, changing every 10 levels |
| "Next world" sign | The goal card says "New scenery at level 21" near a change |
| Shop button on the map | Item Shop button on the goal card |

## Stages

Each stage ends with tests, an iOS export, and your check on a phone.

1. **Goal card.** New screen; Play opens it instead of the map. The map code stays, unused, so it can be switched back.
2. **Result screen.** Next and Village buttons, and what moved.
3. **Scenery and clean-up.** Habitat art behind the puzzle, then delete the map screen and unused text.

## Decisions for you

1. **Replaying old levels:** drop it (proposed), or keep a small level list in Stats?
2. **Goal card:** every time (proposed), or only when something on it changed?
3. **Theme:** habitat art behind puzzles, or Moonshroom Hollow to match the village?
