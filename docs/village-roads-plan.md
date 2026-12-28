# Roads: paths the player lays

## Goal

Let players draw streets through their village, and have the characters use them. It should make arranging more fun without adding chores.

## Choices made

- **Players lay the paths.** There is no fixed road layout, so designing the village stays theirs and nothing already placed gets in the way.
- **No rule that buildings must touch a road.** Roads are for looks and for walking.
- **Paths change nothing about income, leaves or match-3.**
- **Characters can still walk on grass,** so a village with no paths behaves as it does today.

## Paths

| | Plan |
|---|---|
| Size | One grid square each |
| Price | Free |
| Limit | 150 squares, then 250 and 350 with City Hall 2 and 3 |
| Where | Any open land. Not on the river |
| Under buildings | Allowed. The path is hidden and comes back if the building moves |

Free is simplest: nothing to refund when a path is erased, and nothing to balance. The limit keeps older phones smooth, and its numbers are a guess until tested on one.

The grid is diagonal, so streets run diagonally on screen. A street that goes straight down the screen is a staircase of squares.

## Drawing them

1. Tap **Arrange**, then a new **Paths** button.
2. Drag one finger to lay squares. Two fingers still move and zoom the view.
3. An **Eraser** switch turns the same drag into removing.
4. **Undo** takes back the last stroke, and **Done** leaves.

VoiceOver users can't draw by dragging. They get the starter path and lose nothing else, since paths are cosmetic.

## Starter path

New villages get a short path linking City Hall, the Library and the Store. Existing villages are left as they are, and can lay their own.

## Walking

Today a character picks a spot near their shop or house and walks there in a straight line, only if nothing is in the way.

With paths:

1. If there is a path near them, they pick a square further along it.
2. They follow the squares to it, finding the way round corners.
3. If there is no path nearby, or no route, they stroll as today.

They stay around their own shop or house, as now, but can go further along a path than across grass.

**The bridge:** characters don't cross it today. Once paths can be followed, a path over the bridge would let them.

## Art

| What | Need |
|---|---|
| Stage 1 | 1 diamond path square, 80 x 40 shape. A placeholder is drawn by script |
| Stage 3 | About 16 squares so ends, corners and junctions join neatly |

## Saves

Paths are a list of squares added to the village save. Everything else carries over, and as before an older app version leaves a newer save alone.

## Performance

Up to 350 squares on top of buildings, decorations and walkers. Each square must not redraw when the view is dragged or when someone walks. If an older phone still struggles, the fix is to draw all paths as one picture layer.

## Stages

Each stage ends with tests, a report and your go-ahead.

1. **Laying paths:** draw, erase, undo, save and the starter path.
2. **Characters follow them:** route finding, with today's stroll as the fallback.
3. **Looks and the bridge:** joining squares, and crossing the river.

The balance simulators don't change, as paths don't affect the numbers.

## Decide before starting

1. **Price.** Assumed free. The alternative is a small coin price with a full refund on erase.
2. **Path styles.** Assumed one dirt path to begin with. Stone or brick could come later, or in a future pack.
3. **Release.** Assumed this follows as an update, and does not hold up the first village release.
