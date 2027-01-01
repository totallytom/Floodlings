// Village rules as plain functions: no React, no storage, so they run under
// Node (see scripts/test-village.js).
import { MAPS, mapOf } from './maps.js';
import { cleanCarpentry, cleanMarket, cleanSchool, lifeguardSlow, setStudent, tendWorkshops } from './workshops.js';
import { cleanBrews } from './brewing.js';
import { cleanVoyages } from './voyages.js';
import { cheerBonus } from './work.js';
import { PERKS, VILLAGE } from './config.js';
import { accountLevel, cleanAccount } from './account.js';
import { cleanBaking } from './baking.js';
import { statOf } from '../villagers.js';
import { cleanRequests } from './requests.js';
import { cleanWho, moved, typeIn } from './homes.js';
import { RESEARCH_COSTS, RESEARCH_SPHERES, RESEARCH_MAX, TRACKS } from '../research.js';

// 2 added villager wishes, 3 replaced them with residents, 4 added City Hall
// levels, 5 Library research, 6 paths, 7 baking,
// 8 account. A build that only knows an older version leaves a newer save alone.
export const SAVE_VERSION = 8;

const count = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function isVillageUnlocked(completedLevels) {
  return count(completedLevels) >= VILLAGE.unlockAfterLevel;
}

export function startingCoins(completedLevels) {
  const { perCompletedLevel, max } = VILLAGE.startingCoins;
  return Math.min(max, Math.floor(count(completedLevels)) * perCompletedLevel);
}

// A brand-new village. `completedLevels` is the player's progress at that
// moment: veterans get their starting coins here, exactly once, because this
// only runs when there is no save yet.
export function newVillage(completedLevels = 0) {
  return {
    version: SAVE_VERSION,
    opened: false,
    cityLevel: 1,
    libraryLevel: 1,
    research: cleanResearch(),
    vaults: 0, // extra coin vaults bought
    map: 'moonshroom', // the look the town wears (see maps.js)
    maps: [], // maps bought with coins or leaves
    leaves: 0,
    coins: startingCoins(completedLevels),
    paidUntil: null, // time (ms) income has been paid up to
    pending: 0, // coins earned while away, waiting to be collected
    boostUntil: null, // time (ms) the ad's income boost ends
    floodlings: Object.fromEntries(VILLAGE.floodlings.map(f => [f, null])), // shop id or null
    shops: Object.fromEntries(VILLAGE.shops.filter(s => !s.type && !s.workshop).map(s => [s.id, { level: 0 }])),
    residents: cleanResidents(),
    layout: {}, // where the player has put things: id -> grid cell
    decor: cleanDecor(),
    paths: [], // laid squares, "i,j" (see paths.js)
    baking: cleanBaking(),
    spheres: 0, // magic spheres from the Tea House (see brewing.js)
    brews: [],
    planks: 0, // from the Boat Dock's voyages (see voyages.js)
    voyages: {}, // dock id -> the boat that's out
    account: cleanAccount(),
    specials: [], // ids of the special friends unlocked
    milestones: [], // ids of the milestones collected
    totals: { coins: 0, leaves: 0, games: 0 }, // ever earned and played
    roadLevel: 1, // see VILLAGE.roads
    castle: 0, // repairs done, see VILLAGE.castle
    fountains: 0, // extra coin fountains
    pathStyles: {}, // tiles picked for single squares, "i,j" to id (see paths.js)
  };
}

// City Hall's level, and the limits that come with it.
export const cityLevel = (village) => Math.min(VILLAGE.cityLevels.length, Math.max(1, Math.floor(count(village?.cityLevel))));
export const limits = (village) => VILLAGE.cityLevels[cityLevel(village) - 1];

// The level City Hall could be upgraded to, or null at the top.
export function nextCity(village) {
  const next = VILLAGE.cityLevels[cityLevel(village)];
  if (!next) return null;
  // `locked`: the account level isn't there yet.
  const locked = accountLevel(village) < next.account;
  return { level: cityLevel(village) + 1, ...next, locked, affordable: !locked && village.coins >= next.cost };
}

// Upgrades City Hall if the coins are there. The time before is paid under the
// old level's offline limit.
export function buyCity(village, now) {
  const paid = accrue(village, now);
  const next = nextCity(paid);
  if (!next?.affordable) return { village: paid, bought: false };
  return { village: { ...paid, coins: paid.coins - next.cost, cityLevel: next.level }, bought: true };
}

export const libraryLevel = (village) => Math.min(VILLAGE.libraryLevels.length, Math.max(1, Math.floor(count(village?.libraryLevel))));
export const researchLevel = (village, id) => Math.min(RESEARCH_MAX, Math.floor(count(village?.research?.[id])));

// Tracks this build doesn't know about are carried through.
function cleanResearch(saved) {
  const out = { ...saved };
  for (const { id } of TRACKS) out[id] = researchLevel({ research: saved }, id);
  return out;
}

// The next step of a track, or null if it's fully researched. `lock` says what
// is in the way besides the price: the animal isn't rescued yet ('animal') or
// the Library is too low ('library'). `rescued` counts the rescued animals.
export function nextResearch(village, id, rescued) {
  const track = TRACKS.find(x => x.id === id);
  const level = researchLevel(village, id) + 1;
  if (!track || level > RESEARCH_MAX) return null;
  const cost = RESEARCH_COSTS[level - 1];
  const lock = track.animal != null && !(rescued > track.animal) ? 'animal'
    : level > VILLAGE.libraryLevels[libraryLevel(village) - 1].researchMax ? 'library'
    : null;
  const spheres = RESEARCH_SPHERES[level - 1];
  return { level, cost, spheres, lock, affordable: !lock && village.leaves >= cost && count(village.spheres) >= spheres };
}

export function buyResearch(village, id, rescued) {
  const next = nextResearch(village, id, rescued);
  if (!next?.affordable) return village;
  return { ...village, leaves: village.leaves - next.cost, spheres: village.spheres - next.spheres, research: { ...village.research, [id]: next.level } };
}

export function nextLibrary(village) {
  const next = VILLAGE.libraryLevels[libraryLevel(village)];
  if (!next) return null;
  const locked = accountLevel(village) < next.account;
  return { level: libraryLevel(village) + 1, ...next, locked, affordable: !locked && village.coins >= next.cost };
}

export function buyLibrary(village, now) {
  const paid = accrue(village, now);
  const next = nextLibrary(paid);
  if (!next?.affordable) return { village: paid, bought: false };
  return { village: { ...paid, coins: paid.coins - next.cost, libraryLevel: next.level }, bought: true };
}

const residentConfig = (id) => VILLAGE.residents.find(r => r.id === id);

// `arrived` counts from the top of the resident list, `housed` lists the ids
// with a house and `jobs` maps a resident to the shop they work at.
function cleanResidents(saved) {
  const arrived = Math.min(VILLAGE.residents.length, Math.floor(count(saved?.arrived)));
  const here = VILLAGE.residents.slice(0, arrived).map(r => r.id);
  const housed = here.filter(id => Array.isArray(saved?.housed) && saved.housed.includes(id));
  const levels = Object.fromEntries(housed
    .map(id => [id, Math.min(VILLAGE.houseUpgrades.planks.length + 1, Math.floor(count(saved?.levels?.[id])))])
    .filter(([, level]) => level > 1));
  const { levels: _, who: chosen, ...rest } = saved ?? {};
  const who = cleanWho(chosen);
  return { ...rest, arrived, housed, jobs: { ...saved?.jobs }, ...(Object.keys(levels).length && { levels }), ...(Object.keys(who).length && { who }) };
}

// Saves from before residents had villager wishes. A granted one is kept as a
// decoration of the player's own, on the same spot.
function keepWishes(village) {
  const { wishes, ...rest } = village;
  if (!wishes) return village;
  const bought = { ...rest.decor.bought };
  const layout = { ...rest.layout };
  for (const id of Object.keys(wishes.built ?? {})) {
    const kind = id === 'flowerbed' ? 'flowers' : id;
    bought[kind] = (bought[kind] ?? 0) + 1;
    if (layout[id]) layout[`${kind}_${bought[kind]}`] = layout[id];
    delete layout[id];
  }
  return { ...rest, layout, decor: { ...rest.decor, bought } };
}

// `bought` counts decorations by kind, `stored` lists the ones put away.
function cleanDecor(saved) {
  const bought = {};
  for (const [kind, n] of Object.entries(saved?.bought ?? {})) bought[kind] = Math.floor(count(n));
  const stored = Array.isArray(saved?.stored) ? saved.stored.filter(x => typeof x === 'string') : [];
  return { ...saved, bought, stored: [...new Set(stored)] };
}

// Repairs a loaded save without dropping anything: fields this build doesn't
// know about are carried through, and bad numbers become 0.
export function cleanVillage(saved) {
  const shops = { ...saved.shops };
  for (const shop of VILLAGE.shops) {
    // A copy or job building has an entry only once it's built.
    if ((shop.type || shop.workshop) && !shops[shop.id]) continue;
    const level = Math.floor(count(shops[shop.id]?.level));
    shops[shop.id] = { ...shops[shop.id], level: Math.min(shop.levels.length, level) };
  }
  // Only owned shops have jobs, and only as many as their level gives.
  const residents = cleanResidents(saved.residents);
  const floodlings = { ...saved.floodlings };
  const filled = {};
  const take = (shopId) => {
    const free = (filled[shopId] ?? 0) < jobSlots(shops[shopId]?.level ?? 0);
    if (free) filled[shopId] = (filled[shopId] ?? 0) + 1;
    return free;
  };
  for (const id of VILLAGE.floodlings) floodlings[id] = take(floodlings[id]) ? floodlings[id] : null;
  for (const [id, shopId] of Object.entries(residents.jobs)) {
    if (!residents.housed.includes(id) || !take(shopId)) delete residents.jobs[id];
  }
  return keepWishes({
    ...saved,
    milestones: Array.isArray(saved.milestones) ? [...new Set(saved.milestones.filter(x => typeof x === 'string'))] : [],
    version: SAVE_VERSION,
    opened: saved.opened === true,
    cityLevel: cityLevel(saved),
    libraryLevel: libraryLevel(saved),
    vaults: extraVaults(saved),
    map: mapOf(saved.map).id,
    maps: Array.isArray(saved.maps) ? [...new Set(saved.maps.filter(x => typeof x === 'string'))] : [],
    research: cleanResearch(saved.research),
    ...(saved.carpentry && { carpentry: cleanCarpentry(saved.carpentry) }),
    ...(saved.market && { market: cleanMarket(saved.market) }),
    ...(saved.school && { school: cleanSchool(saved.school) }),
    leaves: Math.floor(count(saved.leaves)),
    coins: count(saved.coins),
    paidUntil: count(saved.paidUntil) || null,
    pending: count(saved.pending),
    boostUntil: count(saved.boostUntil) || null,
    floodlings,
    shops,
    decor: cleanDecor(saved.decor),
    baking: cleanBaking(saved.baking),
    spheres: Math.floor(count(saved.spheres)),
    brews: cleanBrews(saved.brews),
    planks: Math.floor(count(saved.planks)),
    voyages: cleanVoyages(saved.voyages),
    account: cleanAccount(saved.account),
    totals: { coins: count(saved.totals?.coins), leaves: count(saved.totals?.leaves), games: Math.floor(count(saved.totals?.games)),
      // Counted for the town requests.
      ...(saved.totals?.voyages && { voyages: Math.floor(count(saved.totals.voyages)) }), ...(saved.totals?.brews && { brews: Math.floor(count(saved.totals.brews)) }) },
    ...(saved.requests && { requests: cleanRequests(saved.requests) }),
    // Before there were several, `special: true` meant Dooyoo.
    specials: VILLAGE.specials.map(f => f.id).filter(id => (Array.isArray(saved.specials) && saved.specials.includes(id)) || (id === 'dooyoo' && saved.special === true)),
    roadLevel: roadLevel(saved),
    castle: castleStage(saved),
    fountains: extraFountains(saved),
    paths: [...new Set(Array.isArray(saved.paths) ? saved.paths.filter(k => typeof k === 'string' && /^-?\d+,-?\d+$/.test(k)) : [])],
    pathStyles: Object.fromEntries(Object.entries(saved.pathStyles ?? {}).filter(([key, id]) => /^-?\d+,-?\d+$/.test(key) && ['moon', 'earth', 'cobble', 'brick'].includes(id))),
    // Spots are checked when they're drawn (see grid.js).
    layout: saved.layout && typeof saved.layout === 'object' ? { ...saved.layout } : {},
    residents,
  });
}

// Placeholder art for a shop: null while it's still an empty plot, then the
// level 1, 3 or 5 picture.
// 'teahouse2' is a 'teahouse'.
export const shopType = (id) => id.replace(/\d+$/, '');
const shopConfig = (id) => VILLAGE.shops.find(s => s.id === id);
export const isWorkshop = (id) => !!shopConfig(id)?.workshop;
export const shopsOwned = (village, type) => VILLAGE.shops.filter(s => shopType(s.id) === type && village?.shops?.[s.id]?.level > 0).length;
export function shopPerks(village) {
  const tea = shopsOwned(village, 'teahouse');
  const docks = shopsOwned(village, 'dock');
  return {
    water: 1 - tea * PERKS.teaSlow - lifeguardSlow(village) - (castleStage(village) >= 3 ? VILLAGE.castle.waterSlow : 0),
    bucketRows: docks * PERKS.dockRows,
    startBuckets: docks >= PERKS.docksForBucket ? 1 : 0,
  };
}

export function shopArtName(shopId, level) {
  if (level < 1) return null;
  if (isWorkshop(shopId)) return shopId; // one picture for every level
  return `${shopType(shopId)}_${level >= 5 ? 5 : level >= 3 ? 3 : 1}`;
}


// `workers` is how many work there.
export function shopIncome(shopId, level, workers = 0) {
  if (level < 1) return 0;
  const base = shopConfig(shopId).levels[level - 1].coinsPerMinute;
  const n = Number(workers);
  return n > 0 ? base * (1 + VILLAGE.floodlingBonus + VILLAGE.extraWorkerBonus * (n - 1)) : base;
}

export function jobSlots(level) {
  return VILLAGE.jobs.find(j => level >= j.fromLevel)?.slots ?? 0;
}

// The shop a Floodling or resident works at, or null.
export function jobOf(village, id) {
  return (VILLAGE.floodlings.includes(id) ? village.floodlings[id] : village.residents.jobs[id]) ?? null;
}

// Everyone who can take a job: the Floodlings, and residents with a house.
export function workerIds(village) {
  return [...VILLAGE.floodlings, ...village.residents.housed];
}

export function workersAt(village, shopId) {
  return workerIds(village).filter(id => jobOf(village, id) === shopId);
}

// What one shop earns a minute, cheerful workers included.
export const shopRate = (village, shopId) =>
  shopIncome(shopId, village.shops[shopId]?.level ?? 0, workersAt(village, shopId).length) * (1 + cheerBonus(village, shopId))
    * (castleStage(village) >= 2 ? 1 + VILLAGE.castle.shopIncome : 1);

export const fountainRate = (village) => VILLAGE.fountain.perMinute[cityLevel(village) - 1];

export const extraFountains = (village) => Math.min(VILLAGE.fountain.extra.costs.length, Math.floor(count(village?.fountains)));

// Every fountain's coins together.
export const fountainsRate = (village) => fountainRate(village) * (1 + extraFountains(village));

// The fountains' coins and every shop's.
export function incomePerMinute(village) {
  return VILLAGE.shops.reduce((sum, s) => sum + shopRate(village, s.id), fountainsRate(village));
}

export const extraVaults = (village) => Math.min(VILLAGE.vault.extra.costs.length, Math.floor(count(village.vaults)));

export const coinCapacity = (village) => VILLAGE.vault.capacity[cityLevel(village) - 1] * (1 + VILLAGE.vault.extra.share * extraVaults(village));

// How much more the fountain and shops can add. Coins waiting to be collected
// count, and coins above the limit (rewards, an older save) are never taken away.
export const coinRoom = (village) => Math.max(0, coinCapacity(village) - village.coins - (village.pending ?? 0));

export const vaultFull = (village) => coinRoom(village) < 1;

export function nextFountain(village) {
  const have = extraFountains(village);
  const cost = VILLAGE.fountain.extra.costs[have];
  if (cost === undefined) return null;
  const locked = have >= cityLevel(village);
  return { cost, city: have + 1, locked, affordable: !locked && village.leaves >= cost };
}

export function buyFountain(village, now) {
  const paid = accrue(village, now);
  const next = nextFountain(paid);
  if (!next?.affordable) return village;
  return { ...paid, leaves: paid.leaves - next.cost, fountains: extraFountains(paid) + 1 };
}

// Buys a coin or leaf map and puts it on. The same village if it can't be.
export function buyMap(village, id, now) {
  const map = MAPS.find(m => m.id === id);
  const currency = map?.coins ? 'coins' : map?.leaves ? 'leaves' : null;
  if (!currency || village.maps?.includes(id)) return village;
  const paid = accrue(village, now);
  if (paid[currency] < map[currency]) return village;
  return { ...paid, [currency]: paid[currency] - map[currency], maps: [...(paid.maps ?? []), id], map: id };
}

// The next extra vault, or null when there are no more. `locked`: City Hall
// has to grow first.
export function nextVault(village) {
  const have = extraVaults(village);
  const cost = VILLAGE.vault.extra.costs[have];
  if (cost === undefined) return null;
  const locked = have >= cityLevel(village);
  return { cost, city: have + 1, locked, affordable: !locked && village.leaves >= cost };
}

// Buys it, after paying what was earned under the old limit. The same village if
// it can't be bought.
export function buyVault(village, now) {
  const paid = accrue(village, now);
  const next = nextVault(paid);
  if (!next?.affordable) return village;
  return { ...paid, leaves: paid.leaves - next.cost, vaults: extraVaults(paid) + 1 };
}

// Pays the income earned since the last payment, at the current rate, for at
// most City Hall's offline hours. If the clock moved backwards nothing is paid and the
// count restarts from the new time. Call it before anything changes the rate.
export function accrue(village, now) {
  const since = village.paidUntil ?? now;
  const ms = Math.max(0, Math.min(now - since, offlineHours(village) * 3600000));
  // A boost can never have longer left than a fresh one, whatever the clock says.
  const boostUntil = village.boostUntil && Math.min(village.boostUntil, now + boostMs());
  const boosted = boostUntil ? Math.max(0, Math.min(since + ms, boostUntil) - since) : 0;
  const paidMinutes = (ms + boosted * (VILLAGE.incomeBoost.multiplier - 1)) / 60000;
  // The workshops' timers are brought up to date the same way.
  return tendWorkshops({ ...village, coins: village.coins + Math.min(incomePerMinute(village) * paidMinutes, coinRoom(village)), paidUntil: now, boostUntil }, now);
}

export const castleStage = (village) => Math.min(VILLAGE.castle.repairs.length, Math.max(0, Math.floor(count(village?.castle))));

// How long the village keeps earning with nobody there.
export const offlineHours = (village) => limits(village).offlineHours + (castleStage(village) >= 1 ? VILLAGE.castle.offlineHours : 0);

// The castle's next repair, or null once it's whole.
export function nextCastle(village) {
  const repair = VILLAGE.castle.repairs[castleStage(village)];
  if (!repair) return null;
  return { stage: castleStage(village) + 1, ...repair, affordable: village.coins >= repair.coins && (village.planks ?? 0) >= repair.planks };
}

// Pays for the next repair. The same village if it can't be.
export function repairCastle(village, now) {
  const paid = accrue(village, now);
  const next = nextCastle(paid);
  if (!next?.affordable) return village;
  return { ...paid, coins: paid.coins - next.coins, planks: paid.planks - next.planks, castle: next.stage };
}

const boostMs = () => VILLAGE.incomeBoost.minutes * 60000;

export function boostLeftMs(village, now) {
  return Math.max(0, Math.min(boostMs(), (village.boostUntil ?? 0) - now));
}

// Starts the boost. One that's already running isn't extended.
export function startBoost(village, now) {
  if (boostLeftMs(village, now) > 0) return village;
  return { ...accrue(village, now), boostUntil: now + boostMs() };
}

// What the player can buy next for a shop: unlocking it (paid in leaves), the
// next upgrade (paid in coins), or null when it's at the top level.
export function nextPurchase(village, shopId) {
  const shop = shopConfig(shopId);
  const level = village.shops[shopId]?.level ?? 0;
  if (level >= shop.levels.length) return null;
  const next = level + 1;
  const unlock = level === 0;
  const currency = unlock ? 'leaves' : 'coins';
  const cost = unlock ? shop.unlockLeaves : shop.levels[next - 1].upgradeCost;
  const needs = shop.levels[next - 1].account ?? 1;
  // A copy waits for the one before it.
  const first = unlock && shop.after && !(village.shops[shop.after]?.level > 0) ? shop.after : null;
  const locked = accountLevel(village) < needs || !!first;
  return {
    first,
    level: next,
    needs,
    locked,
    unlock,
    currency,
    cost,
    reward: shop.workshop ? null : VILLAGE.upgradeRewards[next] ?? null,
    affordable: !locked && village[currency] >= cost,
  };
}

// Buys it if the player can pay. `reward` is the boosters to add to the
// inventory, if this level gives any.
export function buyNext(village, shopId, now) {
  const paid = accrue(village, now);
  const next = nextPurchase(paid, shopId);
  if (!next?.affordable) return { village: paid, bought: false, reward: null };
  return {
    village: {
      ...paid,
      [next.currency]: paid[next.currency] - next.cost,
      shops: { ...paid.shops, [shopId]: { ...paid.shops[shopId], level: next.level } },
    },
    bought: true,
    reward: next.reward,
  };
}

// Leaves still owed for one level attempt. A win pays a leaf per tile cleared
// and perPower for each power set off, a loss pays lossShare of that. `alreadyPaid` covers a player who lost, was paid,
// then continued with an ad or booster: they only get the difference.
export function leavesDue(tilesCleared, won, alreadyPaid = 0, powers = 0) {
  const { perTileCleared, perPower, lossShare } = VILLAGE.leaves;
  const full = count(tilesCleared) * perTileCleared + count(powers) * perPower;
  const total = Math.floor(full * (won ? 1 : lossShare) + 1e-9);
  return Math.max(0, total - count(alreadyPaid));
}

const withJob = (village, id, shopId) => (VILLAGE.floodlings.includes(id)
  ? { ...village, floodlings: { ...village.floodlings, [id]: shopId } }
  : { ...village, residents: { ...village.residents, jobs: { ...village.residents.jobs, [id]: shopId } } });

// Gives a worker a job, moving them from wherever they were; a null shop sends
// them home. A shop with one job swaps its worker; a full bigger one refuses.
// 0 without a house; a bought house is level 1.
export const houseLevel = (village, id) => (village?.residents.housed.includes(id)
  ? Math.max(1, Math.floor(count(village.residents.levels?.[id]))) : 0);

export function nextHouse(village, id) {
  const level = houseLevel(village, id);
  const planks = VILLAGE.houseUpgrades.planks[level - 1];
  if (!level || !planks) return null;
  const coins = Math.round(residentConfig(id).house * VILLAGE.houseUpgrades.coinShare[level - 1]);
  return { level: level + 1, planks, coins, affordable: count(village.planks) >= planks && village.coins >= coins };
}

export function upgradeHouse(village, id, now) {
  const paid = accrue(village, now);
  const next = nextHouse(paid, id);
  if (!next?.affordable) return village;
  return {
    ...paid,
    coins: paid.coins - next.coins,
    planks: paid.planks - next.planks,
    residents: { ...paid.residents, levels: { ...paid.residents.levels, [id]: next.level } },
  };
}

// `replacing` is the worker to send home so `id` can take their place.
export function setJob(village, id, shopId, now, replacing = null) {
  if (!workerIds(village).includes(id) || jobOf(village, id) === shopId) return village;
  const slots = shopId == null ? 0 : jobSlots(village.shops[shopId]?.level ?? 0);
  if (shopId != null && !slots) return village;
  const there = shopId == null ? [] : workersAt(village, shopId);
  const out = there.includes(replacing) ? replacing : null;
  if (shopId != null && !out && there.length >= slots && slots > 1) return village;
  let next = accrue(village, now);
  if (out) next = withJob(next, out, null);
  else if (shopId != null && there.length >= slots) next = withJob(next, there[0], null);
  // A villager can't work and study: taking a job ends their lessons.
  if (shopId != null && !VILLAGE.floodlings.includes(id) && typeIn(next, id) === next.school?.student) next = setStudent(next, null, now);
  return tendWorkshops(withJob(next, id, shopId), now);
}

// Puts the villager `type` in home `slot`, swapping with wherever they were.
export function swapVillager(village, slot, type, rescued, now) {
  if (!residentConfig(slot) || !Number.isInteger(type) || type < 0 || type >= rescued || typeIn(village, slot) === type) return village;
  let next = accrue(village, now);
  next = { ...next, residents: { ...next.residents, who: moved(next, slot, type) } };
  // A villager can't work and study.
  const busy = VILLAGE.residents.some(r => jobOf(next, r.id) && typeIn(next, r.id) === next.school?.student);
  if (busy) next = setStudent(next, null, now);
  return tendWorkshops(next, now);
}

// Every unlocked animal moves in by itself: the first ones, as many as City
// Hall has houses for, can have a house built (`rescued` counts the unlocked
// animals). Nobody already here ever leaves.
export function welcomeHome(village, rescued) {
  const arrived = Math.min(rescued ?? 0, limits(village).residents);
  return arrived > village.residents.arrived ? { ...village, residents: { ...village.residents, arrived } } : village;
}

// Called when the app is opened or returns to the front. Income from a longer
// absence is set aside for the "Welcome back" screen; a short one goes straight
// into the coins. The cap and the clock rule are accrue()'s.
export function comeBack(village, now) {
  const paid = accrue(village, now);
  const away = now - (village.paidUntil ?? now);
  if (away < VILLAGE.welcomeBackAfterMinutes * 60000) return paid;
  return { ...paid, coins: village.coins, pending: village.pending + (paid.coins - village.coins) };
}

// Leaves bought with real money. Each order is added once, however many times
// it's reported; the last few are remembered in the save.
export function creditLeaves(village, order, n) {
  const orders = village.leafOrders ?? [];
  if (orders.includes(order) || !(n > 0)) return village;
  return { ...village, leaves: village.leaves + n, leafOrders: [...orders, order].slice(-30) };
}

// `multiplier` is 2 when the player has earned the double-earnings ad reward.
export function collectPending(village, multiplier = 1) {
  if (!(village.pending > 0)) return village;
  return { ...village, coins: village.coins + village.pending * multiplier, pending: 0 };
}

// Adds what a change earned to the lifetime totals. Spending doesn't take away,
// and leaves bought with real money don't count.
export function tally(before, after) {
  const bought = after.leafOrders !== before.leafOrders;
  const coins = Math.max(0, after.coins - before.coins);
  const leaves = bought ? 0 : Math.max(0, after.leaves - before.leaves);
  if (!coins && !leaves) return after;
  const { totals } = after;
  return { ...after, totals: { ...totals, coins: totals.coins + coins, leaves: totals.leaves + leaves } };
}

export function countGame(village) {
  return { ...village, totals: { ...village.totals, games: village.totals.games + 1 } };
}

// The special friends, in shop order, with how far each goal has got.
export function specialFriends(village) {
  const maxed = Object.keys(village.villagers ?? {}).filter(type => statOf(village.villagers, type).max).length;
  const counted = { ...village.totals, maxed };
  return VILLAGE.specials.map(friend => {
    const owned = village.specials.includes(friend.id);
    const { kind, target } = friend.goal;
    const have = owned ? target : Math.min(target, Math.floor(counted[kind]));
    return { ...friend, kind, target, have, owned, met: !owned && have >= target };
  });
}

export function unlockSpecial(village, id) {
  const friend = specialFriends(village).find(f => f.id === id);
  if (!friend?.met) return village;
  return { ...village, specials: [...village.specials, id] };
}
// The reward for `fills` full meters in a game.
// Leaves Endless Flood has paid on `day` (see dayNumber).
export function endlessPaid(village, day) {
  return village?.endlessPay?.day === day ? count(village.endlessPay.leaves) : 0;
}

export function endlessRate(seconds) {
  return VILLAGE.endless.leaves.filter(([from]) => seconds >= from).pop()[1];
}

// `endless` is { seconds, day } for an Endless Flood fill, else null.
export function payPlay(village, fills = 1, endless = null) {
  const n = count(fills);
  if (!n) return village;
  const { xp, coins } = VILLAGE.play;
  let { leaves } = VILLAGE.play;
  let endlessPay = village.endlessPay;
  if (endless) {
    const paid = endlessPaid(village, endless.day);
    const due = Math.min(n * endlessRate(endless.seconds), Math.max(0, VILLAGE.endless.dailyCap - paid));
    endlessPay = { day: endless.day, leaves: paid + due };
    leaves = due / n;
  }
  return {
    ...village,
    ...(endlessPay && { endlessPay }),
    coins: village.coins + n * coins,
    leaves: village.leaves + n * leaves,
    account: { ...village.account, xp: village.account.xp + n * xp },
  };
}

// Pays for one item from the item shop. The same village if it can't be paid.
export function buyItem(village, id) {
  const item = VILLAGE.items.find(i => i.id === id);
  if (!item || village[item.currency] < item.cost) return village;
  return { ...village, [item.currency]: village[item.currency] - item.cost };
}

export function roadLevel(village) {
  return Math.min(VILLAGE.roads.length, Math.max(1, Math.floor(count(village?.roadLevel))));
}

// The next road upgrade, or null when the roads are the best there is.
export function nextRoad(village) {
  const level = roadLevel(village) + 1;
  const road = VILLAGE.roads[level - 1];
  if (!road) return null;
  const locked = accountLevel(village) < road.account;
  return { level, cost: road.cost, account: road.account, locked, affordable: !locked && village.coins >= road.cost };
}

export function buyRoad(village, now) {
  const paid = accrue(village, now);
  const next = nextRoad(paid);
  if (!next?.affordable) return paid;
  return { ...paid, coins: paid.coins - next.cost, roadLevel: next.level };
}
