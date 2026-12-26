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
  gold: { id: 'gold', name: 'Золото', rarity: 'legend', rarityName: 'легендарный', c1: '#8a5f10', c2: '#f0b532', hi: '#fff2b8', rgb: '255,197,72', price: 1200, stats: [80, 82, 80, 72] }
};
const SHOP_ORDER = ['ash', 'neon', 'blood', 'hunter', 'frost', 'gold', 'void'];
const WEAPONS = {
  // старые id оставлены для онлайна и обратной совместимости
  rifle: { id: 'rifle', slot: 1, cat: 'rifle', side: 'both', model: 'rifle', name: 'S3-ШТУРМ AK', short: 'ШТУРМ', mag: 30, reserve: 180, damage: 32, head: 100, fireCd: 0.105, reload: 1.55, spread: 0.0042, auto: true, range: 175, speed: 220, price: 2000, knife: false },
  pistol: { id: 'pistol', slot: 2, cat: 'pistol', side: 'both', model: 'pistol', name: 'S3-ПМ ПИСТОЛЕТ', short: 'ПИСТОЛЕТ', mag: 12, reserve: 60, damage: 26, head: 85, fireCd: 0.22, reload: 1.15, spread: 0.006, auto: false, range: 110, speed: 190, price: 300, knife: false },
  knife: { id: 'knife', slot: 3, cat: 'knife', side: 'both', model: 'knife', name: 'БОЕВОЙ НОЖ', short: 'НОЖ', mag: 0, reserve: 0, damage: 65, head: 125, fireCd: 0.42, reload: 0, spread: 0, auto: false, range: 2.6, speed: 0, price: 200, knife: true },
  // пистолеты
  usp: { id: 'usp', slot: 2, cat: 'pistol', side: 'ct', model: 'usp', handsKey: 'pistol', name: 'USP-S «Юспик»', short: 'USP-S', mag: 12, reserve: 48, damage: 34, head: 92, fireCd: 0.20, reload: 1.35, spread: 0.0048, auto: false, range: 125, speed: 215, price: 200, knife: false, viewScale: 1.05 },
  glock: { id: 'glock', slot: 2, cat: 'pistol', side: 't', model: 'glock', handsKey: 'pistol', name: 'Glock-18', short: 'ГЛОК', mag: 20, reserve: 80, damage: 26, head: 78, fireCd: 0.17, reload: 1.25, spread: 0.0058, auto: false, range: 115, speed: 205, price: 200, knife: false, viewScale: 1.05 },
  deagle: { id: 'deagle', slot: 2, cat: 'pistol', side: 'both', model: 'deagle', handsKey: 'pistol', name: 'Desert Eagle «Дигл»', short: 'ДИГЛ', mag: 7, reserve: 35, damage: 62, head: 180, fireCd: 0.30, reload: 1.75, spread: 0.0075, auto: false, range: 150, speed: 260, price: 700, knife: false, viewScale: 1.02 },
  dualies: { id: 'dualies', slot: 2, cat: 'pistol', side: 'both', model: 'dualies', handsKey: 'pistol', name: 'Dual Berettas «Беретты»', short: 'БЕРЕТТЫ', mag: 30, reserve: 90, damage: 27, head: 80, fireCd: 0.15, reload: 1.95, spread: 0.008, auto: false, range: 115, speed: 215, price: 300, knife: false, viewScale: 1.08 },
  zeus: { id: 'zeus', slot: 2, cat: 'pistol', side: 'both', model: 'zeus', handsKey: 'pistol', name: 'Zeus x27 «Зевс»', short: 'ZEUS', mag: 1, reserve: 0, damage: 120, head: 150, fireCd: 1.1, reload: 0, spread: 0.002, auto: false, range: 9, speed: 320, price: 200, knife: false, oneShot: true, viewScale: 1.03 },
  // пистолеты-пулемёты
  mp5: { id: 'mp5', slot: 1, cat: 'smg', side: 'both', model: 'mp5', handsKey: 'rifle', name: 'MP5', short: 'MP5', mag: 30, reserve: 120, damage: 26, head: 82, fireCd: 0.085, reload: 1.9, spread: 0.0045, auto: true, range: 160, speed: 230, price: 1500, knife: false, viewScale: 0.94 },
  uzi: { id: 'uzi', slot: 1, cat: 'smg', side: 'both', model: 'uzi', handsKey: 'rifle', name: 'UZI', short: 'UZI', mag: 32, reserve: 128, damage: 23, head: 74, fireCd: 0.072, reload: 2.0, spread: 0.0055, auto: true, range: 150, speed: 225, price: 1200, knife: false, viewScale: 0.93 },
  mp9: { id: 'mp9', slot: 1, cat: 'smg', side: 'ct', model: 'mp9', handsKey: 'rifle', name: 'MP9', short: 'MP9', mag: 30, reserve: 120, damage: 24, head: 76, fireCd: 0.08, reload: 1.8, spread: 0.005, auto: true, range: 155, speed: 230, price: 1050, knife: false, viewScale: 0.93 },
  mac10: { id: 'mac10', slot: 1, cat: 'smg', side: 't', model: 'mac10', handsKey: 'rifle', name: 'MAC-10', short: 'MAC-10', mag: 30, reserve: 120, damage: 24, head: 78, fireCd: 0.07, reload: 1.9, spread: 0.006, auto: true, range: 145, speed: 225, price: 1050, knife: false, viewScale: 0.93 },
  // винтовки спецназа
  m4a1: { id: 'm4a1', slot: 1, cat: 'rifle', side: 'ct', model: 'm4a1', handsKey: 'rifle', name: 'M4A1-S', short: 'M4A1-S', mag: 20, reserve: 100, damage: 34, head: 98, fireCd: 0.10, reload: 2.1, spread: 0.0038, auto: true, range: 190, speed: 250, price: 2900, knife: false, viewScale: 0.92 },
  m4a4: { id: 'm4a4', slot: 1, cat: 'rifle', side: 'ct', model: 'm4a4', handsKey: 'rifle', name: 'M4A4', short: 'M4A4', mag: 30, reserve: 120, damage: 33, head: 96, fireCd: 0.09, reload: 2.3, spread: 0.004, auto: true, range: 190, speed: 250, price: 3100, knife: false, viewScale: 0.92 },
  m16: { id: 'm16', slot: 1, cat: 'rifle', side: 'ct', model: 'm16', handsKey: 'rifle', name: 'M16A4 с прицелом', short: 'M16A4', mag: 30, reserve: 120, damage: 36, head: 104, fireCd: 0.10, reload: 2.2, spread: 0.0035, auto: true, range: 200, speed: 260, price: 2700, knife: false, scoped: true, viewScale: 0.90 },
  // винтовки террористов
  galil: { id: 'galil', slot: 1, cat: 'rifle', side: 't', model: 'galil', handsKey: 'rifle', name: 'Galil AR «Коллаж»', short: 'ГАЛИЛЬ', mag: 35, reserve: 140, damage: 32, head: 92, fireCd: 0.095, reload: 2.2, spread: 0.0045, auto: true, range: 185, speed: 245, price: 1800, knife: false, viewScale: 0.92 },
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
  karambit_frost: { id: 'karambit_frost', name: 'Керамбит «Мороз»', type: 'karambit', priceGold: 420, desc: 'Зимний керамбит из ледяной стали', c1: '#285078', c2: '#bdefff', grip: '#142338' }
};
const KNIFE_ORDER = ['kitchen_steel', 'kitchen_damascus', 'butterfly_blue', 'butterfly_gold', 'karambit_ember', 'karambit_frost'];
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
  xp: 0, silver: 250, gold: 120, level: 1,
  kills: 0, shots: 0, hits: 0, wins: 0, bestRound: 0,
  owned: ['ash'], equipped: 'ash',
  ownedWeapons: ['rifle'], equippedWeapon: 'rifle', boostXp: 0,
  ownedKnives: ['kitchen_steel'], equippedKnife: 'kitchen_steel',
  map: 'core', mode: 'online', side: 'ct',
  clan: { name: '', tag: '', motto: '', emblem: 's3', color: '#ff7a1a', xp: 0 },
  settings: { sens: 1.0, fov: 88, volume: 65, quality: 'high', invert: false, showFps: true, serverUrl: '',
    cross: { color: '#f3f7fc', size: 8, thick: 2, gap: 7, dot: true } },
  daily: { last: '', streak: 0 },
  account: { id: '', token: '' },
  friends: []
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
    account: { id: String((s.account && s.account.id) || ''), token: String((s.account && s.account.token) || '') },
    friends: Array.isArray(s.friends) ? s.friends.filter(f => f && f.n).map(f => ({ n: String(f.n).slice(0, 16) })) : [],
    owned: Array.isArray(s.owned) && s.owned.length ? Array.from(new Set(s.owned.filter(id => SKINS[id]))) : ['ash']
  };
  if (!out.owned.includes('ash')) out.owned.push('ash');
  if (!SKINS[out.equipped] || !out.owned.includes(out.equipped)) out.equipped = 'ash';
  if (!MAPS[out.map]) out.map = 'core';
  if (out.mode === 'solo') out.mode = 'tdm';
  if (!['online', 'tdm', 'bomb'].includes(out.mode)) out.mode = 'online';
  if (out.side !== 't' && out.side !== 'ct') out.side = 'ct';
  out.silver = Math.max(0, Math.round(Number.isFinite(+s.silver) ? +s.silver : (Number.isFinite(+s.coins) ? +s.coins : 250)));
  out.gold = Math.max(0, Math.round(Number.isFinite(+s.gold) ? +s.gold : (Number.isFinite(+s.crystals) ? +s.crystals : 120)));
  out.boostXp = Math.max(0, +out.boostXp || 0);
  out.ownedKnives = Array.isArray(s.ownedKnives) ? Array.from(new Set(s.ownedKnives.filter(id => KNIVES[id]))) : ['kitchen_steel'];
  if (!out.ownedKnives.includes('kitchen_steel')) out.ownedKnives.unshift('kitchen_steel');
  out.equippedKnife = KNIVES[s.equippedKnife] && out.ownedKnives.includes(s.equippedKnife) ? s.equippedKnife : 'kitchen_steel';
  out.ownedWeapons = Array.isArray(out.ownedWeapons) ? Array.from(new Set(out.ownedWeapons.filter(id => WEAPONS[id]))) : ['rifle'];
  if (!out.ownedWeapons.includes('rifle')) out.ownedWeapons.unshift('rifle');
  if (!out.ownedWeapons.includes('pistol')) out.ownedWeapons.push('pistol');
  if (!out.ownedWeapons.includes('knife')) out.ownedWeapons.push('knife');
  if (!WEAPONS[out.equippedWeapon] || !out.ownedWeapons.includes(out.equippedWeapon) || out.equippedWeapon === 'knife') out.equippedWeapon = 'rifle';
  out.settings.cross = { color: '#f3f7fc', size: 8, thick: 2, gap: 7, dot: true, ...(out.settings.cross || {}) };
  if (!CLAN_EMBLEMS.some(e => e.id === out.clan.emblem)) out.clan.emblem = 's3';
  if (!/^#[0-9a-f]{6}$/i.test(out.clan.color || '')) out.clan.color = '#ff7a1a';
  out.clan.tag = String(out.clan.tag || '').toUpperCase().replace(/[^A-ZА-Я0-9]/g, '').slice(0, 5);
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
    const q = SAVE.settings.quality;
    const cap = q === 'low' ? 1 : (q === 'medium' ? 1.5 : 2);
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
  drawModelPart(key, part, matrix) {
    if (!this.ok) return false;
    const mesh = this._getModelPart(key, part);
    if (!mesh) return false;
    const gl = this.gl;
    if (this.boundMesh !== mesh) this._bindMesh(mesh);
    gl.uniformMatrix4fv(this.uM, false, matrix);
    gl.uniform3f(this.uColor, 1, 1, 1);
    gl.uniform1f(this.uEmissive, 0);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    return true;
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
    gl.disable(gl.BLEND);
    gl.depthMask(true);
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
  let rooms = { core: 0, port: 0, dunes: 0 };
  let players = [], lobbyChat = [];
  let lobbies = [], friendIds = [], friendProfiles = [];
  let reconnectTimer = null, shouldRun = false, attempts = 0;
  let pending = null, handler = null, uiCb = null;
  const waiters = [];
  const MAX_CHAT = 80;

  function resolveUrl() {
    const qs = new URLSearchParams(location.search).get('server');
    let raw = String(qs || (SAVE.settings && SAVE.settings.serverUrl) || '').trim();
    if (raw) {
      if (/^wss?:\/\//i.test(raw)) return raw.replace(/\/+$/, '');
      if (/^https?:\/\//i.test(raw)) return raw.replace(/^http/i, 'ws').replace(/\/+$/, '') + '/ws';
      raw = raw.replace(/^\/+/, '');
      return (location.protocol === 'https:' ? 'wss://' : 'ws://') + raw + '/ws';
    }
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
    }
    return 'ws://localhost:8080/ws';
  }

  function normRooms(r) {
    return { core: Number(r && r.core) || 0, port: Number(r && r.port) || 0, dunes: Number(r && r.dunes) || 0 };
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
    if (!ws || ws.readyState !== 1) return false;
    try { ws.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
  }
  function hello() {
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
    get url() { return resolveUrl(); },
    onMessage(fn) { handler = fn; },
    onUi(fn) { uiCb = fn; },
    connect,
    send,
    hello,
    refreshHello() { if (ws && ws.readyState === 1) hello(); },
    join(mapId) {
      return joinRequest({ t: 'join', map: MAPS[mapId] ? mapId : 'core' });
    },
    joinLobby(roomId) {
      return joinRequest({ t: 'join', roomId: String(roomId || '') });
    },
    createLobby(opts) {
      opts = opts || {};
      return joinRequest({
        t: 'lobby_create', name: String(opts.name || '').slice(0, 20),
        map: MAPS[opts.map] ? opts.map : 'core',
        mode: ['duel', 'custom', 'ffa'].includes(opts.mode) ? opts.mode : 'custom',
        maxPlayers: +opts.maxPlayers || 6
      });
    },
    listLobbies() { if (status === 'online') send({ t: 'lobby_list' }); },
    leaveLobby() { if (status === 'online') send({ t: 'lobby_leave' }); },
    kickPlayer(playerId) { if (status === 'online') send({ t: 'lobby_kick', playerId: String(playerId || '') }); },
    addFriend(id) { if (status === 'online') send({ t: 'friend_add', id: String(id || '').replace(/\D/g, '') }); },
    removeFriend(id) { if (status === 'online') send({ t: 'friend_remove', id: String(id || '').replace(/\D/g, '') }); },
    lookupAccount(id) { if (status === 'online') send({ t: 'account_lookup', id: String(id || '').replace(/\D/g, '') }); },
    leave() { if (status === 'online') send({ t: 'leave' }); },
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
        if (!ws && shouldRun) { clearTimeout(reconnectTimer); connect(); }
      });
    },
    reconnect() {
      shouldRun = true;
      clearTimeout(reconnectTimer);
      rejectPending('reconnect');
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
      if (ws) { const old = ws; ws = null; try { old.onclose = null; old.close(); } catch (e) {} }
      id = null; setStatus('offline');
    },
    start() { shouldRun = true; connect(); }
  };
})();

