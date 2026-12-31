// Puzzle badges: one for every ten Levels cleared. Worked out from the furthest
// level reached, so there is nothing to save or lose.
export const BADGE_EVERY = 10;

export function badgeProgress(cleared) {
  const have = Math.floor(Math.max(0, cleared || 0) / BADGE_EVERY);
  return { have, latest: have * BADGE_EVERY, next: (have + 1) * BADGE_EVERY };
}
