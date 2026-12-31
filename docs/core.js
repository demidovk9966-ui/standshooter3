'use strict';

/* =========================================================
   СТАНДШУТЕР 3 — ядро: утилиты, сохранение, звук, рендерер, сеть
   ========================================================= */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const delay = ms => new Promise(res => setTimeout(res, ms));

function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function escAttr(v) { return esc(v).replace(/\n/g, ' '); }

function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}
function lerpAngle(a, b, t) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

const Shared = window.SS3Shared;
if (!Shared) throw new Error('Не загружен shared/maps.js');
const { COL, MAPS, buildMap, resolveMove, rayWorld, raySphere, rayAABB, pickSpawn, validSpot } = Shared;

/* ---------- скины и ранги ---------- */
const SKINS = {
  ash: { id: 'ash', name: 'Пепел', rarity: 'base', rarityName: 'базовый', c1: '#566273', c2: '#93a1b4', hi: '#dbe4f0', rgb: '140,155,176', price: 0, stats: [76, 82, 74, 66] },
  neon: { id: 'neon', name: 'Неон', rarity: 'rare', rarityName: 'редкий', c1: '#0f6480', c2: '#27c4ea', hi: '#a5f4ff', rgb: '56,208,255', price: 300, stats: [78, 88, 72, 62] },
  blood: { id: 'blood', name: 'Кровь', rarity: 'rare', rarityName: 'редкий', c1: '#6f161c', c2: '#d03844', hi: '#ff9aa2', rgb: '255,71,87', price: 450, stats: [84, 80, 70, 58] },
  hunter: { id: 'hunter', name: 'Хантер', rarity: 'epic', rarityName: 'эпический', c1: '#2a4520', c2: '#6c9a58', hi: '#c9e7b0', rgb: '120,180,100', price: 600, stats: [78, 76, 82, 72] },
  frost: { id: 'frost', name: 'Мороз', rarity: 'epic', rarityName: 'эпический', c1: '#31516f', c2: '#86c8ef', hi: '#e6f6ff', rgb: '130,200,255', price: 700, stats: [74, 86, 84, 74] },
  void: { id: 'void', name: 'Бездна', rarity: 'legend', rarityName: 'легендарный', c1: '#32205a', c2: '#7b5bd6', hi: '#d0bcff', rgb: '140,107,230', price: 900, stats: [82, 84, 76, 66] },
  gold: { id: 'gold', name: 'Золото', rarity: 'legend', rarityName: 'легендарный', c1: '#8a5f10', c2: '#f0b532', hi: '#fff2b8', rgb: '255,197,72', price: 1200, stats: [80, 82, 80, 72] },
  ded_moroz: { id: 'ded_moroz', name: 'Дед Мороз', rarity: 'legend', rarityName: 'новогодний', c1: '#7a0d16', c2: '#d62828', hi: '#fff4e6', rgb: '214,40,40', price: 0, defaultOwned: true, stats: [84, 80, 82, 78] },
  snegurochka: { id: 'snegurochka', name: 'Снегурочка', rarity: 'epic', rarityName: 'новогодний', c1: '#1b4f80', c2: '#9fe8ff', hi: '#ffffff', rgb: '159,232,255', price: 1100, stats: [78, 86, 84, 76] },
  elf: { id: 'elf', name: 'Новогодний эльф', rarity: 'rare', rarityName: 'новогодний', c1: '#1f6b3a', c2: '#8ee06a', hi: '#fff7c2', rgb: '142,224,106', price: 800, stats: [80, 84, 78, 74] }
};
const SHOP_ORDER = ['ash', 'neon', 'blood', 'hunter', 'frost', 'gold', 'void', 'ded_moroz', 'snegurochka', 'elf'];
const WEAPONS = {
  // старые id оставлены для онлайна и обратной совместимости
  rifle: { id: 'rifle', slot: 1, cat: 'rifle', side: 'both', model: 'rifle', name: 'S3-ШТУРМ AK', short: 'ШТУРМ', mag: 30, reserve: 180, damage: 32, head: 100, fireCd: 0.105, reload: 1.55, spread: 0.0042, auto: true, range: 175, speed: 220, price: 2000, knife: false },
  pistol: { id: 'pistol', slot: 2, cat: 'pistol', side: 'both', model: 'pistol', name: 'S3-ПМ ПИСТОЛЕТ', short: 'ПИСТОЛЕТ', mag: 12, reserve: 60, damage: 26, head: 85, fireCd: 0.22, reload: 1.15, spread: 0.006, auto: false, range: 110, speed: 190, price: 300, knife: false },
  knife: { id: 'knife', slot: 3, cat: 'knife', side: 'both', model: 'knife', name: 'БОЕВОЙ НОЖ', short: 'НОЖ', mag: 0, reserve: 0, damage: 125, head: 200, fireCd: 0.42, reload: 0, spread: 0, auto: false, range: 2.9, speed: 0, price: 200, knife: true },
  // пистолеты
  usp: { id: 'usp', slot: 2, cat: 'pistol', side: 'ct', model: 'usp', handsKey: 'pistol', name: 'USP-S «Юспик»', short: 'USP-S', mag: 12, reserve: 48, damage: 34, head: 92, fireCd: 0.20, reload: 1.35, spread: 0.0048, auto: false, range: 125, speed: 215, price: 200, knife: false, viewScale: 1.05 },
  glock: { id: 'glock', slot: 2, cat: 'pistol', side: 't', model: 'glock', handsKey: 'pistol', name: 'Glock-18', short: 'ГЛОК', mag: 20, reserve: 80, damage: 26, head: 78, fireCd: 0.17, reload: 1.25, spread: 0.0058, auto: false, range: 115, speed: 205, price: 200, knife: false, viewScale: 1.05 },
  deagle: { id: 'deagle', slot: 2, cat: 'pistol', side: 'both', model: 'deagle', handsKey: 'pistol', name: 'Desert Eagle «Дигл»', short: 'ДИГЛ', mag: 7, reserve: 35, damage: 62, head: 180, fireCd: 0.30, reload: 1.75, spread: 0.0075, auto: false, range: 150, speed: 260, price: 700, knife: false, viewScale: 1.02 },
  dualies: { id: 'dualies', slot: 2, cat: 'pistol', side: 'both', model: 'dualies', handsKey: 'pistol', name: 'Dual Berettas «Беретты»', short: 'БЕРЕТТЫ', mag: 30, reserve: 90, damage: 27, head: 80, fireCd: 0.15, reload: 1.95, spread: 0.008, auto: false, range: 115, speed: 215, price: 300, knife: false, viewScale: 1.08 },
  zeus: { id: 'zeus', slot: 2, cat: 'pistol', side: 'both', model: 'zeus', handsKey: 'pistol', name: 'Zeus x27 «Зевс»', short: 'ZEUS', mag: 1, reserve: 0, damage: 120, head: 150, fireCd: 1.1, reload: 0, spread: 0.002, auto: false, range: 9, speed: 320, price: 200, knife: false, oneShot: true, viewScale: 1.03 },
  // пистолеты-пулемёты
  mp5: { id: 'mp5', slot: 1, cat: 'smg', side: 'both', model: 'mp5', handsKey: 'rifle', name: 'UMP-45 «Крылатый»', short: 'UMP-45', mag: 30, reserve: 120, damage: 26, head: 82, fireCd: 0.085, reload: 1.9, spread: 0.0045, auto: true, range: 160, speed: 230, price: 1500, knife: false, viewScale: 0.94 },
  uzi: { id: 'uzi', slot: 1, cat: 'smg', side: 'both', model: 'uzi', handsKey: 'rifle', name: 'UZI', short: 'UZI', mag: 32, reserve: 128, damage: 23, head: 74, fireCd: 0.072, reload: 2.0, spread: 0.0055, auto: true, range: 150, speed: 225, price: 1200, knife: false, viewScale: 0.93 },
  mp9: { id: 'mp9', slot: 1, cat: 'smg', side: 'ct', model: 'mp9', handsKey: 'rifle', name: 'MP9', short: 'MP9', mag: 30, reserve: 120, damage: 24, head: 76, fireCd: 0.08, reload: 1.8, spread: 0.005, auto: true, range: 155, speed: 230, price: 1050, knife: false, viewScale: 0.93 },
  mac10: { id: 'mac10', slot: 1, cat: 'smg', side: 't', model: 'mac10', handsKey: 'rifle', name: 'MAC-10', short: 'MAC-10', mag: 30, reserve: 120, damage: 24, head: 78, fireCd: 0.07, reload: 1.9, spread: 0.006, auto: true, range: 145, speed: 225, price: 1050, knife: false, viewScale: 0.93 },
  // винтовки спецназа
  m4a1: { id: 'm4a1', slot: 1, cat: 'rifle', side: 'ct', model: 'm4a1', handsKey: 'rifle', name: 'M4A1-S', short: 'M4A1-S', mag: 20, reserve: 100, damage: 34, head: 98, fireCd: 0.10, reload: 2.1, spread: 0.0038, auto: true, range: 190, speed: 250, price: 2900, knife: false, viewScale: 0.92 },
  m4a4: { id: 'm4a4', slot: 1, cat: 'rifle', side: 'ct', model: 'm4a4', handsKey: 'rifle', name: 'M4A4', short: 'M4A4', mag: 30, reserve: 120, damage: 33, head: 96, fireCd: 0.09, reload: 2.3, spread: 0.004, auto: true, range: 190, speed: 250, price: 3100, knife: false, viewScale: 0.92 },
  m16: { id: 'm16', slot: 1, cat: 'rifle', side: 'ct', model: 'm16', handsKey: 'rifle', name: 'M16A4 с прицелом', short: 'M16A4', mag: 30, reserve: 120, damage: 36, head: 104, fireCd: 0.10, reload: 2.2, spread: 0.0035, auto: true, range: 200, speed: 260, price: 2700, knife: false, scoped: true, viewScale: 0.90 },
  // винтовки террористов
  galil: { id: 'galil', slot: 1, cat: 'rifle', side: 't', model: 'galil', handsKey: 'rifle', name: 'FN FAL «Асид Карбон»', short: 'ГАЛИЛЬ', mag: 35, reserve: 140, damage: 32, head: 92, fireCd: 0.095, reload: 2.2, spread: 0.0045, auto: true, range: 185, speed: 245, price: 1800, knife: false, viewScale: 0.92 },
  ak12: { id: 'ak12', slot: 1, cat: 'rifle', side: 't', model: 'ak12', handsKey: 'rifle', name: 'AK-12 с прицелом', short: 'AK-12', mag: 30, reserve: 120, damage: 39, head: 115, fireCd: 0.10, reload: 2.0, spread: 0.0044, auto: true, range: 195, speed: 255, price: 2700, knife: false, scoped: true, viewScale: 0.91 },
  val: { id: 'val', slot: 1, cat: 'rifle', side: 't', model: 'val', handsKey: 'rifle', name: 'АС «Вал»', short: 'ВАЛ', mag: 20, reserve: 100, damage: 34, head: 100, fireCd: 0.085, reload: 2.0, spread: 0.0036, auto: true, range: 175, speed: 240, price: 2900, knife: false, viewScale: 0.91 },
  famas: { id: 'famas', slot: 1, cat: 'rifle', side: 't', model: 'famas', handsKey: 'rifle', name: 'FAMAS F1 «Фанфал»', short: 'FAMAS', mag: 25, reserve: 100, damage: 30, head: 88, fireCd: 0.09, reload: 2.1, spread: 0.0042, auto: true, range: 180, speed: 240, price: 2050, knife: false, viewScale: 0.92 },
  // дробовики и пулемёт
  nova: { id: 'nova', slot: 1, cat: 'heavy', side: 'both', model: 'nova', handsKey: 'rifle', name: 'Nova «Дробовик»', short: 'NOVA', mag: 8, reserve: 32, damage: 16, head: 24, pellets: 8, fireCd: 0.75, reload: 2.1, spread: 0.012, auto: false, range: 45, speed: 190, price: 1050, knife: false, viewScale: 0.90 },
  sawedoff: { id: 'sawedoff', slot: 1, cat: 'heavy', side: 'both', model: 'sawedoff', handsKey: 'rifle', name: 'Sawed-Off «Обрез»', short: 'ОБРЕЗ', mag: 2, reserve: 16, damage: 15, head: 24, pellets: 10, fireCd: 0.85, reload: 2.2, spread: 0.014, auto: false, range: 32, speed: 180, price: 1100, knife: false, viewScale: 0.94 },
  spas12: { id: 'spas12', slot: 1, cat: 'heavy', side: 'both', model: 'spas12', handsKey: 'rifle', name: 'SPAS-12 «Спас-дробовик»', short: 'SPAS-12', mag: 7, reserve: 28, damage: 17, head: 26, pellets: 9, fireCd: 0.65, reload: 2.4, spread: 0.012, auto: false, range: 48, speed: 195, price: 2000, knife: false, viewScale: 0.90 },
  m249: { id: 'm249', slot: 1, cat: 'heavy', side: 'both', model: 'm249', handsKey: 'rifle', name: 'M249 с прицелом', short: 'M249', mag: 100, reserve: 200, damage: 30, head: 90, fireCd: 0.075, reload: 3.6, spread: 0.006, auto: true, range: 200, speed: 250, price: 5200, knife: false, scoped: true, viewScale: 0.86 },
  // снайперские винтовки
  m40: { id: 'm40', slot: 1, cat: 'sniper', side: 'both', model: 'm40', handsKey: 'rifle', name: 'M40', short: 'M40', mag: 5, reserve: 20, damage: 65, head: 160, fireCd: 0.95, reload: 2.5, spread: 0.001, auto: false, range: 300, speed: 600, price: 3100, knife: false, scoped: true, viewScale: 0.86 },
  awp: { id: 'awp', slot: 1, cat: 'sniper', side: 'both', model: 'awp', handsKey: 'rifle', name: 'AWP «Авик»', short: 'AWP', mag: 5, reserve: 20, damage: 115, head: 220, fireCd: 1.25, reload: 2.8, spread: 0.0008, auto: false, range: 350, speed: 700, price: 4750, knife: false, scoped: true, viewScale: 0.85 },
  m110: { id: 'm110', slot: 1, cat: 'sniper', side: 'both', model: 'm110', handsKey: 'rifle', name: 'M110', short: 'M110', mag: 10, reserve: 40, damage: 58, head: 145, fireCd: 0.55, reload: 2.6, spread: 0.0012, auto: false, range: 320, speed: 650, price: 4600, knife: false, scoped: true, viewScale: 0.86 },
  barrett: { id: 'barrett', slot: 1, cat: 'sniper', side: 'both', model: 'barrett', handsKey: 'rifle', name: 'Barrett M82', short: 'BARRETT', mag: 10, reserve: 40, damage: 125, head: 240, fireCd: 1.1, reload: 3.0, spread: 0.0015, auto: false, range: 360, speed: 720, price: 5200, knife: false, scoped: true, viewScale: 0.82 }
};
const BUY_MENU = {
  ct: [
    { id: 'pistols', name: 'ПИСТОЛЕТЫ', items: ['usp', 'deagle', 'dualies', 'zeus'] },
    { id: 'smg', name: 'ПИСТОЛЕТЫ-ПУЛЕМЁТЫ', items: ['mp5', 'uzi', 'mp9'] },
    { id: 'rifles', name: 'ВИНТОВКИ', items: ['m4a1', 'm4a4', 'm16'] },
    { id: 'heavy', name: 'ДРОБОВИКИ И ПУЛЕМЁТ', items: ['nova', 'sawedoff', 'spas12', 'm249'] },
    { id: 'snipers', name: 'СНАЙПЕРСКИЕ ВИНТОВКИ', items: ['m40', 'awp', 'm110', 'barrett'] }
  ],
  t: [
    { id: 'pistols', name: 'ПИСТОЛЕТЫ', items: ['glock', 'dualies', 'deagle', 'zeus'] },
    { id: 'smg', name: 'ПИСТОЛЕТЫ-ПУЛЕМЁТЫ', items: ['mp5', 'uzi', 'mac10'] },
    { id: 'rifles', name: 'ВИНТОВКИ', items: ['galil', 'ak12', 'val', 'famas'] },
    { id: 'heavy', name: 'ДРОБОВИКИ И ПУЛЕМЁТ', items: ['nova', 'sawedoff', 'spas12', 'm249'] },
    { id: 'snipers', name: 'СНАЙПЕРСКИЕ ВИНТОВКИ', items: ['m40', 'awp', 'm110', 'barrett'] }
  ]
};
const GRENADES = {
  he: { id: 'he', name: 'HE-граната', short: 'HE', price: 300, max: 1, key: '4', dmg: 85, radius: 5.5, fuse: 1.6, color: '#d24a2f' },
  flash: { id: 'flash', name: 'Флешбанк', short: 'FLASH', price: 200, max: 2, key: '5', dmg: 0, radius: 7.0, fuse: 1.4, blind: 3.2, color: '#d7dde8' },
  smoke: { id: 'smoke', name: 'Дымовая шашка', short: 'SMOKE', price: 300, max: 1, key: '6', dmg: 0, radius: 5.0, fuse: 1.2, dur: 12, color: '#8d99a8' },
  molotov: { id: 'molotov', name: 'Молотов', short: 'MOLOTOV', price: 400, max: 1, key: '7', dmg: 22, radius: 3.8, fuse: 1.3, dur: 7, color: '#ff7a1a' }
};
const GRENADE_ORDER = ['he', 'flash', 'smoke', 'molotov'];
const ARMOR_PRICE = 650;
const DEFUSE_PRICE = 200;
const ROUND_INCOME = 1000;
const TEAM_INFO = {
  ct: { id: 'ct', name: 'СПЕЦНАЗ', short: 'КТ', color: '#38c8ff' },
  t: { id: 't', name: 'ТЕРРОРИСТЫ', short: 'Т', color: '#ff7a1a' }
};
function teamDefaultPistol(team) { return team === 't' ? 'glock' : 'usp'; }
function weaponModelKey(id) {
  if (id === 'knife') return 'knife_kitchen';
  const w = WEAPONS[id];
  return (w && w.model) || (id === 'pistol' ? 'pistol' : 'rifle');
}
const STAT_LABELS = ['Урон', 'Скорострельность', 'Точность', 'Контроль'];
const KNIVES = {
  kitchen_steel: { id: 'kitchen_steel', name: 'Кухонный нож', type: 'kitchen', priceGold: 0, defaultOwned: true, desc: 'Стандартный кухонный нож — есть у каждого с самого начала', c1: '#7c8798', c2: '#dfe7f2', grip: '#202733' },
  kitchen_damascus: { id: 'kitchen_damascus', name: 'Кухонный «Дамаск»', type: 'kitchen', priceGold: 120, desc: 'Кухонный нож с дамасским узором на клинке', c1: '#5a5048', c2: '#d8c7a8', grip: '#3a2418' },
  butterfly_blue: { id: 'butterfly_blue', name: 'Бабочка «Сапфир»', type: 'butterfly', priceGold: 250, desc: 'Нож-бабочка: крутится на руке в бою и в лобби', c1: '#1a4b8a', c2: '#38d0ff', grip: '#162238' },
  butterfly_gold: { id: 'butterfly_gold', name: 'Бабочка «Аврора»', type: 'butterfly', priceGold: 350, desc: 'Золотая бабочка с зимней неоновой отделкой', c1: '#8a5f10', c2: '#ffd15a', grip: '#2a1b0d' },
  karambit_ember: { id: 'karambit_ember', name: 'Керамбит «Уголёк»', type: 'karambit', priceGold: 300, desc: 'Изогнутый керамбит с кольцом на рукояти', c1: '#7a1d18', c2: '#ff6a3d', grip: '#20151a' },
  karambit_frost: { id: 'karambit_frost', name: 'Керамбит «Мороз»', type: 'karambit', priceGold: 420, desc: 'Зимний керамбит из ледяной стали', c1: '#285078', c2: '#bdefff', grip: '#142338' },
  karambit_gold: { id: 'karambit_gold', name: 'Керамбит «Золото»', type: 'karambit', priceGold: 520, desc: 'Позолоченный керамбит с чёрной рукоятью', c1: '#8f620f', c2: '#ffd45a', grip: '#1c1710' },
  m9_steel: { id: 'm9_steel', name: 'M9 «Байонет»', type: 'm9', priceGold: 480, desc: 'Тяжёлый штык-нож M9 с широким клинком', c1: '#4c5868', c2: '#c7d3e2', grip: '#1b1f27' },
  m9_tiger: { id: 'm9_tiger', name: 'M9 «Тигр»', type: 'm9', priceGold: 650, desc: 'M9 с огненным тигриным окрасом клинка', c1: '#8a4a0c', c2: '#ffb52e', grip: '#24170c' },
  lollipop_red: { id: 'lollipop_red', name: 'Леденец «Красный»', type: 'lollipop', priceGold: 300, desc: 'Новогодний леденец на палочке — крутится на пальце при осмотре', c1: '#ff2b45', c2: '#fff2f4', grip: '#f4f0e8' },
  lollipop_blue: { id: 'lollipop_blue', name: 'Леденец «Синий»', type: 'lollipop', priceGold: 300, desc: 'Леденец в синей глазури — крутится на пальце при осмотре', c1: '#2a7bff', c2: '#f0f8ff', grip: '#f4f0e8' },
  xmas_tree: { id: 'xmas_tree', name: 'Ёлочка', type: 'tree', priceGold: 400, desc: 'Маленькая новогодняя ёлочка, крутится на пальце', c1: '#1f8a4c', c2: '#ffd15a', grip: '#6b4222' }
};
const KNIFE_ORDER = ['kitchen_steel', 'kitchen_damascus', 'butterfly_blue', 'butterfly_gold', 'karambit_ember', 'karambit_frost', 'karambit_gold', 'm9_steel', 'm9_tiger', 'lollipop_red', 'lollipop_blue', 'xmas_tree'];
const WEAPON_SKINS = {
  factory: { id: 'factory', name: 'Заводской', price: 0, desc: 'Стандартное тёмное оружие', c1: '#2f3b4d', c2: '#9fb2c8', c3: '#eef4fb', c4: '#141a22' },
  sakura: { id: 'sakura', name: 'Сакура', price: 350, desc: 'Розовое цветение на стали', c1: '#ff6fa5', c2: '#ffd2e4', c3: '#fff5fa', c4: '#5a223d' },
  neon: { id: 'neon', name: 'Неон', price: 450, desc: 'Яркий киберпанк-неон', c1: '#0c637e', c2: '#37e3ff', c3: '#d2fbff', c4: '#0a1524' },
  crimson: { id: 'crimson', name: 'Кровавый', price: 550, desc: 'Алый боевой окрас', c1: '#70121a', c2: '#ff3b4a', c3: '#ffb3b9', c4: '#1c0a0d' },
  frost: { id: 'frost', name: 'Ледяной', price: 600, desc: 'Морозная сталь и голубой лёд', c1: '#2a5f87', c2: '#9be2ff', c3: '#f0fbff', c4: '#102132' },
  gold: { id: 'gold', name: 'Золото', price: 700, desc: 'Премиальное золотое покрытие', c1: '#8f620f', c2: '#ffd45a', c3: '#fff4c2', c4: '#2a1a08' },
  admin_rainbow: { id: 'admin_rainbow', name: 'Админ · Радужный перелив', price: 0, admin: true, desc: 'Переливающийся всеми цветами админ-скин', c1: '#ff3b6b', c2: '#5ae8ff', c3: '#ffe36b', c4: '#2a0e3d' }
};
const WEAPON_SKIN_ORDER = ['factory', 'sakura', 'neon', 'crimson', 'frost', 'gold'];
/* ---------- стикеры на оружие ---------- */
const STICKER_SOURCE = [
  ['cherep', 'Череп', '☠', 180, '#1c222b', '#f3f7fc'], ['ogon', 'Огонь', '🔥', 200, '#ff5a1f', '#ffd15a'],
  ['serdce', 'Сердце', '❤', 160, '#ff2d55', '#ffd6e2'], ['zvezda', 'Звезда', '★', 150, '#ffc83d', '#3a2a06'],
  ['korona', 'Корона', '♛', 320, '#ffcf4a', '#3a2408'], ['molniya', 'Молния', '⚡', 190, '#ffe14a', '#1a2233'],
  ['sakura', 'Сакура', '❀', 220, '#ff7fb0', '#fff0f7'], ['zmeya', 'Змея', '☯', 240, '#2fbf71', '#0e1f16'],
  ['bomba', 'Бомба', '💣', 260, '#20262f', '#ff7a1a'], ['cherepok', 'Весёлый череп', '☻', 170, '#f2f5fa', '#1c222b'],
  ['drago', 'Дракон', '🐉', 380, '#3ddc84', '#0f2c1c'], ['volk', 'Волк', '🐺', 300, '#7b8798', '#12161d'],
  ['lev', 'Лев', '🦁', 340, '#f0a020', '#2a1a06'], ['akula', 'Акула', '🦈', 310, '#38a8ff', '#0c2238'],
  ['skull_fire', 'Пылающий череп', '☠', 360, '#ff4d2d', '#1c0d08'], ['kokos', 'Пальма', '🌴', 150, '#3ddc84', '#123a22'],
  ['crown_black', 'Чёрная корона', '♛', 330, '#e8edf5', '#10141b'], ['inferno', 'Инферно', '✹', 290, '#ff3b1f', '#2a0904'],
  ['neon_smile', 'Неоновый смайл', '☺', 210, '#37e3ff', '#0a1a24'], ['kiber', 'Кибер', '⬢', 230, '#a56bff', '#180f2a'],
  ['serdce_zima', 'Ледяное сердце', '❄', 200, '#8fd8ff', '#0f2a44'], ['zima', 'Снежинка', '❄', 130, '#eaf6ff', '#2a5f87'],
  ['ded', 'Дед Мороз', '🎅', 420, '#d62828', '#fff4e6'], ['elka', 'Ёлка', '🎄', 140, '#1f8a4c', '#fff2b8'],
  ['podarok', 'Подарок', '🎁', 180, '#e63946', '#ffe08a'], ['shapka', 'Колпак', '🎩', 170, '#23272f', '#ffd35a'],
  ['bant', 'Бант', '🎀', 160, '#ff6fa5', '#fff0f6'], ['medved', 'Медведь', '🐻', 190, '#8a5a2b', '#ffe2b8'],
  ['kote', 'Кот', '🐱', 210, '#f7b955', '#241505'], ['lis', 'Лиса', '🦊', 250, '#ff8a3d', '#2a1408'],
  ['pingvin', 'Пингвин', '🐧', 230, '#1e2633', '#f3f7fc'], ['dragon_fire', 'Огненный змей', '🐲', 390, '#ff7a1a', '#2a0c04'],
  ['tigr', 'Тигр', '🐯', 350, '#ffa62b', '#1c1206'], ['pantera', 'Пантера', '🐆', 320, '#7b5bd6', '#110b20'],
  ['grom', 'Гром', '✺', 240, '#5ae8ff', '#0b1c2a'], ['korona_zoloto', 'Золотая корона', '♚', 400, '#ffd45a', '#2a1a04'],
  ['flag', 'Флаг S3', '⚑', 200, '#ff7a1a', '#1b1f27'], ['sniper', 'Снайпер', '◎', 260, '#ff5b67', '#1a0d10'],
  ['shield', 'Щит', '⛨', 220, '#38d0ff', '#0d2233'], ['hell', 'Ад', '♨', 270, '#ff3b6b', '#21060f'],
  ['viking', 'Викинг', '⚔', 280, '#9fb2c8', '#1b1f27'], ['medal', 'Медаль', '🏅', 300, '#ffc548', '#3a2a06']
];
const STICKERS = {};
STICKER_SOURCE.forEach((r, i) => {
  STICKERS[r[0]] = { id: r[0], name: r[1], glyph: r[2], price: r[3], c1: r[4], c2: r[5], rarity: r[3] >= 380 ? 'legend' : (r[3] >= 280 ? 'epic' : (r[3] >= 200 ? 'rare' : 'base')), slot: i };
});
const STICKER_ORDER = STICKER_SOURCE.map(r => r[0]);
const MAX_STICKERS_PER_WEAPON = 4;
const GLOVES = {
  gloves_default: { id: 'gloves_default', name: 'Тактические перчатки', price: 0, defaultOwned: true, c1: '#1c222c', c2: '#313b4a', desc: 'Чёрные тактические перчатки — есть сразу' },
  gloves_tan: { id: 'gloves_tan', name: 'Песочные перчатки', price: 450, c1: '#8c6b3f', c2: '#c49a63', desc: 'Пустынная тактика для Сэндстоуна' },
  gloves_crimson: { id: 'gloves_crimson', name: '«Багровые» перчатки', price: 650, c1: '#5a1118', c2: '#c22b3a', desc: 'Красная кожа и стальные вставки' },
  gloves_winter: { id: 'gloves_winter', name: 'Зимние перчатки', price: 600, c1: '#274b6e', c2: '#9fd8ff', desc: 'Утеплённые зимние перчатки' },
  gloves_gold: { id: 'gloves_gold', name: 'Золотые перчатки', price: 1100, c1: '#7a5510', c2: '#ffd45a', desc: 'Премиальные золотые перчатки' }
};
const GLOVE_ORDER = ['gloves_default', 'gloves_tan', 'gloves_crimson', 'gloves_winter', 'gloves_gold'];
/* ---------- калибровка и соревновательные ранги ---------- */
const CALIB_GAMES = 10;
const CALIB_MODES = ['duel', 'allies', 'tsarev'];
const CALIB_MODE_NAMES = { duel: 'Дуэль 1×1', allies: 'Союзники 2×2', tsarev: 'Царёвы 5×5' };
const CALIB_MODES_SHORT = { duel: 'ДУЭЛЬ', allies: 'СОЮЗНИКИ', tsarev: 'ЦАРЁВЫ' };
const CALIB_RANKS = [
  { id: 'silver_1', name: 'Сильвер 1', color: '#8d97a6' }, { id: 'silver_2', name: 'Сильвер 2', color: '#9aa4b2' },
  { id: 'silver_3', name: 'Сильвер 3', color: '#a8b2c0' }, { id: 'silver_4', name: 'Сильвер 4', color: '#b6c0ce' },
  { id: 'gold_1', name: 'Голд 1', color: '#b99a56' }, { id: 'gold_2', name: 'Голд 2', color: '#c7a85e' },
  { id: 'gold_3', name: 'Голд 3', color: '#d5b767' }, { id: 'gold_4', name: 'Голд 4', color: '#e3c670' },
  { id: 'phoenix', name: 'Феникс', color: '#ff8a3c' }, { id: 'ranger', name: 'Рейнджер', color: '#4fd1c5' },
  { id: 'champion', name: 'Чемпион', color: '#38b6ff' }, { id: 'master', name: 'Мастер', color: '#a56bff' },
  { id: 'elite', name: 'Элита', color: '#ff5b67' }, { id: 'legend', name: 'Легенда', color: '#ffd15a' }
];
function calibRankById(id) { return CALIB_RANKS.find(r => r.id === id) || null; }
function calibRankFor(wins, losses, kd) {
  wins = Math.max(0, wins | 0); losses = Math.max(0, losses | 0); kd = +kd || 0;
  if (wins >= 10) return 'legend';
  if (wins === 9) return 'elite';
  if (wins === 8) return 'master';
  if (wins === 7) return 'champion';
  if (wins === 6) return 'ranger';
  if (wins === 5) return 'phoenix';
  if (wins === 4) return 'gold_4';
  if (wins === 3) return 'gold_3';
  if (wins === 2) return 'gold_2';
  if (wins === 1) return 'gold_1';
  if (kd < 0.25) return 'silver_1';
  if (kd < 0.55) return 'silver_2';
  if (kd < 1) return 'silver_3';
  return 'silver_4';
}
function calibModeOf(save, mode) {
  const c = save && save.calib && save.calib[mode];
  return Object.assign({ w: 0, l: 0, done: false, rank: '' }, c || {});
}
function calibRecord(mode, won, kd) {
  if (!CALIB_MODES.includes(mode)) return null;
  if (!SAVE.calib || typeof SAVE.calib !== 'object') SAVE.calib = {};
  const cur = calibModeOf(SAVE, mode);
  if (cur.done) return Object.assign({ already: true }, cur);
  const games = cur.w + cur.l;
  if (games >= CALIB_GAMES) { cur.done = true; return cur; }
  if (won) cur.w++; else cur.l++;
  const nowGames = cur.w + cur.l;
  let awarded = null;
  if (nowGames >= CALIB_GAMES) { cur.done = true; cur.rank = calibRankFor(cur.w, cur.l, kd); awarded = cur.rank; }
  SAVE.calib[mode] = cur;
  if (awarded) { SAVE.ranks = SAVE.ranks || {}; SAVE.ranks[mode] = awarded; }
  saveNow();
  return Object.assign({}, cur, { awarded });
}
function calibResetAll() { SAVE.calib = { duel: { w: 0, l: 0, done: false, rank: '' }, allies: { w: 0, l: 0, done: false, rank: '' }, tsarev: { w: 0, l: 0, done: false, rank: '' } }; saveNow(); }
const ADMIN_PASSWORD = '183183';
const CLAN_EMBLEMS = [
  { id: 's3', label: 'S3' }, { id: 'wolf', label: 'W' }, { id: 'volt', label: 'V' },
  { id: 'king', label: 'K' }, { id: 'raven', label: 'R' }, { id: 'hex', label: 'X' }
];
const CLAN_COLORS = ['#ff7a1a', '#38d0ff', '#ff4757', '#3ddc84', '#a56bff', '#ffc548'];

const RANKS = [
  [1, 'Новобранец'], [3, 'Рядовой'], [5, 'Сержант'], [8, 'Лейтенант'],
  [12, 'Капитан'], [16, 'Майор'], [21, 'Полковник'], [27, 'Легенда']
];
function rankOf(level) {
  let r = RANKS[0][1];
  for (const [lv, name] of RANKS) if (level >= lv) r = name;
  return r;
}
function xpNeedFor(lvl) { return 400 + (lvl - 1) * 260; }
function clanLevelOf(xp) { return Math.max(1, 1 + Math.floor((xp || 0) / 500)); }

function hexToRgb(hex) {
  const h = String(hex || '#ff7a1a').replace('#', '');
  const s = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  return [parseInt(s.slice(0, 2), 16) || 0, parseInt(s.slice(2, 4), 16) || 0, parseInt(s.slice(4, 6), 16) || 0];
}
function lightenHex(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = v => Math.round(clamp(v + (255 - v) * amt, 0, 255));
  return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}

/* ---------- хранилище ---------- */
const Store = (() => {
  const KEY = 's3_save_v3';
  const LEGACY = 's3_save_v2';
  let mem = null, loaded = false, ok = true;
  function read() {
    if (loaded) return mem;
    loaded = true;
    try {
      const raw = localStorage.getItem(KEY) || localStorage.getItem(LEGACY);
      mem = raw ? JSON.parse(raw) : null;
    } catch (e) { ok = false; mem = null; }
    return mem;
  }
  function write(data) {
    mem = data;
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) { ok = false; }
  }
  return { read, write, get enabled() { return ok; } };
})();

const DEFAULT_SAVE = {
  name: 'Игрок',
  xp: 0, silver: 250, gold: 120, snowballs: 0, level: 1,
  authorCode: '', authorGifts: {}, promosUsed: [],
  kills: 0, shots: 0, hits: 0, wins: 0, bestRound: 0,
  owned: ['ash', 'ded_moroz'], equipped: 'ded_moroz',
  ownedWeapons: ['rifle'], equippedWeapon: 'rifle', boostXp: 0,
  ownedKnives: ['kitchen_steel'], equippedKnife: 'kitchen_steel',
  weaponSkins: {}, ownedWeaponSkins: ['factory'], adminUnlocked: false, adminRainbow: false,
  ownedStickers: [], weaponStickers: {},
  ownedGloves: ['gloves_default'], equippedGlove: 'gloves_default',
  calib: { duel: { w: 0, l: 0, done: false, rank: '' }, allies: { w: 0, l: 0, done: false, rank: '' }, tsarev: { w: 0, l: 0, done: false, rank: '' } },
  ranks: {},
  map: 'core', mode: 'online', side: 'ct',
  avatar: '',
  clan: { name: '', tag: '', motto: '', emblem: 's3', color: '#ff7a1a', xp: 0, members: [] },
  settings: { sens: 1.0, fov: 88, volume: 65, quality: 'high', invert: false, showFps: true, serverUrl: '',
    touchLayout: null, touchScale: 100,
    cross: { color: '#f3f7fc', size: 8, thick: 2, gap: 7, dot: true } },
  daily: { last: '', streak: 0 },
  account: { id: '', token: '', login: '', passHash: '', salt: '', authed: false },
  friends: [],
  inventory: [], equippedItem: '', casesOpened: 0, battlePass: { xp: 0, claimed: [] },
  relayFriends: [], relayFriendProfiles: []
};

function loadSave() {
  const base = JSON.parse(JSON.stringify(DEFAULT_SAVE));
  const s = Store.read();
  if (!s || typeof s !== 'object') return base;
  const out = {
    ...base, ...s,
    clan: { ...base.clan, ...(s.clan || {}) },
    settings: { ...base.settings, ...(s.settings || {}) },
    daily: { ...base.daily, ...(s.daily || {}) },
    account: { id: String((s.account && s.account.id) || ''), token: String((s.account && s.account.token) || ''), login: String((s.account && s.account.login) || ''), passHash: String((s.account && s.account.passHash) || ''), salt: String((s.account && s.account.salt) || ''), authed: !!(s.account && s.account.authed) },
    snowballs: Math.max(0, Math.floor(+s.snowballs || 0)),
    authorCode: String(s.authorCode || '').slice(0, 24),
    authorGifts: (s.authorGifts && typeof s.authorGifts === 'object') ? s.authorGifts : {},
    promosUsed: Array.isArray(s.promosUsed) ? s.promosUsed.map(String) : [],
    friends: Array.isArray(s.friends) ? s.friends.filter(f => f && f.n).map(f => ({ n: String(f.n).slice(0, 16) })) : [],
    relayFriends: Array.isArray(s.relayFriends) ? Array.from(new Set(s.relayFriends.map(String).filter(x => /^\d{8}$/.test(x)))) : [],
    relayFriendProfiles: Array.isArray(s.relayFriendProfiles) ? s.relayFriendProfiles.filter(f => f && /^\d{8}$/.test(String(f.id || ''))) : [],
    owned: Array.isArray(s.owned) && s.owned.length ? Array.from(new Set(s.owned.filter(id => SKINS[id]))) : ['ash']
  };
  if (!out.owned.includes('ash')) out.owned.push('ash');
  for (const id of SHOP_ORDER) { const sk = SKINS[id]; if (sk && sk.defaultOwned && !out.owned.includes(id)) out.owned.push(id); }
  if (out.equipped === 'ash' && out.owned.includes('ded_moroz')) out.equipped = 'ded_moroz';
  if (!SKINS[out.equipped] || !out.owned.includes(out.equipped)) out.equipped = 'ash';
  if (!MAPS[out.map]) out.map = 'core';
  if (out.mode === 'solo') out.mode = 'tdm';
  if (!['online', 'tdm', 'bomb', 'allies', 'tsarev', 'duel', 'escape'].includes(out.mode)) out.mode = 'online';
  out.ownedStickers = Array.isArray(s.ownedStickers) ? Array.from(new Set(s.ownedStickers.map(String).filter(id => STICKERS[id]))) : [];
  out.weaponStickers = {};
  if (s.weaponStickers && typeof s.weaponStickers === 'object') {
    for (const wid of Object.keys(s.weaponStickers)) {
      const arr = Array.isArray(s.weaponStickers[wid]) ? s.weaponStickers[wid] : [];
      if (!WEAPONS[wid]) continue;
      out.weaponStickers[wid] = arr.slice(0, MAX_STICKERS_PER_WEAPON).map(String).filter(id => STICKERS[id] && out.ownedStickers.includes(id));
      if (!out.weaponStickers[wid].length) delete out.weaponStickers[wid];
    }
  }
  out.ownedGloves = Array.isArray(s.ownedGloves) ? Array.from(new Set(s.ownedGloves.map(String).filter(id => GLOVES[id]))) : ['gloves_default'];
  for (const id of GLOVE_ORDER) { const g = GLOVES[id]; if (g && g.defaultOwned && !out.ownedGloves.includes(id)) out.ownedGloves.push(id); }
  out.equippedGlove = GLOVES[s.equippedGlove] && out.ownedGloves.includes(s.equippedGlove) ? s.equippedGlove : 'gloves_default';
  out.calib = { duel: { w: 0, l: 0, done: false, rank: '' }, allies: { w: 0, l: 0, done: false, rank: '' }, tsarev: { w: 0, l: 0, done: false, rank: '' } };
  if (s.calib && typeof s.calib === 'object') {
    for (const m of CALIB_MODES) {
      const c = s.calib[m];
      if (!c || typeof c !== 'object') continue;
      const w = Math.max(0, Math.min(CALIB_GAMES, +c.w || 0)), l = Math.max(0, Math.min(CALIB_GAMES, +c.l || 0));
      out.calib[m] = { w, l, done: !!c.done || (w + l >= CALIB_GAMES), rank: calibRankById(c.rank) ? c.rank : '' };
    }
  }
  out.ranks = {};
  if (s.ranks && typeof s.ranks === 'object') {
    for (const m of CALIB_MODES) { if (calibRankById(s.ranks[m])) out.ranks[m] = s.ranks[m]; }
  }
  for (const m of CALIB_MODES) { const c = out.calib[m]; if (c.done && c.rank) out.ranks[m] = c.rank; }
  if (out.side !== 't' && out.side !== 'ct') out.side = 'ct';
  out.silver = Math.max(0, Math.round(Number.isFinite(+s.silver) ? +s.silver : (Number.isFinite(+s.coins) ? +s.coins : 250)));
  out.gold = Math.max(0, Math.round(Number.isFinite(+s.gold) ? +s.gold : (Number.isFinite(+s.crystals) ? +s.crystals : 120)));
  out.boostXp = Math.max(0, +out.boostXp || 0);
  out.ownedKnives = Array.isArray(s.ownedKnives) ? Array.from(new Set(s.ownedKnives.filter(id => KNIVES[id]))) : ['kitchen_steel'];
  if (!out.ownedKnives.includes('kitchen_steel')) out.ownedKnives.unshift('kitchen_steel');
  out.equippedKnife = KNIVES[s.equippedKnife] && out.ownedKnives.includes(s.equippedKnife) ? s.equippedKnife : 'kitchen_steel';
  out.ownedWeaponSkins = Array.isArray(s.ownedWeaponSkins) ? Array.from(new Set(s.ownedWeaponSkins.map(String).filter(id => WEAPON_SKINS[id] && !WEAPON_SKINS[id].admin))) : ['factory'];
  if (!out.ownedWeaponSkins.includes('factory')) out.ownedWeaponSkins.unshift('factory');
  out.adminUnlocked = !!s.adminUnlocked;
  out.adminRainbow = !!s.adminRainbow && out.adminUnlocked;
  out.weaponSkins = {};
  if (s.weaponSkins && typeof s.weaponSkins === 'object') {
    for (const wid of Object.keys(s.weaponSkins)) {
      const sid = String(s.weaponSkins[wid] || 'factory');
      if (!WEAPONS[wid] || !WEAPON_SKINS[sid]) continue;
      if (WEAPON_SKINS[sid].admin) { if (!out.adminUnlocked) continue; }
      else if (!out.ownedWeaponSkins.includes(sid)) continue;
      out.weaponSkins[wid] = sid;
    }
  }
  out.ownedWeapons = Array.isArray(out.ownedWeapons) ? Array.from(new Set(out.ownedWeapons.filter(id => WEAPONS[id]))) : ['rifle'];
  if (!out.ownedWeapons.includes('rifle')) out.ownedWeapons.unshift('rifle');
  if (!out.ownedWeapons.includes('pistol')) out.ownedWeapons.push('pistol');
  if (!out.ownedWeapons.includes('knife')) out.ownedWeapons.push('knife');
  if (!WEAPONS[out.equippedWeapon] || !out.ownedWeapons.includes(out.equippedWeapon) || out.equippedWeapon === 'knife') out.equippedWeapon = 'rifle';
  out.settings.cross = { color: '#f3f7fc', size: 8, thick: 2, gap: 7, dot: true, ...(out.settings.cross || {}) };
  out.avatar = (typeof s.avatar === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(s.avatar) && s.avatar.length <= 420000) ? s.avatar : '';
  out.clan.members = Array.isArray(out.clan.members) ? out.clan.members.filter(f => f && (f.id || f.name)).slice(0, 30).map(f => ({ id: String(f.id || '').replace(/\D/g, ''), name: String(f.name || 'Друг').slice(0, 16) })) : [];
  if (!CLAN_EMBLEMS.some(e => e.id === out.clan.emblem)) out.clan.emblem = 's3';
  if (!/^#[0-9a-f]{6}$/i.test(out.clan.color || '')) out.clan.color = '#ff7a1a';
  out.clan.tag = String(out.clan.tag || '').toUpperCase().replace(/[^A-ZА-Я0-9]/g, '').slice(0, 5);
  out.inventory = Array.isArray(s.inventory) ? s.inventory.filter(x => x && x.uid && x.weapon).slice(0, 200).map(x => ({ uid: String(x.uid), skin: String(x.skin || ''), weapon: String(x.weapon), knife: String(x.knife || ''), name: String(x.name || 'Скин'), rarity: ['common','rare','epic','legendary','arcane'].includes(x.rarity) ? x.rarity : 'common', col: String(x.col || 'winter'), c: Array.isArray(x.c) && x.c.length === 4 ? x.c.slice(0, 4).map(String) : ['#333333','#888888','#dddddd','#111111'], statTrak: !!x.statTrak, kills: Math.max(0, +x.kills || 0) })) : [];
  out.equippedItem = typeof s.equippedItem === 'string' ? s.equippedItem : '';
  out.casesOpened = Math.max(0, +s.casesOpened || 0);
  out.battlePass = { xp: Math.max(0, +((s.battlePass && s.battlePass.xp) || 0)), claimed: Array.isArray(s.battlePass && s.battlePass.claimed) ? Array.from(new Set(s.battlePass.claimed.map(Number).filter(n => n >= 1 && n <= 6))) : [] };
  return out;
}
let SAVE = loadSave();
const saveNow = () => { Store.write(SAVE); };

function addXpToSave(xp) {
  let gain = Math.max(0, Math.round(xp));
  if (SAVE.clan.tag) gain = Math.round(gain * 1.05);
  SAVE.xp += gain;
  while (SAVE.xp >= xpNeedFor(SAVE.level)) {
    SAVE.xp -= xpNeedFor(SAVE.level);
    SAVE.level++;
  }
  if (SAVE.clan) SAVE.clan.xp = (SAVE.clan.xp || 0) + Math.round(gain * 0.25);
  return gain;
}
function coinBonus(base) {
  return Math.round(base * (SAVE.clan.tag ? 1.1 : 1));
}

/* ---------- звук (процедурный WebAudio) ---------- */
const Sound = (() => {
  let ctx = null, master = null, noiseBuf = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = (SAVE.settings.volume / 100) * 0.55;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }
  function noiseSource(dur, curve) {
    const c = ctx;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const k = 1 - i / len;
      d[i] = (Math.random() * 2 - 1) * (curve ? Math.pow(k, curve) : k);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    return src;
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (!ensure()) return;
    const c = ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), c.currentTime + dur);
    g.gain.setValueAtTime(gain == null ? 0.2 : gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g); g.connect(master);
    o.start(); o.stop(c.currentTime + dur + 0.02);
  }
  function noiseBurst(dur, filterType, freq, gain, q) {
    if (!ensure()) return;
    const c = ctx, src = noiseSource(dur, 1.2), f = c.createBiquadFilter(), g = c.createGain();
    f.type = filterType || 'lowpass';
    f.frequency.value = freq || 800;
    f.Q.value = q || 0.8;
    g.gain.setValueAtTime(gain == null ? 0.25 : gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start();
  }
  const api = {
    resume() { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); },
    volume(v) { if (master) master.gain.value = (v / 100) * 0.55; },
    shot(ads) {
      if (!ensure()) return;
      noiseBurst(0.15, 'bandpass', ads ? 1900 : 1400, ads ? 0.46 : 0.54, 0.7);
      noiseBurst(0.05, 'highpass', 3200, 0.24, 0.6);
      tone(ads ? 105 : 92, 0.11, 'sawtooth', 0.17, 48);
    },
    enemyShot(dist) {
      if (!ensure()) return;
      const k = clamp(1 - (dist || 10) / 42, 0.18, 1);
      noiseBurst(0.2, 'lowpass', 950, 0.26 * k, 0.7);
      tone(74, 0.16, 'sawtooth', 0.1 * k, 42);
    },
    hit() { tone(1240, 0.055, 'square', 0.12, 980); },
    kill() { tone(760, 0.08, 'triangle', 0.16); setTimeout(() => { if (ctx) tone(1280, 0.13, 'triangle', 0.14); }, 65); },
    hurt() { noiseBurst(0.24, 'lowpass', 420, 0.34, 0.8); tone(74, 0.16, 'sine', 0.2, 45); },
    reload() { tone(330, 0.05, 'square', 0.1); noiseBurst(0.06, 'bandpass', 1800, 0.12, 1.2); setTimeout(() => { if (ctx) tone(220, 0.07, 'square', 0.1); }, 420); },
    reloadDone() { setTimeout(() => { if (ctx) { tone(520, 0.05, 'square', 0.11); tone(760, 0.06, 'square', 0.08); } }, 150); },
    empty() { tone(880, 0.03, 'square', 0.08); setTimeout(() => { if (ctx) tone(620, 0.03, 'square', 0.06); }, 55); },
    ui() { tone(880, 0.035, 'sine', 0.05); },
    step() { noiseBurst(0.08, 'lowpass', 240, 0.09, 0.6); },
    jump() { noiseBurst(0.09, 'lowpass', 380, 0.08, 0.6); },
    roundStart() { tone(520, 0.11, 'sine', 0.13); setTimeout(() => { if (ctx) tone(780, 0.17, 'sine', 0.12); }, 115); },
    roundWin() { tone(620, 0.1, 'triangle', 0.13); setTimeout(() => { if (ctx) tone(830, 0.12, 'triangle', 0.12); setTimeout(() => { if (ctx) tone(1080, 0.18, 'triangle', 0.11); }, 110); }, 110); },
    lose() { tone(320, 0.45, 'sawtooth', 0.15, 160); setTimeout(() => { if (ctx) tone(170, 0.65, 'sawtooth', 0.13, 90); }, 170); }
  };
  return api;
})();

/* ---------- тосты ---------- */
function toast(text, ms, cls) {
  const wrap = $('#toastWrap');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast' + (cls ? ' ' + cls : '');
  el.textContent = text;
  wrap.appendChild(el);
  while (wrap.children.length > 4) wrap.removeChild(wrap.firstChild);
  const life = ms || 2400;
  setTimeout(() => { el.style.transition = 'opacity .28s,transform .28s'; el.style.opacity = '0'; el.style.transform = 'translateX(14px)'; }, Math.max(300, life - 300));
  setTimeout(() => el.remove(), life + 50);
}

/* =========================================================
   МАТЕМАТИКА
   ========================================================= */
const M4 = {
  create() { return new Float32Array(16); },
  perspective(o, fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    o[0] = f / aspect; o[1] = 0; o[2] = 0; o[3] = 0;
    o[4] = 0; o[5] = f; o[6] = 0; o[7] = 0;
    o[8] = 0; o[9] = 0; o[10] = (far + near) * nf; o[11] = -1;
    o[12] = 0; o[13] = 0; o[14] = 2 * far * near * nf; o[15] = 0;
    return o;
  },
  lookAt(o, eye, center, up) {
    let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
    o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
    o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
    o[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    o[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    o[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    o[15] = 1;
    return o;
  },
  mul(o, a, b) {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    for (let i = 0; i < 4; i++) {
      const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
      o[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      o[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      o[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      o[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    }
    return o;
  },
  model(o, tx, ty, tz, sx, sy, sz, rotY) {
    const c = Math.cos(rotY || 0), s = Math.sin(rotY || 0);
    o[0] = c * sx; o[1] = 0; o[2] = -s * sx; o[3] = 0;
    o[4] = 0; o[5] = sy; o[6] = 0; o[7] = 0;
    o[8] = s * sz; o[9] = 0; o[10] = c * sz; o[11] = 0;
    o[12] = tx; o[13] = ty; o[14] = tz; o[15] = 1;
    return o;
  },
  modelEuler(o, tx, ty, tz, sx, sy, sz, rx, ry, rz) {
    const a = Math.cos(rx || 0), b = Math.sin(rx || 0);
    const c = Math.cos(ry || 0), d = Math.sin(ry || 0);
    const e = Math.cos(rz || 0), f = Math.sin(rz || 0);
    const r00 = c * e + d * b * f, r01 = -c * f + d * b * e, r02 = d * a;
    const r10 = a * f, r11 = a * e, r12 = -b;
    const r20 = -d * e + c * b * f, r21 = d * f + c * b * e, r22 = c * a;
    o[0] = r00 * sx; o[1] = r10 * sx; o[2] = r20 * sx; o[3] = 0;
    o[4] = r01 * sy; o[5] = r11 * sy; o[6] = r21 * sy; o[7] = 0;
    o[8] = r02 * sz; o[9] = r12 * sz; o[10] = r22 * sz; o[11] = 0;
    o[12] = tx; o[13] = ty; o[14] = tz; o[15] = 1;
    return o;
  },
  project(vp, p, W, H) {
    const x = p[0], y = p[1], z = p[2];
    const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
    const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
    const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (cw <= 0.001) return null;
    return [(cx / cw * 0.5 + 0.5) * W, (1 - (cy / cw * 0.5 + 0.5)) * H, cw];
  }
};

/* =========================================================
   WEBGL-РЕНДЕРЕР (свет, туман, неон и градиентное небо)
   ========================================================= */
const VS = `
attribute vec3 aPos;
attribute vec3 aNorm;
attribute vec4 aColor;
uniform mat4 uVP;
uniform mat4 uM;
uniform vec3 uEye;
varying vec3 vN;
varying vec4 vColor;
varying float vDist;
void main(){
  vec4 wp = uM * vec4(aPos, 1.0);
  vN = mat3(uM) * aNorm;
  vColor = aColor;
  vDist = length(wp.xyz - uEye);
  gl_Position = uVP * wp;
}`;

const FS = `
precision mediump float;
varying vec3 vN;
varying vec4 vColor;
varying float vDist;
uniform vec3 uColor;
uniform vec3 uFog;
uniform vec3 uLight;
uniform vec3 uFill;
uniform vec3 uS1;
uniform vec3 uS2;
uniform vec3 uSH;
uniform vec3 uSG;
uniform float uFogAmt;
uniform float uEmissive;
uniform float uRainbow;
uniform float uTime;
void main(){
  vec3 n = normalize(vN);
  vec3 L = normalize(uLight);
  float diff = max(dot(n, L), 0.0);
  float back = max(dot(n, -L), 0.0) * 0.22;
  float fill = max(dot(n, normalize(uFill)), 0.0) * 0.28;
  float amb = 0.40 + 0.22 * clamp(n.y, 0.0, 1.0);
  float slot = vColor.a;
  vec3 baseCol;
  if (slot < 0.5) baseCol = uColor * vColor.rgb;
  else if (slot < 1.5) baseCol = uS1;
  else if (slot < 2.5) baseCol = uS2;
  else if (slot < 3.5) baseCol = uSH;
  else baseCol = uSG;
  if (uRainbow > 0.5) {
    float hue = uTime * 0.35 + vN.x * 0.45 + vN.y * 0.35 + vN.z * 0.45 + slot * 0.17;
    baseCol = 0.52 + 0.48 * cos(6.28318 * (hue + vec3(0.0, 0.33, 0.67)));
  }
  vec3 c = baseCol * (amb + diff * 0.84 + back + fill);
  float fog = clamp((vDist - 16.0) / 70.0, 0.0, 1.0) * uFogAmt * (1.0 - uEmissive * 0.6);
  c = mix(c, uFog, fog);
  c = mix(c, baseCol * 1.18 + 0.035, uEmissive);
  gl_FragColor = vec4(c, 1.0);
}`;

const SKY_VS = `
attribute vec2 aP;
varying float vY;
void main(){ vY = aP.y; gl_Position = vec4(aP, 0.999, 1.0); }`;

const SKY_FS = `
precision mediump float;
varying float vY;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform float uShift;
void main(){
  float y = clamp(vY * 0.5 + 0.5 + uShift, 0.0, 1.0);
  vec3 c = mix(uHorizon, uTop, smoothstep(0.30, 0.96, y));
  float band = exp(-abs(y - 0.47) * 12.0);
  c += uSun * band * 0.42;
  gl_FragColor = vec4(c, 1.0);
}`;

class Renderer {
  constructor(canvas, fogColor) {
    this.canvas = canvas;
    this.fog = (fogColor || [0.055, 0.075, 0.105]).slice();
    this.skyTop = [0.03, 0.05, 0.085];
    this.sun = [0.42, 0.23, 0.10];
    this.fill = [0.18, 0.32, 0.58];
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' }) ||
      canvas.getContext('experimental-webgl');
    this.gl = gl;
    this.ok = !!gl;
    if (!gl) return;
    this.prog = this._program(VS, FS);
    this.skyProg = this._program(SKY_VS, SKY_FS);
    if (!this.prog) { this.ok = false; return; }
    this.aPos = gl.getAttribLocation(this.prog, 'aPos');
    this.aNorm = gl.getAttribLocation(this.prog, 'aNorm');
    this.aColor = gl.getAttribLocation(this.prog, 'aColor');
    this.uVP = gl.getUniformLocation(this.prog, 'uVP');
    this.uM = gl.getUniformLocation(this.prog, 'uM');
    this.uColor = gl.getUniformLocation(this.prog, 'uColor');
    this.uEye = gl.getUniformLocation(this.prog, 'uEye');
    this.uFog = gl.getUniformLocation(this.prog, 'uFog');
    this.uLight = gl.getUniformLocation(this.prog, 'uLight');
    this.uFill = gl.getUniformLocation(this.prog, 'uFill');
    this.uFogAmt = gl.getUniformLocation(this.prog, 'uFogAmt');
    this.uEmissive = gl.getUniformLocation(this.prog, 'uEmissive');
    this.uRainbow = gl.getUniformLocation(this.prog, 'uRainbow');
    this.uTime = gl.getUniformLocation(this.prog, 'uTime');
    this.perfScale = 1;
    this.uS1 = gl.getUniformLocation(this.prog, 'uS1');
    this.uS2 = gl.getUniformLocation(this.prog, 'uS2');
    this.uSH = gl.getUniformLocation(this.prog, 'uSH');
    this.uSG = gl.getUniformLocation(this.prog, 'uSG');
    this.models = {};
    this.boundMesh = null;
    if (this.skyProg) {
      this.aSky = gl.getAttribLocation(this.skyProg, 'aP');
      this.uSkyTop = gl.getUniformLocation(this.skyProg, 'uTop');
      this.uSkyHorizon = gl.getUniformLocation(this.skyProg, 'uHorizon');
      this.uSkySun = gl.getUniformLocation(this.skyProg, 'uSun');
      this.uSkyShift = gl.getUniformLocation(this.skyProg, 'uShift');
      this.skyVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    }
    this.mesh = this._box();
    this.VP = M4.create();
    this.model = M4.create();
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(this.fog[0], this.fog[1], this.fog[2], 1);
  }
  _program(vsSrc, fsSrc) {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn('Shader error:', gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const vs = sh(gl.VERTEX_SHADER, vsSrc), fs = sh(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.warn('Program error:', gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  }
  _box() {
    const gl = this.gl;
    const p = [
      -0.5, -0.5, 0.5, 0, 0, 1, 0.5, -0.5, 0.5, 0, 0, 1, 0.5, 0.5, 0.5, 0, 0, 1, -0.5, 0.5, 0.5, 0, 0, 1,
      0.5, -0.5, -0.5, 0, 0, -1, -0.5, -0.5, -0.5, 0, 0, -1, -0.5, 0.5, -0.5, 0, 0, -1, 0.5, 0.5, -0.5, 0, 0, -1,
      -0.5, 0.5, 0.5, 0, 1, 0, -0.5, 0.5, -0.5, 0, 1, 0, 0.5, 0.5, -0.5, 0, 1, 0, 0.5, 0.5, 0.5, 0, 1, 0,
      -0.5, -0.5, -0.5, 0, -1, 0, -0.5, -0.5, 0.5, 0, -1, 0, 0.5, -0.5, 0.5, 0, -1, 0, 0.5, -0.5, -0.5, 0, -1, 0,
      0.5, -0.5, 0.5, 1, 0, 0, 0.5, -0.5, -0.5, 1, 0, 0, 0.5, 0.5, -0.5, 1, 0, 0, 0.5, 0.5, 0.5, 1, 0, 0,
      -0.5, -0.5, -0.5, -1, 0, 0, -0.5, -0.5, 0.5, -1, 0, 0, -0.5, 0.5, 0.5, -1, 0, 0, -0.5, 0.5, -0.5, -1, 0, 0
    ];
    const idx = [];
    for (let f = 0; f < 6; f++) {
      const b = f * 4;
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const p10 = [];
    for (let i = 0; i < p.length; i += 6) p10.push(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5], 1, 1, 1, 0);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(p10), gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return { vbo, ibo, count: idx.length, key: 'box' };
  }
  setLook(meta) {
    if (!meta) return;
    if (Array.isArray(meta.fog)) this.fog = meta.fog.slice();
    if (Array.isArray(meta.sky)) this.skyTop = meta.sky.slice();
    const acc = hexToRgb(meta.accent || '#ff7a1a').map(v => v / 255);
    this.sun = [acc[0] * 0.40 + 0.04, acc[1] * 0.24 + 0.03, acc[2] * 0.14 + 0.02];
  }
  resize() {
    if (!this.ok) return;
    const c = this.canvas;
    const q = (SAVE.settings && SAVE.settings.quality) || 'medium';
    const baseCap = q === 'low' ? 0.62 : (q === 'medium' ? 0.82 : 1.05);
    const cap = Math.max(0.45, baseCap * (this.perfScale || 1));
    const dpr = Math.min(window.devicePixelRatio || 1, cap);
    const w = Math.max(1, Math.floor(c.clientWidth * dpr));
    const h = Math.max(1, Math.floor(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.gl.viewport(0, 0, w, h);
  }
  begin(eye, yaw, pitch, fovDeg) {
    if (!this.ok) return null;
    const gl = this.gl;
    const W = this.canvas.width, H = this.canvas.height;
    if (!W || !H) return null;
    const asp = W / H;
    const cosP = Math.cos(pitch);
    const fx = Math.sin(yaw) * cosP, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cosP;
    const P = M4.perspective(M4.create(), (fovDeg * Math.PI / 180), asp, 0.06, 240);
    const V = M4.lookAt(M4.create(), eye, [eye[0] + fx, eye[1] + fy, eye[2] + fz], [0, 1, 0]);
    M4.mul(this.VP, P, V);

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clearColor(this.fog[0], this.fog[1], this.fog[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    if (this.skyProg) {
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.useProgram(this.skyProg);
      gl.uniform3fv(this.uSkyTop, new Float32Array(this.skyTop));
      gl.uniform3fv(this.uSkyHorizon, new Float32Array(this.fog));
      gl.uniform3fv(this.uSkySun, new Float32Array(this.sun));
      gl.uniform1f(this.uSkyShift, clamp(Math.sin(pitch) * 0.85, -0.55, 0.55));
      gl.bindBuffer(gl.ARRAY_BUFFER, this.skyVbo);
      gl.enableVertexAttribArray(this.aSky);
      gl.vertexAttribPointer(this.aSky, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disableVertexAttribArray(this.aSky);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
    }

    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.uVP, false, this.VP);
    gl.uniform3fv(this.uEye, new Float32Array(eye));
    gl.uniform3fv(this.uFog, new Float32Array(this.fog));
    gl.uniform3fv(this.uLight, new Float32Array([0.45, 0.86, 0.35]));
    gl.uniform3fv(this.uFill, new Float32Array(this.fill));
    gl.uniform1f(this.uFogAmt, 0.92);
    gl.uniform1f(this.uEmissive, 0);
    if (this.uRainbow) gl.uniform1f(this.uRainbow, 0);
    if (this.uTime) gl.uniform1f(this.uTime, performance.now() * 0.001);
    this._bindMesh(this.mesh);
    return { W, H };
  }
  _bindMesh(mesh) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
    gl.enableVertexAttribArray(this.aPos);
    gl.vertexAttribPointer(this.aPos, 3, gl.FLOAT, false, 40, 0);
    gl.enableVertexAttribArray(this.aNorm);
    gl.vertexAttribPointer(this.aNorm, 3, gl.FLOAT, false, 40, 12);
    gl.enableVertexAttribArray(this.aColor);
    gl.vertexAttribPointer(this.aColor, 4, gl.FLOAT, false, 40, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
    this.boundMesh = mesh;
  }
  setRainbow(on) {
    if (!this.ok) return;
    if (this.uRainbow) this.gl.uniform1f(this.uRainbow, on ? 1 : 0);
    if (this.uTime) this.gl.uniform1f(this.uTime, performance.now() * 0.001);
  }
  setPalette(s1, s2, sh, sg) {
    if (!this.ok) return;
    const gl = this.gl;
    gl.useProgram(this.prog);
    gl.uniform3f(this.uS1, s1[0], s1[1], s1[2]);
    gl.uniform3f(this.uS2, s2[0], s2[1], s2[2]);
    gl.uniform3f(this.uSH, sh[0], sh[1], sh[2]);
    gl.uniform3f(this.uSG, sg[0], sg[1], sg[2]);
  }
  _b64Bytes(b64) {
    const bin = atob(b64 || '');
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  _getModelPart(key, part) {
    const src = window.SS3_MODELS && window.SS3_MODELS[key];
    if (!src) return null;
    if (!this.models[key]) this.models[key] = {};
    let mesh = this.models[key][part.name];
    if (mesh) return mesh;
    const gl = this.gl;
    const vb = this._b64Bytes(part.v), ib = this._b64Bytes(part.i);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vb.buffer, 0, Math.floor(vb.byteLength / 4)), gl.STATIC_DRAW);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ib.buffer, 0, Math.floor(ib.byteLength / 2)), gl.STATIC_DRAW);
    mesh = { vbo, ibo, count: part.count, key: key + ':' + part.name };
    this.models[key][part.name] = mesh;
    this.boundMesh = null;
    return mesh;
  }
  drawModelPart(key, part, matrix, tint) {
    if (!this.ok) return false;
    const mesh = this._getModelPart(key, part);
    if (!mesh) return false;
    const gl = this.gl;
    if (this.boundMesh !== mesh) this._bindMesh(mesh);
    gl.uniformMatrix4fv(this.uM, false, matrix);
    if (tint) gl.uniform3f(this.uColor, tint[0], tint[1], tint[2]); else gl.uniform3f(this.uColor, 1, 1, 1);
    gl.uniform1f(this.uEmissive, 0);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    return true;
  }
  // Коробка, привязанная к произвольной матрице (наклейки на оружии, детали модели)
  boxMat(mat, lx, ly, lz, sx, sy, sz, col, emissive) {
    if (!this.ok || !mat) return;
    const gl = this.gl;
    if (this.boundMesh !== this.mesh) this._bindMesh(this.mesh);
    const loc = M4.modelEuler(M4.create(), lx || 0, ly || 0, lz || 0, sx, sy, sz, 0, 0, 0);
    const out = M4.create();
    M4.mul(out, mat, loc);
    gl.uniformMatrix4fv(this.uM, false, out);
    gl.uniform3f(this.uColor, col[0], col[1], col[2]);
    gl.uniform1f(this.uEmissive, emissive || 0);
    gl.drawElements(gl.TRIANGLES, this.mesh.count, gl.UNSIGNED_SHORT, 0);
  }
  box(x, y, z, sx, sy, sz, col, rotY, emissive) {
    if (!this.ok) return;
    const gl = this.gl;
    if (this.boundMesh !== this.mesh) this._bindMesh(this.mesh);
    M4.model(this.model, x, y, z, sx, sy, sz, rotY || 0);
    gl.uniformMatrix4fv(this.uM, false, this.model);
    gl.uniform3f(this.uColor, col[0], col[1], col[2]);
    gl.uniform1f(this.uEmissive, emissive || 0);
    gl.drawElements(gl.TRIANGLES, this.mesh.count, gl.UNSIGNED_SHORT, 0);
  }
  boxRot(x, y, z, sx, sy, sz, col, rx, ry, rz, emissive) {
    if (!this.ok) return;
    const gl = this.gl;
    if (this.boundMesh !== this.mesh) this._bindMesh(this.mesh);
    M4.modelEuler(this.model, x, y, z, sx, sy, sz, rx || 0, ry || 0, rz || 0);
    gl.uniformMatrix4fv(this.uM, false, this.model);
    gl.uniform3f(this.uColor, col[0], col[1], col[2]);
    gl.uniform1f(this.uEmissive, emissive || 0);
    gl.drawElements(gl.TRIANGLES, this.mesh.count, gl.UNSIGNED_SHORT, 0);
  }
  // Отрисовка оружия/рук от первого лица в пространстве камеры (x вправо, y вверх, z назад).
  beginView(fovDeg) {
    if (!this.ok) return false;
    const gl = this.gl;
    const W = this.canvas.width, H = this.canvas.height;
    if (!W || !H) return false;
    const P = M4.perspective(M4.create(), ((fovDeg || 70) * Math.PI / 180), W / H, 0.02, 12);
    gl.uniformMatrix4fv(this.uVP, false, P);
    gl.uniform3fv(this.uEye, new Float32Array([0, 0, 0]));
    gl.uniform1f(this.uFogAmt, 0);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    if (this.uRainbow) gl.uniform1f(this.uRainbow, 0);
    if (this.uTime) gl.uniform1f(this.uTime, performance.now() * 0.001);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    this.viewP = P;
    return true;
  }
  dispose() {
    try {
      const ext = this.gl && this.gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    } catch (e) {}
    this.ok = false;
  }
}

/* ---------- общая отрисовка карты ---------- */
function drawFloor(r, map) {
  const s = map.size - 0.6, step = 3;
  const n = Math.ceil((s * 2) / step);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = -s + step / 2 + i * step;
      const z = -s + step / 2 + j * step;
      const col = (i + j) % 2 ? COL.floorA : COL.floorB;
      r.box(x, -0.05, z, step, 0.1, step, col, 0, 0);
    }
  }
}
function nearColor(a, b, tol) {
  return Math.abs(a[0] - b[0]) < tol && Math.abs(a[1] - b[1]) < tol && Math.abs(a[2] - b[2]) < tol;
}
function drawDecor(r, map) {
  for (const d of map.decor) {
    const glow = (nearColor(d.color, COL.cyan, 0.06) || nearColor(d.color, COL.accent, 0.06) || nearColor(d.color, COL.accent2, 0.06)) ? 0.72 : 0;
    r.box(d.x, d.y, d.z, d.w, d.h, d.d, d.color, d.rot || 0, glow);
  }
}

/* ---------- SVG-пушка для интерфейса ---------- */
function gunSvg(skin, prefix) {
  const p = prefix || ('g_' + skin.id);
  return `<svg viewBox="0 0 640 240" role="img" aria-label="Винтовка S3-AK, скин ${escAttr(skin.name)}">
  <defs>
    <linearGradient id="${p}_body" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${skin.hi}"/><stop offset="0.38" stop-color="${skin.c2}"/><stop offset="1" stop-color="${skin.c1}"/>
    </linearGradient>
    <linearGradient id="${p}_dark" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#39414f"/><stop offset="1" stop-color="#12161d"/>
    </linearGradient>
    <linearGradient id="${p}_lens" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#d8fbff"/><stop offset="0.5" stop-color="#38d0ff"/><stop offset="1" stop-color="#0f4763"/>
    </linearGradient>
    <filter id="${p}_sh" x="-20%" y="-30%" width="140%" height="170%">
      <feDropShadow dx="0" dy="12" stdDeviation="9" flood-color="#000" flood-opacity="0.55"/>
    </filter>
  </defs>
  <g filter="url(#${p}_sh)">
    <path d="M14 119 L25 112 L47 180 L32 185 Z" fill="#0e1218"/>
    <path d="M20 116 L98 94 L112 150 L42 178 Z" fill="url(#${p}_body)"/>
    <path d="M30 121 L92 104 L96 116 L34 134 Z" fill="${skin.hi}" opacity=".28"/>
    <path d="M46 156 L104 136 L107 146 L50 167 Z" fill="${skin.c2}" opacity=".8"/>
    <path d="M262 88 L488 76 L502 114 L296 130 Z" fill="url(#${p}_body)"/>
    <path d="M294 116 L486 104 L489 113 L298 126 Z" fill="${skin.hi}" opacity=".55"/>
    <g fill="#0b0f15" opacity=".82">
      <path d="M324 95 l5 -1 l6 16 l-5 1 Z"/><path d="M350 93 l5 -1 l6 16 l-5 1 Z"/>
      <path d="M376 92 l5 -1 l6 16 l-5 1 Z"/><path d="M402 90 l5 -1 l6 16 l-5 1 Z"/>
    </g>
    <path d="M294 68 L486 57 L490 67 L298 78 Z" fill="url(#${p}_dark)"/>
    <rect x="479" y="89" width="122" height="14" rx="2" fill="url(#${p}_dark)"/>
    <rect x="500" y="92" width="84" height="3" fill="#7f8ea3" opacity=".45"/>
    <path d="M554 73 L568 72 L570 88 L552 89 Z" fill="#1a2029"/>
    <path d="M598 83 L632 81 L639 94 L632 113 L598 108 Z" fill="url(#${p}_dark)"/>
    <path d="M606 88 L632 87" stroke="#7e8ea3" stroke-width="2" opacity=".6"/>
    <path d="M92 91 L289 77 L309 132 L113 148 Z" fill="url(#${p}_body)"/>
    <path d="M118 75 L282 66 L284 75 L120 85 Z" fill="url(#${p}_dark)"/>
    <g fill="#0b0f15">
      <rect x="128" y="71" width="7" height="7" rx="1"/><rect x="148" y="69" width="7" height="7" rx="1"/>
      <rect x="168" y="68" width="7" height="7" rx="1"/><rect x="188" y="67" width="7" height="7" rx="1"/>
      <rect x="208" y="66" width="7" height="7" rx="1"/><rect x="228" y="65" width="7" height="7" rx="1"/>
    </g>
    <rect x="190" y="96" width="54" height="14" rx="2" fill="#0a0e14"/>
    <rect x="195" y="99" width="42" height="3" fill="#55647a" opacity=".55"/>
    <path d="M138 144 L278 134 L281 142 L142 152 Z" fill="#0b0f15" opacity=".55"/>
    <text x="132" y="126" font-family="Bahnschrift, Segoe UI, sans-serif" font-size="17" font-weight="800" fill="${skin.hi}" opacity=".85">S3</text>
    <rect x="210" y="55" width="92" height="11" rx="2" fill="url(#${p}_dark)"/>
    <path d="M216 36 L294 31 L302 61 L223 66 Z" fill="url(#${p}_dark)"/>
    <path d="M280 39 L292 38 L297 58 L286 59 Z" fill="url(#${p}_lens)"/>
    <path d="M222 39 L275 36 L277 42 L224 45 Z" fill="#98a7ba" opacity=".3"/>
    <path d="M232 66 L284 63 L286 69 L234 72 Z" fill="#1a222d"/>
    <path d="M168 147 L248 138 Q268 178 240 224 L172 229 Q198 182 168 147 Z" fill="url(#${p}_body)"/>
    <path d="M244 143 Q262 181 237 221 L225 222 Q248 181 231 141 Z" fill="${skin.hi}" opacity=".42"/>
    <path d="M194 184 L228 180" stroke="#0d1117" stroke-width="3" opacity=".45"/>
    <path d="M190 202 L234 197" stroke="#0d1117" stroke-width="3" opacity=".4"/>
    <path d="M116 146 L160 142 L143 210 L99 218 Z" fill="url(#${p}_dark)"/>
    <path d="M123 152 L140 150 L127 203 L111 207 Z" fill="${skin.c2}" opacity=".33"/>
    <path d="M156 148 Q180 170 207 146" fill="none" stroke="#141a22" stroke-width="6" stroke-linecap="round"/>
    <path d="M172 155 L184 155 L178 172 L168 170 Z" fill="#1a2029"/>
    <circle cx="252" cy="62" r="2.5" fill="#ff5d68"/>
  </g>
</svg>`;
}

/* =========================================================
   СЕТЬ (WebSocket: лобби, комнаты, бой)
   ========================================================= */
const Net = (() => {
  let ws = null, status = 'offline', id = null, online = 0;
  const ROOM_IDS = ['core', 'port', 'dunes', 'sakura', 'sandstone', 'mirage', 'bazar', 'depot', 'fortress', 'sandstone4', 'dust'];
  let rooms = { core: 0, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0 , sandstone4: 0 , dust: 0 };
  let players = [], lobbyChat = [];
  let lobbies = [], friendIds = [], friendProfiles = [];
  let reconnectTimer = null, shouldRun = false, attempts = 0;
  let pending = null, handler = null, uiCb = null;
  const waiters = [];
  const MAX_CHAT = 80;

  function normalizeServerUrl(input) {
    let raw = String(input || '').trim();
    if (!raw) return '';
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = (location.protocol === 'https:' ? 'wss://' : 'ws://') + raw.replace(/^\/+/, '');
    let u;
    try { u = new URL(raw); } catch (e) { return ''; }
    if (u.protocol === 'http:') u.protocol = 'ws:';
    else if (u.protocol === 'https:') u.protocol = 'wss:';
    else if (u.protocol !== 'ws:' && u.protocol !== 'wss:') return '';
    let p = u.pathname.replace(/\/+$/i, '');
    if (!p) p = '/ws';
    else if (!/\/ws$/i.test(p)) p = p + '/ws';
    u.pathname = p; u.hash = ''; u.search = '';
    return u.toString().replace(/\/+$/, '');
  }
  function resolveUrl() { return RELAY_URL; }
  function resolveLanUrl() {
    return String(new URLSearchParams(location.search).get('lan') || '').trim();
  }

  /* ---------- публичный онлайн-ретранслятор (MQTT over WebSocket) для APK и GitHub Pages ---------- */
  let relay = null;
  const RELAY_PREFIX = 'standshooter3/v3/';
  const RELAY_URL = 'wss://broker.emqx.io:8084/mqtt';
  const RELAY_URLS = [RELAY_URL];
  const GLOBAL_ROOM_ID = 'global';
  const GLOBAL_ROOM_NAME = 'ЕДИНАЯ СЕТЬ';
  function isRelayMode() { return true; }
  function relayEnsure() {
    if (!relay) relay = { ws: null, online: false, rx: new Uint8Array(0), urlIdx: 0, id: '', clientId: 'ss3c' + Math.random().toString(36).slice(2, 10),
      peers: new Map(), lobbies: new Map(), room: null, self: null, pingTimer: null, latTimer: null, ping: 0, pingTs: 0, presTimer: null, stateTimer: null, resTimer: null, roundTimer: null, mapCache: {}, pktId: 0, subbed: new Set(), pendingSubs: 0, subTimer: null, failNext: false };
    return relay;
  }
  function rUtf8(s) { return new TextEncoder().encode(String(s)); }
  function rStr(s) { const b = rUtf8(s); return [b.length >> 8, b.length & 255, ...b]; }
  function rPkt(type, body) {
    const lens = []; let n = body.length;
    do { let x = n % 128; n = Math.floor(n / 128); if (n > 0) x |= 128; lens.push(x); } while (n > 0);
    const out = new Uint8Array(1 + lens.length + body.length);
    out[0] = type; out.set(lens, 1); out.set(body, 1 + lens.length); return out;
  }
  function relayPublish(topic, obj) {
    const r = relayEnsure();
    if (!r.online || !r.ws || r.ws.readyState !== 1) return false;
    try {
      const tb = rUtf8(topic), pb = rUtf8(JSON.stringify(obj));
      const body = new Uint8Array(2 + tb.length + pb.length);
      body[0] = tb.length >> 8; body[1] = tb.length & 255; body.set(tb, 2); body.set(pb, 2 + tb.length);
      r.ws.send(rPkt(0x30, body)); return true;
    } catch (e) { return false; }
  }
  function relayRoomTopic(rid) { return RELAY_PREFIX + 'room/' + encodeURIComponent(GLOBAL_ROOM_ID); }
  function rSub(topics) {
    const r = relayEnsure();
    if (!r.online || !r.ws || r.ws.readyState !== 1) return;
    const arr = Array.isArray(topics) ? topics : [topics];
    for (const tp of arr) {
      if (!tp || r.subbed.has(tp)) continue;
      const tb = rUtf8(tp), pid = (r.pktId = ((r.pktId || 0) % 65535) + 1);
      const body = new Uint8Array(2 + 2 + tb.length + 1);
      body[0] = pid >> 8; body[1] = pid & 255; body[2] = tb.length >> 8; body[3] = tb.length & 255; body.set(tb, 4); body[4 + tb.length] = 0;
      try { r.ws.send(rPkt(0x82, body)); r.subbed.add(tp); r.pendingSubs++; } catch (e) {}
    }
    if (r.pendingSubs > 0 && !r.subTimer) {
      r.subTimer = setTimeout(() => {
        r.subTimer = null;
        if (r.pendingSubs > 0 && r.ws && r.ws.readyState === 1) { r.failNext = true; try { r.ws.close(); } catch (e) {} }
      }, 3500);
    }
  }
  function relayMap(mapId) {
    const r = relayEnsure(), id = MAPS[mapId] ? mapId : 'core';
    if (!r.mapCache[id]) r.mapCache[id] = buildMap(id);
    return r.mapCache[id];
  }
  function relayPublic(p) {
    const r = relayEnsure();
    const ping = p && p.ping != null && +p.ping > 0 ? Math.round(+p.ping) : ((p && p.id === r.id) ? Math.round(r.ping || 0) : 0);
    return { id: p.id, name: p.name, clan: p.clan || '', level: p.level || 1, skin: p.skin || 'ash', status: p.room ? 'playing' : 'online', map: p.room || SAVE.map || 'core', ping,
      x: +p.x || 0, y: +p.y || 0, z: +p.z || 0, yaw: +p.yaw || 0, pitch: +p.pitch || 0, hp: p.hp == null ? 100 : p.hp, alive: p.alive !== false,
      kills: p.kills || 0, deaths: p.deaths || 0, score: p.score || 0, crouch: !!p.crouch,
      weapon: p.weapon || 'rifle', knife: p.knife || 'kitchen_steel', wskin: p.wskin || 'factory' };
  }
  function relaySelfPublic() { const r = relayEnsure(); return relayPublic(r.self); }
  function relayRoomPeers() {
    const r = relayEnsure(), out = [];
    if (!r.room) return out;
    for (const p of r.room.players.values()) if (p.id !== r.id) out.push(relayPublic(p));
    return out;
  }
  function relayRebuildPresence() {
    const r = relayEnsure(), now = Date.now(), list = [];
    const selfPres = { id: r.id, name: (r.self && r.self.name) || SAVE.name || 'Игрок', clan: (r.self && r.self.clan) || SAVE.clan.tag || '',
      level: (r.self && r.self.level) || 1, skin: (r.self && r.self.skin) || SAVE.equipped || 'ash', ts: now, ping: Math.round(r.ping || 0),
      status: r.room ? 'playing' : 'online', map: r.room ? r.room.mapId : (SAVE.map || 'core') };
    if (r.room && r.room.id === GLOBAL_ROOM_ID) { selfPres.global = true; selfPres.globalMap = r.room.mapId; }
    list.push(selfPres);
    const counts = { core: 0, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0 , sandstone4: 0 , dust: 0 };
    const lobMap = new Map();
    for (const [pid, p] of r.peers) {
      if (now - (p.ts || 0) > 12000) { r.peers.delete(pid); continue; }
      list.push(p);
      if (p.status === 'playing' && counts[p.map] != null) counts[p.map]++;
      if (p.lobbyId) {
        const old = lobMap.get(p.lobbyId) || { id: p.lobbyId, name: p.lobbyName || 'Лобби', map: p.map || 'core', mode: p.lobbyMode || 'custom',
          hostId: pid, hostName: p.name || 'Игрок', count: 0, maxPlayers: p.lobbyMax || 6, target: p.lobbyTarget || 20 };
        old.count++; lobMap.set(p.lobbyId, old);
      }
    }
    if (selfPres.lobbyId) {
      const old = lobMap.get(selfPres.lobbyId) || { id: selfPres.lobbyId, name: selfPres.lobbyName, map: selfPres.map, mode: selfPres.lobbyMode,
        hostId: r.id, hostName: selfPres.name, count: 0, maxPlayers: selfPres.lobbyMax, target: selfPres.lobbyTarget };
      old.count++; lobMap.set(selfPres.lobbyId, old);
    }
    for (const l of lobMap.values()) l.full = l.count >= l.maxPlayers;
    online = list.length; players = list; rooms = counts; lobbies = [];
  }
  function relayPublishPresence() {
    const r = relayEnsure(); if (!r.online) return;
    const selfPres = { t: 'pres', id: r.id, name: (r.self && r.self.name) || SAVE.name || 'Игрок', clan: (r.self && r.self.clan) || SAVE.clan.tag || '',
      level: (r.self && r.self.level) || 1, skin: (r.self && r.self.skin) || SAVE.equipped || 'ash', ts: Date.now(), ping: Math.round(r.ping || 0),
      status: r.room ? 'playing' : 'online', map: r.room ? r.room.mapId : (SAVE.map || 'core') };
    if (r.room && r.room.id === GLOBAL_ROOM_ID) { selfPres.global = true; selfPres.globalMap = r.room.mapId; }
    relayPublish(RELAY_PREFIX + 'presence', selfPres);
    relayRebuildPresence(); emitUi('presence'); emitUi('lobbies');
  }
  function relayPublishState(force) {
    const r = relayEnsure(); if (!r.online || !r.room || !r.self) return;
    const now = performance.now();
    if (!force && now - (r.lastState || 0) < 80) return;
    r.lastState = now;
    relayPublish(relayRoomTopic(GLOBAL_ROOM_ID), { t: 'state', id: r.id, roomId: GLOBAL_ROOM_ID, map: r.room.mapId, global: true, p: relayPublic(r.self) });
  }
  function relayStopTimers() {
    const r = relayEnsure();
    clearInterval(r.pingTimer); clearInterval(r.latTimer); clearInterval(r.presTimer); clearInterval(r.stateTimer);
    r.pingTimer = r.latTimer = r.presTimer = r.stateTimer = null;
    clearTimeout(r.resTimer); clearTimeout(r.roundTimer); r.resTimer = r.roundTimer = null;
  }
  function relayPrepareArrays() {
    const r = relayEnsure(); r.rx = new Uint8Array(0); r.peers = new Map(); r.lobbies = new Map(); r.room = null; r.subbed = new Set(); r.pktId = 0; r.pendingSubs = 0; if (r.subTimer) { clearTimeout(r.subTimer); r.subTimer = null; } r.failNext = false;
    if (r.resTimer) clearTimeout(r.resTimer); if (r.roundTimer) clearTimeout(r.roundTimer); r.resTimer = r.roundTimer = null;
  }
  function relayStartSession() {
    const r = relayEnsure();
    let acc = SAVE.account || {};
    const sid = /^\d{8}$/.test(acc.id || '') ? acc.id : String(Math.floor(10000000 + Math.random() * 89999999));
    r.id = sid; id = sid;
    if (acc.id !== sid || acc.token !== 'relay') { SAVE.account = { id: sid, token: 'relay' }; saveNow(); }
    r.self = { id: sid, name: SAVE.name || 'Игрок', clan: SAVE.clan.tag || '', level: SAVE.level || 1, skin: SAVE.equipped || 'ash',
      hp: 100, alive: true, kills: 0, deaths: 0, score: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, crouch: false, room: null };
    r.peers = new Map(); r.lobbies = new Map(); r.room = null;
    friendIds = (SAVE.relayFriends || []).map(String).filter(x => /^\d{8}$/.test(x));
    friendProfiles = (SAVE.relayFriendProfiles || []).filter(x => x && /^\d{8}$/.test(String(x.id || ''))).map(x => Object.assign({}, x));
    rSub([RELAY_PREFIX + 'presence', RELAY_PREFIX + 'chat', RELAY_PREFIX + 'friend/' + sid, RELAY_PREFIX + 'ping', relayRoomTopic(GLOBAL_ROOM_ID)]);
    handleMessage({ t: 'welcome', id: sid, online: 1, rooms: { core: 0, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0, sandstone4: 0, dust: 0 }, players: [], lobbies: [],
      account: { id: sid, token: 'relay', friends: friendIds.slice(), friendProfiles: friendProfiles.slice() } });
    relayPublishPresence();
    relayStopTimers();
    r.presTimer = setInterval(() => relayPublishPresence(), 2200);
    r.stateTimer = setInterval(() => { if (r.room) relayPublishState(false); relayRebuildPresence(); }, 100);
    r.pingTimer = setInterval(() => { try { if (r.ws && r.ws.readyState === 1) r.ws.send(new Uint8Array([0xC0, 0])); } catch (e) {} }, 25000);
    const sendPing = () => { r.pingTs = Date.now(); relayPublish(RELAY_PREFIX + 'ping', { t: 'ping', from: r.id, ts: r.pingTs }); };
    r.latTimer = setInterval(sendPing, 1500);
    sendPing();
  }
  function relayOnBytes(buf) {
    const r = relayEnsure();
    const merged = new Uint8Array(r.rx.length + buf.length); merged.set(r.rx); merged.set(buf, r.rx.length); r.rx = merged;
    while (r.rx.length >= 2) {
      const first = r.rx[0], type = first >> 4;
      let mult = 1, val = 0, i = 1, byte;
      do { if (i >= r.rx.length) return; byte = r.rx[i++]; val += (byte & 127) * mult; mult *= 128; if (mult > 268435456) { r.rx = new Uint8Array(0); return; } } while (byte & 128);
      const total = i + val; if (r.rx.length < total) return;
      const payload = r.rx.slice(i, total); r.rx = r.rx.slice(total);
      relayPacket(type, first, payload);
    }
  }
  function relayPacket(type, first, payload) {
    const r = relayEnsure();
    if (type === 2) {
      if (!r.ws) return;
      r.online = true; r.urlIdx = 0;
      relayStartSession();
    } else if (type === 9) {
      if (r.pendingSubs > 0) r.pendingSubs--;
      if (r.pendingSubs <= 0 && r.subTimer) { clearTimeout(r.subTimer); r.subTimer = null; }
    } else if (type === 3) {
      if (payload.length < 2) return;
      const tlen = (payload[0] << 8) | payload[1]; let off = 2;
      const topic = new TextDecoder().decode(payload.slice(off, off + tlen)); off += tlen;
      if (((first >> 1) & 3) > 0) off += 2;
      let msg; try { msg = JSON.parse(new TextDecoder().decode(payload.slice(off))); } catch (e) { return; }
      relayOnMessage(topic, msg);
    }
  }
  function relayFindPlayer(pid) {
    const r = relayEnsure(), id = String(pid || '');
    const p = (players || []).find(x => x && String(x.id) === id);
    if (p) return p;
    const q = r.peers.get(id);
    return q ? relayPublic(q) : null;
  }
  function relayAddFriend(fid, p) {
    const r = relayEnsure(), clean = String(fid || '').replace(/\D/g, '');
    if (!/^\d{8}$/.test(clean) || clean === r.id) return;
    if (!friendIds.includes(clean)) friendIds.push(clean);
    const prof = { id: clean, name: (p && p.name) || 'Игрок', clan: (p && p.clan) || '', level: (p && p.level) || 1, skin: (p && p.skin) || 'ash', status: (p && p.status) || 'online', map: (p && p.map) || 'core' };
    friendProfiles = friendProfiles.filter(f => String(f.id) !== clean);
    friendProfiles.push(prof);
    SAVE.relayFriends = friendIds.slice(); SAVE.relayFriendProfiles = friendProfiles.slice(); saveNow();
    emitUi('friend_added', prof);
  }
  function relayOnMessage(topic, m) {
    const r = relayEnsure(); if (!m || typeof m !== 'object') return;
    if (topic === RELAY_PREFIX + 'ping') {
      const nowP = Date.now();
      if (m.t === 'ping') {
        if (m.from === r.id) { if (r.pingTs && m.ts === r.pingTs) r.ping = Math.max(1, Math.min(999, nowP - (+m.ts || nowP))); }
        else if (m.from) relayPublish(RELAY_PREFIX + 'ping', { t: 'pong', from: r.id, to: m.from, ts: m.ts });
      } else if (m.t === 'pong' && m.to === r.id) {
        r.ping = Math.max(1, Math.min(999, nowP - (+m.ts || nowP)));
      }
      return;
    }
    const sender = m.from || m.id || '';
    if (sender && sender === r.id) return;
    if (r.id && topic === RELAY_PREFIX + 'friend/' + r.id && m.t === 'friend_req') {
      const fid = String(m.from || m.id || '').replace(/\D/g, '');
      if (/^\d{8}$/.test(fid) && fid !== r.id && !friendIds.includes(fid) && friendIds.length < 50) {
        relayAddFriend(fid, { name: m.name, clan: m.clan, level: m.level, skin: m.skin, status: 'online' });
      }
      return;
    }
    if (r.id && topic === RELAY_PREFIX + 'friend/' + r.id && m.t === 'invite') {
      emitUi('invite', { from: String(m.from || m.id || ''), fromName: m.name || 'Друг', mode: m.mode || 'ffa', map: m.map || 'core', lobbyId: m.lobbyId || '', lobbyName: m.lobbyName || 'Лобби', maxPlayers: +m.maxPlayers || 0, target: +m.target || 0 });
      return;
    }
    if (topic === RELAY_PREFIX + 'presence' && m.t === 'pres') {
      r.peers.set(m.id, { id: m.id, name: m.name || 'Игрок', clan: m.clan || '', level: m.level || 1, skin: m.skin || 'ash', ts: m.ts || Date.now(), ping: Math.round(+m.ping || 0),
        status: m.status || 'online', map: m.map || 'core', globalMap: MAPS[m.globalMap] ? m.globalMap : null, lobbyId: m.lobbyId || null, lobbyName: m.lobbyName || '', lobbyMode: m.lobbyMode || '', lobbyMax: m.lobbyMax ||6, lobbyTarget: m.lobbyTarget || 20 });
      relayRebuildPresence(); emitUi('presence'); emitUi('lobbies');
      return;
    }
    if (topic === RELAY_PREFIX + 'chat') {
      handleMessage({ t: 'chat', scope: m.scope || 'room', name: m.name || 'Игрок', clan: m.clan || '', from: m.from || 'lobby', text: String(m.text || '').slice(0, 160) });
      return;
    }
    if (topic.indexOf(RELAY_PREFIX + 'room/') !== 0) return;
    const roomId = decodeURIComponent(topic.slice((RELAY_PREFIX + 'room/').length));
    if (!r.room || r.room.id !== roomId) {
      // чужой комнате не отвечаем
      return;
    }
    const room = r.room;
    if (m.t === 'join') {
      const p = m.player || { id: m.id, name: m.name || 'Игрок' };
      if (p.id && p.id !== r.id) {
        const old = room.players.get(p.id);
        room.players.set(p.id, Object.assign(old || {}, p, { ts: Date.now() }));
        if (!old) handleMessage({ t: 'player_join', player: relayPublic(p) });
        relayPublishState(true);
      }
    } else if (m.t === 'state') {
      const p = m.p; if (!p || !p.id || p.id === r.id) return;
      const old = room.players.get(p.id);
      if (!old) { room.players.set(p.id, Object.assign({}, p, { ts: Date.now() })); handleMessage({ t: 'player_join', player: p }); }
      else Object.assign(old, p, { ts: Date.now() });
      const list = [];
      for (const q of room.players.values()) if (q.id !== r.id) list.push(q);
      handleMessage({ t: 'snapshot', players: list });
    } else if (m.t === 'leave') {
      const pid = m.id; if (!pid) return;
      room.players.delete(pid);
      const list = []; for (const q of room.players.values()) if (q.id !== r.id) list.push(relayPublic(q));
      handleMessage({ t: 'snapshot', players: list });
    } else if (m.t === 'shot') {
      handleMessage({ t: 'shot', id: m.from, shooterId: m.from, from: m.fromPos, to: m.to, hit: m.hit || null, head: !!m.head });
    } else if (m.t === 'hit') {
      const fromName = m.fromName || 'Соперник';
      if (m.targetId === r.id) {
        r.self.hp = m.hpLeft == null ? Math.max(0, r.self.hp - (m.dmg || 0)) : Math.max(0, m.hpLeft);
        handleMessage({ t: 'damaged', by: m.from, byName: fromName, dmg: m.dmg || 0, hp: r.self.hp, dir: [0, 0, 0] });
        if (m.killed) {
          r.self.alive = false; r.self.hp = 0; r.self.deaths = (r.self.deaths || 0) + 1;
          handleMessage({ t: 'player_died', killerId: m.from, killerName: fromName, victimId: r.id, victimName: r.self.name, head: !!m.head, weapon: m.weapon });
          relayPublishState(true);
          if (r.resTimer) clearTimeout(r.resTimer);
          r.resTimer = setTimeout(() => {
            if (!r.room) return;
            const map = relayMap(r.room.mapId); const sp = map.spawns[Math.floor(Math.random() * map.spawns.length)] || { x: 0, z: 0, yaw: 0 };
            r.self.x = sp.x; r.self.z = sp.z; r.self.yaw = sp.yaw || 0; r.self.hp = 100; r.self.alive = true;
            handleMessage({ t: 'respawn', x: sp.x, z: sp.z, yaw: sp.yaw || 0, hp: 100 });
            relayPublishState(true);
          }, 3500);
        }
      } else {
        const vp = room.players.get(m.targetId);
        if (vp) {
          vp.hp = m.hpLeft == null ? Math.max(0, (vp.hp || 0) - (m.dmg || 0)) : Math.max(0, m.hpLeft);
          if (m.killed) { vp.alive = false; vp.hp = 0; vp.deaths = (vp.deaths || 0) + 1; }
          handleMessage({ t: 'player_died', killerId: m.from, killerName: m.fromName || 'Игрок', victimId: m.targetId, victimName: vp.name || m.targetName || 'Игрок', head: !!m.head, weapon: m.weapon });
          const scores = []; for (const q of room.players.values()) scores.push({ id: q.id, kills: q.kills || 0, deaths: q.deaths || 0, score: q.score || 0 });
          handleMessage({ t: 'scores', scores });
        }
      }
    } else if (m.t === 'respawn') {
      const vp = room.players.get(m.id);
      if (vp) { vp.alive = true; vp.hp = m.hp == null ? 100 : m.hp; handleMessage({ t: 'player_respawn', id: m.id, x: m.x, z: m.z, yaw: m.yaw, hp: vp.hp }); }
    } else if (m.t === 'round_over') {
      handleMessage({ t: 'round_over', winnerId: m.winnerId, winnerName: m.winnerName || 'Игрок', target: m.target || room.target });
      relayScheduleReset(room);
    } else if (m.t === 'round_start') {
      relayApplyRoundStart(room, m.target || room.target);
    }
  }
  function relayScheduleReset(room) {
    const r = relayEnsure(); if (r.roundTimer) return;
    const rid = room.id, target = room.target || 20;
    r.roundTimer = setTimeout(() => {
      r.roundTimer = null;
      if (!r.room || r.room.id !== rid) return;
      const ids = Array.from(r.room.players.keys()).sort();
      if (ids[0] === r.id) { relayPublish(relayRoomTopic(rid), { t: 'round_start', id: r.id, target }); relayApplyRoundStart(r.room, target); }
    }, 6000);
  }
  function relayApplyRoundStart(room, target) {
    const r = relayEnsure(); if (r.roundTimer) { clearTimeout(r.roundTimer); r.roundTimer = null; }
    room.ended = false; room.target = target || room.target || 20;
    const map = relayMap(room.mapId); const sp = map.spawns[Math.floor(Math.random() * map.spawns.length)] || { x: 0, z: 0, yaw: 0 };
    r.self.x = sp.x; r.self.z = sp.z; r.self.yaw = sp.yaw || 0; r.self.hp = 100; r.self.alive = true; r.self.kills = 0; r.self.deaths = 0; r.self.score = 0;
    for (const q of room.players.values()) { q.kills = 0; q.deaths = 0; q.score = 0; q.hp = 100; q.alive = true; }
    const list = []; for (const q of room.players.values()) if (q.id !== r.id) list.push(relayPublic(q));
    handleMessage({ t: 'round_start', target: room.target, players: list });
    relayPublishState(true);
  }
  function relayEndRound(room) {
    const r = relayEnsure(); if (!room || room.ended) return;
    room.ended = true;
    const msg = { t: 'round_over', from: r.id, id: r.id, winnerId: r.id, winnerName: r.self.name || SAVE.name || 'Игрок', target: room.target || 20 };
    relayPublish(relayRoomTopic(room.id), msg);
    handleMessage({ t: 'round_over', winnerId: r.id, winnerName: msg.winnerName, target: room.target || 20 });
    relayScheduleReset(room);
  }
  function charHitboxes(c) {
    const x = +c.x || 0, y = +c.y || 0, z = +c.z || 0, cr = !!c.crouch;
    return { head: [x, y + (cr ? 1.55 : 1.82), z], headR: 0.28, bodyMin: [x - 0.44, y + 0.02, z - 0.44], bodyMax: [x + 0.44, y + (cr ? 1.28 : 1.54), z + 0.44] };
  }
  function relayShoot(obj) {
    const r = relayEnsure(), room = r.room; if (!room || !r.self.alive) return;
    const map = relayMap(room.mapId);
    const w = WEAPONS[obj && obj.weapon] || WEAPONS.rifle || { damage: 32, head: 100, range: 175 };
    const raw = Array.isArray(obj && obj.dir) ? obj.dir : [0, 0, -1];
    const l = Math.hypot(raw[0], raw[1], raw[2]) || 1;
    const dir = [raw[0] / l, raw[1] / l, raw[2] / l];
    const eye = [r.self.x, (+r.self.y || 0) + (r.self.crouch ? 1.12 : 1.62), r.self.z];
    const range = w.range || 175;
    let bestT = rayWorld(map, eye, dir, range), target = null, head = false;
    for (const q of room.players.values()) {
      if (!q || q.id === r.id || q.alive === false) continue;
      const hb = charHitboxes(q);
      const tH = raySphere(eye, dir, hb.head, hb.headR);
      const tB = rayAABB(eye, dir, hb.bodyMin, hb.bodyMax);
      let th = null, isH = false;
      if (tH != null && tH > 0.001) { th = tH; isH = true; }
      if (tB != null && tB > 0.001 && (th == null || tB < th - 0.02)) { th = tB; isH = false; }
      if (th != null && th < bestT) { bestT = th; target = q; head = isH; }
    }
    const to = [eye[0] + dir[0] * bestT, eye[1] + dir[1] * bestT, eye[2] + dir[2] * bestT].map(v => Math.round(v * 1000) / 1000);
    relayPublish(relayRoomTopic(room.id), { t: 'shot', from: r.id, fromPos: eye.map(v => Math.round(v * 1000) / 1000), to, hit: target ? target.id : null, head: !!head, weapon: obj.weapon });
    if (!target) return;
    const base = head ? (w.head != null ? w.head : 100) : (w.damage != null ? w.damage : 32);
    const dmg = Math.max(1, Math.round(base * (w.pellets || 1)));
    target.hp = Math.max(0, (target.hp == null ? 100 : +target.hp) - dmg);
    const killed = target.hp <= 0;
    r.self.kills = (r.self.kills || 0) + 1; r.self.score = (r.self.score || 0) + (head ? 150 : 100);
    relayPublish(relayRoomTopic(room.id), { t: 'hit', from: r.id, fromName: r.self.name || 'Игрок', targetId: target.id, targetName: target.name || 'Игрок', dmg, head: !!head, killed, hpLeft: target.hp, weapon: obj.weapon });
    handleMessage({ t: 'you_hit', targetId: target.id, dmg, head: !!head, killed, hpLeft: target.hp });
    if (killed) {
      target.alive = false; target.hp = 0; target.deaths = (target.deaths || 0) + 1;
      handleMessage({ t: 'player_died', killerId: r.id, killerName: r.self.name || 'Игрок', victimId: target.id, victimName: target.name || 'Игрок', head: !!head, weapon: obj.weapon });
      const scores = []; for (const q of room.players.values()) scores.push({ id: q.id, kills: q.kills || 0, deaths: q.deaths || 0, score: q.score || 0 });
      handleMessage({ t: 'scores', scores });
      if (r.self.kills >= (room.target || 20)) relayEndRound(room);
    }
    relayPublishState(true);
  }
  function relayLeaveRoom() {
    const r = relayEnsure(); if (!r.room) return;
    const rid = r.room.id;
    relayPublish(relayRoomTopic(rid), { t: 'leave', id: r.id, roomId: rid });
    if (r.resTimer) { clearTimeout(r.resTimer); r.resTimer = null; }
    if (r.roundTimer) { clearTimeout(r.roundTimer); r.roundTimer = null; }
    r.room = null; if (r.self) r.self.room = null;
    if (r.online) relayPublishPresence();
  }
  function relayJoinRoom(info) {
    info = info || {};
    const r = relayEnsure(); if (status !== 'online') return Promise.reject(new Error('offline'));
    const wanted = MAPS[info.map] ? info.map : (MAPS[SAVE.map] ? SAVE.map : 'core');
    let mapId = wanted;
    if (r.room && r.room.id === GLOBAL_ROOM_ID && MAPS[r.room.mapId]) mapId = r.room.mapId;
    else {
      let best = null, bestTs = 0;
      for (const p of r.peers.values()) {
        if (p && p.globalMap && MAPS[p.globalMap] && (p.ts || 0) >= bestTs) { best = p.globalMap; bestTs = p.ts || 0; }
      }
      if (best) mapId = best;
    }
    const mode = ['duel', 'allies', 'tsarev', 'custom', 'ffa'].includes(info.mode) ? info.mode : 'ffa';
    const target = +info.target || (mode === 'duel' ? 10 : 20);
    const maxPlayers = +info.maxPlayers > 0 ? Math.min(64, Math.max(2, +info.maxPlayers)) : (mode === 'allies' || mode === 'duel' ? 2 : (mode === 'tsarev' ? 10 : 64));
    const roomName = String(info.name || GLOBAL_ROOM_NAME).slice(0, 24);
    if (r.resTimer) { clearTimeout(r.resTimer); r.resTimer = null; }
    if (r.roundTimer) { clearTimeout(r.roundTimer); r.roundTimer = null; }
    const map = relayMap(mapId);
    const sp = map.spawns[Math.floor(Math.random() * map.spawns.length)] || { x: 0, z: 0, yaw: 0 };
    const prev = r.room && r.room.id === GLOBAL_ROOM_ID ? Array.from(r.room.players.values()).filter(p => p && p.id !== r.id) : [];
    r.self.room = GLOBAL_ROOM_ID; r.self.x = sp.x; r.self.z = sp.z; r.self.yaw = sp.yaw || 0; r.self.pitch = 0;
    r.self.hp = 100; r.self.alive = true; r.self.kills = 0; r.self.deaths = 0; r.self.score = 0;
    r.room = { id: GLOBAL_ROOM_ID, mapId, custom: false, mode, name: roomName, maxPlayers, target, hostId: r.id, players: new Map(), ended: false, global: true };
    r.room.players.set(r.id, r.self);
    for (const p of prev) r.room.players.set(p.id, Object.assign({}, p));
    rSub(relayRoomTopic(GLOBAL_ROOM_ID));
    relayPublish(relayRoomTopic(GLOBAL_ROOM_ID), { t: 'join', from: r.id, id: r.id, roomId: GLOBAL_ROOM_ID, map: mapId, mode, maxPlayers, target, name: roomName, player: relayPublic(r.self) });
    relayPublishState(true); relayPublishPresence();
    const others = prev.map(p => relayPublic(p));
    const joined = { t: 'joined', map: mapId, you: relayPublic(r.self), players: others, target, maxPlayers,
      lobby: { id: GLOBAL_ROOM_ID, name: roomName, map: mapId, mode, hostId: r.id, hostName: r.self.name, count: others.length + 1, maxPlayers, target } };
    return new Promise(resolve => setTimeout(() => resolve(joined), 80));
  }
  function relayJoinMap(mapId, opts) { return relayJoinRoom(Object.assign({ map: mapId }, opts || {})); }
  function relayCreateLobby(opts) { opts = opts || {}; return relayJoinRoom({ map: opts.map || SAVE.map, mode: opts.mode, maxPlayers: opts.maxPlayers, target: opts.target, name: opts.name }); }
  function relayJoinLobby(roomId, opts) { opts = opts || {}; return relayJoinRoom({ map: opts.map || SAVE.map, mode: opts.mode, maxPlayers: opts.maxPlayers, target: opts.target, name: opts.name }); }
  function connectRelay() {
    const r = relayEnsure();
    if (r.ws && (r.ws.readyState === 0 || r.ws.readyState === 1)) return;
    relayPrepareArrays();
    const url = RELAY_URL;
    let sock;
    try { sock = new WebSocket(url, 'mqtt'); } catch (e) { scheduleRelayReconnect(); return; }
    r.ws = sock; try { sock.binaryType = 'arraybuffer'; } catch (e) {}
    setStatus('connecting');
    sock.onopen = () => {
      if (r.ws !== sock) return;
      try { sock.send(rPkt(0x10, [...rStr('MQTT'), 4, 2, 0, 60, ...rStr(r.clientId)])); } catch (e) {}
    };
    sock.onmessage = ev => {
      if (r.ws !== sock) return;
      try {
        const d = ev.data;
        const buf = d instanceof ArrayBuffer ? new Uint8Array(d) : (d && d.buffer instanceof ArrayBuffer ? new Uint8Array(d.buffer) : null);
        if (buf) relayOnBytes(buf);
      } catch (e) {}
    };
    sock.onerror = () => {};
    sock.onclose = () => {
      if (r.ws !== sock) return;
      const wasOnline = r.online;
      r.ws = null; r.online = false; r.online = false; relayStopTimers(); relayLeaveLocalOnly();
      rejectPending('disconnect'); setStatus('offline');
      if (wasOnline && handler) { try { handler({ t: '_disconnect' }); } catch (e) {} }
      if (r.subTimer) { clearTimeout(r.subTimer); r.subTimer = null; }
      if (shouldRun) { r.failNext = false; scheduleRelayReconnect(); }
    };
    setTimeout(() => { if (r.ws === sock && !r.online) { try { sock.close(); } catch (e) {} } }, 7500);
  }
  function relayLeaveLocalOnly() {
    const r = relayEnsure();
    r.room = null; id = null;
  }
  function scheduleRelayReconnect() {
    if (!shouldRun) return;
    clearTimeout(reconnectTimer);
    attempts++;
    reconnectTimer = setTimeout(() => { if (shouldRun) connect(); }, Math.min(12000, 1800 + attempts * 1800));
  }
  function relaySend(obj) {
    const r = relayEnsure();
    if (!obj || typeof obj !== 'object') return false;
    const t = obj.t;
    if (status !== 'online') return false;
    if (t === 'hello') { relayPublishPresence(); return true; }
    if (t === 'input') {
      if (r.self) {
        if (Number.isFinite(+obj.x)) r.self.x = +obj.x;
        if (Number.isFinite(+obj.z)) r.self.z = +obj.z;
        if (Number.isFinite(+obj.y)) r.self.y = +obj.y;
        if (Number.isFinite(+obj.yaw)) r.self.yaw = +obj.yaw;
        if (Number.isFinite(+obj.pitch)) r.self.pitch = +obj.pitch;
        if (typeof obj.crouch === 'boolean') r.self.crouch = obj.crouch;
        if (typeof obj.weapon === 'string' && (WEAPONS[obj.weapon] || obj.weapon === 'knife')) r.self.weapon = obj.weapon;
        if (typeof obj.knife === 'string' && KNIVES[obj.knife]) r.self.knife = obj.knife;
        if (typeof obj.wskin === 'string' && WEAPON_SKINS[obj.wskin]) r.self.wskin = obj.wskin;
      }
      relayPublishState(false); return true;
    }
    if (t === 'friend_invite') {
      const fid = String(obj.id || '').replace(/\D/g, '');
      if (/^\d{8}$/.test(fid) && fid !== r.id) {
        relayPublish(RELAY_PREFIX + 'friend/' + fid, { t: 'invite', from: r.id, id: r.id, name: SAVE.name || 'Игрок', clan: SAVE.clan.tag || '',
          lobbyId: String(obj.lobbyId || ''), mode: String(obj.mode || 'ffa'), map: String(obj.map || SAVE.map || 'core'), lobbyName: String(obj.name || 'Лобби').slice(0, 20),
          maxPlayers: +obj.maxPlayers || 0, target: +obj.target || 0 });
        return true;
      }
      return false;
    }
    if (t === 'shoot') { relayShoot(obj); return true; }
    if (t === 'leave' || t === 'lobby_leave') { relayLeaveRoom(); return true; }
    if (t === 'chat') { relayPublish(RELAY_PREFIX + 'chat', { t: 'chat', from: r.id, name: SAVE.name || 'Игрок', clan: SAVE.clan.tag || '', text: String(obj.text || '').slice(0, 160), scope: obj.scope || 'room' }); return true; }
    if (t === 'lobby_list') { relayRebuildPresence(); emitUi('lobbies'); return true; }
    if (t === 'friend_add') {
      const fid = String(obj.id || '').replace(/\D/g, '');
      if (fid === r.id) { emitUi('friend_error', { code: 'self' }); return true; }
      if (!/^\d{8}$/.test(fid)) { emitUi('friend_error', { code: 'bad_id' }); return true; }
      if (friendIds.includes(fid)) {
        const p0 = friendProfiles.find(f => String(f.id) === fid) || { id: fid, name: 'Игрок', clan: '', level: 1 };
        emitUi('friend_added', p0); return true;
      }
      if (friendIds.length >= 50) { emitUi('friend_error', { code: 'limit' }); return true; }
      const p = relayFindPlayer(fid);
      relayAddFriend(fid, p || { name: 'Игрок #' + fid, status: 'offline' });
      if (p) relayPublish(RELAY_PREFIX + 'friend/' + fid, { t: 'friend_req', from: r.id, id: r.id, name: SAVE.name || 'Игрок', clan: SAVE.clan.tag || '', level: SAVE.level || 1, skin: SAVE.equipped || 'ash' });
      return true;
    }
    if (t === 'friend_remove') {
      const fid = String(obj.id || '').replace(/\D/g, '');
      friendIds = friendIds.filter(x => x !== fid);
      friendProfiles = friendProfiles.filter(x => String(x.id) !== fid);
      SAVE.relayFriends = friendIds.slice(); SAVE.relayFriendProfiles = friendProfiles.slice(); saveNow();
      emitUi('friend_removed', fid);
      return true;
    }
    if (t === 'account_lookup') {
      const fid = String(obj.id || '').replace(/\D/g, '');
      const p = /^\d{8}$/.test(fid) ? relayFindPlayer(fid) : null;
      emitUi('account_lookup', p ? { ok: true, account: p } : { ok: false, code: 'not_found' });
      return true;
    }
    return true;
  }
  function relayResetConn() {
    const r = relayEnsure();
    relayStopTimers();
    if (r.subTimer) { clearTimeout(r.subTimer); r.subTimer = null; }
    r.pendingSubs = 0; r.failNext = false;
    if (r.ws) { const old = r.ws; r.ws = null; try { old.onclose = null; old.onmessage = null; old.close(); } catch (e) {} }
    r.online = false; r.rx = new Uint8Array(0); r.room = null; r.peers = new Map(); r.lobbies = new Map(); id = null;
  }

  function normRooms(r) {
    const out = {};
    for (const id of ROOM_IDS) out[id] = Number(r && r[id]) || 0;
    return out;
  }
  function emitUi(evt, data) { if (uiCb) { try { uiCb(evt, data); } catch (e) { console.error(e); } } }
  function setAccount(acc) {
    if (!acc || typeof acc !== 'object') return;
    if (acc.id && acc.token) {
      SAVE.account = { id: String(acc.id), token: String(acc.token) };
      saveNow();
    }
    if (Array.isArray(acc.friends)) friendIds = acc.friends.map(String).filter(x => /^\d{8}$/.test(x));
    if (Array.isArray(acc.friendProfiles)) friendProfiles = acc.friendProfiles.filter(x => x && x.id);
  }
  function setFriendsPayload(m) {
    if (Array.isArray(m.friends)) friendIds = m.friends.map(String).filter(x => /^\d{8}$/.test(x));
    if (Array.isArray(m.profiles)) friendProfiles = m.profiles.filter(x => x && x.id);
    emitUi('friends');
  }
  function flushWaiters() {
    for (let i = waiters.length - 1; i >= 0; i--) {
      const w = waiters[i];
      if (status === 'online') { clearTimeout(w.timer); w.resolve(true); waiters.splice(i, 1); }
    }
  }
  function setStatus(s) {
    if (status === s) return;
    status = s;
    flushWaiters();
    emitUi('status');
  }
  function rejectPending(reason) {
    if (!pending) return;
    clearTimeout(pending.timer);
    const p = pending; pending = null;
    p.reject(new Error(reason || 'join_failed'));
  }

  function connect() {
    shouldRun = true;
    clearTimeout(reconnectTimer);
    if (isRelayMode()) { connectRelay(); return; }
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    const url = resolveUrl();
    let socket;
    try { socket = new WebSocket(url); }
    catch (e) { setStatus('offline'); scheduleReconnect(); return; }
    ws = socket;
    setStatus('connecting');
    socket.onopen = () => {
      if (ws !== socket) return;
      attempts = 0;
      hello();
    };
    socket.onmessage = ev => {
      if (ws !== socket) return;
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      handleMessage(m);
    };
    socket.onerror = () => {};
    socket.onclose = () => {
      if (ws !== socket) return;
      ws = null;
      const was = status === 'online' || status === 'connecting';
      id = null;
      rejectPending('disconnect');
      setStatus('offline');
      if (was && handler) { try { handler({ t: '_disconnect' }); } catch (e) { console.error(e); } }
      scheduleReconnect();
    };
  }
  function scheduleReconnect() {
    if (!shouldRun) return;
    clearTimeout(reconnectTimer);
    const wait = Math.min(10000, 1600 + attempts * 1600);
    attempts++;
    reconnectTimer = setTimeout(() => { if (shouldRun) connect(); }, wait);
  }
  function send(obj) {
    if (isRelayMode()) return relaySend(obj);
    if (!ws || ws.readyState !== 1) return false;
    try { ws.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
  }
  function hello() {
    if (isRelayMode()) { if (status === 'online') relayPublishPresence(); return status === 'online'; }
    if (status !== 'connecting' && status !== 'online') return false;
    const acc = SAVE.account || {};
    return send({
      t: 'hello', name: SAVE.name || 'Игрок', clan: SAVE.clan.tag || '', level: SAVE.level || 1,
      skin: SAVE.equipped || 'ash', map: SAVE.map || 'core',
      accountId: acc.id || '', accountToken: acc.token || ''
    });
  }
  function handleMessage(m) {
    switch (m.t) {
      case 'welcome': {
        id = m.id || id; online = Number(m.online) || 0; rooms = normRooms(m.rooms);
        players = Array.isArray(m.players) ? m.players : [];
        if (Array.isArray(m.lobbies)) lobbies = m.lobbies;
        const hadAcc = SAVE.account && SAVE.account.id && SAVE.account.id === String(m.id || '');
        setAccount(m.account);
        setStatus('online');
        emitUi('presence');
        if (!hadAcc || (m.account && m.account.id)) emitUi('account');
        break;
      }
      case 'presence':
        online = Number(m.online) || 0; rooms = normRooms(m.rooms);
        if (Array.isArray(m.players)) players = m.players;
        if (Array.isArray(m.lobbies)) lobbies = m.lobbies;
        emitUi('presence');
        break;
      case 'lobbies':
        lobbies = Array.isArray(m.lobbies) ? m.lobbies : [];
        emitUi('lobbies');
        break;
      case 'joined':
        if (pending) {
          clearTimeout(pending.timer);
          const p = pending; pending = null; p.resolve(m);
        }
        break;
      case 'friends':
        setFriendsPayload(m);
        break;
      case 'friend_added':
        setFriendsPayload(m);
        emitUi('friend_added', m.friend || null);
        break;
      case 'friend_removed':
        setFriendsPayload(m);
        emitUi('friend_removed', m.id || null);
        break;
      case 'friend_error':
        emitUi('friend_error', m);
        break;
      case 'account_lookup':
        emitUi('account_lookup', m);
        break;
      case 'lobby_update':
        if (Array.isArray(m.lobbies)) lobbies = m.lobbies;
        emitUi('lobby_update', m.lobby || null);
        if (handler) handler(m);
        break;
      case 'lobby_kicked':
      case 'lobby_left':
        emitUi('lobby_left', m || null);
        if (handler) handler(m);
        break;
      case 'kicked':
        emitUi('kicked', m && m.reason ? m.reason : '');
        break;
      case 'error':
        if (pending) rejectPending(m.code || 'error');
        if (handler) handler(m);
        break;
      case 'chat':
        if (m.scope === 'lobby') {
          lobbyChat.push({ from: m.from, name: m.name || 'Игрок', clan: m.clan || '', text: String(m.text || '').slice(0, 160), at: Date.now() });
          if (lobbyChat.length > MAX_CHAT) lobbyChat.shift();
          emitUi('chat');
        }
        if (handler) handler(m);
        break;
      default:
        if (handler) handler(m);
    }
  }
  function joinRequest(payload) {
    return new Promise((resolve, reject) => {
      if (status !== 'online' || !ws || ws.readyState !== 1) { reject(new Error('offline')); return; }
      rejectPending('rejoin');
      pending = { resolve, reject, timer: 0 };
      pending.timer = setTimeout(() => { if (pending) { const p = pending; pending = null; p.reject(new Error('timeout')); } }, 6000);
      const ok = send(Object.assign({
        name: SAVE.name || 'Игрок', clan: SAVE.clan.tag || '', level: SAVE.level || 1, skin: SAVE.equipped || 'ash'
      }, payload || {}));
      if (!ok) rejectPending('offline');
    });
  }

  return {
    get status() { return status; },
    get id() { return id; },
    get account() { return SAVE.account || { id: '', token: '' }; },
    get online() { return online; },
    get rooms() { return rooms; },
    get players() { return players; },
    get lobbies() { return lobbies; },
    get friends() { return friendIds.slice(); },
    get friendProfiles() { return friendProfiles.slice(); },
    get chat() { return lobbyChat; },
    get ping() { return (relay && relay.ping) || 0; },
    get url() { return resolveUrl(); },
    get lanUrl() { return resolveLanUrl() || resolveUrl(); },
    onMessage(fn) { handler = fn; },
    onUi(fn) { uiCb = fn; },
    connect,
    send,
    hello,
    refreshHello() { if (isRelayMode()) { relayPublishPresence(); return; } if (ws && ws.readyState === 1) hello(); },
    join(mapId, opts) {
      if (isRelayMode()) return relayJoinMap(mapId, opts);
      return joinRequest(Object.assign({ t: 'join', map: MAPS[mapId] ? mapId : 'core' }, opts || {}));
    },
    joinLobby(roomId, opts) {
      if (isRelayMode()) return relayJoinLobby(roomId, opts);
      return joinRequest({ t: 'join', roomId: String(roomId || '') });
    },
    createLobby(opts) {
      opts = opts || {};
      if (isRelayMode()) return relayCreateLobby(opts);
      return joinRequest({
        t: 'lobby_create', name: String(opts.name || '').slice(0, 20),
        map: MAPS[opts.map] ? opts.map : 'core',
        mode: ['duel', 'custom', 'ffa'].includes(opts.mode) ? opts.mode : 'custom',
        maxPlayers: +opts.maxPlayers || 6
      });
    },
    listLobbies() { if (isRelayMode()) { relayRebuildPresence(); emitUi('lobbies'); } else if (status === 'online') send({ t: 'lobby_list' }); },
    leaveLobby() { if (isRelayMode()) relayLeaveRoom(); else if (status === 'online') send({ t: 'lobby_leave' }); },
    kickPlayer(playerId) { if (status === 'online') send({ t: 'lobby_kick', playerId: String(playerId || '') }); },
    addFriend(id) { if (status === 'online') send({ t: 'friend_add', id: String(id || '').replace(/\D/g, '') }); },
    removeFriend(id) { if (status === 'online') send({ t: 'friend_remove', id: String(id || '').replace(/\D/g, '') }); },
    lookupAccount(id) { if (status === 'online') send({ t: 'account_lookup', id: String(id || '').replace(/\D/g, '') }); },
    leave() { if (isRelayMode()) relayLeaveRoom(); else if (status === 'online') send({ t: 'leave' }); },
    waitOnline(ms) {
      if (status === 'online') return Promise.resolve(true);
      return new Promise(resolve => {
        const w = { resolve, timer: 0 };
        w.timer = setTimeout(() => {
          const i = waiters.indexOf(w);
          if (i >= 0) waiters.splice(i, 1);
          resolve(status === 'online');
        }, ms || 1800);
        waiters.push(w);
        if (!ws && (!relay || !relay.ws) && shouldRun) { clearTimeout(reconnectTimer); connect(); }
      });
    },
    reconnect() {
      shouldRun = true;
      clearTimeout(reconnectTimer);
      rejectPending('reconnect');
      if (isRelayMode()) { relayResetConn(); setStatus('offline'); attempts = 0; connect(); return; }
      if (ws) {
        const old = ws; ws = null;
        try { old.onclose = null; old.onmessage = null; old.close(); } catch (e) {}
      }
      id = null;
      setStatus('offline');
      attempts = 0;
      connect();
    },
    disconnect() {
      shouldRun = false;
      clearTimeout(reconnectTimer);
      rejectPending('disconnect');
      if (isRelayMode()) { relayResetConn(); setStatus('offline'); return; }
      if (ws) { const old = ws; ws = null; try { old.onclose = null; old.close(); } catch (e) {} }
      id = null; setStatus('offline');
    },
    start() { shouldRun = true; connect(); }
  };
})();

