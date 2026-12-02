// Состояние игры, сохранения, экономика и вспомогательные функции

function createDefaultState() {
  return {
    res: { coins: 95, wood: 65, stone: 30, pearls: 4, gems: 1 },
    lastSavedAt: Date.now(),
    beaconStage: 0,
    beaconCompleted: false,
    speed: 1,
    sound: false,
    timeOfDay: 0.25,
    weather: "clear",
    weatherTimer: 45,
    camera: { scale: 1, tx: 0, ty: 0 },
    selectedIsland: "home",
    activeTab: "goal",
    panelOpen: true,
    islands: {
      home:    { unlocked: true,  buildings: { camp: 1, workshop: 0, lighthouse: 0, market: 0 }, ruinExcavated: false, buildAnim: 0 },
      reef:    { unlocked: false, buildings: { camp: 0, workshop: 0, lighthouse: 0, market: 0 }, ruinExcavated: false, buildAnim: 0 },
      basalt:  { unlocked: false, buildings: { camp: 0, workshop: 0, lighthouse: 0, market: 0 }, ruinExcavated: false, buildAnim: 0 },
      fort:    { unlocked: false, buildings: { camp: 0, workshop: 0, lighthouse: 0, market: 0 }, ruinExcavated: false, buildAnim: 0 },
      mist:    { unlocked: false, buildings: { camp: 0, workshop: 0, lighthouse: 0, market: 0 }, ruinExcavated: false, buildAnim: 0 },
      volcano: { unlocked: false, buildings: { camp: 0, workshop: 0, lighthouse: 0, market: 0 }, ruinExcavated: false, buildAnim: 0 }
    },
    ships: [
      {
        id: "ship_1", name: "Бриз", type: "schooner",
        sailColor: "ivory", emblem: "sun",
        from: "home", to: null, isRecon: false, progress: 0, x: 310, y: 450,
        trail: []
      }
    ],
    selectedShipId: "ship_1",
    relics: [],
    chests: [],
    seaEvents: [],
    particles: [],
    atlas: {
      islands: ["home"],
      weathers: ["clear"],
      fauna: ["dolphins", "reef_fish", "albatross"],
      eventsSeen: []
    },
    contracts: [
      { id: "c1", title: "Лес для верфи",        req: { wood: 85 },   reward: { coins: 120, pearls: 6 }, done: false },
      { id: "c2", title: "Камень для волнореза", req: { stone: 80 },  reward: { coins: 150, gems: 3 },   done: false },
      { id: "c3", title: "Жемчужное ожерелье",   req: { pearls: 28 }, reward: { coins: 260, gems: 6 },   done: false }
    ]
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
    const merged = Object.assign(def, parsed, {
      camera: Object.assign(def.camera, parsed.camera || {}, { scale: Math.max(MIN_ZOOM, (parsed.camera && parsed.camera.scale) || 1) }),
      res: Object.assign(def.res, parsed.res || {}),
      atlas: Object.assign(def.atlas, parsed.atlas || {})
    });
    merged.particles = [];
    merged.ships = (merged.ships || def.ships).map(s => Object.assign({ trail: [] }, s));
    Object.keys(def.islands).forEach(id => {
      if (parsed.islands && parsed.islands[id]) {
        merged.islands[id] = Object.assign(def.islands[id], parsed.islands[id], {
          buildings: Object.assign(def.islands[id].buildings, parsed.islands[id].buildings || {}),
          buildAnim: 0
        });
      }
    });

    if (typeof merged.lastSavedAt === "number" && merged.lastSavedAt > 0) {
      const elapsedSec = Math.max(0, (Date.now() - merged.lastSavedAt) / 1000);
      const clampedSec = Math.min(elapsedSec, MAX_OFFLINE_SEC);
      if (clampedSec >= 10) {
        const baseRates = calcRatesForState(merged);
        const gained = {};
        Object.entries(baseRates).forEach(([k, r]) => {
          const amount = Math.floor(r * clampedSec * OFFLINE_EFFICIENCY);
          if (amount > 0) {
            gained[k] = amount;
            merged.res[k] = (merged.res[k] || 0) + amount;
          }
        });
        offlineReport = { seconds: Math.round(clampedSec), gained };
      }
    }
    merged.lastSavedAt = Date.now();
    return merged;
  } catch {
    return createDefaultState();
  }
}

function saveState() {
  try {
    state.lastSavedAt = Date.now();
    const slim = Object.assign({}, state, {
      particles: [],
      ships: state.ships.map(s => Object.assign({}, s, { trail: [] }))
    });
    localStorage.setItem(SAVE_KEY, JSON.stringify(slim));
  } catch {}
}

function hasRelic(id) {
  return state.relics.includes(id);
}

function canAfford(cost) {
  return Object.entries(cost).every(([k, v]) => Math.floor((state.res[k] || 0) + 1e-6) >= v);
}

function spend(cost) {
  if (!canAfford(cost)) return false;
  Object.entries(cost).forEach(([k, v]) => {
    state.res[k] = Math.max(0, (state.res[k] || 0) - v);
  });
  return true;
}

function gainRes(reward) {
  Object.entries(reward).forEach(([k, v]) => {
    state.res[k] = (state.res[k] || 0) + v;
  });
}

function getBuildingCost(bDef, level) {
  const mult = Math.pow(1.46, level);
  const out = {};
  Object.entries(bDef.baseCost).forEach(([k, v]) => {
    out[k] = Math.round(v * mult);
  });
  return out;
}

function isNightForState(stObj) {
  return stObj.timeOfDay > 0.72 || stObj.timeOfDay < 0.14;
}

function isNight() {
  return isNightForState(state);
}

function getFleetSpeedBonus() {
  let totalLighthouses = 0;
  ISLAND_DEFS.forEach(isl => {
    const st = state.islands[isl.id];
    if (st && st.unlocked) totalLighthouses += (st.buildings.lighthouse || 0);
  });
  return (1 + totalLighthouses * 0.12) * (hasRelic("wind_compass") ? 1.25 : 1.0);
}

function calcRatesForState(stObj) {
  const rates = { coins: 0, wood: 0, stone: 0, pearls: 0, gems: 0 };
  const wObj = WEATHER_TYPES.find(w => w.id === stObj.weather) || WEATHER_TYPES[0];
  const relicProd = (stObj.relics || []).includes("tide_heart") ? 1.18 : 1.0;
  const night = isNightForState(stObj);
  const sunLens = (stObj.relics || []).includes("sun_lens");
  const depthPrism = (stObj.relics || []).includes("depth_prism");

  ISLAND_DEFS.forEach(isl => {
    const st = stObj.islands[isl.id];
    if (!st || !st.unlocked) return;
    const b = st.buildings;
    const workshopMult = 1 + (b.workshop || 0) * 0.24;
    const lighthouseActive = (b.lighthouse || 0) > 0 && (night || sunLens);
    const lighthouseMult = lighthouseActive ? 1 + b.lighthouse * 0.3 : 1.0;

    if (b.camp > 0) {
      let base = b.camp * isl.campYield * workshopMult * relicProd * wObj.prodMult;
      if (isl.specialty === "pearls" && depthPrism) base *= 1.25;
      rates[isl.specialty] += base;
      rates.coins += b.camp * 0.25 * workshopMult * wObj.prodMult;
    }
    if (b.market > 0) {
      rates.coins += b.market * 1.35 * workshopMult * lighthouseMult * wObj.prodMult;
    }
  });
  return rates;
}

function calcRates() {
  return calcRatesForState(state);
}

function formatDurationShort(sec) {
  if (sec < 60) return `${sec} сек.`;
  const mins = Math.floor(sec / 60);
  if (mins < 60) return `${mins} мин.`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs} ч. ${remMins} мин.` : `${hrs} ч.`;
}
