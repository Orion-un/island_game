// Логика состояния: колонизация, рост населения, налоги, переработка и экономика

const SEA_EVENT_TTL = 60;
const MAX_OFFLINE_SEC = 6 * 3600;
const OFFLINE_EFFICIENCY = 0.65;

const RELIC_DEFS = [
  { id: "sun_lens", name: "Солнечная линза", icon: "🔆", bonus: "Подсвечивает поселения", island: "Солнечная гавань" },
  { id: "depth_prism", name: "Призма глубин", icon: "🔮", bonus: "+25% к добыче жемчуга и рыбы", island: "Коралловый атолл" },
  { id: "wind_compass", name: "Компас ветров", icon: "🧭", bonus: "+25% к скорости кораблей в разведке", island: "Гранитный утёс" },
  { id: "tide_heart", name: "Сердце прилива", icon: "💠", bonus: "+18% к автономной добыче колоний", island: "Селёдочный мыс" }
];

function createDefaultState() {
  const base = typeof createInitialState === "function" ? createInitialState() : null;
  const islands = {};

  ISLAND_DEFS.forEach(isl => {
    const prev = base && base.islands ? base.islands[isl.id] : null;
    islands[isl.id] = {
      unlocked: Boolean(isl.initialUnlocked),
      colonized: Boolean(isl.initialUnlocked && (isl.initialPop || 0) > 0),
      population: isl.initialPop || 0,
      extractionLv: 1,
      livingLv: 1,
      processorLv: 0,
      growthProgress: 0,
      buildAnim: 0,
      ruinDiscovered: false,
      ruinExcavated: false,
      ...(prev || {})
    };
  });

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
    ships: [
      {
        id: "ship_1",
        name: "«Заря»",
        type: "schooner",
        sailColor: "cream",
        emblem: "compass",
        from: "sun_haven",
        to: null,
        isRecon: false,
        reconTarget: null,
        progress: 0,
        duration: 5,
        x: 430,
        y: 418,
        trail: []
      }
    ],
    selectedShipId: "ship_1",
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
    lastLog: "Добро пожаловать! У вас 20 свободных людей для колонизации островов."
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
      mergedIslands[isl.id] = {
        ...def.islands[isl.id],
        ...((parsed.islands && parsed.islands[isl.id]) || {}),
        buildAnim: 0
      };
    });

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
      ships: Array.isArray(parsed.ships) && parsed.ships.length
        ? parsed.ships.map(s => ({ ...s, trail: [] }))
        : def.ships,
      chests: Array.isArray(parsed.chests) ? parsed.chests : [],
      seaEvents: Array.isArray(parsed.seaEvents)
        ? parsed.seaEvents.map(ev => ({ ...ev, age: ev.age || 0, ttl: ev.ttl || SEA_EVENT_TTL }))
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

function getSmokehouseFoodFactor() {
  let bonus = 0;
  ISLAND_DEFS.forEach(isl => {
    if (isl.specialty !== "fish") return;
    const st = state.islands[isl.id];
    if (st && st.colonized && (st.processorLv || 0) > 0) {
      bonus += Math.min(0.45, st.processorLv * 0.12);
    }
  });
  return Math.max(0.55, 1 - bonus);
}

// Уровень жизни колонии (0..100):
// зависит от запасов рыбы на душу населения, уровня благоустройства и цехов переработки
function getIslandLivingScore(islId) {
  const st = state.islands[islId];
  if (!st || !st.colonized || (st.population || 0) <= 0) return 0;
  const totalPop = Math.max(1, getTotalPopulation());
  const fishPerPop = (state.resources.fish || 0) / totalPop;
  const foodScore = Math.min(42, Math.round(fishPerPop * 14));
  const comfortScore = Math.min(38, (st.livingLv || 1) * 10);
  const procScore = Math.min(20, (st.processorLv || 0) * 6);
  return Math.min(100, foodScore + comfortScore + procScore);
}

function getExtractionUpgradeCost(st) {
  const lv = st.extractionLv || 1;
  const raw = { wood: 10 + lv * 7, stone: 6 + lv * 6 };
  return applyDiscount(raw, getSawmillDiscountMultiplier());
}

function getLivingUpgradeCost(st) {
  const lv = st.livingLv || 1;
  const raw = { wood: 8 + lv * 6, fish: 6 + lv * 5, gold: 5 + lv * 5 };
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

function upgradeIslandLiving(islId) {
  const isl = ISLAND_DEFS.find(i => i.id === islId);
  const st = state.islands[islId];
  if (!isl || !st || !st.colonized) return false;
  const cost = getLivingUpgradeCost(st);
  if (!spend(cost)) return false;

  st.livingLv = (st.livingLv || 1) + 1;
  st.buildAnim = 1;
  if (typeof spawnBuildParticles === "function") spawnBuildParticles(isl.x, isl.y, "#86e3b9", 14);
  if (typeof toast === "function") toast(`«${isl.name}»: уровень жизни повышен до ур. ${st.livingLv}`, "#26783a");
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
  st.livingLv = (st.livingLv || 1) + 1;
  state.atlas.discoveries = (state.atlas.discoveries || 0) + 1;
  gainRes({ gems: 2 });
  if (typeof spawnBuildParticles === "function") spawnBuildParticles(isl.x, isl.y, "#64dfdf", 20);
  if (typeof toast === "function") toast(`Руины «${isl.name}» исследованы: +2 💎 и рост благоустройства!`, "#e69d24");
  saveState();
  if (typeof renderAll === "function") renderAll();
  return true;
}

// Логика экономики:
// 1. Колонии автономно добывают профильный ресурс (wood/stone/pearl/fish) в зависимости от жителей, уровня добычи и погоды.
// 2. Построенный цех переработки перерабатывает часть профильного сырья (уменьшая чистый прирост сырья) и усиливает отдачу:
//    - Коптильня (fish): снижает расход рыбы на еду жителями;
//    - Каменоломня/резка (stone) и Мастерская жемчуга (pearl): повышают налоги в золоте (gold);
//    - Лесопилка (wood): удешевляет постройки и улучшения.
// 3. Рыба расходуется на питание жителей. Золото идёт только с налогов. Самоцветы — за открытия, руины и морские события.
function calcRatesForState(stObj) {
  const rates = { wood: 0, stone: 0, pearl: 0, fish: 0, gold: 0, gems: 0 };
  const wMult = stObj.weather === "rain" ? 1.15 : (stObj.weather === "fog" ? 0.9 : 1.0);
  const relicMult = (stObj.relics || []).includes("tide_heart") ? 1.18 : 1.0;
  const foodFactor = getSmokehouseFoodFactor();

  ISLAND_DEFS.forEach(isl => {
    const st = stObj.islands && stObj.islands[isl.id];
    if (!st || !st.unlocked || !st.colonized || (st.population || 0) <= 0) return;

    const spec = SPECIALTY_PROCESSOR[isl.specialty];
    const popFactor = Math.sqrt(st.population) * 0.24;
    const extMult = 1 + ((st.extractionLv || 1) - 1) * 0.35;
    const specBoost = (isl.specialty === "pearl" || isl.specialty === "fish") && (stObj.relics || []).includes("depth_prism")
      ? 1.25
      : 1.0;

    // Добыча базового ресурса
    const rawExtracted = popFactor * extMult * specBoost * wMult * relicMult;
    rates[isl.specialty] += rawExtracted;

    // Переработка профильного сырья в цехе (если цех построен и есть ресурс на складе)
    const procLv = st.processorLv || 0;
    const hasRawStock = (stObj.resources && (stObj.resources[isl.specialty] || 0) > 1);
    const procConsumption = procLv > 0 && hasRawStock
      ? Math.min(rawExtracted * 0.35, spec.rawPerSec * procLv * 0.45)
      : 0;

    rates[isl.specialty] -= procConsumption;

    // Налоги в золоте с населения и уровня жизни + бонус цехов камня/жемчуга
    const procTaxBonus = (isl.specialty === "stone" || isl.specialty === "pearl") ? procLv * 0.04 : 0;
    rates.gold += st.population * (0.09 + (st.livingLv || 1) * 0.03 + procTaxBonus);

    // Питание жителей рыбой (смягчается коптильней на рыбных островах)
    rates.fish -= st.population * 0.05 * foodFactor;
  });

  return rates;
}

function calcRates() {
  return calcRatesForState(state);
}

// Рост населения колоний при уровне жизни >= 55% и наличии рыбы
function growColoniesPopulation(dt) {
  ISLAND_DEFS.forEach(isl => {
    const st = state.islands[isl.id];
    if (!st || !st.unlocked || !st.colonized || (st.population || 0) <= 0) return;

    const livingScore = getIslandLivingScore(isl.id);
    const hasFood = (state.resources.fish || 0) > 1;
    if (livingScore >= 55 && hasFood && st.population < 25) {
      const ratePerSec = (livingScore - 40) * 0.045;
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
