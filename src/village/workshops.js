// What the job buildings do (docs/village-jobs-plan.md). Each works only while
// someone works there. Plain functions, so they run under Node.
import { VILLAGE } from './config.js';
import { faster, hasSkill, shopSpeed } from './work.js';

const whole = (n) => Math.max(0, Math.floor(Number(n) || 0));
const levelOf = (village, id) => whole(village.shops?.[id]?.level);

// Anyone at all: the three starting workers count as much as a villager.
const staffed = (village, id) => Object.values(village.floodlings ?? {}).includes(id)
  || Object.entries(village.residents?.jobs ?? {}).some(([who, at]) => at === id && village.residents.housed.includes(who));

// The share of time the Garden takes off a bake.
export const gardenCut = (village) => (levelOf(village, 'garden') && staffed(village, 'garden')
  ? VILLAGE.garden.cut[levelOf(village, 'garden') - 1] ?? 0 : 0);

// Everything that speeds up a bake: the Bakery's workers and the Garden.
export const bakeSpeed = (village) => Math.min(VILLAGE.work.maxSpeed, shopSpeed(village, 'bakery') + gardenCut(village));

// The Carpenter's time for one plank, with the workers it has now.
export const plankMs = (village) => faster(village, 'carpenter',
  VILLAGE.carpenter.hours[levelOf(village, 'carpenter') - 1] * 3600000);

// The Carpenter and the School both work against a timer and hold what's done
// until it's collected. Saved as { held, readyAt, ms, left }: how many wait,
// when the next is done and how long it takes, or what was left of it when the
// work stopped.
const cleanTimer = (saved, hold) => ({
  held: Math.min(hold, whole(saved?.held)),
  readyAt: Number.isFinite(saved?.readyAt) ? saved.readyAt : null,
  ms: whole(saved?.ms),
  left: whole(saved?.left),
});

function run(saved, { hold, takes, working }, now) {
  let { held, readyAt, ms, left } = cleanTimer(saved, hold);
  if (readyAt != null) {
    // A clock moved back can't stretch the wait.
    readyAt = Math.min(readyAt, now + ms);
    while (readyAt != null && now >= readyAt) {
      held += 1;
      ms = takes();
      readyAt = held < hold ? readyAt + ms : null;
    }
  }
  if (!working && readyAt != null) {
    left = readyAt - now;
    readyAt = null;
  } else if (working && readyAt == null && held < hold) {
    if (!left) ms = takes();
    readyAt = now + (left || ms);
    left = 0;
  }
  return { held, readyAt, ms, left };
}

export const cleanCarpentry = (saved) => cleanTimer(saved, VILLAGE.carpenter.hold);

// The workshop as it stands at `now`. Never saved by itself: call it before
// anything that changes who works there or how fast, and again after.
export function carpentryAt(village, now) {
  const level = levelOf(village, 'carpenter');
  if (!level) return cleanCarpentry(village.carpentry);
  return run(village.carpentry, {
    hold: VILLAGE.carpenter.hold,
    takes: () => plankMs(village),
    working: staffed(village, 'carpenter'),
  }, now);
}

export function tendCarpenter(village, now) {
  if (!levelOf(village, 'carpenter')) return village;
  return { ...village, carpentry: carpentryAt(village, now) };
}

// Takes the planks that are waiting, which lets work go on.
export function collectPlanks(village, now) {
  const tended = tendCarpenter(village, now);
  const held = tended.carpentry?.held ?? 0;
  if (!held) return village;
  return tendCarpenter({ ...tended, planks: whole(tended.planks) + held, carpentry: { ...tended.carpentry, held: 0 } }, now);
}

// The Lifeguard Tower: the share of the water's speed it takes away.
export const lifeguardSlow = (village) => (levelOf(village, 'lifeguard') && staffed(village, 'lifeguard')
  ? VILLAGE.lifeguard.slow[levelOf(village, 'lifeguard') - 1] ?? 0 : 0);

// The School. `student` is a roster number (see animals.js), or null.
const studentOf = (saved) => (Number.isInteger(saved?.student) && saved.student >= 0 ? saved.student : null);
export const cleanSchool = (saved) => ({ ...cleanTimer(saved, VILLAGE.school.hold), student: studentOf(saved) });

export function schoolAt(village, now) {
  const school = cleanSchool(village.school);
  if (!levelOf(village, 'school')) return school;
  const lessons = run(school, {
    hold: VILLAGE.school.hold,
    takes: () => faster(village, 'school', 3600000),
    working: school.student != null && staffed(village, 'school'),
  }, now);
  return { ...lessons, student: school.student };
}

// Experience for one lesson, by the School's level.
export const lessonXp = (village) => VILLAGE.school.xp[levelOf(village, 'school') - 1] ?? 0;

export function tendSchool(village, now) {
  if (!levelOf(village, 'school')) return village;
  return { ...village, school: schoolAt(village, now) };
}

// Gives the student the lessons that are waiting. A lesson's experience counts
// like tiles cleared in the puzzle (see villagers.js).
export function collectLessons(village, now) {
  const tended = tendSchool(village, now);
  const { held = 0, student = null } = tended.school ?? {};
  if (!held || student == null) return village;
  const was = tended.villagers?.[student];
  return tendSchool({
    ...tended,
    villagers: { ...tended.villagers, [student]: { ...was, tiles: whole(was?.tiles) + held * lessonXp(tended) } },
    school: { ...tended.school, held: 0 },
  }, now);
}

// Chooses who studies, or nobody with null. The one before keeps the lessons
// already done; a half-done one is lost.
export function setStudent(village, student, now) {
  if (!levelOf(village, 'school') || studentOf(village.school) === student) return village;
  const paid = collectLessons(village, now);
  return tendSchool({ ...paid, school: { held: 0, readyAt: null, ms: 0, left: 0, student } }, now);
}

export const tendWorkshops = (village, now) => tendSchool(tendCarpenter(village, now), now);

// The Market Stall. `day` is the player's day number; the count starts again
// with each new one.
export const cleanMarket = (saved) => ({ day: whole(saved?.day), sold: whole(saved?.sold) });

export function marketToday(village, day) {
  const level = levelOf(village, 'market');
  const open = level > 0 && staffed(village, 'market');
  const max = level ? VILLAGE.market.daily[level - 1] : 0;
  const sold = village.market?.day === day ? whole(village.market.sold) : 0;
  return { open, max, sold, left: open ? Math.max(0, max - sold) : 0 };
}

// What one of a food sells for, or 0 with no stall or a food this build doesn't know.
export function marketPrice(village, itemId) {
  const level = levelOf(village, 'market');
  const item = VILLAGE.baking.items.find(i => i.id === itemId);
  if (!level || !item) return 0;
  const cheer = hasSkill(village, 'market', 'cheer') ? VILLAGE.market.cheer : 0;
  return Math.round(VILLAGE.market.perHour[level - 1] * item.hours * (1 + cheer));
}

// Sells one from the pantry. Returns the same village if it can't.
export function sellFood(village, itemId, day) {
  const have = whole(village.baking?.pantry?.[itemId]);
  const price = marketPrice(village, itemId);
  const today = marketToday(village, day);
  if (!have || !price || !today.left) return village;
  return {
    ...village,
    coins: village.coins + price,
    baking: { ...village.baking, pantry: { ...village.baking.pantry, [itemId]: have - 1 } },
    market: { day, sold: today.sold + 1 },
  };
}
