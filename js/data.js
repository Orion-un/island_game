// Константы мира, ресурсы, острова, переработка, морской порт, типы кораблей и морские события

const WORLD_W = 1400;
const WORLD_H = 820;
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.1;

const SAVE_KEY = "pocket_archipelago_v6_save";

const PORT_BUILD_COST = {
  wood: 22,
  stone: 14,
  gold: 10
};

const RES_META = {
  wood: { label: "Дерево", icon: "🪵", isCurrency: false },
  stone: { label: "Камень", icon: "🪨", isCurrency: false },
  pearl: { label: "Жемчуг", icon: "🦪", isCurrency: false },
  fish: { label: "Рыба", icon: "🐟", isCurrency: false },
  gold: { label: "Золото", icon: "🪙", isCurrency: true },
  gems: { label: "Самоцветы", icon: "💎", isCurrency: true }
};

const SHIP_TYPES = {
  research: {
    id: "research",
    label: "Исследовательский",
    icon: "🧭",
    desc: "Открывает новые острова и отправляется к морским событиям.",
    speedMult: 1.0,
    buildCost: { wood: 18, stone: 8, gold: 12 }
  },
  trade: {
    id: "trade",
    label: "Торговый",
    icon: "⛵",
    desc: "Судно для будущих торговых маршрутов и поставок между островами.",
    speedMult: 0.92,
    buildCost: { wood: 24, stone: 12, gold: 18 }
  }
};

const SAIL_COLORS = [
  { id: "cream", label: "Кремовый", color: "#fff5dc" },
  { id: "coral", label: "Коралловый", color: "#ff7b6b" },
  { id: "lagoon", label: "Лагунный", color: "#48cae4" },
  { id: "amber", label: "Янтарный", color: "#ffd166" }
];

const EMBLEMS = [
  { id: "compass", symbol: "🧭" },
  { id: "wave", symbol: "🌊" },
  { id: "star", symbol: "⭐" }
];

const SPECIALTY_PROCESSOR = {
  wood: {
    id: "sawmill",
    name: "Лесопилка",
    icon: "🪚",
    rawResource: "wood",
    rawPerSec: 0.12,
    outputLabel: "Брус и рейки (-20% к стройке и улучшениям)",
    baseCost: { wood: 18, stone: 10 }
  },
  stone: {
    id: "quarry_works",
    name: "Каменоломня и резка",
    icon: "⚒️",
    rawResource: "stone",
    rawPerSec: 0.12,
    outputLabel: "Тёсаный камень (бонус к налогам в золоте)",
    baseCost: { wood: 14, stone: 18 }
  },
  pearl: {
    id: "pearl_atelier",
    name: "Перламутровая мастерская",
    icon: "✨",
    rawResource: "pearl",
    rawPerSec: 0.08,
    outputLabel: "Шлифованный жемчуг (бонус к налогам в золоте)",
    baseCost: { wood: 16, stone: 12, fish: 8 }
  },
  fish: {
    id: "smokehouse_cannery",
    name: "Коптильня и засолка",
    icon: "🔥",
    rawResource: "fish",
    rawPerSec: 0.14,
    outputLabel: "Вяленая рыба (экономит расход рыбы жителями)",
    baseCost: { wood: 16, stone: 10 }
  }
};

const ISLAND_DEFS = [
  {
    id: "sun_haven",
    name: "Солнечная гавань",
    specialty: "wood",
    landmark: "cozy_farm",
    x: 430,
    y: 350,
    rx: 92,
    ry: 58,
    shapeSeed: 1.2,
    lobeAmp: 0.14,
    lobeFreq: 3,
    roof: "#d95338",
    roofDark: "#8f2816",
    sand: "#f3cf88",
    sandDark: "#cfa053",
    grass: "#67b83c",
    grassLight: "#92db58",
    grassDark: "#458524",
    shallowColor: "#33cad4",
    midShallowColor: "#1d9bb8",
    unlockCost: { wood: 0, stone: 0, fish: 0 },
    initialUnlocked: true,
    initialPort: true,
    initialPop: 6
  },
  {
    id: "coral_atoll",
    name: "Коралловый атолл",
    specialty: "pearl",
    landmark: "coral_arch",
    x: 730,
    y: 250,
    rx: 84,
    ry: 52,
    shapeSeed: 2.7,
    lobeAmp: 0.17,
    lobeFreq: 4,
    roof: "#ff7b6b",
    roofDark: "#b83b2e",
    sand: "#f7dfb0",
    sandDark: "#d4b277",
    grass: "#57c294",
    grassLight: "#86e3b9",
    grassDark: "#348765",
    shallowColor: "#42e0d4",
    midShallowColor: "#1fa6b8",
    unlockCost: { wood: 18, stone: 10, fish: 10 },
    initialUnlocked: false,
    initialPort: false,
    initialPop: 0
  },
  {
    id: "granite_crag",
    name: "Гранитный утёс",
    specialty: "stone",
    landmark: "monolith",
    x: 1040,
    y: 345,
    rx: 88,
    ry: 55,
    shapeSeed: 4.1,
    lobeAmp: 0.13,
    lobeFreq: 3,
    roof: "#6e859c",
    roofDark: "#3e5163",
    sand: "#d9c6a5",
    sandDark: "#a89372",
    grass: "#689e52",
    grassLight: "#91c478",
    grassDark: "#436b33",
    shallowColor: "#2bb5c7",
    midShallowColor: "#17829e",
    unlockCost: { wood: 24, stone: 14, fish: 12 },
    initialUnlocked: false,
    initialPort: false,
    initialPop: 0
  },
  {
    id: "herring_bay",
    name: "Селёдочный мыс",
    specialty: "fish",
    landmark: "fort_tower",
    x: 540,
    y: 585,
    rx: 94,
    ry: 58,
    shapeSeed: 5.3,
    lobeAmp: 0.15,
    lobeFreq: 4,
    roof: "#3b8ea5",
    roofDark: "#215a6b",
    sand: "#edd096",
    sandDark: "#c4a060",
    grass: "#5cb86b",
    grassLight: "#87db93",
    grassDark: "#377d43",
    shallowColor: "#38d4c2",
    midShallowColor: "#1a98ad",
    unlockCost: { wood: 20, stone: 14, fish: 8 },
    initialUnlocked: false,
    initialPort: false,
    initialPop: 0
  },
  {
    id: "spore_isle",
    name: "Споровая роща",
    specialty: "wood",
    landmark: "mushroom_grove",
    x: 1120,
    y: 590,
    rx: 86,
    ry: 54,
    shapeSeed: 6.4,
    lobeAmp: 0.16,
    lobeFreq: 3,
    roof: "#c94f7c",
    roofDark: "#802849",
    sand: "#e6cfa8",
    sandDark: "#b59b72",
    grass: "#4ba373",
    grassLight: "#76cf9e",
    grassDark: "#2d6b49",
    shallowColor: "#34c7c0",
    midShallowColor: "#198da3",
    unlockCost: { wood: 32, stone: 24, fish: 16 },
    initialUnlocked: false,
    initialPort: false,
    initialPop: 0
  },
  {
    id: "ember_caldera",
    name: "Угольная кальдера",
    specialty: "stone",
    landmark: "volcano_peak",
    x: 910,
    y: 690,
    rx: 82,
    ry: 50,
    shapeSeed: 7.9,
    lobeAmp: 0.14,
    lobeFreq: 4,
    roof: "#c44d35",
    roofDark: "#752516",
    sand: "#c9a882",
    sandDark: "#967653",
    grass: "#7a8c46",
    grassLight: "#a2b567",
    grassDark: "#4e5c29",
    shallowColor: "#2fb5c4",
    midShallowColor: "#177d99",
    unlockCost: { wood: 40, stone: 34, fish: 22 },
    initialUnlocked: false,
    initialPort: false,
    initialPop: 0
  }
];

const SEA_EVENT_KINDS = [
  {
    kind: "crate",
    icon: "🧰",
    label: "Плавающий ящик",
    desc: "Прибило припасы после шторма."
  },
  {
    kind: "bottle",
    icon: "🍾",
    label: "Бутылка с картой",
    desc: "Внутри шифр древнего морехода и самоцветы."
  },
  {
    kind: "whale",
    icon: "🐋",
    label: "Стая китов",
    desc: "Киты вывели косяк рыбы и отметили место в атласе."
  },
  {
    kind: "shoal",
    icon: "🐟",
    label: "Богатый косяк",
    desc: "Бурная вода вынесла свежий улов."
  },
  {
    kind: "wreck",
    icon: "⚓",
    label: "Обломки брига",
    desc: "Среди досок и камней нашёлся редкий самоцвет."
  }
];

function createInitialState() {
  const islands = {};
  ISLAND_DEFS.forEach(isl => {
    islands[isl.id] = {
      unlocked: Boolean(isl.initialUnlocked),
      hasPort: Boolean(isl.initialPort),
      colonized: Boolean(isl.initialUnlocked && isl.initialPop > 0),
      population: isl.initialPop || 0,
      extractionLv: 1,
      processorLv: 0,
      growthProgress: 0,
      buildAnim: 0,
      ruinDiscovered: false,
      ruinExcavated: false
    };
  });

  return {
    freePeople: 20,
    resources: {
      wood: 55,
      stone: 35,
      pearl: 12,
      fish: 36,
      gold: 25,
      gems: 2
    },
    islands,
    selectedIsland: "sun_haven",
    selectedShipId: "ship_1",
    ships: [
      {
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
      }
    ],
    chests: [],
    seaEvents: [],
    ripples: [],
    particles: [],
    timeOfDay: 0.35,
    day: 1,
    weather: "clear",
    weatherTimer: 32,
    eventSpawnTimer: 5,
    tickAccumulator: 0,
    beaconStage: 0,
    beaconCompleted: false,
    atlas: {
      fauna: ["dolphin"],
      discoveries: 0
    },
    camera: {
      scale: 1,
      tx: 0,
      ty: 0
    },
    lastLog: "Исследовательский корабль «Заря» готов открывать острова и идти к морским событиям."
  };
}
