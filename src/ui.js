'use strict';

/* =========================================================
   СТАНДШУТЕР 3 — лобби и огромные вкладки (инвентарь, клан, друзья, настройки)
   ========================================================= */

const HUB_TITLES = { shop: 'МАГАЗИН', inventory: 'ИНВЕНТАРЬ', clan: 'НАСТРОЙКА КЛАНА', friends: 'ДРУЗЬЯ', settings: 'НАСТРОЙКА ИГРЫ', battlepass: 'BATTLE PASS', market: 'РЫНОК', events: 'СОБЫТИЯ' };
const QUALITY_LABELS = { low: 'Низкое', medium: 'Среднее', high: 'Высокое' };

let HUB_TAB = null;
let INV_SELECTED = null;
let CLAN_DRAFT = null;
let FRIEND_FILTER = 'all';
let FRIEND_SEARCH = '';
let nameHelloTimer = 0;

function initialOf(name) { return String(name || '?').trim().slice(0, 1).toUpperCase() || '?'; }
function rarityClass(skin) { return 'rarity-' + skin.rarity; }
function syncAvatarDom() {
  const av = $('#avatar'); if (!av) return;
  let img = av.querySelector('img.avatar-img');
  const svg = av.querySelector('svg');
  if (SAVE.avatar) {
    if (!img) { img = document.createElement('img'); img.className = 'avatar-img'; av.insertBefore(img, av.firstChild); }
    if (img.getAttribute('src') !== SAVE.avatar) img.src = SAVE.avatar;
    img.style.display = '';
    if (svg) svg.style.display = 'none';
  } else {
    if (img) img.style.display = 'none';
    if (svg) svg.style.display = '';
  }
}
function triggerAvatarPick() { const inp = $('#avatarFile'); if (inp) inp.click(); else toast('Поле выбора файла не найдено', 2000, 'bad'); }
function applyAvatarFile(file) {
  if (!file) return;
  if (!/^image\//i.test(file.type || '')) { toast('Выберите изображение (PNG, JPG или WebP)', 2400, 'bad'); return; }
  if (file.size > 8 * 1024 * 1024) { toast('Файл больше 8 МБ — выберите поменьше', 2400, 'bad'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      try {
        const cv = document.createElement('canvas'); cv.width = 192; cv.height = 192;
        const ctx = cv.getContext('2d');
        const side = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 192, 192);
        SAVE.avatar = cv.toDataURL('image/jpeg', 0.8);
        saveNow(); renderProfile(); if (HUB_TAB) renderHub();
        toast('Аватар установлен — виден в профиле и клане', 2400, 'ok');
      } catch (e) { toast('Не удалось обработать изображение', 2600, 'bad'); }
    };
    img.onerror = () => toast('Не удалось прочитать изображение', 2600, 'bad');
    img.src = String(reader.result || '');
  };
  reader.onerror = () => toast('Не удалось прочитать файл', 2400, 'bad');
  reader.readAsDataURL(file);
}
function addClanFriend(id, name) {
  const clean = String(id || '').replace(/\D/g, '');
  const nm = String(name || 'Друг').slice(0, 16);
  SAVE.clan.members = Array.isArray(SAVE.clan.members) ? SAVE.clan.members : [];
  if (clean && SAVE.clan.members.some(m => String(m.id) === clean)) { toast('Этот друг уже в клане', 2000); return; }
  if (SAVE.clan.members.length >= 30) { toast('В клане максимум 30 участников', 2200, 'bad'); return; }
  SAVE.clan.members.push({ id: clean, name: nm });
  saveNow(); renderHub();
  toast('Друг добавлен в клан: ' + nm, 2400, 'ok');
}
function removeClanFriend(id) {
  const clean = String(id || '').replace(/\D/g, '');
  SAVE.clan.members = (SAVE.clan.members || []).filter(m => String(m.id) !== clean);
  saveNow(); renderHub();
  toast('Участник убран из клана', 2000);
}
function mapOnline(id) {
  if (Net.status !== 'online') return 0;
  return (Net.rooms && Number(Net.rooms[id])) || 0;
}

/* =========================================================
   ПРОФИЛЬ, КАРТЫ, ЕЖЕДНЕВНАЯ НАГРАДА
   ========================================================= */
function renderProfile() {
  const s = SAVE;
  const need = xpNeedFor(s.level);
  const nameInput = $('#playerName');
  if (document.activeElement !== nameInput) nameInput.value = s.name;
  $('#avatarLvl').textContent = s.level;
  syncAvatarDom();
  const cr = compRankOf();
  $('#rankName').textContent = cr ? cr.name : rankOf(s.level);
  $('#sideRank').textContent = cr ? cr.name : rankOf(s.level);
  const cb = $('#calibBox'); if (cb) cb.innerHTML = calibBoxHtml();
  $('#xpText').textContent = s.xp + ' / ' + need;
  $('#xpBar').style.width = clamp(s.xp / need * 100, 0, 100) + '%';
  $('#coins').textContent = s.silver;
  const goldEl = $('#gold'); if (goldEl) goldEl.textContent = s.gold;
  const sb = $('#snowballs'); if (sb) sb.textContent = s.snowballs || 0;
  $('#statKills').textContent = s.kills;
  const acc = s.shots ? Math.round(s.hits / s.shots * 100) : 0;
  $('#statAcc').textContent = acc + '%';
  const accIdEl = $('#profileAccountId');
  if (accIdEl) accIdEl.textContent = (Net.account && Net.account.id) ? Net.account.id : (Net.status === 'online' ? 'создаётся…' : 'подключение…');
  $('#sideWins').textContent = s.wins;
  $('#sideClan').textContent = s.clan.tag ? '[' + s.clan.tag + '] ' + (s.clan.name || 'Клан') : '—';
  const chip = $('#profileChip');
  if (chip) {
    if (Net.status === 'online') { chip.textContent = 'в сети'; chip.className = 'chip on'; }
    else if (Net.status === 'connecting') { chip.textContent = 'подключение'; chip.className = 'chip'; }
    else { chip.textContent = 'локально'; chip.className = 'chip dim'; }
  }
}

function renderDaily() {
  const wrap = $('#dailyRewards');
  if (!wrap) return;
  wrap.innerHTML = '';
  const d = SAVE.daily, today = todayKey(), streak = d.streak || 0;
  for (let i = 0; i < 7; i++) {
    const el = document.createElement('div');
    const done = i < streak;
    const isToday = i === streak && d.last !== today;
    el.className = 'day' + (done ? ' done' : '') + (isToday ? ' today' : '');
    el.innerHTML = '<span>Д' + (i + 1) + '</span><b>' + (100 + i * 40) + '</b>';
    wrap.appendChild(el);
  }
  $('#dailyStreak').textContent = 'серия ' + streak;
  const btn = $('#btnDaily');
  const claimed = d.last === today;
  btn.disabled = claimed;
  btn.textContent = claimed ? 'Уже получено' : 'Забрать награду';
}

function todayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

function claimDaily() {
  const d = SAVE.daily, today = todayKey();
  if (d.last === today) return;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yk = y.getFullYear() + '-' + (y.getMonth() + 1) + '-' + y.getDate();
  d.streak = d.last === yk ? Math.min(7, (d.streak || 0) + 1) : 1;
  d.last = today;
  const coins = coinBonus(100 + (d.streak - 1) * 40);
  SAVE.silver += coins; saveNow();
  renderDaily(); renderProfile(); Sound.ui();
  toast('Награда получена: +' + coins + ' монет', 2600, 'ok');
}

const MODE_NAMES = { online: 'онлайн FFA', tdm: 'командный бой', bomb: 'закладка бомбы', allies: 'союзники 2×2', tsarev: 'царёвы 5×5', duel: 'дуэль 1×1', escape: 'побег от Снегурочки' };
function updatePlaySub() {
  const el = $('#playSub'); if (!el) return;
  const m = MAPS[SAVE.map] || MAPS.core;
  if (SAVE.mode === 'online') el.textContent = 'онлайн · ' + m.name.toLowerCase() + ' · до 20 убийств';
  else if (SAVE.mode === 'bomb') el.textContent = 'закладка бомбы · ' + m.name.toLowerCase() + ' · 60 секунд';
  else if (SAVE.mode === 'allies') el.textContent = 'союзники 2×2 · ' + m.name.toLowerCase() + ' · калибровка';
  else if (SAVE.mode === 'tsarev') el.textContent = 'царёвы 5×5 · ' + m.name.toLowerCase() + ' · калибровка';
  else if (SAVE.mode === 'duel') el.textContent = 'дуэль 1×1 · ' + m.name.toLowerCase() + ' · калибровка';
  else if (SAVE.mode === 'escape') el.textContent = 'побег от Снегурочки · ' + m.name.toLowerCase() + ' · лабиринт 200×200';
  else el.textContent = 'командный бой · ' + m.name.toLowerCase() + ' · 60 секунд';
  const qm = $('#s2QuickMap'); if (qm) qm.textContent = m.name.toUpperCase();
}
function compRankOf() {
  const ranks = SAVE.ranks || {};
  let best = null, bestIdx = -1;
  for (const m of CALIB_MODES) {
    const r = ranks[m]; if (!r) continue;
    const idx = CALIB_RANKS.findIndex(x => x.id === r);
    if (idx > bestIdx) { bestIdx = idx; best = r; }
  }
  return best ? calibRankById(best) : null;
}
function calibBoxHtml() {
  const best = compRankOf();
  const rankLine = best
    ? '<div class="calib-best" style="--rk:' + best.color + '"><i>СОРЕВНОВАТЕЛЬНЫЙ РАНГ</i><b>' + esc(best.name.toUpperCase()) + '</b></div>'
    : '<div class="calib-best"><i>КАЛИБРОВКА</i><b>10 КАТОК ЗА РЕЖИМ</b></div>';
  const rows = CALIB_MODES.map(m => {
    const c = calibModeOf(SAVE, m);
    const games = c.w + c.l;
    const done = c.done && c.rank;
    const rk = done ? calibRankById(c.rank) : null;
    const pct = clamp(games / CALIB_GAMES * 100, 0, 100);
    return '<div class="calib-row"><span>' + esc(CALIB_MODE_NAMES[m]) + '</span>' +
      (done ? '<b style="color:' + (rk ? rk.color : '#fff') + '">' + esc(rk ? rk.name : '—') + ' · ' + c.w + '–' + c.l + '</b>'
        : '<b>' + c.w + ' побед · ' + c.l + ' пораж. · ' + games + '/' + CALIB_GAMES + '</b>') +
      '<div class="calib-bar"><i style="width:' + pct + '%;background:' + (done && rk ? rk.color : 'var(--accent)') + '"></i></div></div>';
  }).join('');
  return rankLine + rows;
}

function applyModeUI() {
  $$('#modeSwitch button').forEach(b => b.classList.toggle('active', b.dataset.mode === SAVE.mode));
  $$('#sideSwitch button').forEach(b => b.classList.toggle('active', b.dataset.side === SAVE.side));
  updatePlaySub();
}

function setMode(mode) {
  if (!MODE_NAMES[mode]) return;
  SAVE.mode = mode;
  if (mode === 'tsarev' && !MAPS[SAVE.map]) SAVE.map = 'sandstone';
  saveNow(); applyModeUI(); Sound.ui();
  if (mode === 'online' && Net.status !== 'online') { Net.waitOnline(1500); }
}

function renderMaps() {
  const wrap = $('#mapList');
  if (!wrap) return;
  wrap.innerHTML = '';
  const tones = {
    core: 'linear-gradient(135deg,#33465f,#141d2a)',
    port: 'linear-gradient(135deg,#523526,#1d1512)',
    dunes: 'linear-gradient(135deg,#5c4a2b,#241d12)',
    sakura: 'linear-gradient(135deg,#7a3b62,#2a1626)',
    sandstone: 'linear-gradient(135deg,#8a6234,#2b2013)',
    mirage: 'linear-gradient(135deg,#7a4a26,#2a1b10)',
    bazar: 'linear-gradient(135deg,#7a5030,#2b1b10)',
    depot: 'linear-gradient(135deg,#3e4c5c,#141b24)',
    fortress: 'linear-gradient(135deg,#5d5850,#1e1c19)',
  sandstone4: 'linear-gradient(135deg,#b08a52,#5a441f)',
  dust: 'linear-gradient(135deg,#c49a5a,#5c4222)'
  };
  Object.values(MAPS).forEach(m => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-item' + (SAVE.map === m.id ? ' active' : '');
    btn.dataset.map = m.id;
    const n = mapOnline(m.id);
    btn.innerHTML = '<div class="map-thumb" style="background:' + tones[m.id] + '"></div>' +
      '<div class="map-meta"><b>' + esc(m.name) + '</b><i>' + esc(m.sub) + '</i></div>' +
      '<div><div class="map-count' + (n ? '' : ' zero') + '">' + (Net.status === 'online' ? n + ' в игре' : 'локально') + '</div>' +
      '<div class="map-deg" style="margin-top:3px;text-align:right">' + esc(m.tag) + '</div></div>';
    btn.addEventListener('click', () => {
      SAVE.map = m.id; saveNow(); renderMaps(); Sound.ui();
      const desc = $('#mapDesc'); if (desc) desc.textContent = m.desc;
      Net.refreshHello();
    });
    wrap.appendChild(btn);
  });
  const m = MAPS[SAVE.map] || MAPS.core;
  const desc = $('#mapDesc'); if (desc) desc.textContent = m.desc;
  const mp = $('#mapPlayers'); if (mp) mp.textContent = Net.status === 'online' ? Net.online + ' онлайн' : (Net.status === 'connecting' ? 'подключение…' : 'офлайн');
  updatePlaySub();
}

/* =========================================================
   ДРУЗЬЯ: ОБЩИЕ ДАННЫЕ
   ========================================================= */
function onlineMap() {
  const m = new Map();
  if (Net.status === 'online') {
    for (const p of Net.players) if (p && p.name) m.set(String(p.name).toLowerCase(), p);
  }
  return m;
}

function friendRows() {
  const list = Net.status === 'online' ? Net.friendProfiles.slice() : [];
  const online = new Map((Net.players || []).map(p => [String(p.id), p]));
  return list.map(f => {
    const p = online.get(String(f.id));
    return Object.assign({}, f, p || {}, { id: f.id, name: (p && p.name) || f.name || 'Игрок', online: !!p || !!f.online, status: p ? p.status : f.status });
  });
}

function renderLobbyFriends() {
  const ul = $('#friendsList'); if (!ul) return;
  const rows = friendRows();
  rows.sort((a, b) => (a.status === 'playing' ? 0 : 1) - (b.status === 'playing' ? 0 : 1));
  const fc = $('#friendsCount');
  if (fc) fc.textContent = Net.status === 'online' ? rows.length + ' друзей · ' + rows.filter(r => r.online).length + ' в сети' : 'подключение…';
  ul.innerHTML = '';
  if (!rows.length) {
    const msg = Net.status === 'online'
      ? 'Друзей пока нет. Откройте вкладку «Друзья» и добавьте игрока по его ID.'
      : 'Сервер не в сети. Запустите <b>node server.js</b> или укажите адрес во вкладке «Настройки».';
    ul.innerHTML = '<li class="friend-empty" style="display:block;background:none;border:0;padding:8px 2px">' + msg + '</li>';
    return;
  }
  rows.slice(0, 7).forEach(r => {
    const li = document.createElement('li');
    li.dataset.fid = String(r.id || '');
    li.dataset.fname = String(r.name || 'Игрок');
    li.title = 'Правая кнопка мыши — пригласить в лобби';
    const tag = r.clan ? '<small>[' + esc(r.clan) + ']</small>' : '';
    const playing = r.status === 'playing';
    const status = playing ? (r.lobbyId ? 'в лобби' : 'в игре') : (r.online ? 'в сети' : 'не в сети');
    li.innerHTML = '<div class="f-ava' + (playing ? ' playing' : '') + '">' + esc(initialOf(r.name)) + '</div>' +
      '<div class="f-name">' + esc(r.name) + tag + '<small style="opacity:.55;margin-left:5px">#' + esc(String(r.id)) + '</small></div>' +
      '<div class="f-status ' + (playing ? 'playing' : (r.online ? '' : 'off')) + '">' + status + '</div>';
    ul.appendChild(li);
  });
}

/* ---------- правая кнопка на друге в боковом меню: пригласить в лобби ---------- */
function hideFriendCtx() { const el = $('#friendCtx'); if (el) el.classList.add('hidden'); }
function showFriendCtx(x, y, fid, fname) {
  let menu = $('#friendCtx');
  if (!menu) {
    menu = document.createElement('div');
    menu.id = 'friendCtx'; menu.className = 'friend-ctx hidden';
    document.body.appendChild(menu);
  }
  menu.dataset.fid = String(fid || '');
  menu.dataset.fname = String(fname || 'Игрок');
  menu.innerHTML = '<div class="fc-head">' + esc(fname || 'Игрок') + ' · пригласить в лобби</div>' +
    '<button type="button" data-fctx-mode="allies">Союзники 2×2 · с другом против ботов</button>' +
    '<button type="button" data-fctx-mode="tsarev">Царёвы 5×5 · Сэндстоун</button>' +
    '<button type="button" data-fctx-mode="duel">Дуэль 1×1 · калибровка</button>' +
    '<button type="button" data-fctx-mode="ffa">Онлайн FFA</button>';
  menu.classList.remove('hidden');
  const w = menu.offsetWidth || 250, h = menu.offsetHeight || 180;
  menu.style.left = Math.max(6, Math.min(window.innerWidth - w - 6, x)) + 'px';
  menu.style.top = Math.max(6, Math.min(window.innerHeight - h - 6, y)) + 'px';
}
async function inviteFriendToLobby(fid, fname, mode) {
  hideFriendCtx();
  if (!fid) return;
  if (Net.status !== 'online') { toast('Онлайн-сервер недоступен — приглашение не отправить', 2600, 'bad'); return; }
  const map = mode === 'tsarev' ? 'sandstone' : (MAPS[SAVE.map] ? SAVE.map : 'core');
  const maxPlayers = mode === 'tsarev' ? 10 : (mode === 'allies' ? 2 : (mode === 'duel' ? 2 : 12));
  const lobbyName = (SAVE.name || 'Игрок').slice(0, 14) + ' · ' + (CALIB_MODES_SHORT[mode] || 'FFA');
  try {
    const joined = await Net.createLobby({ name: lobbyName, mode, map, maxPlayers });
    const lid = joined && joined.lobby ? joined.lobby.id : '';
    Net.send({ t: 'friend_invite', id: fid, lobbyId: lid, mode, map, name: lobbyName, maxPlayers });
    Net.send({ t: 'chat', text: '@' + (fname || 'Друг') + ', приглашаю в лобби «' + lobbyName + '»!' });
    toast('Приглашение отправлено: ' + (fname || 'Друг') + ' · ' + (CALIB_MODES_SHORT[mode] || 'FFA'), 3000, 'ok');
    closeHub();
    Game.play('online', map, { roomId: lid, mode, maxPlayers, name: lobbyName });
  } catch (e) {
    toast('Не удалось создать лобби: ' + (e && e.message || 'ошибка'), 3000, 'bad');
  }
}
function bindFriendCtx() {
  document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('#friendCtx')) hideFriendCtx(); });
  document.addEventListener('contextmenu', e => {
    const li = e.target.closest ? e.target.closest('#friendsList li[data-fid], #localFriendsList .player-card[data-fid], #onlinePlayersList .player-card[data-fid]') : null;
    if (!li) return;
    const fid = li.dataset.fid || '';
    if (!fid || fid === String(Net.id || '')) return;
    e.preventDefault();
    showFriendCtx(e.clientX, e.clientY, fid, li.dataset.fname || 'Игрок');
  });
  document.addEventListener('click', e => {
    const b = e.target.closest ? e.target.closest('#friendCtx button[data-fctx-mode]') : null;
    if (!b) return;
    const menu = $('#friendCtx');
    inviteFriendToLobby(menu && menu.dataset.fid, menu && menu.dataset.fname, b.dataset.fctxMode);
  });
}

function updateNetBadges() {
  const pill = $('#netPill'), txt = $('#netPillText');
  if (pill && txt) {
    pill.classList.toggle('online', Net.status === 'online');
    pill.classList.toggle('connecting', Net.status === 'connecting');
    txt.textContent = Net.status === 'online' ? 'онлайн · ' + Net.online : (Net.status === 'connecting' ? 'подключение…' : 'локальный режим');
  }
  $$('.map-item').forEach(el => {
    const c = el.querySelector('.map-count'); if (!c) return;
    const id = el.dataset.map;
    const n = mapOnline(id);
    c.textContent = Net.status === 'online' ? n + ' в игре' : 'локально';
    c.classList.toggle('zero', n === 0);
  });
  const mp = $('#mapPlayers');
  if (mp) mp.textContent = Net.status === 'online' ? Net.online + ' онлайн' : (Net.status === 'connecting' ? 'подключение…' : 'офлайн');
  const badge = $('#hubFriendsBadge');
  if (badge) badge.textContent = Net.status === 'online' ? String(Net.online) : '0';
  const chip = $('#profileChip');
  if (chip) {
    if (Net.status === 'online') { chip.textContent = 'в сети'; chip.className = 'chip on'; }
    else if (Net.status === 'connecting') { chip.textContent = 'подключение'; chip.className = 'chip'; }
    else { chip.textContent = 'локально'; chip.className = 'chip dim'; }
  }
  const pa = $('#profileAccountId');
  if (pa) pa.textContent = (Net.account && Net.account.id) ? Net.account.id : (Net.status === 'online' ? 'создаётся…' : 'подключение…');
  renderLobbyFriends();
  if (HUB_TAB === 'friends') refreshFriendsHub();
  if (HUB_TAB === 'settings') refreshNetStatusBox();
}

function onNetUi(evt, data) {
  if (evt === 'friend_added' && data) {
    toast('Друг добавлен: ' + (data.name || 'Игрок') + ' · ID ' + data.id, 2800, 'ok');
  } else if (evt === 'friend_removed') {
    toast('Игрок удалён из друзей', 2000);
  } else if (evt === 'friend_error') {
    const errs = {
      not_found: 'Игрок не в сети — добавьте ID, и он появится в друзьях, когда зайдёт',
      self: 'Это ваш собственный ID',
      bad_id: 'ID должен состоять из 8 цифр',
      limit: 'Список друзей заполнен (максимум 50)',
      relay: 'Публичный онлайн ещё подключается — попробуйте через пару секунд'
    };
    toast(errs[data && data.code] || (data && data.message) || 'Не удалось добавить друга', 3200, 'bad');
  } else if (evt === 'kicked') {
    toast(data || 'Аккаунт открыт в другой вкладке или на другом устройстве', 4000, 'bad');
  } else if (evt === 'lobby_left' && data && data.reason) {
    toast(data.reason, 3200, 'bad');
  } else if (evt === 'lobby_update' && HUB_TAB === 'friends') {
    refreshFriendsHub();
  } else if (evt === 'invite' && data) {
    const modeName = LOBBY_MODE_NAMES[data.mode] || 'Лобби';
    const mapName = (MAPS[data.map] && MAPS[data.map].name) || data.map || '';
    toast((data.fromName || 'Друг') + ' приглашает в лобби «' + (data.lobbyName || modeName) + '»', 3600, 'ok');
    if (!Game.state.active) {
      openModal('Приглашение в лобби',
        '<p style="margin:0 0 12px">' + esc(data.fromName || 'Друг') + ' приглашает вас сыграть: <b>' + esc(modeName) + '</b>' + (mapName ? ' · карта «' + esc(mapName) + '»' : '') + '.</p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="primary" data-invite-accept="' + escAttr(data.lobbyId || '') + '|' + escAttr(data.map || 'core') + '" data-invite-mode="' + escAttr(data.mode || 'ffa') + '" data-invite-max="' + escAttr(String(data.maxPlayers || 0)) + '" data-invite-name="' + escAttr(data.lobbyName || '') + '">Принять и войти</button>' +
        '<button type="button" class="secondary" data-invite-decline="1">Позже</button></div>');
    }
  }
  updateNetBadges();
  if (evt === 'chat' && HUB_TAB === 'friends') renderLobbyChat();
}

function copyOwnAccountId() {
  const id = (Net.account && Net.account.id) || '';
  if (!id) { toast('ID ещё не получен — нужно подключение к серверу', 2600, 'bad'); return; }
  copyText(id).then(ok => toast(ok ? 'Ваш ID скопирован: ' + id : 'Не удалось скопировать ID', 2600, ok ? 'ok' : 'bad'));
}

/* =========================================================
   МОДАЛКА И БУФЕР ОБМЕНА
   ========================================================= */
function openModal(title, html) {
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = html;
  $('#modal').classList.remove('hidden');
}
function closeModal() { $('#modal').classList.add('hidden'); }

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-999px'; ta.style.top = '0';
    document.body.appendChild(ta); ta.focus(); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

/* =========================================================
   ОГРОМНЫЕ ВКЛАДКИ: ОТКРЫТИЕ И РОУТИНГ
   ========================================================= */
function openHub(tab) {
  if (Game.state.active) return;
  if (!HUB_TITLES[tab]) tab = 'inventory';
  HUB_TAB = tab;
  INV_SELECTED = SAVE.equipped;
  if (tab === 'clan') CLAN_DRAFT = { ...SAVE.clan };
  $('#hub').classList.remove('hidden');
  renderHub();
  Sound.ui();
}

function closeHub() {
  if ($('#hub').classList.contains('hidden')) return;
  $('#hub').classList.add('hidden');
  HUB_TAB = null; CLAN_DRAFT = null;
  renderProfile();
}

function switchHub(tab) {
  if (!HUB_TITLES[tab] || HUB_TAB === tab) return;
  HUB_TAB = tab;
  if (tab === 'inventory') INV_SELECTED = SAVE.equipped;
  if (tab === 'clan') CLAN_DRAFT = { ...SAVE.clan };
  renderHub(); Sound.ui();
}

function renderHub() {
  if (!HUB_TAB) return;
  $('#hubTitle').textContent = HUB_TITLES[HUB_TAB];
  $$('#hubTabs button').forEach(b => b.classList.toggle('active', b.dataset.hub === HUB_TAB));
  $$('#hubRail [data-hub-jump]').forEach(b => b.classList.toggle('active', b.dataset.hubJump === HUB_TAB));
  const hs = $('#hubSilver'), hg = $('#hubGold');
  if (hs) hs.textContent = String(SAVE.silver || 0);
  if (hg) hg.textContent = String(SAVE.gold || 0);
  const hsn = $('#hubSnow'); if (hsn) hsn.textContent = String(SAVE.snowballs || 0);
  const badge = $('#hubFriendsBadge'); if (badge) badge.textContent = Net.status === 'online' ? String(Net.online) : '0';
  const body = $('#hubBody');
  body.scrollTop = 0;
  if (HUB_TAB === 'inventory') body.innerHTML = renderInventoryHub();
  else if (HUB_TAB === 'clan') body.innerHTML = renderClanHub();
  else if (HUB_TAB === 'friends') { body.innerHTML = renderFriendsSkeleton(); refreshFriendsHub(); renderLobbyChat(); }
  else if (HUB_TAB === 'settings') { body.innerHTML = renderSettingsHub(); refreshNetStatusBox(); }
  else if (HUB_TAB === 'battlepass') body.innerHTML = bpRenderBattlePassHtml();
  else if (HUB_TAB === 'market') body.innerHTML = bpRenderMarketHtml();
  else if (HUB_TAB === 'events') body.innerHTML = renderEventsHub();
  else body.innerHTML = renderShopHub();
}

/* =========================================================
   ВКЛАДКА «ИНВЕНТАРЬ»
   ========================================================= */
function invWeaponCardsHtml() {
  const ids = Array.from(new Set((SAVE.ownedWeapons || []).filter(id => WEAPONS[id] && id !== 'knife' && WEAPONS[id].cat !== 'knife')));
  const ownedSkins = (SAVE.ownedWeaponSkins && SAVE.ownedWeaponSkins.length) ? SAVE.ownedWeaponSkins : ['factory'];
  return ids.map(id => {
    const w = WEAPONS[id] || WEAPONS.rifle;
    const cur = SAVE.adminUnlocked && SAVE.adminRainbow ? 'admin_rainbow' : ((SAVE.weaponSkins && SAVE.weaponSkins[id]) || 'factory');
    const sk = WEAPON_SKINS[cur] || WEAPON_SKINS.factory;
    const eq = SAVE.equippedWeapon === id;
    const chips = ownedSkins.map(sid => {
      const s = WEAPON_SKINS[sid]; if (!s) return '';
      const active = !SAVE.adminRainbow && cur === sid;
      return '<button type="button" class="mini-btn' + (active ? ' go' : '') + '" data-weapon-skin="' + id + '|' + sid + '">' + esc(s.name) + '</button>';
    }).join('');
    const adminChip = SAVE.adminUnlocked ? '<button type="button" class="mini-btn' + (SAVE.adminRainbow ? ' go' : '') + '" data-weapon-skin="' + id + '|admin_rainbow">Радужный</button>' : '';
    const paint = SAVE.adminRainbow ? 'linear-gradient(135deg,#ff3b6b,#ffd35a 30%,#5ae8ff 60%,#8f7dff)' : ('linear-gradient(135deg,' + sk.c1 + ',' + sk.c2 + ' 55%,' + sk.c3 + ')');
    return '<div class="shop-card' + (eq ? ' featured' : '') + '">' +
      '<div class="skin-swatch" style="background:' + paint + ';display:grid;place-items:center;font-size:13px;font-weight:800;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.7)">' + esc(w.short || w.name) + '</div>' +
      '<h4>' + esc(w.name) + '</h4><small>' + esc((WEAPON_SKINS[cur] || WEAPON_SKINS.factory).name) + (eq ? ' · ЭКИПИРОВАНО' : '') + '</small>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">' + chips + adminChip + '</div>' +
      stickerSlotsHtml(id) +
      '<div class="buy-row"><b>' + (eq ? 'В руках' : 'В арсенале') + '</b>' + (eq ? '<span class="owned-tag">АКТИВНО</span>' : '<button type="button" data-weapon-equip="' + id + '">Экипировать</button>') + '</div></div>';
  }).join('');
}
function invKnifeCardsHtml() {
  const ids = (SAVE.ownedKnives && SAVE.ownedKnives.length) ? SAVE.ownedKnives.slice() : ['kitchen_steel'];
  return ids.map(id => {
    const k = KNIVES[id] || KNIVES.kitchen_steel;
    const eq = SAVE.equippedKnife === id;
    const label = k.type === 'butterfly' ? 'БАБОЧКА' : (k.type === 'karambit' ? 'КЕРАМБИТ' : (k.type === 'm9' ? 'M9' : 'КУХОННЫЙ'));
    const paint = SAVE.adminUnlocked && SAVE.adminRainbow ? 'linear-gradient(135deg,#ff3b6b,#ffd35a 30%,#5ae8ff 60%,#8f7dff)' : ('linear-gradient(135deg,' + k.c1 + ',' + k.c2 + ' 60%,' + k.grip + ')');
    return '<div class="shop-card' + (eq ? ' featured' : '') + '"><div class="skin-swatch" style="background:' + paint + ';display:grid;place-items:center;font-size:14px;font-weight:800;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.7)">' + label + '</div><h4>' + esc(k.name) + '</h4><small>' + esc(k.desc || '') + '</small><div class="buy-row"><b>' + (eq ? 'В руках' : 'В коллекции') + '</b>' + (eq ? '<span class="owned-tag">АКТИВНО</span>' : '<button type="button" data-knife-equip="' + id + '">Экипировать</button>') + '</div></div>';
  }).join('');
}

function renderInventoryHub() { return bpRenderInventoryHtml() + '<div class="bp-page" style="margin-top:14px"><section class="card"><div class="card-head"><h3>ОРУЖИЕ И НОЖИ · ПРИМЕНИТЬ СКИНЫ</h3><span>все купленные стволы и клинки</span></div><div class="shop-grid">' + invWeaponCardsHtml() + invKnifeCardsHtml() + '</div></section></div>'; }
const MAX_RESERVE_HINT = 180;

function equipSkin(id) {
  if (!SKINS[id]) return;
  if (!SAVE.owned.includes(id)) { toast('Сначала купите этот скин', 2200, 'bad'); return; }
  SAVE.equipped = id; saveNow(); Net.refreshHello();
  renderProfile();
  if (HUB_TAB) renderHub();
  Sound.ui();
  toast('Экипирован скин: ' + SKINS[id].name, 2200, 'ok');
}

function buySkin(id) {
  const item = SKINS[id]; if (!item) return;
  if (SAVE.owned.includes(id)) { INV_SELECTED = id; if (HUB_TAB) renderHub(); return; }
  if (SAVE.silver < item.price) { toast('Недостаточно монет: нужно ◆ ' + item.price, 2400, 'bad'); return; }
  SAVE.silver -= item.price; SAVE.owned.push(id); SAVE.equipped = id; saveNow(); Net.refreshHello();
  INV_SELECTED = id;
  renderProfile();
  if (HUB_TAB) renderHub();
  Sound.ui();
  toast('Куплено и экипировано: ' + item.name, 2600, 'ok');
}

/* =========================================================
   ВКЛАДКА «НАСТРОЙКА КЛАНА»
   ========================================================= */
function clanMembersList() {
  const arr = [{ name: SAVE.name || 'Игрок', role: 'Лидер', self: true, level: SAVE.level, id: (Net.account && Net.account.id) || '' }];
  for (const m of (SAVE.clan.members || [])) {
    const online = (Net.players || []).some(p => p && String(p.id) === String(m.id));
    arr.push({ name: m.name || 'Друг', role: online ? 'Боец · в сети' : 'Боец', level: 1 + Math.floor((m.name || 'x').length % 8), id: m.id, friend: true });
  }
  return arr;
}

function renderClanHub() {
  if (!CLAN_DRAFT) CLAN_DRAFT = { ...SAVE.clan };
  const d = CLAN_DRAFT;
  const color = d.color || '#ff7a1a';
  const rgb = hexToRgb(color).join(',');
  const members = clanMembersList();
  const lvl = clanLevelOf(SAVE.clan.xp || 0), clXp = (SAVE.clan.xp || 0) % 500;
  const emOpts = CLAN_EMBLEMS.map(e => '<button type="button" class="emblem-opt' + (d.emblem === e.id ? ' active' : '') + '" data-emblem="' + e.id + '">' + e.label + '</button>').join('');
  const colOpts = CLAN_COLORS.map(c => '<button type="button" class="color-opt' + (color.toLowerCase() === c.toLowerCase() ? ' active' : '') + '" data-clan-color="' + c + '" style="background:' + c + '" aria-label="Цвет ' + c + '"></button>').join('');
  const membersHtml = members.map((m, i) =>
    '<div class="clan-member">' + (m.self && SAVE.avatar ? '<img class="clan-emblem tiny avatar-tiny" src="' + escAttr(SAVE.avatar) + '" alt="Аватар">' : '<div class="clan-emblem tiny">' + esc(initialOf(m.name)) + '</div>') +
    '<div><b>' + esc(m.name) + '</b><i>Уровень ' + m.level + '</i></div><em>' + m.role + '</em>' +
    (m.friend ? '<button type="button" class="mini-btn" data-clan-rem="' + escAttr(m.id) + '" title="Убрать из клана">✕</button>' : '') + '</div>'
  ).join('');
  const clanIds = new Set((SAVE.clan.members || []).map(m => String(m.id)));
  let allFriends = [];
  try { allFriends = friendRows(); } catch (e) { allFriends = []; }
  const cand = allFriends.filter(f => !clanIds.has(String(f.id)));
  const addFriendsHtml = cand.length
    ? cand.map(f => '<div class="clan-member"><div class="clan-emblem tiny">' + esc(initialOf(f.name)) + '</div><div><b>' + esc(f.name) + '</b><i>' + (f.online ? 'в сети' : 'не в сети') + ' · ID ' + esc(String(f.id)) + '</i></div><button type="button" class="mini-btn go" data-clan-add="' + escAttr(f.id) + '|' + escAttr(f.name) + '">В клан</button></div>').join('')
    : '<div class="friend-empty" style="grid-column:1/-1">' + (allFriends.length ? 'Все ваши друзья уже в клане.' : 'Сначала добавьте друзей во вкладке «Друзья» — затем их можно будет добавить в клан здесь.') + '</div>';
  const leaderEmblem = SAVE.avatar
    ? '<img class="clan-avatar-img" src="' + escAttr(SAVE.avatar) + '" alt="Аватар клана">'
    : emblemLabel(d.emblem);

  return '<div class="hub-page clan-page" style="--clan:' + color + ';--clan-2:' + lightenHex(color, 0.5) + ';--clan-rgb:' + rgb + '">' +
    '<section class="clan-banner" id="clanBanner">' +
      '<div class="clan-emblem big' + (SAVE.avatar ? ' has-avatar' : '') + '" id="clanBigEmblem">' + leaderEmblem + '</div>' +
      '<div class="clan-banner-info">' +
        '<span class="eyebrow">КЛАН-ПРОФИЛЬ · ВИЗИТНАЯ КАРТОЧКА</span>' +
        '<h2 id="clanPreviewName">' + esc((d.name || 'БЕЗЫМЯННЫЙ КЛАН').toUpperCase()) + '</h2>' +
        '<p id="clanPreviewMotto">' + esc(d.motto || 'Девиз ещё не выбран') + '</p>' +
        '<div class="clan-tags"><span id="clanPreviewTag">[' + esc(d.tag || 'S3') + ']</span><span id="clanMembersBadge">' + members.length + ' участников</span><span id="clanLevelTag">Уровень ' + lvl + '</span><span>+5% опыта · +10% монет</span></div>' +
      '</div>' +
      '<div class="clan-level"><span>Уровень клана</span><b id="clanLevelNum">' + lvl + '</b><div class="xp-bar" style="margin-top:8px"><i id="clanXpBar" style="width:' + clamp(clXp / 500 * 100, 0, 100) + '%"></i></div><small id="clanXpText">' + clXp + ' / 500 XP</small></div>' +
    '</section>' +
    '<div class="clan-grid">' +
      '<section class="card">' +
        '<div class="card-head"><h3>Настройка клана</h3><span>изменения применяются кнопкой «Сохранить»</span></div>' +
        '<div class="field"><label for="clanName">Название клана</label><input class="text-field" id="clanName" maxlength="22" value="' + escAttr(d.name || '') + '" placeholder="Например: Стальные волки" autocomplete="off"></div>' +
        '<div class="field"><label for="clanTag">Тег клана · 2–5 символов</label><input class="text-field" id="clanTag" maxlength="5" value="' + escAttr(d.tag || '') + '" placeholder="SW" autocomplete="off"></div>' +
        '<div class="field"><label for="clanMotto">Девиз</label><input class="text-field" id="clanMotto" maxlength="64" value="' + escAttr(d.motto || '') + '" placeholder="Например: Один за всех — и пули мимо" autocomplete="off"></div>' +
        '<div class="field"><label>Эмблема</label><div class="emblem-picker">' + emOpts + '</div></div>' +
        '<div class="field"><label>Цвет клана</label><div class="color-picker">' + colOpts + '</div></div>' +
        '<div class="clan-actions"><button class="primary" id="clanSave">Сохранить клан</button><button class="secondary" id="clanCopy">Скопировать приглашение</button><button class="secondary" id="clanAvatarBtn" type="button">Сменить аватар</button><button class="secondary" id="clanReset">Очистить</button></div>' +
      '</section>' +
      '<section class="card">' +
        '<div class="card-head"><h3>Карточка клана</h3><span>так вас видят друзья</span></div>' +
        '<div class="clan-card" id="clanCard">' +
          '<div class="clan-emblem big' + (SAVE.avatar ? ' has-avatar' : '') + '" id="clanCardEmblem">' + leaderEmblem + '</div>' +
          '<h4 id="clanCardName">' + esc((d.name || 'БЕЗЫМЯННЫЙ КЛАН').toUpperCase()) + '</h4>' +
          '<p id="clanCardMotto">' + esc(d.motto || 'Девиз ещё не выбран') + '</p>' +
          '<div class="clan-tags" style="justify-content:center"><span id="clanCardTag">[' + esc(d.tag || 'S3') + ']</span><span>Уровень ' + lvl + '</span></div>' +
          '<div class="clan-card-stats"><div><b>' + (SAVE.clan.tag ? SAVE.level : 1) + '</b><i>Уровень</i></div><div><b>' + SAVE.wins + '</b><i>Победы</i></div><div><b>' + members.length + '</b><i>Состав</i></div></div>' +
        '</div>' +
        '<div class="clan-perks">' +
          '<div class="perk"><i>XP</i><b>Сыгранность</b><span>+5% опыта за каждый матч, пока клан создан.</span></div>' +
          '<div class="perk"><i>◆</i><b>Клановая казна</b><span>+10% монет за победы и убийства.</span></div>' +
          '<div class="perk"><i>★</i><b>Метка в бою</b><span>Тег клана [TAG] виден в лобби и в онлайне.</span></div>' +
        '</div>' +
      '</section>' +
      '<section class="card" style="grid-column:1/-1"><div class="card-head"><h3>Состав клана</h3><span>' + members.length + ' участников · лидер и друзья</span></div><div class="clan-list" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">' + membersHtml + '</div></section>' +
      '<section class="card" style="grid-column:1/-1"><div class="card-head"><h3>Добавить друзей в клан</h3><span>друзья из списка друзей</span></div><div class="clan-list" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">' + addFriendsHtml + '</div></section>' +
    '</div>' +
  '</div>';
}

function emblemLabel(id) {
  const e = CLAN_EMBLEMS.find(x => x.id === id);
  return e ? e.label : 'S3';
}

function readClanInputs() {
  if (!CLAN_DRAFT) CLAN_DRAFT = { ...SAVE.clan };
  const n = $('#clanName'), t = $('#clanTag'), m = $('#clanMotto');
  if (n) CLAN_DRAFT.name = n.value.trim().slice(0, 22);
  if (t) CLAN_DRAFT.tag = t.value.trim().toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/g, '').slice(0, 5);
  if (m) CLAN_DRAFT.motto = m.value.trim().slice(0, 64);
}

function updateClanPreviewDom() {
  if (!CLAN_DRAFT) return;
  readClanInputs();
  const d = CLAN_DRAFT;
  const page = $('.clan-page'); if (!page) return;
  const color = d.color || '#ff7a1a';
  page.style.setProperty('--clan', color);
  page.style.setProperty('--clan-2', lightenHex(color, 0.5));
  page.style.setProperty('--clan-rgb', hexToRgb(color).join(','));
  const name = (d.name || 'Безымянный клан').toUpperCase();
  const motto = d.motto || 'Девиз ещё не выбран';
  const tag = '[' + (d.tag || 'S3') + ']';
  const emblem = emblemLabel(d.emblem);
  const set = (id, val) => { const el = $('#' + id); if (el) el.textContent = val; };
  set('clanPreviewName', name); set('clanCardName', name);
  set('clanPreviewMotto', motto); set('clanCardMotto', motto);
  set('clanPreviewTag', tag); set('clanCardTag', tag);
  $$('.clan-emblem.big', page).forEach(el => { if (!el.querySelector('img')) el.textContent = emblem; });
  $$('.clan-member .clan-emblem.tiny', page).forEach(el => { if (!el.querySelector('img')) el.textContent = emblem; });
}

function saveClan() {
  if (!CLAN_DRAFT) CLAN_DRAFT = { ...SAVE.clan };
  readClanInputs();
  const name = CLAN_DRAFT.name.trim().slice(0, 22);
  let tag = CLAN_DRAFT.tag.trim().toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/g, '').slice(0, 5);
  if (!name) { toast('Введите название клана', 2400, 'bad'); return; }
  if (tag.length < 2) {
    const auto = name.replace(/[^A-Za-zА-Яа-яЁё0-9]/g, '').toUpperCase().slice(0, 3);
    if (auto.length >= 2) tag = auto; else { toast('Тег клана: 2–5 букв или цифр', 2400, 'bad'); return; }
  }
  SAVE.clan = {
    ...SAVE.clan, name, tag, motto: (CLAN_DRAFT.motto || '').slice(0, 64),
    emblem: CLAN_DRAFT.emblem || 's3', color: CLAN_DRAFT.color || '#ff7a1a'
  };
  saveNow(); Net.refreshHello(); renderProfile();
  CLAN_DRAFT = { ...SAVE.clan };
  renderHub();
  Sound.ui();
  toast('Клан сохранён: [' + tag + '] ' + name + ' · бонусы активны', 2800, 'ok');
}

function resetClanDraft() {
  CLAN_DRAFT = { ...SAVE.clan, name: '', tag: '', motto: '', emblem: 's3', color: '#ff7a1a' };
  renderHub();
  toast('Черновик очищен — нажмите «Сохранить клан», чтобы применить', 2600);
}

async function copyClanInvite() {
  readClanInputs();
  const d = CLAN_DRAFT || {};
  const tag = d.tag ? '[' + d.tag + '] ' : '';
  const name = d.name || 'мой клан';
  const text = 'Вступай в клан «' + name + '» ' + tag + 'в СТАНДШУТЕР 3! Мой ник: ' + (SAVE.name || 'Игрок') + '.';
  const ok = await copyText(text);
  toast(ok ? 'Приглашение в клан скопировано в буфер обмена' : 'Не удалось скопировать — текст: ' + text, ok ? 2400 : 4200, ok ? 'ok' : 'bad');
}

/* =========================================================
   ВКЛАДКА «ДРУЗЬЯ»
   ========================================================= */
const LOBBY_MODE_NAMES = { duel: 'Дуэль 1×1', custom: 'Кастомное лобби', ffa: 'Онлайн FFA', allies: 'Союзники 2×2 (с другом против ботов)', tsarev: 'Царёвы 5×5 · Сэндстоун' };

function renderFriendsSkeleton() {
  const mapOpts = Object.values(MAPS).map(m => '<option value="' + escAttr(m.id) + '"' + (m.id === SAVE.map ? ' selected' : '') + '>' + esc(m.name) + '</option>').join('');
  return '<div class="hub-page friends-page">' +
    '<div class="winter-banner">❄ Зимний сезон · Новогодний онлайн ❄</div>' +
    '<div class="friends-stats">' +
      '<div class="fstat"><div class="fstat-ico">◎</div><div><b id="fStatOnline">0</b><span>всего в сети</span></div></div>' +
      '<div class="fstat"><div class="fstat-ico">⚔</div><div><b id="fStatPlaying">0</b><span>сейчас в бою</span></div></div>' +
      '<div class="fstat"><div class="fstat-ico">☰</div><div><b id="fStatLobby">0</b><span>в лобби</span></div></div>' +
      '<div class="fstat net" id="fNetBox"><div class="net-line"><i></i><span id="fNetStatus">Подключение…</span></div><div class="net-url" id="fNetUrl"></div></div>' +
    '</div>' +
    '<section class="card">' +
      '<div class="card-head"><h3>Лобби и дуэли 1×1</h3><button class="mini-btn" id="lobbyRefreshBtn" type="button">Обновить</button></div>' +
      '<div class="friends-toolbar" style="flex-wrap:wrap">' +
        '<input class="text-field" id="lobbyNameInput" maxlength="20" placeholder="Название лобби" autocomplete="off" style="min-width:170px;flex:1 1 170px">' +
        '<select class="text-field" id="lobbyModeSelect" style="max-width:220px;width:auto"><option value="allies">Союзники 2×2 · с другом против ботов</option><option value="tsarev">Царёвы 5×5 · Сэндстоун</option><option value="duel">Дуэль 1×1 · калибровка</option><option value="custom" selected>Кастомное лобби</option><option value="ffa">Онлайн FFA</option></select>' +
        '<select class="text-field" id="lobbyMapSelect" style="max-width:140px;width:auto">' + mapOpts + '</select>' +
        '<select class="text-field" id="lobbyMaxSelect" style="max-width:120px;width:auto"><option value="4">до 4</option><option value="6" selected>до 6</option><option value="8">до 8</option><option value="12">до 12</option></select>' +
        '<button id="lobbyCreateBtn" type="button">Создать лобби</button>' +
      '</div>' +
      '<div class="online-list" id="lobbiesList" style="margin-top:12px"></div>' +
    '</section>' +
    '<section class="card">' +
      '<div class="card-head"><h3>Игроки в сети</h3><button class="mini-btn" id="friendsRefreshBtn" type="button">Обновить</button></div>' +
      '<div class="friends-toolbar">' +
        '<input class="text-field" id="friendSearch" maxlength="24" placeholder="Поиск по нику, клану или ID…" autocomplete="off" value="' + escAttr(FRIEND_SEARCH) + '">' +
        '<div class="filter-chips" id="friendFilters"><button type="button" data-filter="all">Все</button><button type="button" data-filter="playing">В игре</button><button type="button" data-filter="lobby">В лобби</button></div>' +
      '</div>' +
      '<div class="online-list" id="onlinePlayersList"></div>' +
    '</section>' +
    '<div class="friends-two-col">' +
      '<section class="card"><div class="card-head"><h3>Мои друзья</h3><span id="localFriendsCount"></span></div>' +
        '<div class="add-friend-row" style="margin-bottom:10px"><span style="font-size:12px;opacity:.75">Ваш ID:</span> <b id="myAccountId" style="letter-spacing:.08em">—</b> <button class="mini-btn" id="copyAccountIdBtn" type="button">Копировать</button></div>' +
        '<div class="local-friends" id="localFriendsList"></div>' +
        '<div class="add-friend-row"><input class="text-field" id="friendAddInput" maxlength="8" inputmode="numeric" placeholder="ID друга (8 цифр)" autocomplete="off"><button id="friendAddBtn" type="button">Добавить по ID</button></div>' +
      '</section>' +
      '<section class="card"><div class="card-head"><h3>Чат лобби</h3><span>сообщения игроков онлайн</span></div>' +
        '<div class="chat-log" id="lobbyChat"></div>' +
        '<div class="chat-form"><input class="text-field" id="lobbyChatInput" maxlength="160" placeholder="Написать игрокам в лобби…" autocomplete="off"><button id="lobbyChatSend" type="button">Отправить</button></div>' +
      '</section>' +
    '</div>' +
  '</div>';
}

function playerRow(p, opts) {
  opts = opts || {};
  const name = p.name || 'Игрок';
  const playing = p.status === 'playing';
  const offline = p.online === false || p.status === 'offline';
  const isSelf = String(p.id) === String(Net.id);
  const isFriend = (Net.friends || []).includes(String(p.id));
  let statusText;
  if (offline) statusText = 'не в сети';
  else if (playing) statusText = (p.lobbyId ? 'в лобби · «' + (p.lobbyName || p.lobbyId) + '»' : 'в бою · «' + ((MAPS[p.map] && MAPS[p.map].name) || p.map || 'арена') + '»');
  else statusText = isSelf ? 'это вы · в лобби' : 'в лобби';
  let actions = '';
  if (!isSelf) {
    if (!offline) {
      if (playing) {
        if (p.lobbyId) actions += '<button class="mini-btn go" type="button" data-flobbyjoin="' + escAttr(p.id) + '">В лобби</button>';
        else actions += '<button class="mini-btn go" type="button" data-fjoin="' + escAttr(p.id) + '">В матч</button>';
      } else actions += '<button class="mini-btn" type="button" data-finvite="' + escAttr(p.id) + '">Позвать</button>';
      if (!isFriend) actions += '<button class="mini-btn" type="button" data-faddid="' + escAttr(p.id) + '">В друзья</button>';
    }
    if (isFriend || opts.showRemove) actions += '<button class="mini-btn" type="button" data-fremoveid="' + escAttr(p.id) + '">Убрать</button>';
  }
  return '<div class="player-card' + (isSelf ? ' self' : '') + '">' +
    '<div class="p-ava' + (playing ? ' playing' : '') + '">' + esc(initialOf(name)) + '</div>' +
    '<div class="p-info"><b>' + (p.clan ? '<small>[' + esc(p.clan) + ']</small>' : '') + esc(name) + '</b>' +
    '<span class="' + (playing ? 'playing' : '') + '">' + statusText + ' · ID ' + esc(String(p.id || '—')) + '</span></div>' +
    '<div class="p-actions">' + actions + '</div></div>';
}

function addFriendById(raw) {
  const id = String(raw || '').replace(/\D/g, '');
  if (id.length !== 8) { toast('ID должен состоять из 8 цифр', 2400, 'bad'); return; }
  if (Net.status !== 'online') { toast('Добавление по ID доступно при подключении к серверу', 2600, 'bad'); return; }
  if (id === String((Net.account && Net.account.id) || '')) { toast('Это ваш собственный ID', 2400, 'bad'); return; }
  Net.addFriend(id);
  toast('Ищем игрока #' + id + '…', 2200);
}

function removeFriendById(id) {
  const clean = String(id || '').replace(/\D/g, '');
  if (!clean) return;
  if (Net.status !== 'online') { toast('Сервер недоступен', 2200, 'bad'); return; }
  Net.removeFriend(clean);
}

function createLobbyFromUi() {
  if (Net.status !== 'online') { toast('Онлайн-сервер недоступен — лобби не создать', 2600, 'bad'); return; }
  const name = (($('#lobbyNameInput') || {}).value || '').trim().slice(0, 20);
  const mode = (($('#lobbyModeSelect') || {}).value) || 'custom';
  const map = (($('#lobbyMapSelect') || {}).value) || SAVE.map;
  const maxPlayers = +((($('#lobbyMaxSelect') || {}).value) || 6);
  closeHub();
  Game.play('online', map, { create: { name, mode, maxPlayers } });
}

function joinLobbyById(id) {
  if (Net.status !== 'online') { toast('Онлайн-сервер недоступен', 2400, 'bad'); return; }
  const l = (Net.lobbies || []).find(x => String(x.id) === String(id));
  if (!l) { toast('Лобби уже закрыто', 2400, 'bad'); return; }
  if (l.full || (l.count || 0) >= (l.maxPlayers || 12)) { toast('Лобби заполнено', 2400, 'bad'); return; }
  closeHub();
  Game.play('online', l.map || 'core', { roomId: l.id, mode: l.mode, maxPlayers: l.maxPlayers, name: l.name });
}

function refreshFriendsHub() {
  if (HUB_TAB !== 'friends') return;
  const listEl = $('#onlinePlayersList');
  if (!listEl) return;
  const players = Net.status === 'online' ? Net.players.slice() : [];
  const online = Net.status === 'online' ? Net.online : 0;
  const playing = players.filter(p => p.status === 'playing').length;
  const lobby = players.filter(p => p.status !== 'playing').length;
  const setTxt = (id, v) => { const el = $('#' + id); if (el) el.textContent = v; };
  setTxt('fStatOnline', String(online)); setTxt('fStatPlaying', String(playing)); setTxt('fStatLobby', String(lobby));
  const netBox = $('#fNetBox');
  if (netBox) {
    netBox.classList.toggle('online', Net.status === 'online');
    netBox.classList.toggle('connecting', Net.status === 'connecting');
  }
  setTxt('fNetStatus', Net.status === 'online' ? 'Сервер онлайн' : (Net.status === 'connecting' ? 'Подключение к серверу…' : 'Сервер недоступен · локальный режим'));
  setTxt('fNetUrl', Net.url);
  $$('#friendFilters button').forEach(b => b.classList.toggle('active', b.dataset.filter === FRIEND_FILTER));
  const myId = (Net.account && Net.account.id) || '';
  setTxt('myAccountId', myId || (Net.status === 'online' ? 'создаётся…' : 'подключение…'));

  const q = FRIEND_SEARCH.trim().toLowerCase();
  let rows = players.filter(p => {
    if (FRIEND_FILTER === 'playing' && p.status !== 'playing') return false;
    if (FRIEND_FILTER === 'lobby' && p.status === 'playing') return false;
    if (q && !(String(p.name || '') + ' ' + String(p.clan || '') + ' ' + String(p.id || '')).toLowerCase().includes(q)) return false;
    return true;
  });
  rows.sort((a, b) => {
    const sa = a.id === Net.id ? 2 : (a.status === 'playing' ? 0 : 1);
    const sb = b.id === Net.id ? 2 : (b.status === 'playing' ? 0 : 1);
    return sa - sb;
  });

  if (Net.status !== 'online') {
    listEl.innerHTML = '<div class="friend-empty" style="grid-column:1/-1">Онлайн-сервер не подключён. Запустите <b>node server.js</b> в папке игры или укажите адрес сервера во вкладке «Настройки» — здесь появятся живые игроки, их ID и кнопки для игры вместе.</div>';
  } else if (!rows.length) {
    listEl.innerHTML = '<div class="friend-empty" style="grid-column:1/-1">' + (players.length <= 1 ? 'В сети пока только вы. Создайте лобби или отправьте другу свой ID — когда он зайдёт, вы увидите его здесь.' : 'По фильтру никого не найдено. Измените запрос или фильтр.') + '</div>';
  } else {
    listEl.innerHTML = rows.map(p => playerRow(p)).join('');
  }

  /* мои друзья по ID */
  const localWrap = $('#localFriendsList');
  const localCount = $('#localFriendsCount');
  if (localWrap) {
    const friends = friendRows();
    localCount.textContent = friends.length + ' чел.';
    if (!friends.length) {
      localWrap.innerHTML = '<div class="friend-empty">Список друзей пуст. Введите ID друга (8 цифр) ниже — и он появится здесь, даже когда не в сети.</div>';
    } else {
      localWrap.innerHTML = friends.map(f => playerRow(f, { showRemove: true })).join('');
    }
  }

  /* лобби */
  const lobbyWrap = $('#lobbiesList');
  if (lobbyWrap) {
    const lobbies = Net.status === 'online' ? (Net.lobbies || []).slice() : [];
    if (Net.status !== 'online') {
      lobbyWrap.innerHTML = '<div class="friend-empty">Лобби доступны при подключении к серверу.</div>';
    } else if (!lobbies.length) {
      lobbyWrap.innerHTML = '<div class="friend-empty">Открытых лобби пока нет. Создайте дуэль 1×1 или кастомное лобби выше — друзья увидят его в списке и смогут зайти по кнопке.</div>';
    } else {
      lobbyWrap.innerHTML = lobbies.map(l => {
        const full = l.full || (l.count || 0) >= (l.maxPlayers || 12);
        return '<div class="player-card">' +
          '<div class="p-ava playing">' + esc(String(l.mode === 'duel' ? '1×1' : (l.mode === 'allies' ? '2×2' : (l.mode === 'tsarev' ? '5×5' : 'LOB'))).slice(0, 3)) + '</div>' +
          '<div class="p-info"><b>' + esc(l.name || ('Лобби ' + l.id)) + ' <small style="opacity:.6">#' + esc(l.id) + '</small></b>' +
          '<span>' + esc(LOBBY_MODE_NAMES[l.mode] || 'Лобби') + ' · ' + esc((MAPS[l.map] && MAPS[l.map].name) || l.map) + ' · ' + (l.count || 0) + '/' + (l.maxPlayers || 12) + ' · хост ' + esc(l.hostName || 'Игрок') + '</span></div>' +
          '<div class="p-actions"><button class="mini-btn' + (full ? '' : ' go') + '" type="button" data-lobbyjoin="' + escAttr(l.id) + '"' + (full ? ' disabled' : '') + '>' + (full ? 'Заполнено' : 'Войти') + '</button></div></div>';
      }).join('');
    }
  }
  renderLobbyChat();
}

function renderLobbyChat() {
  const log = $('#lobbyChat'); if (!log) return;
  const chat = Net.chat || [];
  if (!chat.length) {
    log.innerHTML = '<div class="chat-empty">' + (Net.status === 'online' ? 'Сообщений пока нет. Напишите первым — например, позовите кого-нибудь в матч.' : 'Чат доступен при подключении к онлайн-серверу.') + '</div>';
    return;
  }
  log.innerHTML = chat.map(m => {
    const d = new Date(m.at || Date.now());
    const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return '<div class="chat-msg"><b>' + (m.clan ? '[' + esc(m.clan) + '] ' : '') + esc(m.name || 'Игрок') + ':</b> ' + esc(m.text) + '<time>' + hm + '</time></div>';
  }).join('');
  log.scrollTop = log.scrollHeight;
}

function joinPlayer(id) {
  const p = (Net.players || []).find(x => String(x.id) === String(id));
  if (!p) { toast('Игрок уже не в сети', 2200, 'bad'); return; }
  if (p.status === 'playing') {
    if (p.lobbyId) {
      closeHub();
      Game.play('online', p.map || 'core', { roomId: p.lobbyId, mode: p.lobbyMode || p.mode, maxPlayers: p.lobbyMax || p.maxPlayers, name: p.lobbyName || p.name });
      return;
    }
    if (MAPS[p.map]) {
      SAVE.map = p.map; saveNow();
      closeHub();
      Game.play('online', p.map);
      return;
    }
  }
  invitePlayer(id);
}

function invitePlayer(id) {
  const p = (Net.players || []).find(x => String(x.id) === String(id));
  if (!p) { toast('Игрок уже не в сети', 2200, 'bad'); return; }
  if (Net.status !== 'online') { toast('Чат доступен только онлайн', 2200, 'bad'); return; }
  const map = MAPS[SAVE.map] || MAPS.core;
  const ok = Net.send({ t: 'chat', text: '@' + p.name + ', го в онлайн-бой на карте «' + map.name + '»!' });
  toast(ok ? 'Приглашение отправлено: ' + p.name : 'Не удалось отправить приглашение', 2400, ok ? 'ok' : 'bad');
}

function sendLobbyChatFromUi() {
  const inp = $('#lobbyChatInput'); if (!inp) return;
  const text = inp.value.trim().slice(0, 160);
  if (!text) return;
  if (Net.status !== 'online') { toast('Чат доступен при подключении к серверу', 2400, 'bad'); return; }
  if (Net.send({ t: 'chat', text })) inp.value = '';
  else toast('Не удалось отправить сообщение', 2400, 'bad');
}

/* =========================================================
   ВКЛАДКА «НАСТРОЙКА ИГРЫ»
   ========================================================= */
function renderSettingsHub() {
  const s = SAVE.settings;
  return '<div class="hub-page settings-page">' +
    '<div class="settings-grid">' +
      '<section class="card settings-card"><h3><i>◎</i>Управление</h3>' +
        '<div class="set-row"><div class="set-label"><b>Чувствительность мыши</b><span>Курсор скрывается в бою, обзор — движением мыши влево-вправо и вверх-вниз</span></div><div class="set-ctrl"><input type="range" id="setSens" min="0.3" max="3" step="0.05" value="' + s.sens + '"><span class="val" id="vSens">' + (+s.sens).toFixed(2) + '</span></div></div>' +
        '<div class="set-row"><div class="set-label"><b>Угол обзора (FOV)</b><span>Больше значение — шире обзор по сторонам</span></div><div class="set-ctrl"><input type="range" id="setFov" min="0" max="120" step="1" value="' + s.fov + '"><span class="val" id="vFov">' + s.fov + '°</span></div></div>' +
        '<div class="set-row"><div class="set-label"><b>Инверсия мыши по Y</b><span>Поменять вертикальное направление обзора</span></div><div class="set-ctrl"><button type="button" class="toggle' + (s.invert ? ' on' : '') + '" id="setInv" data-toggle="invert" aria-label="Инверсия мыши"></button></div></div>' +
        '<div class="set-row"><div class="set-label"><b>Прицеливание</b><span>Удерживайте ПКМ — прицел приближается, разброс меньше</span></div><div class="set-ctrl"><span class="val">ПКМ</span></div></div>' +
      '</section>' +
      '<section class="card settings-card"><h3><i>▣</i>Графика и звук</h3>' +
        '<div class="set-row"><div class="set-label"><b>Качество графики</b><span>Чёткость картинки и нагрузка на устройство</span></div><div class="set-ctrl"><div class="seg" id="setQuality">' +
          ['low', 'medium', 'high'].map(q => '<button type="button" data-quality="' + q + '" class="' + (s.quality === q ? 'active' : '') + '">' + QUALITY_LABELS[q] + '</button>').join('') +
        '</div></div></div>' +
        '<div class="set-row"><div class="set-label"><b>Громкость</b><span>Выстрелы, попадания и звуки интерфейса</span></div><div class="set-ctrl"><input type="range" id="setVol" min="0" max="100" step="1" value="' + s.volume + '"><span class="val" id="vVol">' + s.volume + '%</span></div></div>' +
        '<div class="set-row"><div class="set-label"><b>Счётчик FPS</b><span>Показывать частоту кадров в лобби</span></div><div class="set-ctrl"><button type="button" class="toggle' + (s.showFps ? ' on' : '') + '" id="setFps" data-toggle="showFps" aria-label="Счётчик FPS"></button></div></div>' +
      '</section>' +
      '<section class="card settings-card"><h3><i>✛</i>Свой прицел</h3>' +
        '<div class="set-row"><div class="set-label"><b>Предпросмотр</b><span>Настройте цвет, размер, толщину, зазор и точку</span></div><div class="set-ctrl"><div class="cross-preview' + (s.cross.dot ? '' : ' no-dot') + '" id="crossPreview" style="--cp-color:' + s.cross.color + ';--cp-len:' + s.cross.size + 'px;--cp-th:' + s.cross.thick + 'px;--cp-gap:' + s.cross.gap + 'px"><i class="cp-t"></i><i class="cp-b"></i><i class="cp-l"></i><i class="cp-r"></i><i class="cp-dot"></i></div></div></div>' +
        '<div class="set-row"><div class="set-label"><b>Цвет прицела</b><span>Пресеты или свой цвет</span></div><div class="set-ctrl"><div class="seg" id="chColorPresets">' + ['#f3f7fc', '#5af09a', '#ffd15a', '#ff5b67', '#38d0ff'].map(c => '<button type="button" data-ch-color="' + c + '" class="' + (s.cross.color.toLowerCase() === c ? 'active' : '') + '" style="background:' + c + ';min-width:28px;padding:8px 10px" aria-label="Цвет ' + c + '"></button>').join('') + '</div><input type="color" id="setChColor" value="' + escAttr(s.cross.color) + '" style="width:38px;height:34px;border:0;background:none;padding:0"></div></div>' +
        '<div class="set-row"><div class="set-label"><b>Длина и зазор</b><span>Размер линий и расстояние от центра</span></div><div class="set-ctrl"><input type="range" id="setChSize" min="2" max="16" step="1" value="' + s.cross.size + '"><span class="val" id="vChSize">' + s.cross.size + 'px</span></div></div>' +
        '<div class="set-row"><div class="set-label"><b>Зазор</b><span>Отступ линий от центра</span></div><div class="set-ctrl"><input type="range" id="setChGap" min="1" max="22" step="1" value="' + s.cross.gap + '"><span class="val" id="vChGap">' + s.cross.gap + 'px</span></div></div>' +
        '<div class="set-row"><div class="set-label"><b>Толщина</b><span>Толщина линий прицела</span></div><div class="set-ctrl"><input type="range" id="setChThick" min="1" max="5" step="1" value="' + s.cross.thick + '"><span class="val" id="vChThick">' + s.cross.thick + 'px</span></div></div>' +
        '<div class="set-row"><div class="set-label"><b>Точка в центре</b><span>Показывать центральную точку</span></div><div class="set-ctrl"><button type="button" class="toggle' + (s.cross.dot ? ' on' : '') + '" id="setChDot" data-toggle="crossDot" aria-label="Точка прицела"></button></div></div>' +
      '</section>' +
      '<section class="card settings-card"><h3><i>⇄</i>Сеть и онлайн</h3>' +
        '<div class="net-status-box" id="netSettingsBox"><i></i><span id="netSettingsText">…</span><small id="netSettingsUrl"></small></div>' +
        '<div class="field"><label for="shareServerUrl">Адрес для друзей (с вашего ПК)</label><input class="text-field" id="shareServerUrl" maxlength="200" readonly value="' + escAttr(Net.lanUrl || '') + '" placeholder="ws://192.168.0.10:8080/ws"></div>' +
        '<div class="field"><label>Единая сеть</label><div class="text-field" style="opacity:.85">Все игроки автоматически в одной общей сети и одном общем лобби — выбор сервера не нужен.</div></div>' +
        '<p class="hint-text">Хост нажимает «Скопировать адрес для друзей» и отправляет адрес другу. Друг вставляет его в поле выше и нажимает «Сохранить и подключиться». <b>127.0.0.1</b> работает только на самом ПК — для друга нужен адрес вида <b>ws://192.168.x.x:8080/ws</b> (один Wi‑Fi, разрешите игре доступ в сеть в брандмауэре Windows). Для игры через интернет нужен проброс порта или хостинг <b>server.js</b>.</p>' +
        '<div class="net-buttons"><button class="primary" id="netApply" type="button">Сохранить и подключиться</button><button class="secondary" id="netCopy" type="button">Скопировать адрес</button></div>' +
      '</section>' +
      '<section class="card settings-card"><h3><i>⚑</i>Аккаунт</h3>' +
        '<div class="danger-zone"><p>Сброс удалит монеты, скины, клан, статистику и друзей. Настройки управления, графики и сервера сохранятся.</p><button class="danger-btn" id="resetProgress" type="button">Сбросить прогресс</button></div>' +
      '</section>' +
    '</div>' +
    '<p class="hint-text">Настройки сохраняются автоматически. На Android управление сенсорное: левый джойстик — движение, свайп по экрану — обзор, кнопки справа — огонь, прицел, прыжок, перезарядка и присед.</p>' +
  '</div>';
}

function refreshNetStatusBox() {
  if (HUB_TAB !== 'settings') return;
  const box = $('#netSettingsBox'); if (!box) return;
  box.classList.toggle('online', Net.status === 'online');
  box.classList.toggle('connecting', Net.status === 'connecting');
  const txt = $('#netSettingsText'), url = $('#netSettingsUrl');
  if (txt) txt.textContent = Net.status === 'online' ? 'Сервер онлайн · игроков: ' + Net.online : (Net.status === 'connecting' ? 'Подключение к серверу…' : 'Сервер недоступен · локальный режим');
  if (url) url.textContent = Net.url;
  const share = $('#shareServerUrl'); if (share) share.value = Net.lanUrl || Net.url;
}

function applyCrossPreview() {
  const c = SAVE.settings.cross, el = $('#crossPreview');
  if (el) {
    el.style.setProperty('--cp-color', c.color);
    el.style.setProperty('--cp-len', c.size + 'px');
    el.style.setProperty('--cp-th', c.thick + 'px');
    el.style.setProperty('--cp-gap', c.gap + 'px');
    el.classList.toggle('no-dot', !c.dot);
  }
  if (typeof Game !== 'undefined' && Game.applyCrosshair) Game.applyCrosshair();
}

function toggleSetting(key, btn) {
  if (key === 'crossDot') {
    SAVE.settings.cross.dot = !SAVE.settings.cross.dot;
    saveNow(); if (btn) btn.classList.toggle('on', SAVE.settings.cross.dot);
    applyCrossPreview(); Sound.ui(); return;
  }
  if (!['invert', 'showFps'].includes(key)) return;
  SAVE.settings[key] = !SAVE.settings[key];
  saveNow();
  if (btn) btn.classList.toggle('on', SAVE.settings[key]);
  if (key === 'showFps') { const el = $('#sceneFps'); if (el) el.style.display = SAVE.settings.showFps ? '' : 'none'; }
  Sound.ui();
}

function setQuality(q) {
  if (!QUALITY_LABELS[q]) return;
  SAVE.settings.quality = q; saveNow();
  $$('#setQuality button').forEach(b => b.classList.toggle('active', b.dataset.quality === q));
  LobbyScene.renderer.resize(); Sound.ui();
}

function applyServerSettings() {
  const inp = $('#setServer');
  if (inp) { SAVE.settings.serverUrl = inp.value.trim(); saveNow(); }
  Net.reconnect();
  refreshNetStatusBox();
  toast('Подключаюсь к серверу: ' + Net.url, 2600);
}

function confirmReset() {
  openModal('Сбросить прогресс?', '<p>Будут удалены монеты, купленные скины, клан, статистика, ежедневная серия и список друзей. Это действие нельзя отменить.</p>' +
    '<div class="modal-actions"><button class="secondary" id="modalCancel" type="button">Отмена</button><button class="danger-btn" id="modalConfirmReset" type="button">Сбросить</button></div>');
  const cancel = $('#modalCancel'), ok = $('#modalConfirmReset');
  if (cancel) cancel.addEventListener('click', closeModal);
  if (ok) ok.addEventListener('click', () => {
    const keep = { ...SAVE.settings };
    SAVE = JSON.parse(JSON.stringify(DEFAULT_SAVE));
    SAVE.settings = keep;
    saveNow(); closeModal();
    Net.refreshHello();
    renderProfile(); renderMaps(); renderDaily(); renderLobbyFriends(); applyModeUI(); updatePlaySub();
    if (HUB_TAB) renderHub();
    toast('Прогресс сброшен', 2400, 'ok');
  });
}

/* =========================================================
   ВКЛАДКА «МАГАЗИН»
   ========================================================= */
let SHOP_TAB = 'skins';
const SHOP_TABS = [['skins', 'Скины'], ['cases', 'Кейсы'], ['weapons', 'Оружие'], ['knives', 'Ножи'], ['wskins', 'Скины оружия'], ['stickers', 'Стикеры'], ['gloves', 'Перчатки'], ['packs', 'Наборы'], ['currency', 'Голда'], ['admin', 'Админ-скины']];
function shopBuySticker(id) {
  const st = STICKERS[id]; if (!st) return;
  SAVE.ownedStickers = SAVE.ownedStickers || [];
  if (SAVE.ownedStickers.includes(id)) { toast('Стикер «' + st.name + '» уже в коллекции — наклейте его в инвентаре', 2400); return; }
  if (SAVE.silver < st.price) { toast('Недостаточно серебра: нужно ◆ ' + st.price, 2400, 'bad'); return; }
  SAVE.silver -= st.price; SAVE.ownedStickers.push(id); saveNow(); renderProfile(); renderHub();
  toast('Куплен стикер: ' + st.glyph + ' ' + st.name, 2400, 'ok');
}
function shopBuyGlove(id) {
  const g = GLOVES[id]; if (!g) return;
  SAVE.ownedGloves = SAVE.ownedGloves || ['gloves_default'];
  if (SAVE.ownedGloves.includes(id)) { SAVE.equippedGlove = id; saveNow(); renderHub(); toast('Экипированы перчатки: ' + g.name, 2200, 'ok'); return; }
  if (SAVE.silver < g.price) { toast('Недостаточно серебра: нужно ◆ ' + g.price, 2400, 'bad'); return; }
  SAVE.silver -= g.price; SAVE.ownedGloves.push(id); SAVE.equippedGlove = id; saveNow(); renderProfile(); renderHub();
  toast('Куплены и надеты перчатки: ' + g.name, 2400, 'ok');
}
function equipGlove(id) {
  if (!GLOVES[id] || !(SAVE.ownedGloves || []).includes(id)) return;
  SAVE.equippedGlove = id; saveNow(); renderHub(); toast('Надеты перчатки: ' + GLOVES[id].name, 2200, 'ok');
}
function applyStickerToWeapon(wid, slot, sid) {
  if (!WEAPONS[wid] || wid === 'knife') return;
  const arr = (SAVE.weaponStickers && SAVE.weaponStickers[wid]) ? SAVE.weaponStickers[wid].slice() : [];
  while (arr.length < MAX_STICKERS_PER_WEAPON) arr.push('');
  if (sid) {
    if (!STICKERS[sid] || !(SAVE.ownedStickers || []).includes(sid)) { toast('Сначала купите этот стикер', 2200, 'bad'); return; }
    arr[+slot] = sid;
    for (let i = 0; i < arr.length; i++) if (i !== +slot && arr[i] === sid) arr[i] = '';
  } else arr[+slot] = '';
  const clean = arr.filter(Boolean);
  SAVE.weaponStickers = SAVE.weaponStickers || {};
  if (clean.length) SAVE.weaponStickers[wid] = clean.slice(0, MAX_STICKERS_PER_WEAPON); else delete SAVE.weaponStickers[wid];
  saveNow(); renderHub();
  toast(sid ? 'Стикер «' + STICKERS[sid].name + '» наклеен на ' + (WEAPONS[wid].short || WEAPONS[wid].name) : 'Стикер снят с оружия', 2200, 'ok');
}
function stickerSlotsHtml(wid) {
  const cur = (SAVE.weaponStickers && SAVE.weaponStickers[wid]) ? SAVE.weaponStickers[wid].slice() : [];
  const owned = SAVE.ownedStickers || [];
  let html = '<div class="sticker-slots" data-wid="' + escAttr(wid) + '">';
  for (let i = 0; i < MAX_STICKERS_PER_WEAPON; i++) {
    const curId = cur[i] || '';
    const opts = ['<option value="">— пусто —</option>'].concat(owned.map(id => {
      const st = STICKERS[id]; if (!st) return '';
      return '<option value="' + escAttr(id) + '"' + (curId === id ? ' selected' : '') + '>' + st.glyph + ' ' + esc(st.name) + '</option>';
    })).join('');
    html += '<label class="sticker-slot"><span>' + (i + 1) + '</span>' +
      (curId && STICKERS[curId] ? '<i style="background:' + STICKER0_BG(curId) + '">' + STICKERS[curId].glyph + '</i>' : '<i>+</i>') +
      '<select data-sticker-slot="' + escAttr(wid) + '|' + i + '">' + opts + '</select></label>';
  }
  html += '</div>';
  if (!owned.length) html += '<small class="hint-text">Стикеров пока нет — купите их в магазине во вкладке «Стикеры».</small>';
  return html;
}
function STICKER0_BG(id) { const st = STICKERS[id]; return st ? ('linear-gradient(135deg,' + st.c1 + ',' + st.c2 + ')') : '#333'; }
function shopWalletHtml() {
  return '<div class="shop-wallet-row"><div class="shop-wallet-pill coins">◆ ' + SAVE.silver + ' серебра</div><div class="shop-wallet-pill crystals">★ ' + (SAVE.gold || 0) + ' голды</div></div>';
}
function shopBuyKnife(id) {
  const k = KNIVES[id]; if (!k) return;
  if (SAVE.ownedKnives.includes(id)) { SAVE.equippedKnife = id; saveNow(); renderProfile(); renderHub(); toast('Экипирован нож: ' + k.name, 2200, 'ok'); return; }
  if (SAVE.gold < k.priceGold) { toast('Недостаточно голды: нужно ★ ' + k.priceGold, 2400, 'bad'); return; }
  SAVE.gold -= k.priceGold; SAVE.ownedKnives.push(id); SAVE.equippedKnife = id; saveNow();
  renderProfile(); renderHub(); toast('Куплен нож: ' + k.name, 2600, 'ok');
}
function shopEquipKnife(id) {
  if (!KNIVES[id] || !SAVE.ownedKnives.includes(id)) return;
  SAVE.equippedKnife = id; saveNow(); renderProfile(); renderHub(); toast('Экипирован нож: ' + KNIVES[id].name, 2200, 'ok');
}
function shopBuyGoldPack(id) {
  const packs = { g100: 100, g300: 300, g700: 700 };
  const n = packs[id]; if (!n) return;
  SAVE.gold += n; if (typeof awardAuthorGift === 'function') awardAuthorGift(n); saveNow(); renderProfile(); renderHub();
  toast('Демо-пополнение: +' + n + ' ★ голды', 2800, 'ok');
}
function shopTabsHtml() {
  return '<div class="shop-tabs">' + SHOP_TABS.map(([id, name]) => '<button type="button" data-shop-tab="' + id + '" class="' + (SHOP_TAB === id ? 'active' : '') + '">' + name + '</button>').join('') + '</div>';
}
function shopBuyWeaponSkin(id) {
  const sk = WEAPON_SKINS[id]; if (!sk || sk.admin) return;
  const owned = SAVE.ownedWeaponSkins || (SAVE.ownedWeaponSkins = ['factory']);
  if (owned.includes(id)) { applyWeaponSkin(SAVE.equippedWeapon || 'rifle', id); return; }
  if (SAVE.silver < sk.price) { toast('Недостаточно серебра: нужно ◆ ' + sk.price, 2400, 'bad'); return; }
  SAVE.silver -= sk.price;
  SAVE.ownedWeaponSkins = Array.from(new Set([...owned, id]));
  SAVE.weaponSkins = SAVE.weaponSkins || {};
  SAVE.weaponSkins[SAVE.equippedWeapon || 'rifle'] = id;
  SAVE.adminRainbow = false;
  saveNow(); renderProfile(); renderHub();
  toast('Куплен и применён скин: ' + sk.name, 2600, 'ok');
}
function applyWeaponSkin(wid, sid) {
  if (!WEAPONS[wid] || !WEAPON_SKINS[sid]) return;
  if (sid === 'admin_rainbow') {
    if (!SAVE.adminUnlocked) { toast('Админ-скин доступен только администратору', 2400, 'bad'); return; }
    SAVE.adminRainbow = true; saveNow(); if (HUB_TAB) renderHub();
    toast('Радужный админ-скин включён на всё оружие', 2400, 'ok'); return;
  }
  if (!(SAVE.ownedWeaponSkins || ['factory']).includes(sid)) { toast('Сначала купите этот скин', 2200, 'bad'); return; }
  SAVE.adminRainbow = false;
  SAVE.weaponSkins = SAVE.weaponSkins || {};
  SAVE.weaponSkins[wid] = sid;
  saveNow(); if (HUB_TAB) renderHub();
  toast('Скин «' + WEAPON_SKINS[sid].name + '» применён: ' + WEAPONS[wid].name, 2400, 'ok');
}
function renderAdminShopHtml() {
  if (!SAVE.adminUnlocked) {
    return '<div class="card" style="max-width:640px;margin:0 auto;padding:24px"><div class="card-head"><h3>Админские скины</h3><span>только по паролю</span></div><p class="hint-text">Введите пароль администратора, чтобы открыть переливающийся скин для всего оружия и ножей.</p><div class="add-friend-row"><input class="text-field" id="adminPassInput" maxlength="16" type="password" inputmode="numeric" placeholder="Пароль администратора" autocomplete="off"><button id="adminUnlockBtn" type="button">Войти</button></div></div>';
  }
  const on = !!SAVE.adminRainbow;
  return '<div class="shop-grid"><div class="shop-card featured" style="grid-column:1/-1;max-width:760px;margin:0 auto"><div class="skin-swatch" style="background:linear-gradient(135deg,#ff3b6b,#ffd35a 25%,#5ae8ff 50%,#8f7dff 75%,#ff3b6b);background-size:300% 300%;animation:adminShift 4s linear infinite"></div><h4>Админ · Радужный перелив</h4><small>Все оружия и ножи переливаются всеми цветами радуги. Доступно только администратору. Сейчас: ' + (on ? 'ВКЛЮЧЁН на всё оружие' : 'выключен') + '</small><div class="buy-row"><b>' + (on ? 'Активен' : 'Админ-набор') + '</b><button type="button" id="adminToggleBtn">' + (on ? 'Выключить перелив' : 'Получить и включить на всё оружие') + '</button></div></div></div>';
}
function renderShopHub() {
  let content = '';
  if (SHOP_TAB === 'cases') { content = bpRenderCasesHtml(); } else if (SHOP_TAB === 'knives') {
    content = '<div class="shop-grid">' + KNIFE_ORDER.map(id => {
      const k = KNIVES[id], own = SAVE.ownedKnives.includes(id), eq = SAVE.equippedKnife === id;
      const btn = own ? (eq ? '<span class="owned-tag">ЭКИПИРОВАНО</span>' : '<button type="button" data-knife-equip="' + id + '">Экипировать</button>')
        : '<button type="button" data-knife-buy="' + id + '"' + (SAVE.gold < k.priceGold ? ' disabled' : '') + '>Купить ★ ' + k.priceGold + '</button>';
      const label = k.type === 'butterfly' ? 'НОЖ-БАБОЧКА' : (k.type === 'karambit' ? 'КЕРАМБИТ' : (k.type === 'm9' ? 'M9' : 'КУХОННЫЙ НОЖ'));
      return '<div class="shop-card' + (k.type !== 'kitchen' ? ' featured' : '') + '"><div class="skin-swatch" style="background:linear-gradient(135deg,' + k.c1 + ',' + k.c2 + ' 60%,' + k.grip + ');display:grid;place-items:center;font-size:15px;font-weight:800;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.7)">' + label + '</div><h4>' + esc(k.name) + '</h4><small>' + esc(k.desc) + '</small><div class="buy-row"><b>' + (own ? 'В коллекции' : '★ ' + k.priceGold + ' голды') + '</b>' + btn + '</div></div>';
    }).join('') + '</div>';
  } else if (SHOP_TAB === 'stickers') {
    const owned = SAVE.ownedStickers || [];
    content = '<div class="shop-grid">' + STICKER_ORDER.map(id => {
      const st = STICKERS[id], own = owned.includes(id);
      const btn = own ? '<span class="owned-tag">КУПЛЕНО</span>' : '<button type="button" data-sticker-buy="' + id + '"' + (SAVE.silver < st.price ? ' disabled' : '') + '>Купить ◆ ' + st.price + '</button>';
      return '<div class="shop-card sticker-card"><div class="skin-swatch sticker-swatch" style="background:linear-gradient(135deg,' + st.c1 + ',' + st.c2 + ')"><span>' + st.glyph + '</span></div><h4>' + esc(st.name) + '</h4><small class="rarity-' + st.rarity + '">стикер · наклеивается на оружие</small><div class="buy-row"><b>' + (own ? 'В коллекции' : '◆ ' + st.price) + '</b>' + btn + '</div></div>';
    }).join('') + '</div>';
  } else if (SHOP_TAB === 'gloves') {
    const owned = SAVE.ownedGloves || ['gloves_default'];
    content = '<div class="shop-grid">' + GLOVE_ORDER.map(id => {
      const g = GLOVES[id], own = owned.includes(id), eq = SAVE.equippedGlove === id;
      const btn = own ? (eq ? '<span class="owned-tag">НА РУКАХ</span>' : '<button type="button" data-glove-equip="' + id + '">Надеть</button>')
        : '<button type="button" data-glove-buy="' + id + '"' + (SAVE.silver < g.price ? ' disabled' : '') + '>Купить ◆ ' + g.price + '</button>';
      return '<div class="shop-card' + (eq ? ' featured' : '') + '"><div class="skin-swatch" style="background:linear-gradient(135deg,' + g.c1 + ',' + g.c2 + ');display:grid;place-items:center;font-size:15px;font-weight:800;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,.7)">ПЕРЧАТКИ</div><h4>' + esc(g.name) + '</h4><small>' + esc(g.desc) + '</small><div class="buy-row"><b>' + (own ? 'В коллекции' : '◆ ' + g.price) + '</b>' + btn + '</div></div>';
    }).join('') + '</div>';
  } else if (SHOP_TAB === 'weapons') {
    content = '<div class="shop-grid">' + ['rifle', 'pistol', 'knife'].map(id => {
      const w = WEAPONS[id], own = SAVE.ownedWeapons.includes(id), eq = SAVE.equippedWeapon === id && id !== 'knife';
      const action = own
        ? (id === 'knife' ? '<span class="owned-tag">ВСЕГДА С ВАМИ</span>' : (eq ? '<span class="owned-tag">ЭКИПИРОВАНО</span>' : '<button type="button" data-weapon-equip="' + id + '">Экипировать</button>'))
        : '<button type="button" data-weapon-buy="' + id + '">Купить ◆ ' + w.price + '</button>';
      const desc = id === 'rifle' ? '30 патронов · 32 урона · автоматический огонь' : (id === 'pistol' ? '12 патронов · 26 урона · стартовое оружие в «Бомбе»' : 'Ближний бой · 65 урона · мгновенный удар');
      return '<div class="shop-card featured"><div class="skin-swatch" style="background:linear-gradient(135deg,#26354c,#0d131d);display:grid;place-items:center;font-size:22px;font-weight:800;color:var(--accent-2)">' + (id === 'rifle' ? 'S3-AK' : (id === 'pistol' ? 'S3-ПМ' : 'НОЖ')) + '</div>' +
        '<h4>' + esc(w.name) + '</h4><small>' + desc + '</small><div class="buy-row"><b>' + (own ? 'В арсенале' : '◆ ' + w.price) + '</b>' + action + '</div></div>';
    }).join('') + '</div>';
  } else if (SHOP_TAB === 'wskins') {
    content = '<div class="shop-grid">' + WEAPON_SKIN_ORDER.map(id => {
      const sk = WEAPON_SKINS[id], own = (SAVE.ownedWeaponSkins || ['factory']).includes(id);
      const btn = own
        ? '<button type="button" data-wskin-buy="' + id + '">Применить к ' + esc((WEAPONS[SAVE.equippedWeapon] || WEAPONS.rifle).short || 'оружию') + '</button>'
        : '<button type="button" data-wskin-buy="' + id + '"' + (SAVE.silver < sk.price ? ' disabled' : '') + '>Купить ◆ ' + sk.price + '</button>';
      return '<div class="shop-card' + (id === 'gold' ? ' featured' : '') + '"><div class="skin-swatch" style="background:linear-gradient(135deg,' + sk.c1 + ',' + sk.c2 + ' 55%,' + sk.c3 + ')"></div><h4>' + esc(sk.name) + '</h4><small>' + esc(sk.desc) + '</small><div class="buy-row"><b>' + (own ? 'В коллекции' : '◆ ' + sk.price) + '</b>' + btn + '</div></div>';
    }).join('') + '</div>';
  } else if (SHOP_TAB === 'admin') {
    content = renderAdminShopHtml();
  } else if (SHOP_TAB === 'packs') {
    const packs = [
      { id: 'fighter', name: 'Набор бойца', desc: '+3 усиления опыта и 15 кристаллов', price: '◆ 600', cur: 'coins' },
      { id: 'case', name: 'Кейс снаряжения', desc: 'Случайный новый скин оружия (или 150 монет)', price: '◆ 450', cur: 'coins' },
      { id: 'premium', name: 'Премиум-кейс', desc: 'Два случайных скина и 30 кристаллов', price: '✦ 80', cur: 'crystals' }
    ];
    content = '<div class="shop-grid">' + packs.map(p => '<div class="shop-card featured"><div class="skin-swatch" style="background:linear-gradient(135deg,#4a3418,#1c1208);display:grid;place-items:center;font-size:20px;font-weight:800;color:var(--gold)">' + (p.cur === 'coins' ? '◆' : '✦') + '</div><h4>' + p.name + '</h4><small>' + p.desc + '</small><div class="buy-row"><b>' + p.price + '</b><button type="button" data-pack="' + p.id + '">Купить</button></div></div>').join('') + '</div>';
  } else if (SHOP_TAB === 'currency') {
    content = '<div class="shop-grid">' +
      '<div class="shop-card featured"><h4>★ 100 голды</h4><small>Стартовый донат-пакет · демо-пополнение</small><div class="buy-row"><b>★ 100</b><button type="button" data-gold-pack="g100">Пополнить</button></div></div>' +
      '<div class="shop-card featured"><h4>★ 300 голды</h4><small>Пакет бойца · хватит на бабочку или керамбит</small><div class="buy-row"><b>★ 300</b><button type="button" data-gold-pack="g300">Пополнить</button></div></div>' +
      '<div class="shop-card featured"><h4>★ 700 голды</h4><small>Большой зимний пакет</small><div class="buy-row"><b>★ 700</b><button type="button" data-gold-pack="g700">Пополнить</button></div></div>' +
      '<div class="shop-card"><h4>★ 10 → ◆ 250</h4><small>Обменять голду на серебро</small><div class="buy-row"><b>★ 10</b><button type="button" data-exchange="c10">Обменять</button></div></div>' +
      '</div>';
  } else {
    content = '<div class="shop-grid">' + SHOP_ORDER.map(id => {
      const sk = SKINS[id], own = SAVE.owned.includes(id), eq = SAVE.equipped === id;
      const action = own ? (eq ? '<span class="owned-tag">ЭКИПИРОВАНО</span>' : '<button type="button" data-shop-equip="' + id + '">Экипировать</button>') : '<button type="button" data-buy="' + id + '"' + (SAVE.silver < sk.price ? ' disabled' : '') + '>Купить ◆ ' + sk.price + '</button>';
      return '<div class="shop-card' + (sk.rarity === 'legend' ? ' featured' : '') + '"><div class="skin-swatch" style="background:linear-gradient(135deg,' + sk.c1 + ',' + sk.c2 + ' 55%,' + sk.hi + ')"></div><h4>' + esc(sk.name) + '</h4><small class="' + rarityClass(sk) + '">' + esc(sk.rarityName) + ' · скин S3-ШТУРМ</small><p class="hint-text" style="margin-top:4px">Урон ' + sk.stats[0] + ' · Скорострельность ' + sk.stats[1] + ' · Точность ' + sk.stats[2] + ' · Контроль ' + sk.stats[3] + '</p><div class="buy-row"><b>' + (own ? 'В коллекции' : '◆ ' + sk.price) + '</b>' + action + '</div></div>';
    }).join('') + '</div>';
  }
  return '<div class="hub-page shop-page">' +
    '<div class="shop-feature">' +
      '<section class="shop-feature-card"><span class="eyebrow">БОЛЬШОЙ МАГАЗИН · ЗИМНИЙ СЕЗОН 3</span><h3>Арсенал, скины ножей и валюта</h3><p>Серебро ◆ даётся за убийства, раунды и победы; голда ★ — донатная валюта для скинов ножей: кухонный, дамаск, бабочка и керамбит. Голду можно пополнить в разделе «Голда».</p>' + shopWalletHtml() + '</section>' +
      '<section class="card"><div class="card-head"><h3>Быстрый заработок</h3><span>за бой</span></div><p class="hint-text">Победа в командном бою или «Бомбе»: <b>+2000 ◆</b> серебра за раунд. Убийство: +300 ◆ в бою. Голда ★ не выдаётся за бой — только пополнение.</p></section>' +
    '</div>' + shopTabsHtml() + content + '</div>';
}

function shopBuyWeapon(id) {
  const w = WEAPONS[id]; if (!w) return;
  if (SAVE.ownedWeapons.includes(id)) { if (id !== 'knife') { SAVE.equippedWeapon = id; saveNow(); Net.refreshHello(); } renderHub(); return; }
  if (SAVE.silver < w.price) { toast('Недостаточно монет: нужно ◆ ' + w.price, 2400, 'bad'); return; }
  SAVE.silver -= w.price; SAVE.ownedWeapons.push(id);
  if (id !== 'knife') SAVE.equippedWeapon = id;
  saveNow(); Net.refreshHello(); renderProfile(); renderHub();
  toast('Куплено оружие: ' + w.name, 2500, 'ok');
}
function shopBuyPack(id) {
  if (id === 'fighter') {
    if (SAVE.silver < 600) return toast('Недостаточно монет: нужно ◆ 600', 2200, 'bad');
    SAVE.silver -= 600; SAVE.boostXp = (SAVE.boostXp || 0) + 3; SAVE.gold = (SAVE.gold || 0) + 15;
    toast('Набор бойца: +3 усиления опыта, +15 ✦', 2600, 'ok');
  } else if (id === 'case') {
    if (SAVE.silver < 450) return toast('Недостаточно монет: нужно ◆ 450', 2200, 'bad');
    SAVE.silver -= 450;
    const left = SHOP_ORDER.filter(s => !SAVE.owned.includes(s));
    if (left.length) { const got = left[Math.floor(Math.random() * left.length)]; SAVE.owned.push(got); SAVE.equipped = got; toast('Из кейса выпал скин: ' + SKINS[got].name + '!', 3200, 'ok'); }
    else { SAVE.silver += 150; toast('Все скины уже есть — возвращено 150 ◆', 2600); }
  } else if (id === 'premium') {
    if ((SAVE.gold || 0) < 80) return toast('Недостаточно кристаллов: нужно ✦ 80', 2200, 'bad');
    SAVE.gold -= 80;
    const left = SHOP_ORDER.filter(s => !SAVE.owned.includes(s)).sort(() => Math.random() - 0.5).slice(0, 2);
    left.forEach(s => SAVE.owned.push(s));
    if (left.length) SAVE.equipped = left[0];
    SAVE.gold += 30;
    toast(left.length ? 'Премиум-кейс: ' + left.map(s => SKINS[s].name).join(', ') + ' + 30 ✦' : 'Премиум-кейс: +30 ✦', 3400, 'ok');
  }
  saveNow(); Net.refreshHello(); renderProfile(); renderHub();
}
function shopExchange(id) {
  const c = SAVE.gold || 0, m = SAVE.silver || 0;
  if (id === 'c10') { if (c < 10) return toast('Нужно 10 ✦', 2000, 'bad'); SAVE.gold -= 10; SAVE.silver += 250; }
  else if (id === 'c25') { if (c < 25) return toast('Нужно 25 ✦', 2000, 'bad'); SAVE.gold -= 25; SAVE.silver += 700; }
  else if (id === 'coins30') { if (m < 500) return toast('Нужно ◆ 500', 2000, 'bad'); SAVE.silver -= 500; SAVE.gold = c + 30; }
  else if (id === 'coins80') { if (m < 1200) return toast('Нужно ◆ 1200', 2000, 'bad'); SAVE.silver -= 1200; SAVE.gold = c + 80; }
  else return;
  saveNow(); renderProfile(); renderHub(); toast('Обмен выполнен', 2000, 'ok');
}

/* =========================================================
   ДЕЛЕГИРОВАНИЕ СОБЫТИЙ ВКЛАДОК
   ========================================================= */
const PROMO_CODES = { 'SNOW2026': { snow: 75, silver: 500, text: '+75 снежков и +500 серебра' }, 'LOLLIPOP': { snow: 50, knives: ['lollipop_red', 'xmas_tree'], text: '+50 снежков, леденец и ёлочка' }, 'SANTA2026': { snow: 100, gold: 15, text: '+100 снежков и +15 голды' }, 'STANDOFF': { snow: 30, silver: 300, text: '+30 снежков и +300 серебра' } };
function awardAuthorGift(goldAmount) {
  const code = String(SAVE.authorCode || '').trim().toUpperCase(); if (!code || !goldAmount) return;
  SAVE.authorGifts = SAVE.authorGifts || {};
  SAVE.authorGifts[code] = (SAVE.authorGifts[code] || 0) + Math.round(goldAmount * 0.5);
  toast('Код автора ' + code + ': автору подарок ' + Math.round(goldAmount * 0.5) + ' голды (50%)', 2600, 'ok');
}
function renderEventsHub() {
  const code = SAVE.authorCode || ''; const gifts = (SAVE.authorGifts || {})[code] || 0;
  const rows = Object.keys(PROMO_CODES).map(k => '<div class="ev-promo-row"><b>' + k + '</b><span>' + PROMO_CODES[k].text + '</span><button type="button" class="mini-btn go" data-ev-promo="' + k + '"' + ((SAVE.promosUsed || []).includes(k) ? ' disabled' : '') + '>' + ((SAVE.promosUsed || []).includes(k) ? 'Получено' : 'Ввести') + '</button></div>').join('');
  return '<div class="hub-page events-page"><div class="events-layout"><aside class="events-side"><button type="button" class="active">Код автора</button><button type="button">Промокоды</button><button type="button">Новости</button></aside><div class="events-main"><section class="card"><h3>КОД АВТОРА</h3><p>Введите код ютубера или автора. При покупке голды вам придёт вся сумма, а автору — подарок 50%.</p><div class="ev-form"><input class="text-field" id="evAuthorInput" maxlength="24" placeholder="Например: SNOWTV" value="' + escAttr(code) + '"><button type="button" class="primary" data-ev-save-author="1">Сохранить код</button></div><div class="ev-status">' + (code ? 'Ваш код автора: <b>' + esc(code) + '</b> · подарено автору: <b>' + gifts + ' голды</b>' : 'Код автора пока не выбран') + '</div></section><section class="card"><h3>ПРОМОКОДЫ И СНЕЖКИ</h3><p>Введите промокод и получите снежки, серебро, голду или новые ножи. У вас: <b>❄ ' + (SAVE.snowballs || 0) + ' снежков</b>.</p><div class="ev-promos">' + rows + '</div><div class="ev-form"><input class="text-field" id="evPromoInput" maxlength="24" placeholder="Введите промокод"><button type="button" class="primary" data-ev-promo="input">Активировать</button></div></section><section class="card"><h3>НОВОСТИ</h3><ul class="ev-news"><li><b>2.17.0:</b> режим «Побег от Снегурочки», лабиринт 200×200, снежки и промокоды.</li><li><b>Новый год:</b> леденцы и ёлочка в магазине ножей, снежная атмосфера.</li><li><b>Оптимизация:</b> авто-масштаб разрешения для слабых ПК и телефонов.</li></ul></section></div></div></div>';
}
function redeemPromoCode(raw) {
  const code = String(raw || '').trim().toUpperCase(); const p = PROMO_CODES[code];
  if (!p) { toast('Промокод не найден', 2200, 'bad'); return; }
  SAVE.promosUsed = SAVE.promosUsed || [];
  if (SAVE.promosUsed.includes(code)) { toast('Этот промокод уже использован', 2200, 'bad'); return; }
  SAVE.promosUsed.push(code);
  SAVE.snowballs = (SAVE.snowballs || 0) + (p.snow || 0);
  if (p.silver) SAVE.silver += p.silver; if (p.gold) SAVE.gold += p.gold;
  if (p.knives) { SAVE.ownedKnives = SAVE.ownedKnives || ['kitchen_steel']; for (const k of p.knives) if (!SAVE.ownedKnives.includes(k)) SAVE.ownedKnives.push(k); }
  saveNow(); renderProfile(); renderHub(); toast('Промокод ' + code + ': ' + p.text, 3000, 'ok');
}
function bindHubEvents() {
  const body = $('#hubBody');

  body.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.evSaveAuthor) { const inp = $('#evAuthorInput'); SAVE.authorCode = String(inp ? inp.value : '').trim().toUpperCase().slice(0, 24); saveNow(); renderHub(); toast('Код автора сохранён: ' + (SAVE.authorCode || '—'), 2400, 'ok'); return; }
    if (t.dataset.evPromo) { const code = t.dataset.evPromo === 'input' ? (($('#evPromoInput') || {}).value || '') : t.dataset.evPromo; redeemPromoCode(code); return; }
    if (t.dataset.skin) { INV_SELECTED = t.dataset.skin; Sound.ui(); renderHub(); return; }
    if (t.dataset.hubGo) { switchHub(t.dataset.hubGo); return; }
    if (t.dataset.emblem) {
      CLAN_DRAFT.emblem = t.dataset.emblem; Sound.ui();
      $$('.emblem-opt', body).forEach(b => b.classList.toggle('active', b.dataset.emblem === CLAN_DRAFT.emblem));
      updateClanPreviewDom(); return;
    }
    if (t.dataset.clanColor) {
      CLAN_DRAFT.color = t.dataset.clanColor; Sound.ui();
      $$('.color-opt', body).forEach(b => b.classList.toggle('active', b.dataset.clanColor === CLAN_DRAFT.color));
      updateClanPreviewDom(); return;
    }
    if (t.dataset.shopTab) { SHOP_TAB = t.dataset.shopTab; Sound.ui(); renderHub(); return; }
    if (t.dataset.weaponBuy) { shopBuyWeapon(t.dataset.weaponBuy); return; }
    if (t.dataset.wskinBuy) { shopBuyWeaponSkin(t.dataset.wskinBuy); return; }
    if (t.dataset.weaponSkin) { const pr = String(t.dataset.weaponSkin).split('|'); applyWeaponSkin(pr[0], pr[1]); return; }
    if (t.dataset.weaponEquip) {
      const id = t.dataset.weaponEquip;
      if (SAVE.ownedWeapons.includes(id) && WEAPONS[id] && id !== 'knife') {
        SAVE.equippedWeapon = id; saveNow(); Net.refreshHello(); renderHub(); toast('Экипировано: ' + WEAPONS[id].name, 2200, 'ok');
      }
      return;
    }
    if (t.id === 'avatarPickBtn' || t.id === 'clanAvatarBtn') { triggerAvatarPick(); return; }
    if (t.dataset.clanAdd) { const pr = String(t.dataset.clanAdd).split('|'); addClanFriend(pr[0], pr.slice(1).join('|')); return; }
    if (t.dataset.clanRem) { removeClanFriend(t.dataset.clanRem); return; }
    if (t.dataset.knifeBuy) { shopBuyKnife(t.dataset.knifeBuy); return; }
    if (t.dataset.knifeEquip) { shopEquipKnife(t.dataset.knifeEquip); return; }
    if (t.dataset.stickerBuy) { shopBuySticker(t.dataset.stickerBuy); return; }
    if (t.dataset.gloveBuy) { shopBuyGlove(t.dataset.gloveBuy); return; }
    if (t.dataset.gloveEquip) { equipGlove(t.dataset.gloveEquip); return; }
    if (t.dataset.goldPack) { shopBuyGoldPack(t.dataset.goldPack); return; }
    if (t.dataset.pack) { shopBuyPack(t.dataset.pack); return; }
    if (t.dataset.exchange) { shopExchange(t.dataset.exchange); return; }
    if (t.dataset.chColor) {
      SAVE.settings.cross.color = t.dataset.chColor; saveNow();
      $$('#chColorPresets button', body).forEach(b => b.classList.toggle('active', b.dataset.chColor === t.dataset.chColor));
      const ci = $('#setChColor'); if (ci) ci.value = t.dataset.chColor;
      applyCrossPreview(); Sound.ui(); return;
    }
    if (t.dataset.filter) { FRIEND_FILTER = t.dataset.filter; Sound.ui(); refreshFriendsHub(); return; }
    if (t.dataset.fjoin) { joinPlayer(t.dataset.fjoin); return; }
    if (t.dataset.flobbyjoin) { joinPlayer(t.dataset.flobbyjoin); return; }
    if (t.dataset.finvite) { invitePlayer(t.dataset.finvite); return; }
    if (t.dataset.faddid) { addFriendById(t.dataset.faddid); return; }
    if (t.dataset.fremoveid) { removeFriendById(t.dataset.fremoveid); return; }
    if (t.dataset.lobbyjoin) { joinLobbyById(t.dataset.lobbyjoin); return; }
    if (t.dataset.buy) { buySkin(t.dataset.buy); return; }
    if (t.dataset.shopEquip) { equipSkin(t.dataset.shopEquip); return; }
    if (t.dataset.quality) { setQuality(t.dataset.quality); return; }
    if (t.dataset.toggle) { toggleSetting(t.dataset.toggle, t); return; }
    switch (t.id) {
      case 'invEquipBtn': equipSkin(INV_SELECTED); break;
      case 'invBuyBtn': buySkin(INV_SELECTED); break;
      case 'adminUnlockBtn': { const inp = $('#adminPassInput'); const raw = String(inp ? inp.value : '').replace(/\s+/g, ''); if (raw === ADMIN_PASSWORD) { SAVE.adminUnlocked = true; saveNow(); renderHub(); toast('Админ-доступ открыт', 2400, 'ok'); } else { toast('Неверный пароль администратора', 2400, 'bad'); } break; }
      case 'adminToggleBtn': { if (!SAVE.adminUnlocked) { toast('Сначала введите пароль администратора', 2200, 'bad'); break; } SAVE.adminRainbow = !SAVE.adminRainbow; saveNow(); renderHub(); toast(SAVE.adminRainbow ? 'Радужный перелив включён на всё оружие' : 'Радужный перелив выключен', 2400, 'ok'); break; }
      case 'clanSave': saveClan(); break;
      case 'clanCopy': copyClanInvite(); break;
      case 'clanReset': resetClanDraft(); break;
      case 'friendAddBtn': { const inp = $('#friendAddInput'); addFriendById(inp ? inp.value : ''); if (inp) inp.value = ''; break; }
      case 'lobbyCreateBtn': createLobbyFromUi(); break;
      case 'lobbyRefreshBtn': Net.listLobbies(); refreshFriendsHub(); toast('Список лобби обновлён', 1800); break;
      case 'profileCopyId':
      case 'copyAccountIdBtn': copyOwnAccountId(); break;
      case 'lobbyChatSend': sendLobbyChatFromUi(); break;
      case 'friendsRefreshBtn': refreshFriendsHub(); toast('Список игроков обновлён', 1800); break;
      case 'netApply': applyServerSettings(); break;
      case 'netCopy': { copyText(Net.lanUrl || Net.url).then(ok => toast(ok ? 'Адрес для друзей скопирован: ' + (Net.lanUrl || Net.url) : 'Не удалось скопировать адрес', 2800, ok ? 'ok' : 'bad')); break; }
      case 'resetProgress': confirmReset(); break;
    }
  });

  body.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'setSens') {
      SAVE.settings.sens = clamp(+t.value || 1, 0.3, 3); saveNow();
      const v = $('#vSens'); if (v) v.textContent = (+SAVE.settings.sens).toFixed(2);
    } else if (t.id === 'setFov') {
      const fv = Number(t.value); SAVE.settings.fov = clamp(Number.isFinite(fv) ? fv : 88, 0, 120); saveNow();
      const v = $('#vFov'); if (v) v.textContent = SAVE.settings.fov + '°';
    } else if (t.id === 'setVol') {
      SAVE.settings.volume = clamp(+t.value || 0, 0, 100); saveNow(); Sound.volume(SAVE.settings.volume);
      const v = $('#vVol'); if (v) v.textContent = SAVE.settings.volume + '%';
    } else if (t.id === 'setChColor') {
      SAVE.settings.cross.color = /^#[0-9a-f]{6}$/i.test(t.value) ? t.value : '#f3f7fc'; saveNow();
      $$('#chColorPresets button', body).forEach(b => b.classList.toggle('active', b.dataset.chColor.toLowerCase() === SAVE.settings.cross.color.toLowerCase()));
      applyCrossPreview();
    } else if (t.id === 'setChSize') {
      SAVE.settings.cross.size = clamp(+t.value || 8, 2, 16); saveNow();
      const v = $('#vChSize'); if (v) v.textContent = SAVE.settings.cross.size + 'px'; applyCrossPreview();
    } else if (t.id === 'setChGap') {
      SAVE.settings.cross.gap = clamp(+t.value || 7, 1, 22); saveNow();
      const v = $('#vChGap'); if (v) v.textContent = SAVE.settings.cross.gap + 'px'; applyCrossPreview();
    } else if (t.id === 'setChThick') {
      SAVE.settings.cross.thick = clamp(+t.value || 2, 1, 5); saveNow();
      const v = $('#vChThick'); if (v) v.textContent = SAVE.settings.cross.thick + 'px'; applyCrossPreview();
    } else if (t.id === 'setServer') {
      SAVE.settings.serverUrl = String(t.value || '').trim().slice(0, 200); saveNow();
    } else if (t.id === 'friendSearch') {
      FRIEND_SEARCH = t.value || ''; refreshFriendsHub();
    } else if (t.id === 'clanName' || t.id === 'clanTag' || t.id === 'clanMotto') {
      if (t.id === 'clanTag') {
        const pos = t.selectionStart;
        t.value = t.value.toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/g, '').slice(0, 5);
        try { t.setSelectionRange(pos, pos); } catch (err) {}
      }
      readClanInputs(); updateClanPreviewDom();
    }
  });

  body.addEventListener('change', e => {
    const t = e.target;
    if (t && t.dataset && t.dataset.stickerSlot) {
      const pr = String(t.dataset.stickerSlot).split('|');
      applyStickerToWeapon(pr[0], +pr[1] || 0, t.value || '');
    }
  });

  body.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'friendAddInput') { e.preventDefault(); const inp = e.target; addFriendById(inp.value); inp.value = ''; }
    else if (e.target.id === 'lobbyChatInput') { e.preventDefault(); sendLobbyChatFromUi(); }
    else if (e.target.id === 'setServer') { e.preventDefault(); applyServerSettings(); }
  });
}

/* =========================================================
   ЗАПУСК
   ========================================================= */
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
  try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
}

function boot() {
  renderProfile();
  renderLobbyFriends();
  renderMaps();
  renderDaily();
  applyModeUI();
  if (Game.applyCrosshair) Game.applyCrosshair();
  $('#sceneFps').style.display = SAVE.settings.showFps ? '' : 'none';

  LobbyScene.start();
  Game.bindUI();
  Net.onUi(onNetUi);
  Net.start();
  updateNetBadges();
  bindHubEvents();
  registerServiceWorker();

  $('#playerName').addEventListener('input', e => {
    const clean = e.target.value.replace(/[<>]/g, '').slice(0, 16).trim();
    SAVE.name = clean || 'Игрок';
    saveNow();
    clearTimeout(nameHelloTimer);
    nameHelloTimer = setTimeout(() => { Net.refreshHello(); }, 650);
  });
  $('#playerName').addEventListener('blur', e => { e.target.value = SAVE.name; });

  $$('.nav-btn[data-hub]').forEach(btn => btn.addEventListener('click', () => openHub(btn.dataset.hub)));
  $$('#hubTabs button').forEach(btn => btn.addEventListener('click', () => switchHub(btn.dataset.hub)));
  $$('#hubRail [data-hub-jump]').forEach(btn => btn.addEventListener('click', () => switchHub(btn.dataset.hubJump)));
  const hubRailBack = $('#hubRailBack'); if (hubRailBack) hubRailBack.addEventListener('click', closeHub);
  $('#hubClose').addEventListener('click', closeHub);
  $('#btnOpenFriends').addEventListener('click', () => openHub('friends'));
  $('#netPill').addEventListener('click', () => openHub('friends'));

  $('#modalClose').addEventListener('click', closeModal);
  $('#modal').addEventListener('click', e => {
    if (e.target.id === 'modal') { closeModal(); return; }
    const acc = e.target.closest ? e.target.closest('[data-invite-accept]') : null;
    if (acc) {
      const pr = String(acc.dataset.inviteAccept || '').split('|');
      closeModal();
      if (pr[0]) { closeHub(); Game.play('online', MAPS[pr[1]] ? pr[1] : 'core', { roomId: pr[0], mode: acc.dataset.inviteMode || '', maxPlayers: +acc.dataset.inviteMax || 0, name: acc.dataset.inviteName || '' }); }
      return;
    }
    if (e.target.closest && e.target.closest('[data-invite-decline]')) closeModal();
  });
  bindFriendCtx();

  $('#btnDaily').addEventListener('click', claimDaily);
  const avPick = $('#avatarPickBtn'); if (avPick) avPick.addEventListener('click', triggerAvatarPick);
  const copyIdBtn = $('#profileCopyId'); if (copyIdBtn) copyIdBtn.addEventListener('click', copyOwnAccountId);
  const avFile = $('#avatarFile'); if (avFile) avFile.addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) applyAvatarFile(f); e.target.value = ''; });

  const s2Drawer = $('#s2Drawer');
  const toggleS2Drawer = force => {
    if (!s2Drawer) return;
    s2Drawer.classList.toggle('open', force === undefined ? !s2Drawer.classList.contains('open') : !!force);
  };
  const s2ChangeMode = $('#s2ChangeMode'); if (s2ChangeMode) s2ChangeMode.addEventListener('click', () => { Sound.ui(); toggleS2Drawer(); });
  const s2QuickMap = $('#s2QuickMapBtn'); if (s2QuickMap) s2QuickMap.addEventListener('click', () => { Sound.ui(); toggleS2Drawer(); });
  const s2DrawerClose = $('#s2DrawerClose'); if (s2DrawerClose) s2DrawerClose.addEventListener('click', () => toggleS2Drawer(false));
  $$('[data-s2-hub]').forEach(btn => btn.addEventListener('click', () => openHub(btn.dataset.s2Hub)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && s2Drawer && s2Drawer.classList.contains('open')) toggleS2Drawer(false); });

  $$('#modeSwitch button').forEach(btn => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
  $$('#sideSwitch button').forEach(btn => btn.addEventListener('click', () => {
    SAVE.side = btn.dataset.side === 't' ? 't' : 'ct';
    saveNow(); applyModeUI(); Sound.ui();
  }));

  $('#btnPlay').addEventListener('click', () => {
    Sound.resume(); Sound.ui();
    Game.play(SAVE.mode, SAVE.map);
  });

  window.addEventListener('resize', () => { LobbyScene.renderer.resize(); if (Game.renderer) Game.renderer.resize(); });
  initBootAndAuth();
}
async function hashAuthPass(pass, salt) {
  const data = new TextEncoder().encode(salt + ':' + pass);
  if (window.crypto && crypto.subtle) { try { const buf = await crypto.subtle.digest('SHA-256', data); return Array.from(new Uint8Array(buf)).map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) {} }
  let h = 2166136261; for (let i = 0; i < data.length; i++) { h ^= data[i]; h = Math.imul(h, 16777619); } return 'f' + (h >>> 0).toString(16);
}
function initBootAndAuth() {
  const q = new URLSearchParams(location.search);
  const fast = q.has('fast') || q.has('skipauth');
  const bl = $('#bootLoading'); const bar = $('#bootProgress'), pct = $('#bootPct'), step = $('#bootStep');
  const steps = ['Загрузка ресурсов…','Проверка целостности…','Подготовка лобби…','Почти готово…'];
  if (!bl) { showAuthIfNeeded(fast); return; }
  if (fast) { bl.classList.add('hidden'); showAuthIfNeeded(true); return; }
  const dur = 24000, t0 = performance.now();
  function tick(now) { const k = Math.min(1, (now - t0) / dur); const p = Math.floor(k * 100); if (bar) bar.style.width = p + '%'; if (pct) pct.textContent = p + '%'; if (step) step.textContent = steps[Math.min(3, Math.floor(k * 4))]; if (k < 1) requestAnimationFrame(tick); else { bl.classList.add('hidden'); showAuthIfNeeded(false); } }
  requestAnimationFrame(tick);
}
function showAuthIfNeeded(forceSkip) {
  const scr = $('#authScreen'); if (!scr) return;
  const acc = SAVE.account || (SAVE.account = {});
  if (forceSkip || acc.authed) { acc.authed = true; scr.classList.add('hidden'); return; }
  let mode = acc.login && acc.passHash ? 'login' : 'register';
  const title = $('#authTitle'), sub = $('#authSub'), loginI = $('#authLogin'), passI = $('#authPass'), err = $('#authError'), subBtn = $('#authSubmit'), swBtn = $('#authSwitch');
  function apply() { title.textContent = mode === 'login' ? 'ВХОД В АККАУНТ' : 'СОЗДАТЬ АККАУНТ'; sub.textContent = mode === 'login' ? 'Введите пароль от аккаунта ' + acc.login : 'Никнейм и пароль сохранятся навсегда'; subBtn.textContent = mode === 'login' ? 'Войти' : 'Создать аккаунт'; swBtn.textContent = mode === 'login' ? 'Создать новый аккаунт' : 'У меня уже есть аккаунт'; if (mode === 'login' && loginI) { loginI.value = acc.login; loginI.disabled = true; } else if (loginI) { loginI.disabled = false; } if (err) err.textContent = ''; }
  apply();
  if (swBtn) swBtn.onclick = () => { mode = mode === 'login' ? 'register' : 'login'; apply(); };
  if (subBtn) subBtn.onclick = async () => {
    const login = String((mode === 'login' ? acc.login : (loginI && loginI.value) || '')).trim().slice(0, 16);
    const pass = String((passI && passI.value) || '');
    if (!login || login.length < 2) { if (err) err.textContent = 'Введите никнейм (от 2 символов)'; return; }
    if (pass.length < 4) { if (err) err.textContent = 'Пароль должен быть от 4 символов'; return; }
    if (mode === 'register') {
      acc.login = login; acc.salt = Math.random().toString(36).slice(2) + Date.now().toString(36); acc.passHash = await hashAuthPass(pass, acc.salt); acc.authed = true; SAVE.name = login;
      const ni = $('#playerName'); if (ni) ni.value = login;
      saveNow(); Net.refreshHello(); renderProfile(); scr.classList.add('hidden'); toast('Аккаунт создан: ' + login, 2400, 'ok');
    } else {
      const h = await hashAuthPass(pass, acc.salt || '');
      if (h !== acc.passHash) { if (err) err.textContent = 'Неверный пароль'; return; }
      acc.authed = true; saveNow(); scr.classList.remove('hidden'); scr.classList.add('hidden'); toast('С возвращением, ' + acc.login, 2200, 'ok');
    }
  };
  scr.classList.remove('hidden');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

