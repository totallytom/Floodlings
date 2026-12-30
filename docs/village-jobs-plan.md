# Draft plan: five new job buildings

Status: all five stages are built; the phone check is still to do. Numbers tuned with
`scripts/simulate-village.js`.

## The buildings

Each is bought once with leaves in the Store, needs an account level, and is
upgraded twice with coins. **It only works while someone works there**: one worker
at level 1 and 2, two at level 3. A second worker does not double the effect; it
adds their speed and skills.

| Building | Account level | Leaves | Coins for level 2 / 3 | What it does at level 1 / 2 / 3 |
|---|---|---|---|---|
| Vegetable Garden | 4 | 500 | 50,000 / 500,000 | Bakes take 10% / 15% / 20% less time |
| Market Stall | 9 | 1,200 | 125,000 / 1,250,000 | Sells food for 1,000 / 1,500 / 2,000 coins per hour it took to bake |
| Carpenter's Workshop | 12 | 2,200 | 250,000 / 2,500,000 | Makes 1 plank every 4 / 3 / 2 hours |
| Lifeguard Tower | 16 | 3,500 | 500,000 / 5,000,000 | Water rises 3% / 5% / 7% slower |
| Schoolhouse | 21 | 5,000 | 1,000,000 / 10,000,000 | A chosen villager gains 5 / 8 / 12 experience per hour |

### How each one plays

- **Garden.** Nothing to collect. Applies to bakes started while it has a worker,
  and counts toward the existing limit of 40% faster.
- **Market Stall.** You choose what to sell from the pantry, so it never takes food
  you are saving. At most 10 / 15 / 20 items a day. A cheerful worker raises the
  price by 10%.
- **Carpenter.** Holds up to 8 planks, then waits to be collected. Slower than one
  Boat Dock, so docks stay the main source.
- **Lifeguard.** Stacks with Tea Houses (4% each, 12% for three), so the most is
  19% slower. This makes puzzles and Endless Flood records easier.
- **School.** Pick one villager as the student. Holds up to 8 hours of lessons,
  then waits to be collected. A villager cannot work and study at once.

A worker's speed (from house level and villager level) shortens the Carpenter's
and School's timers, the same as in the shops.

## Things to know

- There is no shortage of job places today: nine shops can take up to 27 workers,
  and there are at most 13 workers. These buildings add **choice** about where
  each one goes rather than more room.
- Nobody loses anything. The new data is added to the save; old saves load as they
  are.
- The field may not have room for five more buildings, especially before City
  Hall level 2. Stage 1 checks this and makes the land longer if needed.

## Art

One picture per building, saved in `assets/village/` as `garden.png`,
`market.png`, `carpenter.png`, `lifeguard.png`, `school.png`. Stars show the
level, as on houses. Until a picture arrives the building uses a plain plot.

Attach `bakery_1.png` in Gemini and start each prompt with: "In the same style,
angle and size as this building, draw". End each with: "Plain solid magenta
background, no shadow, no text."

| File | Middle of the prompt |
|---|---|
| garden | a vegetable garden with raised beds, a tiny tool shed and a watering can |
| market | a wooden market stall with a striped awning and baskets of bread |
| carpenter | a carpenter's workshop with a workbench, stacked planks and a saw sign |
| lifeguard | a tall wooden lifeguard tower with a red and white lifebuoy and a small flag |
| school | a little schoolhouse with a bell on the roof and a round window |

## Stages

Each ends with tests, an iOS export and your OK before the next.

1. **Buildings and jobs.** Buy, place, upgrade and staff all five; no effects yet.
   Check the space on the field.
2. **Garden and Carpenter.** Faster bakes, and planks to collect.
3. **Market Stall.** Sell from the pantry, with the daily limit.
4. **Lifeguard and School.** Slower water, and lessons.
5. **Finish.** Art, tips and "How it works", six languages, simulator tuning and
   the phone checklist.

## Balance after stage 5

The simulator now buys, staffs and upgrades these buildings. Coin upgrades were
raised about five times (they were all bought the day each building unlocked) and
leaf prices lowered. All five are bought by about day 16 (20 wins a day), day 35
(8 wins) or day 93 (3 wins), and fully upgraded by day 72, 77 and 93. The Market
pays up to 320,000 coins a day, about a sixth of what a full town's shops earn.
