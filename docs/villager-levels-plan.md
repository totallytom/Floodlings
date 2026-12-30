# Plan: villagers that level up and matter in the puzzle

Status: all four stages built. Not yet checked on a phone.

As built: a charge takes 8 tiles, or 4 for a villager who helps with the level's trait. Levels 8-9 use six animals. Several weaker powers were strengthened.

## What changes

1. **Every unlocked animal is a villager.** It appears and strolls in the village
   on its own. No leaf invite.
2. **Each villager has its own level (1–10)** that grows the more you use it, and
   its power gets stronger.
3. **You pick the team for each level**, and the level tells you who would help.
4. **Levels are built around powers**, so the team and its timing decide the win.

## Villagers in the village

- All unlocked animals walk around. The map is small for 22, so at most 12 stroll
  at once (your most-used ones first); all are listed in Residents.
- Houses stay: building one (coins) lets that villager take a shop job. City Hall
  still limits how many houses you can build.
- Invites (leaves) go away. Anyone already invited or housed stays as they are.
  Leaves then buy shops, research, extra buildings and buckets.

## Villager levels

- A villager earns 1 XP for each of its tiles you clear while it's on your team,
  plus 25 each time its power fires, win or lose.
- Power tiers come with level, at no cost:

| Level | Total XP (first draft) | Power |
|---|---|---|
| 1 | 0 | As today |
| 3 | 300 | Tier 2: e.g. Tiger's slashes reach further, Penguin freezes 1 s longer |
| 6 | 1,500 | Tier 3 |
| 10 | 6,000 | Tier 4, plus a gold frame |

- Library research you've bought keeps working on top.
- The Library card and Zoo show each villager's level, tiles cleared, powers
  fired, and your top three "favourites".
- "Users" here means this player. Showing what **other players** use needs a
  server and a new SDK, so it isn't part of this plan.

## Team pick and hints

- The goal card shows the team: as many villagers as the level has tile types
  (4–6), filled in with a recommended team you can change.
- Each level has one or two traits, shown with a hint:

| Trait | Hint points to |
|---|---|
| Fast water | Penguin, Sloth, Duck, Polar bear |
| Driftwood | Tiger, Zebra, Flamingo (wide clears) |
| Big score goal | Owl, Hamster, Chameleon |
| No buckets | Capybara, Duck, Koala |
| Rescue a species | Chameleon, Peacock |

- A hint only names villagers you have. If you have none of them, it says who to
  unlock.

## Relying on powers

- Today a power needs a match of 4 or more, which is mostly luck.
- Add a **charge**: clearing 12 tiles of a villager turns one of its tiles into a
  power tile. Matching 4 still makes one instantly.
- Raise level goals and water speed so that playing without powers usually loses
  from level 8 on. Levels 1–5 stay easy.
- Tune with the win-rate simulator: about 40% with no powers or a poor team, 75%
  with a good one. Level-10 villagers must not make late levels trivial.

## Stages

Each stage is tested, then waits for your OK.

1. All unlocked animals walk in the village; invites removed; saves keep
   everything.
2. Villager XP, levels, favourites and power tiers.
3. Team pick, traits and hints on the goal card.
4. Charges, rebalanced levels and the simulator run.

Endless, Free and Zen use your last team. Rescue missions keep the missing animal
on the board and let you pick the rest.
