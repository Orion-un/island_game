// Константы, настройки и игровые справочники «Карманного архипелага»

const SAVE_KEY = "pocket_archipelago_v5_strategy_25d";
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 2.6;
const MAX_OFFLINE_SEC = 8 * 3600;
const OFFLINE_EFFICIENCY = 0.65;
const WORLD_W = 1400;
const WORLD_H = 860;

const RES_META = {
  coins:  { icon: "🪙", label: "Монеты" },
  wood:   { icon: "🪵", label: "Дерево" },
  stone:  { icon: "🪨", label: "Камень" },
  pearls: { icon: "🦪", label: "Жемчуг" },
  gems:   { icon: "💎", label: "Самоцветы" }
};

function formatResList(obj) {
  return Object.entries(obj)
    .map(([k, v]) => `${v} ${RES_META[k]?.icon || ""} ${RES_META[k]?.label || k}`)
    .join(", ");
}

const BEACON_STAGES = [
  { step: 1, title: "1. Фундамент из базальта", desc: "Заложить прочное основание на рифах архипелага.", cost: { wood: 90, stone: 75, coins: 160 } },
  { step: 2, title: "2. Башня гильдии", desc: "Возвести каменную башню и закрепить корабельные тросы.", cost: { wood: 140, stone: 130, coins: 260, pearls: 14 } },
  { step: 3, title: "3. Коралловый резонатор", desc: "Встроить жемчужные резонаторы для усиления сигнала в тумане.", cost: { wood: 180, stone: 165, pearls: 28, coins: 380 } },
  { step: 4, title: "4. Оптическая призма", desc: "Установить огранённые самоцветы для фокусировки луча.", cost: { stone: 220, pearls: 42, gems: 14, coins: 520 } },
  { step: 5, title: "5. Зажжение Вечного Огня", desc: "Соединить древние реликвии и осветить весь архипелаг навсегда.", cost: { wood: 260, stone: 260, pearls: 60, gems: 24, coins: 750 } }
];

const ISLAND_DEFS = [
  {
    id: "home", name: "Домашний атолл", x: 310, y: 450, rx: 104, ry: 65,
    shapeSeed: 1.2, lobeAmp: 0.14, lobeFreq: 3,
    shallowColor: "#2cc4cf", midShallowColor: "#1b96b5",
    sand: "#f2c363", sandDark: "#c99238", grass: "#69ba2e", grassLight: "#92d93e", grassDark: "#43871c",
    roof: "#bf362b", roofDark: "#801e16",
    desc: "Уютная лагуна с пресными источниками, мельницей и тихой гаванью.",
    specialty: "wood", campYield: 0.75, unlockCost: null,
    ruinName: "Заросший алтарь приливов", ruinCost: { wood: 65, stone: 45, coins: 95 },
    relicId: "tide_heart", landmark: "cozy_farm"
  },
  {
    id: "reef", name: "Изумрудный риф", x: 590, y: 260, rx: 94, ry: 55,
    shapeSeed: 2.7, lobeAmp: 0.19, lobeFreq: 4,
    shallowColor: "#33d6be", midShallowColor: "#1ba3a8",
    sand: "#f5cc73", sandDark: "#d19b43", grass: "#4eb549", grassLight: "#7ad459", grassDark: "#2f7d32",
    roof: "#cc5d2d", roofDark: "#8c3716",
    desc: "Мелководные коралловые сады, кувшинки и богатые жемчужные отмели.",
    specialty: "pearls", campYield: 0.55, unlockCost: { coins: 140, wood: 75 },
    ruinName: "Затонувшая обсерватория", ruinCost: { stone: 85, pearls: 24, coins: 165 },
    relicId: "depth_prism", landmark: "coral_arch"
  },
  {
    id: "basalt", name: "Базальтовый шпиль", x: 650, y: 610, rx: 82, ry: 75,
    shapeSeed: 4.1, lobeAmp: 0.16, lobeFreq: 5,
    shallowColor: "#2ab4cc", midShallowColor: "#1784a6",
    sand: "#dfb972", sandDark: "#ad8544", grass: "#689e3d", grassLight: "#8fc252", grassDark: "#436e25",
    roof: "#51667d", roofDark: "#314050",
    desc: "Отвесные скалы, рунные камни и древние каменоломни из тёмного базальта.",
    specialty: "stone", campYield: 0.7, unlockCost: { coins: 190, wood: 110 },
    ruinName: "Монолит ветров", ruinCost: { wood: 120, stone: 105, coins: 210 },
    relicId: "wind_compass", landmark: "monolith"
  },
  {
    id: "fort", name: "Торговый форт", x: 930, y: 410, rx: 114, ry: 67,
    shapeSeed: 5.4, lobeAmp: 0.12, lobeFreq: 3,
    shallowColor: "#2fc2cf", midShallowColor: "#1a92b3",
    sand: "#f0be61", sandDark: "#c78f36", grass: "#73b833", grassLight: "#98d945", grassDark: "#4b821d",
    roof: "#bf362b", roofDark: "#801e16",
    desc: "Оживлённый перекрёсток морских путей, дощатых причалов и ремесленных лавок.",
    specialty: "coins", campYield: 1.15, unlockCost: { coins: 280, stone: 95, pearls: 18 },
    ruinName: "Тайник старой гильдии", ruinCost: { coins: 310, pearls: 34, gems: 10 },
    relicId: "navigator_chrono", landmark: "fort_tower"
  },
  {
    id: "mist", name: "Туманный архипелаг", x: 1110, y: 210, rx: 96, ry: 59,
    shapeSeed: 0.8, lobeAmp: 0.21, lobeFreq: 4,
    shallowColor: "#38c7c2", midShallowColor: "#1e97a3",
    sand: "#eac880", sandDark: "#bf974e", grass: "#4ca66d", grassLight: "#73c78c", grassDark: "#2f7348",
    roof: "#a33c5e", roofDark: "#6b2139",
    desc: "Загадочные островки с гигантскими пятнистыми грибами и зеркальными линзами.",
    specialty: "pearls", campYield: 0.65, unlockCost: { coins: 390, wood: 165, stone: 135 },
    ruinName: "Храм зеркальных линз", ruinCost: { stone: 165, pearls: 45, gems: 15 },
    relicId: "sun_lens", landmark: "mushroom_grove"
  },
  {
    id: "volcano", name: "Закатный вулкан", x: 1140, y: 630, rx: 98, ry: 77,
    shapeSeed: 3.5, lobeAmp: 0.15, lobeFreq: 4,
    shallowColor: "#28a8c4", midShallowColor: "#167a9c",
    sand: "#d9a85d", sandDark: "#a67633", grass: "#639139", grassLight: "#87b84d", grassDark: "#3e6120",
    roof: "#a33425", roofDark: "#6b1c12",
    desc: "Дымящийся пик с жилами огненных самоцветов в остывшей лаве.",
    specialty: "gems", campYield: 0.32, unlockCost: { coins: 520, stone: 200, pearls: 38 },
    ruinName: "Кузница сердца земли", ruinCost: { wood: 210, stone: 220, gems: 22 },
    relicId: "current_atlas", landmark: "volcano_peak"
  }
];

const BUILDING_DEFS = [
  { id: "camp", name: "Добывающий лагерь", icon: "🪓", baseCost: { coins: 48, wood: 30 }, desc: "Добывает профильный ресурс острова и +0.25 🪙/с за уровень." },
  { id: "workshop", name: "Мастерская", icon: "⚙️", baseCost: { coins: 90, wood: 55, stone: 35 }, desc: "Синергия: +24% к добыче всех построек на этом острове за уровень." },
  { id: "lighthouse", name: "Маяк", icon: "🗼", baseCost: { coins: 120, stone: 65, pearls: 10 }, desc: "Освещает путь: +30% дохода ночью и +12% скорости кораблей за уровень." },
  { id: "market", name: "Причал купцов", icon: "⚓", baseCost: { coins: 105, wood: 70, stone: 32 }, desc: "+1.35 монеты в сек. за уровень и +10% к торговым наградам в гавани." }
];

const RELIC_DEFS = [
  { id: "tide_heart", name: "Сердце прилива", icon: "🐚", bonus: "+18% к базовой добыче всех ресурсов", island: "Домашний атолл" },
  { id: "depth_prism", name: "Призма глубин", icon: "🔮", bonus: "+25% к находкам жемчуга и наградам из сундуков", island: "Изумрудный риф" },
  { id: "wind_compass", name: "Компас ветров", icon: "🧭", bonus: "+25% к скорости всех кораблей в море", island: "Базальтовый шпиль" },
  { id: "navigator_chrono", name: "Хронометр штурмана", icon: "⏱️", bonus: "+25% к наградам за контракты гильдии", island: "Торговый форт" },
  { id: "sun_lens", name: "Солнечная линза", icon: "☀️", bonus: "Маяки дают ночной бонус круглосуточно", island: "Туманный архипелаг" },
  { id: "current_atlas", name: "Атлас течений", icon: "🗺️", bonus: "Корабли не замедляются во время шторма и тумана", island: "Закатный вулкан" }
];

const SHIP_CLASSES = {
  schooner: { id: "schooner", name: "Шхуна-разведчик", icon: "⛵", speed: 74, cargoMult: 1.0, stormResist: 0.75, cost: { coins: 150, wood: 110 }, desc: "Лёгкая и манёвренная. Быстро скользит между островами в ясную погоду." },
  galleon:  { id: "galleon",  name: "Торговый галеон",  icon: "🚢", speed: 56, cargoMult: 1.75, stormResist: 0.85, cost: { coins: 310, wood: 210, stone: 95 }, desc: "Вместительный трюм приносит больше ресурсов с каждого рейса." },
  steamer:  { id: "steamer",  name: "Паровой катер",    icon: "🛳️", speed: 94, cargoMult: 1.35, stormResist: 1.0, cost: { coins: 480, wood: 185, stone: 170, gems: 14 }, desc: "Железный корпус и паровой ход — не боится встречного ветра и штормов." }
};

const SAIL_COLORS = [
  { id: "ivory",   name: "Слоновая кость", color: "#fff6de" },
  { id: "crimson", name: "Алый закат",     color: "#db4437" },
  { id: "teal",    name: "Морская волна",  color: "#2ec4b6" },
  { id: "gold",    name: "Имперское золото",color: "#f5b942" },
  { id: "indigo",  name: "Полуночный индиго",color: "#5568d6" }
];

const EMBLEMS = [
  { id: "sun",    name: "Солнце",          symbol: "☀" },
  { id: "anchor", name: "Якорь",           symbol: "⚓" },
  { id: "star",   name: "Полярная звезда", symbol: "✦" },
  { id: "wave",   name: "Гребень волны",   symbol: "≈" }
];

const WEATHER_TYPES = [
  { id: "clear", name: "Ясно",               icon: "🌤️", speedMult: 1.0,  prodMult: 1.0 },
  { id: "fog",   name: "Морской туман",      icon: "🌫️", speedMult: 0.84, prodMult: 1.05 },
  { id: "rain",  name: "Тропический ливень", icon: "🌧️", speedMult: 0.9,  prodMult: 1.12 },
  { id: "storm", name: "Шторм",              icon: "⛈️", speedMult: 0.65, prodMult: 0.92 }
];

const FAUNA_DEFS = [
  { id: "dolphins",  name: "Стая афалин",        desc: "Игривые дельфины сопровождают корабли на мелководье." },
  { id: "reef_fish", name: "Коралловые рыбки",   desc: "Яркие косяки рыб у берегов Изумрудного рифа." },
  { id: "albatross", name: "Странствующий альбатрос", desc: "Белоснежная птица, парящая над высокими скалами." },
  { id: "whale",     name: "Синий левиафан",     desc: "Редкий гигант глубин, всплывающий в открытом море." }
];
