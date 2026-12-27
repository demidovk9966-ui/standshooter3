'use strict';
/* =========================================================
   BATTLE PASS, КЕЙСЫ, РУЛЕТКА, ИНВЕНТАРЬ СО СКИНАМИ, РЫНОК
   2.13.0
   ========================================================= */
const BP_RARITY = {
  common: { id: 'common', name: 'Обычное', color: '#9aa7b8', price: 150 },
  rare: { id: 'rare', name: 'Редкое', color: '#4da3ff', price: 450 },
  epic: { id: 'epic', name: 'Эпическое', color: '#b06bff', price: 1200 },
  legendary: { id: 'legendary', name: 'Легендарное', color: '#ffb02e', price: 3500 },
  arcane: { id: 'arcane', name: 'Аркан', color: '#ff3d81', price: 9000 }
};
const BP_RARITY_ORDER = ['common', 'rare', 'epic', 'legendary', 'arcane'];
const BP_COLLECTIONS = {
  winter: { id: 'winter', name: 'Winter Case' },
  sandstone: { id: 'sandstone', name: 'Sandstone' },
  neon: { id: 'neon', name: 'Neon' },
  sakura: { id: 'sakura', name: 'Sakura' },
  gold: { id: 'gold', name: 'Gold' },
  acid: { id: 'acid', name: 'Acid Carbon' }
};
const BP_CATALOG = [
  { id: 'w_rifle_frost', weapon: 'rifle', name: 'AKR «Зимняя сказка»', c: ['#dff4ff', '#7fd4ff', '#ffffff', '#1b3a55'], rarity: 'rare', col: 'winter' },
  { id: 'w_rifle_ice', weapon: 'rifle', name: 'AKR «Ледяной дракон»', c: ['#0e3f66', '#42c6ff', '#eafaff', '#091c30'], rarity: 'legendary', col: 'winter' },
  { id: 'w_ak12_ny', weapon: 'ak12', name: 'AK Redline «Новый год»', c: ['#16181c', '#d62839', '#f5f7fa', '#0a0b0d'], rarity: 'epic', col: 'winter' },
  { id: 'w_m4_snow', weapon: 'm4a4', name: 'M4 Ironclad «Снегопад»', c: ['#dfeefa', '#8bc9ff', '#ffffff', '#17324a'], rarity: 'epic', col: 'winter' },
  { id: 'w_awp_frost', weapon: 'awp', name: 'AWM «Морозный прицел»', c: ['#12324e', '#63d7ff', '#f2fbff', '#0a1a2a'], rarity: 'legendary', col: 'winter' },
  { id: 'w_awp_arcane', weapon: 'awp', name: 'AWM «Полярное сияние»', c: ['#7b2cff', '#33e6ff', '#ff7ad9', '#1a0b33'], rarity: 'arcane', col: 'winter' },
  { id: 'w_mp5_gift', weapon: 'mp5', name: 'UMP-45 «Подарок»', c: ['#b21e2a', '#ffffff', '#ffe2a8', '#15171b'], rarity: 'common', col: 'winter' },
  { id: 'w_pistol_newyear', weapon: 'pistol', name: 'Пистолет «Хлопушка»', c: ['#1f5f8f', '#ffd15a', '#fff3c4', '#0d1116'], rarity: 'common', col: 'winter' },
  { id: 'w_deagle_frost', weapon: 'deagle', name: 'Дигл «Ледяная вспышка»', c: ['#173a5e', '#8fe1ff', '#f4fdff', '#0a1420'], rarity: 'epic', col: 'winter' },
  { id: 'w_m40_blizzard', weapon: 'm40', name: 'M40 «Метель»', c: ['#204a66', '#9fe3ff', '#ffffff', '#0f1a24'], rarity: 'rare', col: 'winter' },
  { id: 'w_dual_festive', weapon: 'dualies', name: 'Dual Berettas «Праздник»', c: ['#b01c28', '#ff6b7a', '#ffe5e9', '#15171b'], rarity: 'rare', col: 'winter' },
  { id: 'w_knife_ice', weapon: 'knife_karambit', knife: 'karambit_frost', name: 'Керамбит «Ледяная кромка»', c: ['#285078', '#bdefff', '#ffffff', '#142338'], rarity: 'legendary', col: 'winter' },
  { id: 'w_bf_snow', weapon: 'knife_butterfly', knife: 'butterfly_blue', name: 'Бабочка «Снежный сапфир»', c: ['#1a4b8a', '#69d6ff', '#eafaff', '#162238'], rarity: 'epic', col: 'winter' },
  { id: 'w_knife_arcane', weapon: 'knife_m9', knife: 'm9_tiger', name: 'M9 «Ледяное пламя»', c: ['#5a2cff', '#ff5ab5', '#a8f1ff', '#140b2e'], rarity: 'arcane', col: 'winter' },
  { id: 's_akr_sand', weapon: 'rifle', name: 'AKR «Песчаный шторм»', c: ['#b88746', '#f0cf94', '#fff2d6', '#3a2812'], rarity: 'rare', col: 'sandstone' },
  { id: 's_awm_scratch', weapon: 'awp', name: 'AWM «Scratch»', c: ['#2b2f2b', '#c92b35', '#f0f3f0', '#111316'], rarity: 'legendary', col: 'sandstone' },
  { id: 's_m4_sand', weapon: 'm4a4', name: 'M4 «Золотой песок»', c: ['#8b6a2f', '#ffd57a', '#fff6dd', '#2a1e0c'], rarity: 'epic', col: 'sandstone' },
  { id: 's_fal_acid', weapon: 'galil', name: 'FN FAL «Acid Carbon»', c: ['#191b1d', '#b6d43a', '#e8f2c8', '#0b0c0d'], rarity: 'legendary', col: 'acid' },
  { id: 's_ump_winged', weapon: 'mp5', name: 'UMP-45 «Winged»', c: ['#b21e2a', '#f2f5f7', '#ffffff', '#15171b'], rarity: 'legendary', col: 'acid' },
  { id: 'n_m4_iron', weapon: 'm4a4', name: 'M4 «Ironclad»', c: ['#2c4a2a', '#7fbf3a', '#e6f2d8', '#11160f'], rarity: 'legendary', col: 'neon' },
  { id: 'n_pistol_blue', weapon: 'pistol', name: 'Пистолет «Синий лёд»', c: ['#1f5f8f', '#6ac7ee', '#d6f3ff', '#0d1116'], rarity: 'rare', col: 'neon' },
  { id: 'n_ak_neon', weapon: 'ak12', name: 'AK-47 «Неон»', c: ['#0c637e', '#37e3ff', '#d2fbff', '#0a1524'], rarity: 'epic', col: 'neon' },
  { id: 'sk_m4_sakura', weapon: 'm4a1', name: 'M4A1-S «Сакура»', c: ['#ff6fa5', '#ffd2e4', '#fff5fa', '#5a223d'], rarity: 'epic', col: 'sakura' },
  { id: 'sk_awp_sakura', weapon: 'awp', name: 'AWM «Сакура»', c: ['#c94f83', '#ffd2e4', '#fff5fa', '#3a1528'], rarity: 'arcane', col: 'sakura' },
  { id: 'g_deagle_gold', weapon: 'deagle', name: 'Дигл «Золото»', c: ['#8f620f', '#ffd45a', '#fff4c2', '#2a1a08'], rarity: 'epic', col: 'gold' },
  { id: 'g_ak_gold', weapon: 'ak12', name: 'AK-47 «Золото»', c: ['#8f620f', '#ffd45a', '#fff4c2', '#2a1a08'], rarity: 'legendary', col: 'gold' },
  { id: 'g_awp_gold', weapon: 'awp', name: 'AWM «Золото»', c: ['#8f620f', '#ffd45a', '#fff4c2', '#2a1a08'], rarity: 'arcane', col: 'gold' }
];
const BP_BY_ID = {}; for (const it of BP_CATALOG) BP_BY_ID[it.id] = it;
const BP_CASES = {
  winter: { id: 'winter', name: 'Winter Case', price: 100000, currency: 'gold', desc: 'Новогодний кейс · 100 000 голды', items: BP_CATALOG.filter(i => i.col === 'winter'), weights: { common: 24, rare: 29, epic: 30, legendary: 15, arcane: 2 } },
  silver: { id: 'silver', name: 'Silver Box', price: 9, currency: 'silver', desc: 'Самый дешёвый бокс за 9 серебра · шанс легендарки 1%', items: BP_CATALOG, weights: { common: 38, rare: 29, epic: 30, legendary: 1, arcane: 2 } }
};
let BP_MARKET = { type: 'all', col: 'all', rarity: 'all', st: 'all', open: 'weapons' };
let BP_ROLL_BUSY = false;
// регистрируем скины кейсов в общей таблице, чтобы игра умела их рисовать
if (typeof WEAPON_SKINS !== 'undefined') {
  for (const it of BP_CATALOG) {
    WEAPON_SKINS['bp_' + it.id] = { id: 'bp_' + it.id, name: it.name, price: 0, desc: '', c1: it.c[0], c2: it.c[1], c3: it.c[2], c4: it.c[3] };
  }
}

function bpEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function bpWeaponLabel(w) {
  if (!w) return '?';
  if (w.startsWith('knife_karambit')) return 'КЕРАМБИТ';
  if (w.startsWith('knife_m9')) return 'M9';
  if (w.startsWith('knife_butterfly')) return 'БАБОЧКА';
  const wd = (typeof WEAPONS !== 'undefined' && WEAPONS[w]) || null;
  return (wd && (wd.short || wd.name)) || w.toUpperCase();
}
function bpWeaponSvg(w) {
  if (w && w.startsWith('knife')) return '<path d="M110 70 C170 55 230 50 292 62 C260 70 230 78 196 86 L196 100 L150 100 L150 90 C135 94 120 90 110 84 Z" fill="#fff" opacity=".92"/><rect x="52" y="74" width="70" height="26" rx="10" fill="#fff" opacity=".92"/>';
  if (w === 'awp' || w === 'm110' || w === 'm40') return '<path d="M22 82 L20 102 L66 110 L86 148 L118 148 L110 110 L250 110 L258 82 L152 82 L160 56 L190 48 L195 38 L170 44 L143 58 L120 58 L112 74 L22 82 Z" fill="#fff" opacity=".92"/><rect x="160" y="30" width="120" height="14" rx="7" fill="#fff" opacity=".92"/>';
  if (w === 'pistol' || w === 'deagle' || w === 'usp' || w === 'glock' || w === 'dualies') return '<path d="M70 58 L300 58 L306 96 L148 96 L132 100 L118 162 L78 162 L90 96 L70 90 Z" fill="#fff" opacity=".92"/><rect x="140" y="102" width="70" height="14" rx="6" fill="#fff" opacity=".55"/>';
  return '<path d="M14 82 L48 82 L58 66 L318 62 L326 78 L300 92 L240 96 L232 150 L196 150 L198 98 L140 98 L118 130 L84 130 L100 96 L54 102 L24 102 Z" fill="#fff" opacity=".92"/><rect x="132" y="40" width="120" height="12" rx="6" fill="#fff" opacity=".8"/>';
}
function bpArt(it, cls) {
  return '<div class="bp-art ' + (cls || '') + '" style="--c1:' + it.c[0] + ';--c2:' + it.c[1] + ';--c3:' + it.c[2] + ';--c4:' + it.c[3] + '">' +
    '<div class="bp-art-bg"></div><svg viewBox="0 0 340 190" preserveAspectRatio="xMidYMid meet">' + bpWeaponSvg(it.weapon) + '</svg>' +
    '<span class="bp-art-label">' + bpEsc(bpWeaponLabel(it.weapon)) + '</span></div>';
}
function bpItemCard(it, opts) {
  opts = opts || {};
  const r = BP_RARITY[it.rarity] || BP_RARITY.common;
  return '<div class="bp-item-card rarity-' + it.rarity + '" style="--rc:' + r.color + '">' +
    bpArt(it) +
    '<div class="bp-item-meta"><b>' + bpEsc(it.name) + '</b><small>' + r.name + ' · ' + bpEsc(BP_COLLECTIONS[it.col].name) + '</small>' +
    (opts.price ? '<span class="bp-price">' + opts.price + '</span>' : '') +
    (opts.actions || '') + '</div></div>';
}
function bpRollByWeights(items, weights) {
  const byR = {}; for (const it of items) { if (!byR[it.rarity]) byR[it.rarity] = []; byR[it.rarity].push(it); }
  const total = BP_RARITY_ORDER.reduce((a, r) => a + (byR[r] ? weights[r] || 0 : 0), 0);
  let x = Math.random() * total, pick = null;
  for (const r of BP_RARITY_ORDER) { if (!byR[r]) continue; x -= weights[r] || 0; if (x <= 0) { pick = byR[r]; break; } }
  if (!pick) pick = items;
  return pick[Math.floor(Math.random() * pick.length)];
}
function bpMakeItem(skin, statTrak) {
  const sid = 'bp_' + skin.id;
  return { uid: 'it_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), skin: sid, weapon: skin.weapon, knife: skin.knife || '', name: skin.name, rarity: skin.rarity, col: skin.col, c: skin.c.slice(), statTrak: !!statTrak, kills: 0 };
}
function bpSaveItem(item) {
  if (!Array.isArray(SAVE.inventory)) SAVE.inventory = [];
  SAVE.inventory.unshift(item);
  if (SAVE.inventory.length > 200) SAVE.inventory.length = 200;
  saveNow();
}
function bpItemLooks(item) {
  const base = BP_BY_ID[String(item.skin || '').replace(/^bp_/, '')];
  return { id: item.skin, weapon: item.weapon, name: item.name, c: item.c || (base ? base.c : ['#333', '#888', '#ddd', '#111']), rarity: item.rarity || 'common', col: item.col || 'winter' };
}
function bpEquipItem(uid) {
  const it = (SAVE.inventory || []).find(x => x.uid === uid); if (!it) return;
  const looks = bpItemLooks(it); const sid = it.skin;
  if (it.knife) {
    if (KNIVES[it.knife]) { SAVE.ownedKnives = SAVE.ownedKnives || ['kitchen_steel']; if (!SAVE.ownedKnives.includes(it.knife)) SAVE.ownedKnives.push(it.knife); SAVE.equippedKnife = it.knife; }
  } else if (WEAPONS[it.weapon]) {
    if (!SAVE.ownedWeapons.includes(it.weapon)) SAVE.ownedWeapons.push(it.weapon);
    if (!SAVE.ownedWeaponSkins.includes(sid)) SAVE.ownedWeaponSkins.push(sid);
    SAVE.weaponSkins = SAVE.weaponSkins || {}; SAVE.weaponSkins[it.weapon] = sid;
    SAVE.equippedWeapon = it.weapon;
  }
  SAVE.equippedItem = uid; saveNow(); Net.refreshHello(); renderProfile(); if (HUB_TAB) renderHub();
  toast('Экипировано: ' + it.name, 2200, 'ok'); Sound.ui();
}
function bpBuyItem(skin) {
  const r = BP_RARITY[skin.rarity] || BP_RARITY.common; const price = r.price;
  if (SAVE.silver < price) { toast('Не хватает серебра: нужно ◆ ' + price, 2400, 'bad'); return; }
  SAVE.silver -= price; bpSaveItem(bpMakeItem(skin, Math.random() < 0.3)); Sound.ui(); renderHub(); toast('Куплено: ' + skin.name, 2200, 'ok');
}
function bpOpenCase(caseId) {
  if (BP_ROLL_BUSY) return;
  const c = BP_CASES[caseId]; if (!c) return;
  if (c.currency === 'gold' && SAVE.gold < c.price) { toast('Не хватает голды: нужно ★ ' + c.price, 2400, 'bad'); return; }
  if (c.currency === 'silver' && SAVE.silver < c.price) { toast('Не хватает серебра: нужно ◆ ' + c.price, 2400, 'bad'); return; }
  if (c.currency === 'gold') SAVE.gold -= c.price; else SAVE.silver -= c.price;
  SAVE.casesOpened = (SAVE.casesOpened || 0) + 1; saveNow(); renderProfile();
  const wonSkin = bpRollByWeights(c.items, c.weights);
  const statTrak = Math.random() < 0.30;
  const won = bpMakeItem(wonSkin, statTrak);
  // лента рулетки: 34 карточки, выигрыш в позиции 27
  const N = 34, WIN = 27, cards = [];
  for (let i = 0; i < N; i++) {
    const s = (i === WIN) ? wonSkin : bpRollByWeights(c.items, c.weights);
    cards.push('<div class="bp-roll-card rarity-' + s.rarity + '" style="--rc:' + BP_RARITY[s.rarity].color + '">' + bpArt(s) + '<b>' + bpEsc(s.name) + '</b><small>' + BP_RARITY[s.rarity].name + '</small></div>');
  }
  BP_ROLL_BUSY = true;
  const modal = document.createElement('div'); modal.id = 'bpRollOverlay'; modal.className = 'bp-overlay';
  modal.innerHTML = '<div class="bp-roll-box"><div class="bp-roll-top"><b>' + bpEsc(c.name) + '</b><button type="button" class="bp-x" data-bp-close>✕</button></div>' +
    '<div class="bp-roll-viewport"><div class="bp-roll-strip" id="bpRollStrip">' + cards.join('') + '</div><div class="bp-roll-marker"></div></div>' +
    '<div class="bp-roll-result" id="bpRollResult"><div class="bp-result-card">' + bpArt(wonSkin) + '<h3>' + bpEsc(wonSkin.name) + '</h3><p>' + BP_RARITY[wonSkin.rarity].name + (statTrak ? ' · <b>STARTRACK</b>' : '') + '</p>' +
    '<div class="bp-actions"><button type="button" class="primary" id="bpRollTake">Забрать в инвентарь</button></div></div></div></div>';
  document.body.appendChild(modal);
  requestAnimationFrame(() => {
    const strip = document.getElementById('bpRollStrip'); const vp = modal.querySelector('.bp-roll-viewport');
    if (!strip || !vp) return;
    const cw = vp.clientWidth, W = 132; strip.style.transition = 'none'; strip.style.transform = 'translateX(0px)';
    const center = cw / 2; const target = -(WIN * W + W / 2 - center);
    requestAnimationFrame(() => { strip.style.transition = 'transform 4.2s cubic-bezier(.12,.72,.12,1)'; strip.style.transform = 'translateX(' + target + 'px)'; });
  });
  window.setTimeout(() => {
    BP_ROLL_BUSY = false; bpSaveItem(won);
    const res = document.getElementById('bpRollResult'); if (res) res.classList.add('show');
    modal.dataset.won = won.uid;
  }, 4500);
  Sound.ui();
}
function bpCloseModals() { document.querySelectorAll('.bp-overlay').forEach(e => e.remove()); BP_ROLL_BUSY = false; }
function bpInspect(uid) {
  const it = (SAVE.inventory || []).find(x => x.uid === uid); let looks, title, sub;
  if (it) { looks = bpItemLooks(it); title = it.name; sub = BP_RARITY[it.rarity].name + (it.statTrak ? ' · StarTrack' : ''); }
  else { const s = BP_BY_ID[uid]; if (!s) return; looks = s; title = s.name; sub = BP_RARITY[s.rarity].name + ' · ' + BP_COLLECTIONS[s.col].name; }
  const modal = document.createElement('div'); modal.className = 'bp-overlay bp-inspect-overlay';
  modal.innerHTML = '<div class="bp-inspect-box"><button type="button" class="bp-x" data-bp-close>✕</button>' +
    '<h2>' + bpEsc(title) + '</h2><p class="bp-inspect-sub">' + bpEsc(sub) + '</p>' +
    '<div class="bp-inspect-stage" id="bpInspectStage">' + bpArt(looks, 'big') + '<div class="bp-inspect-hand">' + bpArt(looks, 'hand') + '</div></div>' +
    '<div class="bp-actions"><button type="button" class="primary" id="bpInspectHand">Осмотреть в руке</button>' +
    (it ? '<button type="button" class="secondary" data-bp-equip="' + uid + '">Экипировать</button>' : '') +
    '<button type="button" class="secondary" data-bp-close>Закрыть</button></div></div>';
  document.body.appendChild(modal);
  const btn = modal.querySelector('#bpInspectHand');
  if (btn) btn.addEventListener('click', () => { const st = modal.querySelector('#bpInspectStage'); if (st) st.classList.toggle('hand-on'); btn.textContent = st && st.classList.contains('hand-on') ? 'Осмотреть в витрине' : 'Осмотреть в руке'; });
}
function bpRenderCasesHtml() {
  let h = '<div class="bp-page"><div class="bp-cases">';
  for (const c of [BP_CASES.winter, BP_CASES.silver]) {
    const isW = c.id === 'winter';
    h += '<section class="bp-case-card ' + (isW ? 'winter' : 'silverbox') + '"><div class="bp-case-head"><span class="eyebrow">' + (isW ? 'НОВОГОДНИЙ КЕЙС' : 'ДЕШЁВЫЙ БОКС') + '</span><h2>' + bpEsc(c.name) + '</h2><p>' + bpEsc(c.desc) + '</p></div>' +
      '<div class="bp-case-strip">' + c.items.slice(0, 6).map(i => '<button type="button" class="bp-mini" data-bp-inspect="' + i.id + '">' + bpArt(i) + '</button>').join('') + '</div>' +
      '<div class="bp-case-foot"><span>Шансы: Обычное ' + c.weights.common + '% · Редкое ' + c.weights.rare + '% · Эпик ' + c.weights.epic + '% · Легендарка ' + c.weights.legendary + '% · Аркан ' + c.weights.arcane + '%</span>' +
      '<b>' + (isW ? '★ ' + c.price : '◆ ' + c.price) + '</b><button type="button" class="primary" data-bp-case="' + c.id + '">Открыть</button></div></section>';
  }
  h += '</div><p class="hint-text">Нажмите на скин в кейсе, чтобы осмотреть его. При открытии рулетка покажет выпавший предмет; шанс StarTrack — 30%. Выпавшее попадает в инвентарь.</p></div>';
  return h;
}
function bpRenderInventoryHtml() {
  const inv = Array.isArray(SAVE.inventory) ? SAVE.inventory : [];
  let h = '<div class="bp-page"><div class="bp-inv-head"><div><span class="eyebrow">ИНВЕНТАРЬ</span><h2>Скины и предметы</h2><p>Каждый квадратик — оружие со скином. Пусто? Открой кейс или купи скин на рынке.</p></div><div class="bp-wallet"><b>◆ ' + SAVE.silver + '</b> <b>★ ' + SAVE.gold + '</b></div></div>';
  if (!inv.length) return h + '<div class="bp-empty"><div class="bp-empty-ico">◆</div><h3>Инвентарь пуст</h3><p>Открой Winter Case в магазине или выбери скин на рынке.</p><div class="bp-actions"><button type="button" class="primary" data-hub-go="shop">В магазин</button><button type="button" class="secondary" data-hub-go="market">На рынок</button></div></div></div>';
  h += '<div class="bp-grid">';
  for (const it of inv) {
    const looks = bpItemLooks(it); const r = BP_RARITY[it.rarity] || BP_RARITY.common; const eq = SAVE.equippedItem === it.uid;
    h += '<div class="bp-item-card rarity-' + it.rarity + (eq ? ' equipped' : '') + '" style="--rc:' + r.color + '">' + bpArt(looks) +
      '<div class="bp-item-meta"><b>' + bpEsc(it.name) + '</b><small>' + r.name + ' · ' + bpEsc(BP_COLLECTIONS[it.col] ? BP_COLLECTIONS[it.col].name : '') + (it.statTrak ? ' · <i class="bp-st">StarTrack</i>' : '') + '</small>' +
      '<div class="bp-card-btns"><button type="button" data-bp-inspect="' + it.uid + '">Осмотреть</button><button type="button" data-bp-equip="' + it.uid + '">' + (eq ? 'Надето' : 'Экипировать') + '</button></div></div></div>';
  }
  return h + '</div></div>';
}
function bpRenderBattlePassHtml() {
  const bp = SAVE.battlePass || { xp: 0, claimed: [] };
  const tiers = [
    { n: 1, xp: 100, reward: 'w_pistol_newyear', name: 'Пистолет «Хлопушка»' },
    { n: 2, xp: 250, reward: 'w_mp5_gift', name: 'UMP-45 «Подарок»' },
    { n: 3, xp: 450, reward: 'w_rifle_frost', name: 'AKR «Зимняя сказка»' },
    { n: 4, xp: 700, reward: 'w_m4_snow', name: 'M4 Ironclad «Снегопад»' },
    { n: 5, xp: 1000, reward: 'w_awp_frost', name: 'AWM «Морозный прицел»' },
    { n: 6, xp: 1400, reward: 'w_awp_arcane', name: 'AWM «Полярное сияние» · Аркан' }
  ];
  let h = '<div class="bp-page"><div class="bp-bp-head"><span class="eyebrow">BATTLE PASS · ЗИМНИЙ СЕЗОН</span><h2>Новогодний пропуск</h2><p>Опыт: <b>' + (bp.xp || 0) + ' XP</b> · получено наград: ' + (bp.claimed || []).length + ' / ' + tiers.length + '</p></div><div class="bp-tiers">';
  for (const t of tiers) {
    const unlocked = (bp.xp || 0) >= t.xp, claimed = (bp.claimed || []).includes(t.n);
    const s = BP_BY_ID[t.reward];
    h += '<div class="bp-tier' + (unlocked ? ' unlocked' : '') + (claimed ? ' claimed' : '') + '"><div class="bp-tier-num">' + t.n + '</div>' + bpArt(s) + '<b>' + bpEsc(t.name) + '</b><small>' + t.xp + ' XP</small>' +
      (claimed ? '<span class="owned-tag">ПОЛУЧЕНО</span>' : '<button type="button" class="' + (unlocked ? 'primary' : 'secondary') + '" data-bp-claim="' + t.n + '"' + (unlocked ? '' : ' disabled') + '>Забрать</button>') + '</div>';
  }
  return h + '</div><p class="hint-text">Опыт Battle Pass растёт за убийства и матчи. Награды добавляются в инвентарь.</p></div>';
}
function bpMarketMatches() {
  return BP_CATALOG.filter(it =>
    (BP_MARKET.type === 'all' || BP_MARKET.type === it.weapon) &&
    (BP_MARKET.col === 'all' || BP_MARKET.col === it.col) &&
    (BP_MARKET.rarity === 'all' || BP_MARKET.rarity === it.rarity) &&
    (BP_MARKET.st === 'all' || (BP_MARKET.st === 'yes'))
  );
}
function bpRenderMarketHtml() {
  const types = [['all', 'Все скины'], ['rifle', 'Винтовки AKR'], ['m4a4', 'M4A4'], ['m4a1', 'M4A1-S'], ['ak12', 'AK-12 / Redline'], ['awp', 'AWP / AWM'], ['m110', 'AWP Retribution'], ['m40', 'M40'], ['galil', 'FN FAL'], ['mp5', 'UMP-45'], ['pistol', 'Пистолеты'], ['deagle', 'Дигл'], ['dualies', 'Dual Berettas'], ['knife', 'Ножи']];
  const match = bpMarketMatches();
  const sidebar = '<aside class="bp-market-side">' +
    '<h3>Фильтр</h3><div class="bp-acc"><button type="button" class="bp-acc-head" data-bp-acc="type">Оружие <i>' + (BP_MARKET.open === 'type' ? '▾' : '▸') + '</i></button><div class="bp-acc-body' + (BP_MARKET.open === 'type' ? ' open' : '') + '">' +
    types.map(([id, name]) => '<button type="button" class="' + (BP_MARKET.type === id ? 'active' : '') + '" data-bp-f="type|' + id + '">' + name + '</button>').join('') + '</div></div>' +
    '<div class="bp-acc"><button type="button" class="bp-acc-head" data-bp-acc="col">Коллекция <i>' + (BP_MARKET.open === 'col' ? '▾' : '▸') + '</i></button><div class="bp-acc-body' + (BP_MARKET.open === 'col' ? ' open' : '') + '">' +
    [['all', 'Все коллекции']].concat(Object.keys(BP_COLLECTIONS).map(k => [k, BP_COLLECTIONS[k].name])).map(([id, name]) => '<button type="button" class="' + (BP_MARKET.col === id ? 'active' : '') + '" data-bp-f="col|' + id + '">' + name + '</button>').join('') + '</div></div>' +
    '<div class="bp-acc"><button type="button" class="bp-acc-head" data-bp-acc="rarity">Редкость <i>' + (BP_MARKET.open === 'rarity' ? '▾' : '▸') + '</i></button><div class="bp-acc-body' + (BP_MARKET.open === 'rarity' ? ' open' : '') + '">' +
    [['all', 'Любая редкость']].concat(BP_RARITY_ORDER.map(k => [k, BP_RARITY[k].name])).map(([id, name]) => '<button type="button" class="' + (BP_MARKET.rarity === id ? 'active' : '') + '" data-bp-f="rarity|' + id + '">' + name + '</button>').join('') + '</div></div>' +
    '<div class="bp-acc"><button type="button" class="bp-acc-head" data-bp-acc="st">StarTrack <i>' + (BP_MARKET.open === 'st' ? '▾' : '▸') + '</i></button><div class="bp-acc-body' + (BP_MARKET.open === 'st' ? ' open' : '') + '">' +
    [['all', 'Любой'], ['yes', 'Только StarTrack']].map(([id, name]) => '<button type="button" class="' + (BP_MARKET.st === id ? 'active' : '') + '" data-bp-f="st|' + id + '">' + name + '</button>').join('') + '</div></div></aside>';
  const cards = match.length ? match.map(it => {
    const r = BP_RARITY[it.rarity];
    return bpItemCard(it, { price: '◆ ' + r.price, actions: '<div class="bp-card-btns"><button type="button" data-bp-inspect="' + it.id + '">Осмотреть</button><button type="button" class="primary" data-bp-buy="' + it.id + '">Купить</button></div>' });
  }).join('') : '<div class="bp-empty"><h3>Ничего не найдено</h3><p>Сбросьте фильтр.</p></div>';
  return '<div class="bp-page"><div class="bp-market">' + sidebar + '<div class="bp-market-main"><div class="bp-market-top"><h2>РЫНОК СКИНОВ</h2><span>Найдено: ' + match.length + ' · выберите категорию слева</span></div><div class="bp-grid">' + cards + '</div></div></div></div>';
}
function bpClaimTier(n) {
  const bp = SAVE.battlePass || (SAVE.battlePass = { xp: 0, claimed: [] });
  const tiers = { 1: ['w_pistol_newyear', 100], 2: ['w_mp5_gift', 250], 3: ['w_rifle_frost', 450], 4: ['w_m4_snow', 700], 5: ['w_awp_frost', 1000], 6: ['w_awp_arcane', 1400] };
  const t = tiers[+n]; if (!t || (bp.xp || 0) < t[1] || bp.claimed.includes(+n)) return;
  const s = BP_BY_ID[t[0]]; bp.claimed.push(+n); bpSaveItem(bpMakeItem(s, false)); renderHub(); toast('Награда получена: ' + s.name, 2400, 'ok'); Sound.ui();
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-bp-close],[data-bp-case],[data-bp-inspect],[data-bp-equip],[data-bp-buy],[data-bp-f],[data-bp-acc],[data-bp-claim],#bpRollTake');
  if (!t) return;
  if (t.hasAttribute('data-bp-close') || t.id === 'bpRollTake') { bpCloseModals(); if (t.id === 'bpRollTake' && HUB_TAB === 'inventory') renderHub(); return; }
  if (t.dataset.bpCase) { bpOpenCase(t.dataset.bpCase); return; }
  if (t.dataset.bpInspect) { bpInspect(t.dataset.bpInspect); return; }
  if (t.dataset.bpEquip) { bpEquipItem(t.dataset.bpEquip); bpCloseModals(); return; }
  if (t.dataset.bpBuy) { const s = BP_BY_ID[t.dataset.bpBuy]; if (s) bpBuyItem(s); return; }
  if (t.dataset.bpAcc) { BP_MARKET.open = t.dataset.bpAcc; renderHub(); return; }
  if (t.dataset.bpF) { const [k, v] = t.dataset.bpF.split('|'); BP_MARKET[k] = v; renderHub(); return; }
  if (t.dataset.bpClaim) { bpClaimTier(t.dataset.bpClaim); return; }
});
