// Состояние игры, экономика, морские порты, постройка кораблей и маршруты

const SEA_EVENT_TTL = 60;
const SEA_EVENT_HIT_RADIUS = 38;
const MAX_OFFLINE_SEC = 6 * 3600;
const OFFLINE_EFFICIENCY = 0.65;

const RELIC_DEFS = [
  { id: "sun_lens", name: "Солнечная линза", icon: "🔆", bonus: "Подсвечивает поселения", island: "Солнечная гавань" },
  { id: "depth_prism", name: "Призма глубин", icon: "🔮", bonus: "+25% к добыче жемчуга и рыбы", island: "Коралловый атолл" },
  { id: "wind_compass", name: "Компас ветров", icon: "🧭", bonus: "+25% к скорости кораблей в разведке", island: "Гранитный утёс" },
  { id: "tide_heart", name: "Сердце прилива", icon: "💠", bonus: "+18% к автономной добыче колоний", island: "Селёдочный мыс" }
];

function normalizeShipRecord(rawShip, defShip) {
  const base = defShip || {
    id: "ship_1",
    name: "«Заря»",
    shipRole: "research",
    type: "research",
    sailColor: "cream",
    emblem: "compass",
    x: 430,
    y: 418,
    homeX: 430,
    homeY: 418,
    homeIslandId: "sun_haven",
    fromX: 430,
    fromY: 418,
    toX: null,
    toY: null,
    from: "sun_haven",
    to: null,
    progress: 0,
    duration: 6,
    missionType: null,
    returning: false,
    reconTarget: null,
    eventId: null,
    pendingEventReward: null,
    trail: []
  };

  const role = rawShip.shipRole || (rawShip.type === "trade" ? "trade" : "research");
  const homeIsl = ISLAND_DEFS.find(i => i.id === (rawShip.homeIslandId || rawShip.from || "sun_haven")) || ISLAND_DEFS[0];
  const hx = typeof rawShip.homeX === "number" ? rawShip.homeX : homeIsl.x;
  const hy = typeof rawShip.homeY === "number" ? rawShip.homeY : homeIsl.y + homeIsl.ry + 10;

  return {
    ...base,
    ...rawShip,
    shipRole: role,
    type: role,
    homeIslandId: homeIsl.id,
    homeX: hx,
    homeY: hy,
    x: typeof rawShip.x === "number" ? rawShip.x : hx,
    y: typeof rawShip.y === "number" ? rawShip.y : hy,
    fromX: typeof rawShip.fromX === "number" ? rawShip.fromX : (typeof rawShip.x === "number" ? rawShip.x : hx),
    fromY: typeof rawShip.fromY === "number" ? rawShip.fromY : (typeof rawShip.y === "number" ? rawShip.y : hy),
    toX: typeof rawShip.toX === "number" ? rawShip.toX : null,
    toY: typeof rawShip.toY === "number" ? rawShip.toY : null,
    missionType: rawShip.missionType || (rawShip.isRecon ? "recon" : null),
    returning: Boolean(rawShip.returning),
    reconTarget: rawShip.reconTarget || (rawShip.isRecon ? rawShip.to : null),
    eventId: rawShip.eventId || null,
    pendingEventReward: rawShip.pendingEventReward || null,
    trail: []
  };
}

function createDefaultState() {
  const base = typeof createInitialState === "function" ? createInitialState() : null;
  const islands = {};

  ISLAND_DEFS.forEach(isl => {
    const prev = base && base.islands ? base.islands[isl.id] : null;
    islands[isl.id] = {
      unlocked: Boolean(isl.initialUnlocked),
      hasPort: Boolean(isl.initialPort),
      colonized: Boolean(isl.initialUnlocked && (isl.initialPop || 0) > 0),
      population: isl.initialPop || 0,
      extractionLv: 1,
      processorLv: 0,
      growthProgress: 0,
      buildAnim: 0,
      ruinDiscovered: false,
      ruinExcavated: false,
      ...(prev || {})
    };
  });

  const initialShips = base && Array.isArray(base.ships) && base.ships.length
    ? base.ships.map(s => normalizeShipRecord(s))
    : [normalizeShipRecord({})];

  return {
    freePeople: 20,
    lastSavedAt: Date.now(),
    beaconStage: 0,
    beaconCompleted: false,
    speed: 1,
    sound: false,
    timeOfDay: 0.25,
    day: 1,
    weather: "clear",
    weatherTimer: 45,
    resources: {
      wood: 55,
      stone: 35,
      pearl: 12,
      fish: 36,
      gold: 25,
      gems: 2
    },
    camera: { scale: 1, tx: 0, ty: 0 },
    selectedIsland: "sun_haven",
    activeTab: "island",
    panelOpen: true,
    islands,
    ships: initialShips,
    selectedShipId: initialShips[0].id,
    relics: [],
    chests: [],
    seaEvents: [],
    ripples: [],
    particles: [],
    atlas: {
      islands: ["sun_haven"],
      weathers: ["clear"],
      fauna: ["dolphin"],
      discoveries: 0
    },
    lastLog: "Исследовательский корабль «Заря» готов открывать острова и идти к морским событиям."
  };
}

let offlineReport = null;
let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();

    const mergedIslands = {};
    ISLAND_DEFS.forEach(isl => {
      const savedIsl = (parsed.islands && parsed.islands[isl.id]) || {};
      const unlocked = typeof savedIsl.unlocked === "boolean" ? savedIsl.unlocked : def.islands[isl.id].unlocked;
      const hasPort = typeof savedIsl.hasPort === "boolean"
        ? savedIsl.hasPort
        : Boolean(isl.initialPort || (unlocked && (savedIsl.population || 0) > 0));
      mergedIslands[isl.id] = {
        ...def.islands[isl.id],
        ...savedIsl,
        unlocked,
        hasPort,
        buildAnim: 0
      };
    });

    const shipsList = Array.isArray(parsed.ships) && parsed.ships.length
      ? parsed.ships.map(s => normalizeShipRecord(s, def.ships[0]))
      : def.ships;

    const merged = {
      ...def,
      ...parsed,
      freePeople: typeof parsed.freePeople === "number" ? parsed.freePeople : def.freePeople,
      resources: { ...def.resources, ...(parsed.resources || {}) },
      camera: {
        ...def.camera,
        ...(parsed.camera || {}),
        scale: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (parsed.camera && parsed.camera.scale) || 1))
      },
      atlas: { ...def.atlas, ...(parsed.atlas || {}) },
      islands: mergedIslands,
      ships: shipsList,
      selectedShipId: parsed.selectedShipId || shipsList[0].id,
      chests: Array.isArray(parsed.chests) ? parsed.chests : [],
      seaEvents: Array.isArray(parsed.seaEvents)
        ? parsed.seaEvents.map(ev => ({
            ...ev,
            age: ev.age || 0,
            ttl: ev.ttl || SEA_EVENT_TTL,
            claimedByShipId: ev.claimedByShipId || null
          }))
        : [],
      ripples: [],
      particles: []
    };

    if (typeof merged.lastSavedAt === "number" && merged.lastSavedAt > 0) {
      const elapsedSec = Math.max(0, (Date.now() - merged.lastSavedAt) / 1000);
      const clampedSec = Math.min(elapsedSec, MAX_OFFLINE_SEC);
      if (clampedSec >= 10) {
        const rates = calcRatesForState(merged);
        const gained = {};
        Object.entries(rates).forEach(([k, r]) => {
          if (r > 0) {
            const amount = Math.floor(r * clampedSec * OFFLINE_EFFICIENCY);
            if (amount > 0) {
              gained[k] = amount;
              merged.resources[k] = (merged.resources[k] || 0) + amount;
            }
          }
        });
        offlineReport = { seconds: Math.round(clampedSec), gained };
      }
    }

    merged.lastSavedAt = Date.now();
    return merged;
  } catch (_) {
    return createDefaultState();
  }
}

function saveState() {
  try {
    state.lastSavedAt = Date.now();
    const slim = {
      ...state,
      ripples: [],
      particles: [],
      ships: state.ships.map(s => ({ ...s, trail: [] }))
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(slim));
  } catch (_) {}
}

function getPortBuildCost() {
  return applyDiscount(PORT_BUILD_COST, getSawmillDiscountMultiplier());
}

function islandHasPort(islId) {
  const st = state.islands[islId];
  return Boolean(st && st.unlocked && st.hasPort);
}

function getPortIslands() {
  return ISLAND_DEFS.filter(isl => islandHasPort(isl.id));
}

function isShipBusy(ship) {
  return Boolean(ship && (ship.missionType || ship.to || ship.returning || (ship.toX !== null && ship.toY !== null)));
}

function getFreeShips(preferredRole = null) {
  const free = (state.ships || []).filter(s => !isShipBusy(s));
  if (!preferredRole) return free;
  return [...free].sort((a, b) => {
    const aMatch = (a.shipRole || a.type) === preferredRole ? 0 : 1;
    const bMatch = (b.shipRole || b.type) === preferredRole ? 0 : 1;
    return aMatch - bMatch;
  });
}

function pickAvailableShipForMission(preferredRole = null) {
  const selected = (state.ships || []).find(s => s.id === state.selectedShipId);
  if (selected && !isShipBusy(selected)) {
    return selected;
  }
  const ordered = getFreeShips(preferredRole);
  return ordered[0] || null;
}

function getResearchShip() {
  return pickAvailableShipForMission("research")
    || (state.ships || []).find(s => (s.shipRole || s.type) === "research")
    || (state.ships || [])[0]
    || null;
}

function findSeaEventAtWorldPos(wx, wy, extraRadius = 0) {
  const events = state.seaEvents || [];
  let best = null;
  let bestDist = Infinity;
  events.forEach(ev => {
    const dx = wx - ev.x;
    const dy = (wy - ev.y) * 1.18;
    const dist = Math.hypot(dx, dy);
    const hitR = (ev.hitRadius || SEA_EVENT_HIT_RADIUS) + extraRadius;
    if (dist <= hitR && dist < bestDist) {
      best = ev;
      bestDist = dist;
    }
  });
  return best;
}

function startShipLeg(ship, targetX, targetY, {
  toIslandId = null,
  missionType = null,
  returning = false,
  reconTarget = null,
  eventId = null
} = {}) {
  if (!ship) return;
  ship.fromX = ship.x;
  ship.fromY = ship.y;
  ship.toX = targetX;
  ship.toY = targetY;
  ship.to = toIslandId;
  ship.progress = 0;
  ship.missionType = missionType;
  ship.returning = returning;
  ship.reconTarget = reconTarget;
  ship.eventId = eventId;
  ship.trail = [];
}

function sendResearchShipToIsland(islId) {
  const isl = ISLAND_DEFS.find(i => i.id === islId);
  const st = state.islands[islId];
  if (!isl || !st || st.unlocked) return false;

  const ship = pickAvailableShipForMission("research");
  if (!ship) {
    if (typeof toast === "function") toast("🧭 Все корабли сейчас в рейсе — дождитесь возвращения любого судна.", "#e69d24");
    return false;
  }
  if (!spend(isl.unlockCost)) return false;

  state.selectedShipId = ship.id;
  const targetX = isl.x;
  const targetY = isl.y + isl.ry + 8;
  startShipLeg(ship, targetX, targetY, {
    toIslandId: isl.id,
    missionType: "recon",
    returning: false,
    reconTarget: isl.id
  });
  if (typeof toast === "function") toast(`🧭 ${ship.name} вышел открывать «${isl.name}» и вернётся на базу.`);
  saveState();
  if (typeof renderAll === "function") renderAll();
  return true;
}

function sendResearchShipToEvent(ev) {
  if (!ev) return false;
  if (ev.claimedByShipId) {
    const claimer = (state.ships || []).find(s => s.id === ev.claimedByShipId);
    if (claimer && isShipBusy(claimer)) {
      if (typeof toast === "function") toast(`🧭 К событию уже идёт ${claimer.name}.`, "#e69d24");
      return false;
    }
    ev.claimedByShipId = null;
  }

  const ship = pickAvailableShipForMission("research");
  if (!ship) {
    if (typeof toast === "function") toast("🧭 Все корабли сейчас заняты рейсом — дождитесь возвращения любого судна.", "#e69d24");
    return false;
  }

  state.selectedShipId = ship.id;
  ev.claimedByShipId = ship.id;
  startShipLeg(ship, ev.x, ev.y, {
    missionType: "event",
    returning: false,
    eventId: ev.id
  });
  if (typeof toast === "function") toast(`🧭 ${ship.name} направляется к событию «${ev.label}»...`);
  saveState();
  if (typeof renderAll === "function") renderAll();
  return true;
}

function buildSeaPort(islId) {
  const isl = ISLAND_DEFS.find(i => i.id === islId);
  const st = state.islands[islId];
  if (!isl || !st || !st.unlocked) return false;
  if (st.hasPort) {
    if (typeof toast === "function") toast(`⚓ На острове «${isl.name}» морской порт уже построен.`, "#1f8a7c");
    return false;
  }

  const cost = getPortBuildCost();
  if (!spend(cost)) {
    if (typeof toast === "function") toast(`Не хватает ресурсов для постройки порта: ${formatResList(cost)}`, "#c43c2d");
    return false;
  }

  st.hasPort = true;
  st.buildAnim = 1;
  if (typeof spawnBuildParticles === "function") {
    spawnBuildParticles(isl.x, isl.y + isl.ry * 0.72, "#48cae4", 18);
  }
  if (typeof toast === "function") {
    toast(`⚓ На острове «${isl.name}» построен морской порт! Теперь здесь можно строить корабли.`, "#1f8a7c");
  }
  saveState();
  if (typeof renderAll === "function") renderAll();
  return true;
}

function buildAdditionalShip(role, islId = null) {
  const tpl = SHIP_TYPES[role];
  if (!tpl) return false;

  const targetIslId = islId || state.selectedIsland;
  const homeIsl = ISLAND_DEFS.find(i => i.id === targetIslId);
  if (!homeIsl || !islandHasPort(homeIsl.id)) {
    if (typeof toast === "function") {
      toast("⚓ Строить корабли можно только на открытом острове, где построен морской порт!", "#c43c2d");
    }
    return false;
  }

  if (!spend(tpl.buildCost)) {
    if (typeof toast === "function") toast(`Не хватает ресурсов для постройки: ${formatResList(tpl.buildCost)}`, "#c43c2d");
    return false;
  }

  const idx = state.ships.length + 1;
  const roleCount = state.ships.filter(s => (s.shipRole || s.type) === role).length + 1;
  const defaultName = role === "research" ? `«Искатель ${roleCount}»` : `«Купец ${roleCount}»`;
  const offsetAngle = idx * 0.9;
  const startX = homeIsl.x + Math.cos(offsetAngle) * (homeIsl.rx + 26);
  const startY = homeIsl.y + Math.sin(offsetAngle) * (homeIsl.ry + 22);

  const newShip = normalizeShipRecord({
    id: `ship_${Date.now()}_${idx}`,
    name: defaultName,
    shipRole: role,
    type: role,
    sailColor: role === "trade" ? "lagoon" : "amber",
    emblem: role === "trade" ? "wave" : "compass",
    x: startX,
    y: startY,
    homeX: startX,
    homeY: startY,
    homeIslandId: homeIsl.id,
    fromX: startX,
    fromY: startY
  });

  state.ships.push(newShip);
  state.selectedShipId = newShip.id;
  if (typeof spawnBuildParticles === "function") spawnBuildParticles(startX, startY, "#48cae4", 16);
  if (typeof toast === "function") {
    toast(`⚓ В порту «${homeIsl.name}» построен ${tpl.label.toLowerCase()} корабль ${defaultName}!`, "#1f8a7c");
  }
  saveState();
  if (typeof renderAll === "function") renderAll();
  return true;
}

function hasRelic(id) {
  return Array.isArray(state.relics) && state.relics.includes(id);
}

function getSawmillDiscountMultiplier() {
  let discount = 0;
  ISLAND_DEFS.forEach(isl => {
    if (isl.specialty !== "wood") return;
    const st = state.islands[isl.id];
    if (st && st.colonized && (st.processorLv || 0) > 0) {
      discount += Math.min(0.35, st.processorLv * 0.08);
    }
  });
  return Math.max(0.65, 1 - discount);
}

function applyDiscount(cost, mult) {
  const out = {};
  Object.entries(cost || {}).forEach(([k, v]) => {
    if (v > 0) out[k] = Math.max(1, Math.round(v * mult));
  });
  return out;
}

function canAfford(cost) {
  if (!cost) return true;
  return Object.entries(cost).every(([k, v]) => Math.floor((state.resources[k] || 0) + 1e-6) >= v);
}

function spend(cost) {
  if (!cost) return true;
  if (!canAfford(cost)) return false;
  Object.entries(cost).forEach(([k, v]) => {
    state.resources[k] = Math.max(0, (state.resources[k] || 0) - v);
  });
  return true;
}

function gainRes(reward) {
  if (!reward) return;
  Object.entries(reward).forEach(([k, v]) => {
    state.resources[k] = (state.resources[k] || 0) + v;
  });
}

function isNightForState(stObj) {
  const tod = stObj.timeOfDay || 0;
  return tod > 0.72 || tod < 0.14;
}

function isNight() {
  return isNightForState(state);
}

function getTotalPopulation() {
  return Object.values(state.islands).reduce(
    (sum, st) => sum + (st && st.colonized ? (st.population || 0) : 0),
    0
  );
}

function getSmokehouseFoodFactor(stObj = state) {
  let bonus = 0;
  ISLAND_DEFS.forEach(isl => {
    if (isl.specialty !== "fish") return;
    const st = stObj.islands && stObj.islands[isl.id];
    if (st && st.colonized && (st.processorLv || 0) > 0) {
      bonus += Math.min(0.45, st.processorLv * 0.12);
    }
  });
  return Math.max(0.55, 1 - bonus);
}

function calcIslandProduction(isl, st, stObj = state) {
  if (!st || !st.unlocked || !st.colonized || (st.population || 0) <= 0) {
    return {
      specialtyNet: 0,
      fishCaught: 0,
      fishConsumed: 0,
      fishNet: 0,
      goldPerSec: 0
    };
  }

  const pop = st.population || 0;
  const wMult = stObj.weather === "rain" ? 1.15 : (stObj.weather === "fog" ? 0.9 : 1.0);
  const relicMult = (stObj.relics || []).includes("tide_heart") ? 1.18 : 1.0;
  const depthPrismMult = (stObj.relics || []).includes("depth_prism") ? 1.25 : 1.0;
  const extMult = 1 + ((st.extractionLv || 1) - 1) * 0.35;
  const foodFactor = getSmokehouseFoodFactor(stObj);
  const spec = SPECIALTY_PROCESSOR[isl.specialty];

  const perCapitaSpec = isl.specialty === "pearl" ? 0.08 : 0.13;
  const specBoost = (isl.specialty === "pearl" || isl.specialty === "fish") ? depthPrismMult : 1.0;
  const rawSpecialty = pop * perCapitaSpec * extMult * specBoost * wMult * relicMult;

  const procLv = st.processorLv || 0;
  const hasRawStock = (stObj.resources && (stObj.resources[isl.specialty] || 0) > 1);
  const procConsumption = procLv > 0 && hasRawStock
    ? Math.min(rawSpecialty * 0.35, spec.rawPerSec * procLv * 0.45)
    : 0;

  const specialtyNet = rawSpecialty - procConsumption;

  let fishCaught = 0;
  if (isl.specialty === "fish") {
    fishCaught = specialtyNet;
  } else {
    fishCaught = pop * 0.068 * (1 + ((st.extractionLv || 1) - 1) * 0.18) * depthPrismMult * wMult * relicMult;
  }

  const fishConsumed = pop * 0.052 * foodFactor;
  const fishNet = fishCaught - fishConsumed;

  const procTaxBonus = (isl.specialty === "stone" || isl.specialty === "pearl") ? procLv * 0.04 : 0;
  const goldPerSec = pop * (0.09 + procTaxBonus);

  return {
    specialtyNet,
    fishCaught,
    fishConsumed,
    fishNet,
    goldPerSec
  };
}

function getIslandFoodSupply(islId) {
  const isl = ISLAND_DEFS.find(i => i.id === islId);
  const st = state.islands[islId];
  if (!isl || !st || !st.unlocked || !st.colonized || (st.population || 0) <= 0) return 0;

  const totalPop = Math.max(1, getTotalPopulation());
  const fishStock = state.resources.fish || 0;
  const fishPerPerson = fishStock / totalPop;
  const rates = calcRates();
  const netFishRate = rates.fish || 0;
  const prod = calcIslandProduction(isl, st);

  const stockScore = Math.min(58, Math.round((fishPerPerson / 4.2) * 58));
  const localRatio = prod.fishConsumed > 0 ? prod.fishCaught / prod.fishConsumed : 1;
  const localScore = Math.min(26, Math.max(4, Math.round(localRatio * 18)));

  let balanceScore = 10;
  if (netFishRate >= 0.04) balanceScore = 16;
  else if (netFishRate < -0.15) balanceScore = 2;
  else if (netFishRate < 0) balanceScore = 7;

  const ruinBonus = st.ruinExcavated ? 4 : 0;
  return Math.max(0, Math.min(100, stockScore + localScore + balanceScore + ruinBonus));
}

function getFoodSupplyColor(pct) {
  if (pct >= 65) return "#4cd97b";
  if (pct >= 35) return "#ffd166";
  return "#ff6b6b";
}

function getFoodSupplyLabel(pct) {
  if (pct >= 65) return "Сытно";
  if (pct >= 35) return "На грани";
  return "Дефицит рыбы";
}

function getExtractionUpgradeCost(st) {
  const lv = st.extractionLv || 1;
  const raw = { wood: 10 + lv * 7, stone: 6 + lv * 6 };
  return applyDiscount(raw, getSawmillDiscountMultiplier());
}

function getProcessorUpgradeCost(isl, st) {
  const spec = SPECIALTY_PROCESSOR[isl.specialty];
  const nextLv = (st.processorLv || 0) + 1;
  const mult = 1 + (nextLv - 1) * 0.65;
  const raw = {};
  Object.entries(spec.baseCost).forEach(([res, amt]) => {
    raw[res] = Math.round(amt * mult);
  });
  return applyDiscount(raw, getSawmillDiscountMultiplier());
}

function sendColonistsToIsland(islId, count = 3) {
  const isl = ISLAND_DEFS.find(i => i.id === islId);
  const st = state.islands[islId];
  if (!isl || !st || !st.unlocked) return false;

  const actual = Math.min(count, state.freePeople || 0);
  if (actual <= 0) {
    if (typeof toast === "function") toast("Нет свободных людей в запасе!", "#c43c2d");
    return false;
  }

  state.freePeople -= actual;
  st.population = (st.population || 0) + actual;
  st.colonized = true;
  st.buildAnim = 1;
  if (typeof spawnBuildParticles === "function") spawnBuildParticles(isl.x, isl.y, "#74cc58", 16);
  if (typeof toast === "function") toast(`На «${isl.name}» прибыло поселенцев: +${actual} (всего ${st.population})`, "#26783a");
  saveState();
  if (typeof renderAll === "function") renderAll();
  return true;
}

function transferPopulation(fromId, toId, count = 2) {
  if (!fromId || !toId || fromId === toId) return false;
  const srcIsl = ISLAND_DEFS.find(i => i.id === fromId);
  const dstIsl = ISLAND_DEFS.find(i => i.id === toId);
  const srcSt = state.islands[fromId];
  const dstSt = state.islands[toId];
  if (!srcSt || !dstSt || !srcSt.colonized || !dstSt.colonized) return false;

  const movable = Math.min(count, Math.max(0, (srcSt.population || 0) - 1));
  if (movable <= 0) {
    if (typeof toast === "function") toast(`На «${srcIsl.name}» остаётся минимум 1 житель для охраны колонии`, "#c43c2d");
    return false;
  }

  srcSt.population -= movable;
  dstSt.population = (dstSt.population || 0) + movable;
  dstSt.colonized = true;
  dstSt.buildAnim = 1;
  if (typeof spawnBuildParticles === "function") spawnBuildParticles(dstIsl.x, dstIsl.y, "#48cae4", 14);
  if (typeof toast === "function") toast(`Переселено ${movable} жит. с «${srcIsl.name}» на «${dstIsl.name}»`, "#1f8a7c");
  saveState();
  if (typeof renderAll === "function") renderAll();
  return true;
}

function upgradeIslandExtraction(islId) {
  const isl = ISLAND_DEFS.find(i => i.id === islId);
  const st = state.islands[islId];
  if (!isl || !st || !st.colonized) return false;
  const cost = getExtractionUpgradeCost(st);
  if (!spend(cost)) return false;

  st.extractionLv = (st.extractionLv || 1) + 1;
  st.buildAnim = 1;
  if (typeof spawnBuildParticles === "function") spawnBuildParticles(isl.x, isl.y, "#ffd166", 14);
  if (typeof toast === "function") toast(`«${isl.name}»: добыча улучшена до ур. ${st.extractionLv}`, "#e69d24");
  saveState();
  if (typeof renderAll === "function") renderAll();
  return true;
}

function buildOrUpgradeProcessor(islId) {
  const isl = ISLAND_DEFS.find(i => i.id === islId);
  const st = state.islands[islId];
  if (!isl || !st || !st.colonized) return false;
  const spec = SPECIALTY_PROCESSOR[isl.specialty];
  const cost = getProcessorUpgradeCost(isl, st);
  if (!spend(cost)) return false;

  st.processorLv = (st.processorLv || 0) + 1;
  st.buildAnim = 1;
  if (typeof spawnBuildParticles === "function") spawnBuildParticles(isl.x, isl.y, "#48cae4", 18);
  if (typeof toast === "function") toast(`«${isl.name}»: «${spec.name}» ур. ${st.processorLv}`, "#1f8a7c");
  saveState();
  if (typeof renderAll === "function") renderAll();
  return true;
}

function excavateIslandRuin(islId) {
  const isl = ISLAND_DEFS.find(i => i.id === islId);
  const st = state.islands[islId];
  if (!isl || !st || !st.unlocked || st.ruinExcavated) return false;
  if (!spend({ gems: 1 })) return false;

  st.ruinExcavated = true;
  st.extractionLv = (st.extractionLv || 1) + 1;
  state.atlas.discoveries = (state.atlas.discoveries || 0) + 1;
  gainRes({ gems: 2 });
  if (typeof spawnBuildParticles === "function") spawnBuildParticles(isl.x, isl.y, "#64dfdf", 20);
  if (typeof toast === "function") toast(`Руины «${isl.name}» исследованы: +2 💎 и рост добычи!`, "#e69d24");
  saveState();
  if (typeof renderAll === "function") renderAll();
  return true;
}

function calcRatesForState(stObj) {
  const rates = { wood: 0, stone: 0, pearl: 0, fish: 0, gold: 0, gems: 0 };

  ISLAND_DEFS.forEach(isl => {
    const st = stObj.islands && stObj.islands[isl.id];
    if (!st || !st.unlocked || !st.colonized || (st.population || 0) <= 0) return;

    const prod = calcIslandProduction(isl, st, stObj);
    if (isl.specialty !== "fish") {
      rates[isl.specialty] += prod.specialtyNet;
    }
    rates.fish += prod.fishNet;
    rates.gold += prod.goldPerSec;
  });

  return rates;
}

function calcRates() {
  return calcRatesForState(state);
}

function growColoniesPopulation(dt) {
  ISLAND_DEFS.forEach(isl => {
    const st = state.islands[isl.id];
    if (!st || !st.unlocked || !st.colonized || (st.population || 0) <= 0) return;

    const foodSupply = getIslandFoodSupply(isl.id);
    if (foodSupply >= 65 && st.population < 25) {
      const ratePerSec = (foodSupply - 50) * 0.04;
      st.growthProgress = (st.growthProgress || 0) + ratePerSec * dt;
      if (st.growthProgress >= 100) {
        st.growthProgress -= 100;
        st.population += 1;
        st.buildAnim = 1;
        if (typeof spawnBuildParticles === "function") spawnBuildParticles(isl.x, isl.y, "#86e3b9", 12);
        if (typeof toast === "function") toast(`На «${isl.name}» родился новый житель! Всего: ${st.population}`, "#26783a");
      }
    } else {
      st.growthProgress = Math.max(0, (st.growthProgress || 0) - 2.5 * dt);
    }
  });
}

function formatDurationShort(sec) {
  if (sec < 60) return `${sec} сек.`;
  const mins = Math.floor(sec / 60);
  if (mins < 60) return `${mins} мин.`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs} ч. ${remMins} мин.` : `${hrs} ч.`;
}
