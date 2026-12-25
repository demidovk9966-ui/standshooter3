'use strict';

/* =========================================================
   СТАНДШУТЕР 3 — лобби-сцена и игровой движок
   ========================================================= */

function isTouchPreferred() {
  try {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
    return (navigator.maxTouchPoints || 0) > 0 && !(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
  } catch (e) { return false; }
}

/* ---------- 3D-превью в лобби ---------- */
const LobbyScene = (() => {
  const canvas = $('#sceneCanvas');
  const renderer = new Renderer(canvas, [0.05, 0.065, 0.095]);
  let running = false, t0 = performance.now(), fpsT = 0, frames = 0;
  let map = buildMap(SAVE.map || 'core'), lastMapId = SAVE.map || 'core';

  function draw(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - t0) / 1000)); t0 = now;
    if (SAVE.map !== lastMapId) {
      lastMapId = SAVE.map;
      map = buildMap(lastMapId);
      renderer.setLook(map.meta);
    }
    renderer.resize();
    if (renderer.ok) {
      const ang = now * 0.00007 + 0.6;
      const rad = map.size * 0.40;
      const eye = [Math.sin(ang) * rad, 9.5, Math.cos(ang) * rad];
      renderer.begin(eye, -ang, -0.29, 62);
      drawFloor(renderer, map);
      for (const b of map.boxes) renderer.box(b.x, b.h / 2, b.z, b.w, b.h, b.d, b.color, 0, b.color === COL.accent ? 0.35 : 0);
      drawDecor(renderer, map);
      renderer.box(0, 1.35, 0, 1.2, 1.2, 1.2, COL.accent, ang, 0.45);
      renderer.box(-3.8, 1.0, 1.5, 0.7, 2.0, 0.55, [0.32, 0.36, 0.44], 0.3, 0);
      renderer.box(3.6, 1.0, -1.3, 0.7, 2.0, 0.55, [0.32, 0.36, 0.44], -0.5, 0);
    }
    frames++; fpsT += dt;
    if (fpsT > 0.5) {
      const el = $('#sceneFps');
      if (el) el.textContent = Math.round(frames / fpsT) + ' FPS';
      frames = 0; fpsT = 0;
    }
    requestAnimationFrame(draw);
  }
  function start() {
    if (running) return;
    running = true; t0 = performance.now();
    renderer.resize();
    requestAnimationFrame(draw);
  }
  function stop() { running = false; }
  return { start, stop, renderer };
})();

/* =========================================================
   ИГРА
   ========================================================= */
const Game = (() => {
  const worldCv = $('#world');
  const hudCv = $('#hud');
  const hctx = hudCv.getContext('2d');
  const renderer = new Renderer(worldCv, [0.055, 0.075, 0.105]);
  let loopRunning = false;
  let joyPointer = null, lookPointer = null, lookLastX = 0, lookLastY = 0;

  const TARGET_ONLINE = 20;
  const MAG_SIZE = 30;
  const MAX_RESERVE = 180;
  const FIRE_CD = 0.105;

  const state = {
    active: false, launching: false, paused: false, over: false, phase: 'idle',
    mode: 'solo', mapId: 'core', map: null, player: null,
    bots: [], remotes: new Map(), projectiles: [], tracers: [], impacts: [], popups: [], casings: [],
    round: 1, roundTime: 90, wins: 0, losses: 0, kills: 0, deaths: 0, shots: 0, hits: 0, headshots: 0,
    target: TARGET_ONLINE, onlineTime: 0, roundOver: false, dead: false, respawnAt: 0, deathBy: '',
    keys: {}, mouseDown: false, ads: false, adsTouch: false, adsT: 0,
    touchMove: { x: 0, y: 0 }, touchCrouch: false,
    pointerLocked: false, wantUnlock: false, isTouch: false,
    recoil: 0, recoilYaw: 0, kick: 0, shake: 0, hitMarker: 0, hitKill: 0,
    bob: 0, damageFlash: 0, fireCd: 0, stepT: 0, muzzleFlash: 0, netAcc: 0, saveAcc: 0,
    interTimer: 0, lastT: 0, isPausedFromLock: false,
    vpCache: null, eyeCache: [0, 0, 0], W: 0, H: 0
  };

  /* ---------- создание сущностей ---------- */
  function makePlayer(map) {
    const sp = map.spawns[0] || { x: 0, z: 16, yaw: 0 };
    return {
      pos: { x: sp.x, y: 0, z: sp.z }, vx: 0, vz: 0, vy: 0,
      yaw: sp.yaw || 0, pitch: 0, hp: 100, maxHp: 100,
      ammo: MAG_SIZE, mag: MAG_SIZE, reserve: MAX_RESERVE, maxReserve: MAX_RESERVE,
      reload: 0, reloadTotal: 1.55, crouch: false, onGround: true, eye: 1.62, ads: false
    };
  }

  function makeRemote(p) {
    const x = +p.x || 0, z = +p.z || 0, yaw = +p.yaw || 0;
    return {
      id: p.id, name: String(p.name || 'Игрок').slice(0, 16), clan: String(p.clan || '').slice(0, 5),
      level: +p.level || 1, skin: SKINS[p.skin] ? p.skin : 'ash',
      x, y: +p.y || 0, z, tx: x, ty: +p.y || 0, tz: z, yaw, tyaw: yaw, pitch: +p.pitch || 0,
      hp: p.hp == null ? 100 : +p.hp, alive: p.alive !== false,
      kills: +p.kills || 0, deaths: +p.deaths || 0, score: +p.score || 0,
      crouch: !!p.crouch, hitFlash: 0, deadT: 0
    };
  }

  function botSpawnPoints(map) {
    return map.spawns.map(s => ({ x: s.x, z: s.z, yaw: s.yaw }));
  }

  function spawnBots(n, map) {
    const p = state.player;
    const pts = botSpawnPoints(map).sort((a, b) =>
      Math.hypot(b.x - p.pos.x, b.z - p.pos.z) - Math.hypot(a.x - p.pos.x, a.z - p.pos.z));
    const bots = [];
    const start = Math.max(0, Math.floor(pts.length * 0.4));
    for (let i = 0; i < n; i++) {
      const sp = pts[(start + i) % pts.length];
      let x = sp.x + rnd(-0.8, 0.8), z = sp.z + rnd(-0.8, 0.8);
      if (!validSpot(map, x, z, 0.45)) { x = sp.x; z = sp.z; }
      bots.push({
        id: i, name: 'БОТ-' + String(i + 1).padStart(2, '0'),
        x, z, spawnX: x, spawnZ: z, y: 0, yaw: Math.atan2(p.pos.x - x, p.pos.z - z),
        hp: 100, alive: true, deadT: 0, hitFlash: 0,
        fireCd: rnd(0.9, 1.9), react: rnd(0.35, 0.9), strafe: Math.random() < 0.5 ? 1 : -1,
        speed: 2.2 + Math.random() * 1.3, wp: null, wpT: 0, stuckT: 0, lx: x, lz: z,
        skin: ['blood', 'neon', 'hunter', 'frost', 'void'][i % 5]
      });
    }
    return bots;
  }

  /* ---------- запуск матча ---------- */
  async function play(mode, mapId) {
    if (state.launching || (state.active && !state.over)) return;
    state.launching = true;
    mode = mode === 'online' ? 'online' : 'solo';
    mapId = MAPS[mapId] ? mapId : 'core';
    Sound.resume(); Sound.ui();
    LobbyScene.stop();
    $('#game').classList.remove('hidden');
    $('#pause').classList.add('hidden');
    $('#results').classList.add('hidden');
    $('#deathOverlay').classList.add('hidden');
    $('#lockHint').classList.add('hidden');
    $('#touchUI').classList.add('hidden');
    const loading = $('#loading');
    loading.classList.remove('hidden');
    $('#loadingSub').textContent = 'подготовка карты «' + MAPS[mapId].name + '»…';

    let joined = null, actualMode = mode;
    if (mode === 'online') {
      $('#loadingSub').textContent = 'подключение к онлайн-серверу…';
      const ok = await Net.waitOnline(2200);
      if (ok) {
        try { joined = await Net.join(mapId); }
        catch (e) {
          const msg = e && e.message === 'room_full' ? 'Комната заполнена — запускаю тренировку' : 'Онлайн-недоступен — запускаю тренировку с ботами';
          toast(msg, 3200, 'bad');
        }
      } else {
        toast('Онлайн-сервер недоступен — запускаю тренировку с ботами', 3400, 'bad');
      }
      if (!joined) actualMode = 'solo';
      $('#loadingSub').textContent = 'подготовка карты «' + MAPS[mapId].name + '»…';
    }
    await delay(mode === 'online' && joined ? 140 : 420);
    loading.classList.add('hidden');
    state.launching = false;
    initMatch({ mode: actualMode, mapId, joined });
  }

  function initMatch(opts) {
    const mapId = MAPS[opts.mapId] ? opts.mapId : 'core';
    clearTimeout(state.interTimer);
    state.mapId = mapId;
    state.map = buildMap(mapId);
    state.mode = opts.mode;
    renderer.setLook(state.map.meta);
    state.player = makePlayer(state.map);
    state.bots = []; state.remotes.clear();
    state.projectiles = []; state.tracers = []; state.impacts = []; state.popups = []; state.casings = [];
    state.active = true; state.paused = false; state.over = false; state.phase = 'fight';
    state.round = 1; state.roundTime = 90; state.wins = 0; state.losses = 0;
    state.kills = 0; state.deaths = 0; state.shots = 0; state.hits = 0; state.headshots = 0;
    state.onlineTime = 0; state.roundOver = false; state.dead = false; state.respawnAt = 0; state.deathBy = '';
    state.keys = {}; state.mouseDown = false; state.ads = false; state.adsTouch = false; state.adsT = 0;
    state.touchMove = { x: 0, y: 0 }; state.touchCrouch = false;
    state.recoil = 0; state.recoilYaw = 0; state.kick = 0; state.shake = 0; state.hitMarker = 0; state.hitKill = 0;
    state.bob = 0; state.damageFlash = 0; state.fireCd = 0; state.stepT = 0; state.muzzleFlash = 0;
    state.netAcc = 0.1; state.saveAcc = 0; state.wantUnlock = false;
    state.target = TARGET_ONLINE;
    state.isTouch = isTouchPreferred();
    state.pointerLocked = document.pointerLockElement === worldCv;
    state.lastT = performance.now();
    state.vpCache = null;

    $('#killfeed').innerHTML = '';
    $('#reloadHint').textContent = '';
    $('#reloadWrap').classList.add('hidden');
    $('#deathOverlay').classList.add('hidden');
    $('#lockHint').classList.add('hidden');
    $('#touchUI').classList.add('hidden');
    $('#pause').classList.add('hidden');
    $('#results').classList.add('hidden');
    $('#damage').style.opacity = '0';
    $('#banner').className = 'banner';

    if (opts.mode === 'online') setupOnline(opts.joined || {});
    else setupSolo();

    updateLockUi();
    updateHudDom();
    if (!loopRunning) { loopRunning = true; requestAnimationFrame(loop); }
  }

  function setupSolo() {
    state.player.ammo = MAG_SIZE; state.player.reserve = MAX_RESERVE;
    state.bots = spawnBots(3, state.map);
    banner('РАУНД 1', 'уничтожьте ' + state.bots.length + ' ботов', '');
    Sound.roundStart();
  }

  function setupOnline(joined) {
    const p = state.player;
    const you = joined.you || {};
    if (Number.isFinite(+you.x)) p.pos.x = +you.x;
    if (Number.isFinite(+you.z)) p.pos.z = +you.z;
    p.pos.y = 0;
    p.yaw = Number.isFinite(+you.yaw) ? +you.yaw : p.yaw;
    p.pitch = 0;
    p.hp = p.maxHp;
    p.ammo = MAG_SIZE; p.reserve = MAX_RESERVE;
    state.target = +joined.target || TARGET_ONLINE;
    state.kills = +you.kills || 0;
    state.deaths = +you.deaths || 0;
    state.remotes.clear();
    (joined.players || []).forEach(sp => { if (sp && sp.id && sp.id !== Net.id) state.remotes.set(sp.id, makeRemote(sp)); });
    banner('ОНЛАЙН-БОЙ', 'свободная перестрелка · цель ' + state.target + ' убийств', '');
    Sound.roundStart();
    feed('<b>Вы вошли в бой.</b> Игроков в комнате: ' + (state.remotes.size + 1), false);
    sendNetInput();
  }

  function banner(title, sub, cls) {
    const el = $('#banner');
    el.className = 'banner show ' + (cls || '');
    el.innerHTML = '<h3>' + esc(title) + '</h3><p>' + esc(sub || '') + '</p>';
    clearTimeout(banner._t);
    banner._t = setTimeout(() => { el.className = 'banner ' + (cls || ''); }, 1900);
  }

  function feed(html, enemy, cls) {
    const wrap = $('#killfeed');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'kf' + (enemy ? ' enemy' : '') + (cls ? ' ' + cls : '');
    el.innerHTML = html;
    wrap.appendChild(el);
    while (wrap.children.length > 6) wrap.removeChild(wrap.firstChild);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 4600);
  }
  function feedChat(name, clan, text) {
    feed('<b>' + (clan ? '[' + esc(clan) + '] ' : '') + esc(name) + ':</b> ' + esc(text), false, 'chat');
  }

  /* ---------- захват курсора и пауза ---------- */
  function lock() {
    if (!state.active || state.over || state.paused || state.isTouch) return;
    if (document.pointerLockElement === worldCv) return;
    try {
      const res = worldCv.requestPointerLock({ unadjustedMovement: true });
      if (res && typeof res.catch === 'function') {
        res.catch(() => { try { const p2 = worldCv.requestPointerLock(); if (p2 && p2.catch) p2.catch(() => {}); } catch (e) {} });
      }
    } catch (e) {
      try { worldCv.requestPointerLock(); } catch (e2) {}
    }
  }

  function updateLockUi() {
    const inFight = state.active && !state.over && !state.paused;
    const needLock = inFight && !state.isTouch && !state.pointerLocked;
    $('#lockHint').classList.toggle('hidden', !needLock);
    $('#touchUI').classList.toggle('hidden', !(inFight && state.isTouch));
    worldCv.classList.toggle('pointerless', state.pointerLocked || state.isTouch);
    const ch = $('#crosshair');
    if (!inFight) ch.classList.add('hidden'); else ch.classList.remove('hidden');
  }

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === worldCv;
    state.pointerLocked = locked;
    updateLockUi();
    if (!state.active || state.over || state.isTouch) return;
    if (!locked && !state.paused && !state.wantUnlock) setPaused(true);
  });

  function setPaused(v) {
    if (!state.active || state.over) return;
    if (v === state.paused) return;
    state.paused = v;
    $('#pause').classList.toggle('hidden', !v);
    if (v) {
      state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {}; state.touchMove = { x: 0, y: 0 };
      state.touchCrouch = false; joyPointer = null; lookPointer = null;
      $('#joyKnob').style.transform = 'translate(0px,0px)';
      $('#tAds').classList.remove('ads-on'); $('#tCrouch').classList.remove('down');
      $('#pauseText').textContent = state.mode === 'online'
        ? 'В онлайн-матче бой на сервере не останавливается. Возвращайтесь быстрее — соперники не ждут.'
        : 'Курсор освобождён. Нажмите «Продолжить», чтобы вернуться в бой.';
      updatePauseStats();
      if (document.pointerLockElement === worldCv) { try { document.exitPointerLock(); } catch (e) {} }
    } else {
      state.lastT = performance.now();
      if (!state.isTouch) lock();
    }
    updateLockUi();
  }

  function updatePauseStats() {
    const p = state.player; if (!p) return;
    const acc = state.shots ? Math.round(state.hits / state.shots * 100) : 0;
    let txt;
    if (state.mode === 'online') txt = 'Онлайн · убийств: ' + state.kills + ' · смертей: ' + state.deaths + ' · точность: ' + acc + '% · в сети: ' + (state.remotes.size + 1);
    else txt = 'Раунд ' + state.round + ' · убийств: ' + state.kills + ' · точность: ' + acc + '% · здоровье: ' + Math.ceil(p.hp);
    $('#pauseStats').textContent = txt;
  }

  /* ---------- сеть ---------- */
  function aimAngles() {
    const p = state.player;
    return { yaw: p.yaw + state.recoilYaw * 0.22, pitch: clamp(p.pitch + state.recoil * 0.012, -1.48, 1.48) };
  }

  function sendNetInput() {
    if (state.mode !== 'online' || !state.player || Net.status !== 'online') return;
    const p = state.player, a = aimAngles();
    Net.send({
      t: 'input', x: +p.pos.x.toFixed(3), z: +p.pos.z.toFixed(3), y: +p.pos.y.toFixed(3),
      yaw: +a.yaw.toFixed(4), pitch: +a.pitch.toFixed(4), crouch: !!p.crouch
    });
  }

  function onNet(m) {
    if (!m || !m.t) return;
    if (m.t === '_disconnect') {
      if (state.active && state.mode === 'online') {
        toast('Связь с сервером потеряна — возврат в лобби', 3400, 'bad');
        saveNow();
        quit();
      }
      return;
    }
    if (!state.active || state.mode !== 'online') {
      if (m.t === 'chat' && m.scope === 'lobby' && m.name && String(m.text || '').toLowerCase().includes(String(SAVE.name || '').toLowerCase())) {
        toast('Сообщение от ' + m.name + ': ' + m.text, 4800);
      }
      return;
    }
    const p = state.player;
    switch (m.t) {
      case 'snapshot': {
        const seen = new Set();
        for (const sp of (m.players || [])) {
          if (!sp || !sp.id) continue;
          if (sp.id === Net.id) {
            if (sp.alive !== false && !state.dead) {
              if (Number.isFinite(+sp.x) && Math.hypot(p.pos.x - sp.x, p.pos.z - sp.z) > 1.6) { p.pos.x = +sp.x; p.pos.z = +sp.z; }
              if (typeof sp.hp === 'number') p.hp = sp.hp;
            }
            continue;
          }
          seen.add(sp.id);
          let rp = state.remotes.get(sp.id);
          if (!rp) { state.remotes.set(sp.id, makeRemote(sp)); continue; }
          rp.tx = +sp.x || 0; rp.tz = +sp.z || 0; rp.ty = +sp.y || 0; rp.tyaw = +sp.yaw || 0; rp.pitch = +sp.pitch || 0;
          rp.hp = sp.hp == null ? rp.hp : +sp.hp;
          const wasAlive = rp.alive;
          rp.alive = sp.alive !== false;
          if (rp.alive && !wasAlive) { rp.deadT = 0; rp.x = rp.tx; rp.z = rp.tz; }
          rp.crouch = !!sp.crouch; rp.kills = +sp.kills || 0; rp.deaths = +sp.deaths || 0; rp.score = +sp.score || 0;
          if (sp.name) rp.name = String(sp.name).slice(0, 16);
          if (sp.clan != null) rp.clan = String(sp.clan).slice(0, 5);
          if (sp.skin && SKINS[sp.skin]) rp.skin = sp.skin;
        }
        for (const id of Array.from(state.remotes.keys())) if (!seen.has(id)) state.remotes.delete(id);
        break;
      }
      case 'shot': {
        const sid = m.id || m.shooterId;
        if (sid === Net.id) break;
        if (Array.isArray(m.from) && Array.isArray(m.to)) {
          state.tracers.push({ a: m.from.slice(), b: m.to.slice(), t: 0.14, max: 0.14, enemy: true, seed: Math.random() * 100 });
          const dist = Math.hypot(m.from[0] - p.pos.x, m.from[2] - p.pos.z);
          Sound.enemyShot(dist);
        }
        break;
      }
      case 'you_hit': {
        const rp = state.remotes.get(m.targetId);
        state.hitMarker = 0.18; state.hits++;
        if (rp) {
          rp.hp = m.hpLeft == null ? Math.max(0, rp.hp - (+m.dmg || 0)) : m.hpLeft;
          rp.hitFlash = 0.2;
          addImpact([rp.x, 1.25 + (m.head ? 0.4 : 0), rp.z], 'blood');
          addPopup([rp.x, 2.0, rp.z], '-' + (m.dmg || 0) + (m.head ? ' ХЕДШОТ' : ''), m.head ? 'head' : 'dmg');
        }
        if (m.killed) {
          state.hitKill = 0.5; state.kills++;
          if (rp) { rp.alive = false; rp.deadT = 0; rp.hp = 0; }
          Sound.kill();
          SAVE.kills++; SAVE.coins += coinBonus(25); addXpToSave(15); saveNow(); if (typeof renderProfile === 'function') renderProfile();
        } else { Sound.hit(); }
        if (Net.status === 'online') Net.send({ t: 'input', x: p.pos.x, z: p.pos.z, y: p.pos.y, yaw: aimAngles().yaw, pitch: aimAngles().pitch });
        break;
      }
      case 'damaged': {
        if (m.by === Net.id) break;
        p.hp = m.hp == null ? p.hp : Math.max(0, +m.hp);
        state.damageFlash = 1; state.shake = Math.min(1, state.shake + 0.55);
        Sound.hurt();
        break;
      }
      case 'player_died': {
        const killerTag = m.killerName ? esc(m.killerName) : 'Соперник';
        const victimTag = m.victimName ? esc(m.victimName) : 'Игрок';
        const headTxt = m.head ? ' · ХЕДШОТ' : '';
        if (m.victimId === Net.id) {
          state.dead = true; state.deathBy = m.killerName || 'Соперник';
          state.respawnAt = performance.now() + 3500;
          state.mouseDown = false; state.ads = false; state.adsTouch = false; state.dead = true;
          p.hp = 0; state.damageFlash = 1; state.shake = 1;
          Sound.lose();
        } else {
          const vr = state.remotes.get(m.victimId);
          if (vr) { vr.alive = false; vr.hp = 0; vr.deadT = 0; }
          if (m.killerId === Net.id) {
            feed('ВЫ → <b>' + victimTag + '</b>' + headTxt, false);
          } else {
            feed('<b>' + killerTag + '</b> → ' + victimTag + headTxt, true);
          }
        }
        break;
      }
      case 'respawn': {
        state.dead = false; state.deathBy = ''; state.respawnAt = 0;
        p.pos.x = +m.x || p.pos.x; p.pos.z = +m.z || p.pos.z; p.pos.y = 0;
        if (Number.isFinite(+m.yaw)) p.yaw = +m.yaw;
        p.pitch = 0; p.vy = 0; p.hp = m.hp == null ? 100 : +m.hp;
        p.ammo = MAG_SIZE; p.reserve = MAX_RESERVE; p.reload = 0; p.vx = 0; p.vz = 0;
        state.damageFlash = 0; state.recoil = 0; state.recoilYaw = 0;
        banner('В БОЙ', 'вы снова в игре', '');
        Sound.roundStart();
        sendNetInput();
        break;
      }
      case 'player_respawn': {
        const rp = state.remotes.get(m.id);
        if (rp) {
          rp.alive = true; rp.deadT = 0; rp.x = rp.tx = +m.x || rp.x; rp.z = rp.tz = +m.z || rp.z;
          rp.y = rp.ty = 0; rp.yaw = rp.tyaw = +m.yaw || rp.yaw; rp.hp = m.hp == null ? 100 : +m.hp;
        }
        break;
      }
      case 'scores': {
        for (const s of (m.scores || [])) {
          if (s.id === Net.id) { state.kills = +s.kills || 0; state.deaths = +s.deaths || 0; continue; }
          const rp = state.remotes.get(s.id);
          if (rp) { rp.kills = +s.kills || 0; rp.deaths = +s.deaths || 0; rp.score = +s.score || 0; }
        }
        break;
      }
      case 'round_over': {
        state.roundOver = true; state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {};
        banner('РАУНД ЗАВЕРШЁН', (m.winnerName || 'Победитель') + ' набирает ' + state.target + ' убийств', 'win');
        Sound.roundWin();
        break;
      }
      case 'round_start': {
        state.roundOver = false; state.dead = false; state.deathBy = ''; state.respawnAt = 0;
        state.kills = 0; state.deaths = 0;
        state.target = +m.target || state.target;
        p.hp = p.maxHp; p.ammo = MAG_SIZE; p.reserve = MAX_RESERVE; p.reload = 0;
        state.remotes.clear();
        (m.players || []).forEach(sp => { if (sp && sp.id && sp.id !== Net.id) state.remotes.set(sp.id, makeRemote(sp)); });
        banner('НОВЫЙ РАУНД', 'до ' + state.target + ' убийств', '');
        Sound.roundStart();
        break;
      }
      case 'chat': {
        if (m.scope === 'room') feedChat(m.name || 'Игрок', m.clan || '', m.text || '');
        break;
      }
      case 'error': {
        if (m.code === 'room_full') toast('Комната заполнена', 2600, 'bad');
        else if (m.code) toast('Ошибка сети: ' + m.code, 2600, 'bad');
        break;
      }
    }
  }

  function addImpact(pos, type) {
    const max = type === 'blood' ? 0.32 : (type === 'hole' ? 16 : 0.34);
    const n = type === 'blood' ? 3 : (type === 'spark' ? 2 : 1);
    for (let i = 0; i < n; i++) {
      state.impacts.push({
        p: [pos[0] + (i ? rnd(-0.12, 0.12) : 0), pos[1] + (i ? rnd(-0.12, 0.12) : 0), pos[2] + (i ? rnd(-0.12, 0.12) : 0)],
        type, t: max, max: max * rnd(0.8, 1.1), seed: rnd(0, 50), size: rnd(0.8, 1.3)
      });
    }
    if (state.impacts.length > 70) state.impacts.splice(0, state.impacts.length - 70);
  }
  function addPopup(pos, text, kind) {
    state.popups.push({ p: [pos[0], pos[1], pos[2]], text: String(text), kind: kind || 'dmg', t: 0.75, max: 0.75 });
    if (state.popups.length > 14) state.popups.shift();
  }

  /* ---------- оружие ---------- */
  function reload() {
    const p = state.player;
    if (!p || !state.active || state.paused || state.over || state.dead || state.roundOver) return;
    if (p.reload > 0 || p.ammo >= MAG_SIZE || p.reserve <= 0) return;
    if (state.mode === 'solo' && state.phase !== 'fight') return;
    p.reload = p.reloadTotal;
    state.ads = false; state.adsTouch = false;
    $('#tAds').classList.remove('ads-on');
    Sound.reload();
  }

  function finishReload() {
    const p = state.player; if (!p) return;
    const need = Math.min(MAG_SIZE - p.ammo, p.reserve);
    p.ammo += need; p.reserve -= need;
    Sound.reloadDone();
  }

  function spawnCasing() {
    state.casings.push({
      x: 0.655 + Math.random() * 0.025, y: 0.63 + Math.random() * 0.02,
      vx: 0.15 + Math.random() * 0.08, vy: -0.5 - Math.random() * 0.25,
      rot: rnd(0, TAU), vr: rnd(-16, 16), t: 0.9, max: 0.9
    });
    if (state.casings.length > 18) state.casings.shift();
  }

  function fire() {
    const p = state.player;
    if (!p || !state.active || state.paused || state.over) return;
    if (state.mode === 'solo' && state.phase !== 'fight') return;
    if (state.mode === 'online' && (state.dead || state.roundOver)) return;
    if (state.fireCd > 0 || p.reload > 0) return;
    if (p.ammo <= 0) {
      if (p.reserve > 0) reload();
      else { Sound.empty(); state.fireCd = 0.25; }
      return;
    }
    p.ammo--; state.shots++;
    if (state.mode === 'online') SAVE.shots++;
    state.fireCd = FIRE_CD; state.muzzleFlash = 0.06; state.kick = 1;
    const adsK = state.adsT;
    state.recoil = Math.min(1.7, state.recoil + (adsK > 0.5 ? 0.27 : 0.38));
    state.recoilYaw = clamp(state.recoilYaw + rnd(-1, 1) * 0.008 * (0.4 + state.recoil * 0.6), -0.07, 0.07);
    Sound.shot(adsK > 0.5);
    spawnCasing();

    const a = aimAngles();
    const cosP = Math.cos(a.pitch);
    let dx = Math.sin(a.yaw) * cosP, dy = Math.sin(a.pitch), dz = -Math.cos(a.yaw) * cosP;
    const spread = (0.0042 + state.recoil * 0.0058) * (adsK > 0.5 ? 0.42 : 1) * (p.onGround ? 1 : 1.8) * (p.crouch ? 0.72 : 1);
    dx += rnd(-spread, spread); dy += rnd(-spread, spread); dz += rnd(-spread, spread);
    const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    const eye = [p.pos.x, p.pos.y + p.eye, p.pos.z];

    state.projectiles.push({
      x: eye[0], y: eye[1], z: eye[2], dx, dy, dz, speed: 220, traveled: 0, maxDist: 175, age: 0, owner: 'local'
    });
    if (state.mode === 'online' && Net.status === 'online') {
      sendNetInput();
      Net.send({ t: 'shoot', dir: [+dx.toFixed(5), +dy.toFixed(5), +dz.toFixed(5)] });
    }
  }

  function jump() {
    const p = state.player;
    if (!p || !state.active || state.paused || state.over || state.roundOver) return;
    if (state.mode === 'online' && state.dead) return;
    if (!p.onGround) return;
    p.vy = 5.35; p.onGround = false; Sound.jump();
  }

  function damageBot(b, dmg, head) {
    if (!b.alive) return;
    b.hp -= dmg; b.hitFlash = 0.2;
    addPopup([b.x, 2.0, b.z], '-' + dmg + (head ? ' ХЕДШОТ' : ''), head ? 'head' : 'dmg');
    if (b.hp <= 0) {
      b.hp = 0; b.alive = false; b.deadT = 0; state.kills++;
      state.hitKill = 0.38; Sound.kill();
      feed('ВЫ → <b>' + esc(b.name) + '</b>' + (head ? ' · ХЕДШОТ' : ''), false);
      if (state.bots.every(x => !x.alive)) endRound(true);
    } else {
      state.hitMarker = 0.16; Sound.hit();
    }
  }

  function hurtPlayer(dmg) {
    const p = state.player;
    if (!p || state.over || state.phase !== 'fight') return;
    p.hp = Math.max(0, p.hp - dmg);
    state.damageFlash = 1; state.shake = Math.min(1, state.shake + 0.5);
    Sound.hurt();
    if (p.hp <= 0) endRound(false);
  }

  /* ---------- раунды и завершение ---------- */
  function endRound(win) {
    if (state.mode !== 'solo' || state.phase !== 'fight') return;
    if (win) {
      state.wins++; state.phase = 'inter'; state.roundTime = 3.0;
      const p = state.player;
      p.hp = Math.min(p.maxHp, p.hp + 25);
      p.ammo = MAG_SIZE; p.reserve = Math.min(p.reserve + 60, MAX_RESERVE); p.reload = 0;
      banner('РАУНД ПРОЙДЕН', 'следующий через 3 секунды', 'win');
      Sound.roundWin();
      clearTimeout(state.interTimer);
      state.interTimer = setTimeout(() => {
        if (!state.active || state.over || state.mode !== 'solo' || state.phase !== 'inter') return;
        state.round++;
        state.roundTime = 90; state.phase = 'fight';
        state.bots = spawnBots(Math.min(7, 2 + state.round), state.map);
        banner('РАУНД ' + state.round, 'врагов: ' + state.bots.length, '');
        Sound.roundStart();
      }, 3000);
    } else {
      finishMatch();
    }
  }

  function finishMatch() {
    if (state.mode !== 'solo' || state.over) return;
    state.over = true; state.phase = 'over'; state.active = false;
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.wantUnlock = true;
    try { if (document.pointerLockElement === worldCv) document.exitPointerLock(); } catch (e) {}
    Sound.lose();
    const acc = state.shots ? Math.round(state.hits / state.shots * 100) : 0;
    const baseCoins = state.kills * 6 + state.wins * 20 + 15;
    const coins = coinBonus(baseCoins);
    const gainedXp = addXpToSave(state.kills * 12 + state.wins * 45 + 20);
    SAVE.coins += coins;
    SAVE.kills += state.kills; SAVE.shots += state.shots; SAVE.hits += state.hits;
    SAVE.wins += state.wins;
    SAVE.bestRound = Math.max(SAVE.bestRound, state.round);
    saveNow();
    if (typeof renderProfile === 'function') renderProfile();
    if (typeof renderMaps === 'function') renderMaps();

    $('#resKills').textContent = state.kills;
    $('#resAcc').textContent = acc + '%';
    $('#resRounds').textContent = state.wins;
    $('#resCoins').textContent = '+' + coins;
    $('#resXp').textContent = '+' + gainedXp + ' XP';
    $('#resXpBar').style.width = clamp(SAVE.xp / xpNeedFor(SAVE.level) * 100, 0, 100) + '%';
    $('#resultsTitle').textContent = state.wins > 0 ? 'Вы продержались ' + state.wins + ' раундов' : 'Раунд 1 провален';
    $('#resultsKicker').textContent = 'МАТЧ ЗАВЕРШЁН';
    $('#deathOverlay').classList.add('hidden');
    $('#lockHint').classList.add('hidden');
    $('#touchUI').classList.add('hidden');
    $('#crosshair').classList.add('hidden');
    $('#results').classList.remove('hidden');
  }

  function quit() {
    clearTimeout(state.interTimer);
    if (state.active && state.mode === 'online' && Net.status === 'online') {
      Net.leave();
      saveNow();
    }
    state.active = false; state.over = false; state.paused = false; state.launching = false; state.dead = false;
    state.phase = 'idle'; state.mode = 'solo'; state.roundOver = false;
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {}; state.touchMove = { x: 0, y: 0 }; state.touchCrouch = false;
    state.wantUnlock = true;
    if (document.pointerLockElement === worldCv) { try { document.exitPointerLock(); } catch (e) {} }
    state.pointerLocked = false;
    $('#game').classList.add('hidden');
    $('#pause').classList.add('hidden');
    $('#results').classList.add('hidden');
    $('#deathOverlay').classList.add('hidden');
    $('#lockHint').classList.add('hidden');
    $('#touchUI').classList.add('hidden');
    $('#loading').classList.add('hidden');
    LobbyScene.start();
    if (typeof renderProfile === 'function') renderProfile();
    if (typeof renderLobbyFriends === 'function') renderLobbyFriends();
    if (typeof renderMaps === 'function') renderMaps();
    if (typeof updateNetBadges === 'function') updateNetBadges();
  }

  /* ---------- обновление ---------- */
  function movePlayer(dt) {
    const p = state.player, boxes = state.map.boxes;
    p.pos.x += p.vx * dt; resolveMove(boxes, p.pos, 0.42);
    p.pos.z += p.vz * dt; resolveMove(boxes, p.pos, 0.42);
    const lim = state.map.size - 1.3;
    p.pos.x = clamp(p.pos.x, -lim, lim); p.pos.z = clamp(p.pos.z, -lim, lim);
  }

  function update(dt) {
    const p = state.player;
    if (!p) return;
    const k = state.keys;
    const alive = state.mode === 'online' ? !state.dead : true;

    if (state.mode === 'solo') {
      if (state.phase === 'fight') {
        state.roundTime -= dt;
        if (state.roundTime <= 0) { state.roundTime = 0; endRound(false); }
      }
    } else {
      state.onlineTime += dt;
      state.saveAcc += dt;
      if (state.saveAcc > 1.5) { state.saveAcc = 0; if (Net.status === 'online') saveNow(); }
    }

    /* прицеливание */
    const wantAds = alive && !state.roundOver && (state.ads || state.adsTouch) && p.reload <= 0;
    p.ads = wantAds;
    state.adsT = lerp(state.adsT, wantAds ? 1 : 0, Math.min(1, dt * 13));

    /* ввод движения */
    let mx = 0, mz = 0;
    if (state.isTouch) { mx = state.touchMove.x; mz = state.touchMove.y; }
    else {
      if (k.KeyW || k.ArrowUp) mz += 1;
      if (k.KeyS || k.ArrowDown) mz -= 1;
      if (k.KeyA || k.ArrowLeft) mx -= 1;
      if (k.KeyD || k.ArrowRight) mx += 1;
    }
    if (!alive || state.roundOver || state.mode === 'solo' && state.phase !== 'fight') { mx = 0; mz = 0; }
    const mlen = Math.hypot(mx, mz);
    if (mlen > 1) { mx /= mlen; mz /= mlen; }
    const crouch = alive && (k.ControlLeft || k.ControlRight || k.KeyC || state.touchCrouch);
    p.crouch = crouch;
    const sprint = !crouch && !p.ads && mz > 0.35 && Math.abs(mx) < 0.75 && (
      state.isTouch ? mlen > 0.92 : !!(k.ShiftLeft || k.ShiftRight));
    let speed = crouch ? 2.3 : (p.ads ? 3.0 : (sprint ? 6.5 : 4.6));
    if (state.mode === 'online' && state.dead) speed = 0;
    if (state.mode === 'solo' && state.phase !== 'fight') speed *= 0.55;

    const sinY = Math.sin(p.yaw), cosY = Math.cos(p.yaw);
    let wx = mx * cosY + mz * sinY;
    let wz = mx * sinY - mz * cosY;
    const wlen = Math.hypot(wx, wz);
    if (wlen > 1) { wx /= wlen; wz /= wlen; }
    const accel = p.onGround ? 13 : 5.5;
    p.vx = lerp(p.vx, wx * speed, Math.min(1, dt * accel));
    p.vz = lerp(p.vz, wz * speed, Math.min(1, dt * accel));
    if (Math.abs(p.vx) < 0.01) p.vx = 0;
    if (Math.abs(p.vz) < 0.01) p.vz = 0;
    if (!(state.mode === 'online' && (state.dead || state.roundOver))) movePlayer(dt);

    /* прыжок и гравитация */
    p.vy -= 17 * dt;
    p.pos.y += p.vy * dt;
    if (p.pos.y <= 0) { p.pos.y = 0; if (p.vy < 0) p.vy = 0; p.onGround = true; }
    else p.onGround = false;

    const eyeTarget = crouch ? 1.12 : (p.ads ? 1.56 : 1.62);
    p.eye = lerp(p.eye, eyeTarget, Math.min(1, dt * 12));

    /* шаги и покачивание */
    const hspeed = Math.hypot(p.vx, p.vz);
    if (hspeed > 0.65 && p.onGround) {
      state.bob += dt * hspeed * 1.28;
      state.stepT -= dt;
      if (state.stepT <= 0) { state.stepT = sprint ? 0.3 : (crouch ? 0.55 : 0.41); Sound.step(); }
    } else {
      state.bob = lerp(state.bob, 0, Math.min(1, dt * 3.5));
    }

    /* тайминги */
    state.fireCd = Math.max(0, state.fireCd - dt);
    state.muzzleFlash = Math.max(0, state.muzzleFlash - dt);
    state.kick = Math.max(0, state.kick - dt * 7.5);
    state.recoil = Math.max(0, state.recoil - dt * 2.8);
    state.recoilYaw = lerp(state.recoilYaw, 0, Math.min(1, dt * 5));
    state.hitMarker = Math.max(0, state.hitMarker - dt);
    state.hitKill = Math.max(0, state.hitKill - dt);
    state.shake = Math.max(0, state.shake - dt * 3.2);
    state.damageFlash = Math.max(0, state.damageFlash - dt * 1.7);

    if (state.mouseDown && alive && !state.roundOver && state.fireCd <= 0 && p.reload <= 0) {
      if (state.mode === 'online' || state.phase === 'fight') fire();
    }
    if (p.reload > 0) {
      p.reload = Math.max(0, p.reload - dt);
      if (p.reload <= 0) finishReload();
    }

    updateProjectiles(dt);
    updateEffects(dt);

    /* интерполяция удалённых игроков */
    for (const rp of state.remotes.values()) {
      rp.hitFlash = Math.max(0, rp.hitFlash - dt);
      if (!rp.alive) { rp.deadT += dt; continue; }
      const jump = Math.hypot(rp.tx - rp.x, rp.tz - rp.z) > 7;
      if (jump) { rp.x = rp.tx; rp.z = rp.tz; rp.y = rp.ty; rp.yaw = rp.tyaw; }
      else {
        rp.x = lerp(rp.x, rp.tx, Math.min(1, dt * 13));
        rp.z = lerp(rp.z, rp.tz, Math.min(1, dt * 13));
        rp.y = lerp(rp.y, rp.ty, Math.min(1, dt * 13));
        rp.yaw = lerpAngle(rp.yaw, rp.tyaw, Math.min(1, dt * 15));
      }
    }

    if (state.mode === 'solo') updateBots(dt);
    else if (Net.status === 'online') {
      state.netAcc += dt;
      if (state.netAcc >= 0.05) { state.netAcc = 0; if (!state.dead) sendNetInput(); }
    }
    updateHudDom();
  }

  function updateProjectiles(dt) {
    const map = state.map;
    if (!map) return;
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const b = state.projectiles[i];
      b.age += dt;
      let remaining = b.speed * dt;
      let dead = false;
      while (remaining > 0 && !dead && b.traveled < b.maxDist) {
        const step = Math.min(remaining, 2.0);
        const o = [b.x, b.y, b.z], d = [b.dx, b.dy, b.dz];
        let bestT = null, hitBot = null, head = false;
        const tw = rayWorld(map, o, d, step + 0.03);
        if (tw < step + 0.03) bestT = tw;
        if (state.mode === 'solo') {
          for (const bot of state.bots) {
            if (!bot.alive) continue;
            const th = raySphere(o, d, [bot.x, 1.67, bot.z], 0.27);
            const tb = rayAABB(o, d, [bot.x - 0.42, 0.02, bot.z - 0.42], [bot.x + 0.42, 1.52, bot.z + 0.42]);
            if (th != null && th <= step + 0.02 && (bestT == null || th < bestT)) { bestT = th; hitBot = bot; head = true; }
            if (tb != null && tb <= step + 0.02 && (bestT == null || tb < bestT)) { bestT = tb; hitBot = bot; head = false; }
          }
        }
        if (bestT != null && bestT <= step + 0.03) {
          const t = Math.max(0, bestT);
          const hp = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
          b.x = hp[0]; b.y = hp[1]; b.z = hp[2]; b.traveled += t;
          if (hitBot) {
            state.hits++; if (head) state.headshots++;
            addImpact(hp, 'blood');
            damageBot(hitBot, head ? 100 : 32, head);
          } else {
            addImpact(hp, 'spark');
          }
          dead = true; break;
        }
        b.x += d[0] * step; b.y += d[1] * step; b.z += d[2] * step;
        b.traveled += step; remaining -= step;
        if (b.traveled >= b.maxDist) dead = true;
      }
      if (dead || b.age > 1.8) state.projectiles.splice(i, 1);
    }
  }

  function updateEffects(dt) {
    for (let i = state.tracers.length - 1; i >= 0; i--) { state.tracers[i].t -= dt; if (state.tracers[i].t <= 0) state.tracers.splice(i, 1); }
    for (let i = state.impacts.length - 1; i >= 0; i--) {
      const im = state.impacts[i]; im.t -= dt;
      if (im.t <= 0) state.impacts.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) { state.popups[i].t -= dt; if (state.popups[i].t <= 0) state.popups.splice(i, 1); }
    for (let i = state.casings.length - 1; i >= 0; i--) {
      const c = state.casings[i]; c.t -= dt;
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 1.9 * dt; c.rot += c.vr * dt;
      if (c.t <= 0) state.casings.splice(i, 1);
    }
  }

  function updateBots(dt) {
    const p = state.player, map = state.map;
    const eyeP = [p.pos.x, p.pos.y + p.eye - 0.1, p.pos.z];
    for (const b of state.bots) {
      if (!b.alive) { b.deadT += dt; continue; }
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      const dx = p.pos.x - b.x, dz = p.pos.z - b.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      b.yaw = Math.atan2(dx, dz);

      const eyeB = [b.x, 1.55, b.z];
      const dirB = [eyeP[0] - eyeB[0], eyeP[1] - eyeB[1], eyeP[2] - eyeB[2]];
      const dl = Math.hypot(dirB[0], dirB[1], dirB[2]) || 1;
      dirB[0] /= dl; dirB[1] /= dl; dirB[2] /= dl;
      const tWall = rayWorld(map, eyeB, dirB, dl);
      const los = tWall >= dl - 0.45 && dist < 27;
      let tx = b.x, tz = b.z;

      if (los && state.phase === 'fight' && !state.over) {
        b.react = Math.max(0, b.react - dt);
        const want = 7 + (b.id % 3) * 2.4;
        const k2 = dist > want ? 1 : (dist < want - 3 ? -0.8 : 0);
        const nx = dx / dist, nz = dz / dist;
        tx = b.x + nx * k2 * 2.2 + (-nz) * b.strafe * 2.0;
        tz = b.z + nz * k2 * 2.2 + nx * b.strafe * 2.0;
        if (b.react <= 0) {
          b.fireCd -= dt;
          if (b.fireCd <= 0) {
            b.fireCd = rnd(0.5, 1.08);
            const muzzle = [b.x + nx * 0.62, 1.36, b.z + nz * 0.62];
            const toP = [p.pos.x, p.pos.y + p.eye + rnd(-0.25, 0.12), p.pos.z];
            const d2 = [toP[0] - muzzle[0], toP[1] - muzzle[1], toP[2] - muzzle[2]];
            const l2 = Math.hypot(d2[0], d2[1], d2[2]) || 1;
            d2[0] /= l2; d2[1] /= l2; d2[2] /= l2;
            const tw = rayWorld(map, muzzle, d2, l2);
            const end = [muzzle[0] + d2[0] * tw, muzzle[1] + d2[1] * tw, muzzle[2] + d2[2] * tw];
            state.tracers.push({ a: muzzle, b: end, t: 0.16, max: 0.16, enemy: true, seed: Math.random() * 100 });
            Sound.enemyShot(dist);
            const chance = clamp(0.60 - dist * 0.014, 0.2, 0.56);
            if (tw >= l2 - 0.4 && Math.random() < chance) hurtPlayer(rnd(6, 12));
          }
        }
      } else {
        b.wpT -= dt;
        if (!b.wp || b.wpT <= 0) {
          b.wpT = rnd(3.2, 6.5);
          const cand = map.spawns[Math.floor(Math.random() * map.spawns.length)];
          b.wp = { x: cand.x + rnd(-2, 2), z: cand.z + rnd(-2, 2) };
          if (!validSpot(map, b.wp.x, b.wp.z, 0.5)) b.wp = { x: cand.x, z: cand.z };
        }
        tx = b.wp.x; tz = b.wp.z;
        if (Math.hypot(tx - b.x, tz - b.z) < 1.3) b.wpT = 0;
      }

      const mdx = tx - b.x, mdz = tz - b.z, ml = Math.hypot(mdx, mdz);
      if (ml > 0.35) {
        const sp = b.speed * (state.phase === 'fight' ? 1 : 0.45) * (los ? 0.85 : 1);
        b.x += (mdx / ml) * sp * dt; b.z += (mdz / ml) * sp * dt;
        resolveMove(map.boxes, b, 0.42);
      }
      b.x = clamp(b.x, -map.size + 1.5, map.size - 1.5);
      b.z = clamp(b.z, -map.size + 1.5, map.size - 1.5);

      b.stuckT += dt;
      if (b.stuckT > 1.2) {
        if (Math.hypot(b.x - b.lx, b.z - b.lz) < 0.25) { b.wpT = 0; b.strafe *= -1; }
        b.lx = b.x; b.lz = b.z; b.stuckT = 0;
      }
      if (Math.random() < dt * 0.3) b.strafe *= -1;
    }
  }

  function updateHudDom() {
    const p = state.player; if (!p) return;
    const online = state.mode === 'online';
    const acc = state.shots ? Math.round(state.hits / state.shots * 100) : 0;

    if (online) {
      $('#roundLabel').textContent = 'ЦЕЛЬ';
      $('#roundNum').textContent = state.target;
      $('#enemyLabel').textContent = 'В СЕТИ';
      const aliveN = Array.from(state.remotes.values()).filter(r => r.alive).length + (state.dead ? 0 : 1);
      $('#enemiesLeft').textContent = aliveN + '/' + (state.remotes.size + 1);
      $('#timerBox').textContent = fmtTime(state.onlineTime);
      $('#timerBox').classList.remove('low');
      $('#scoreStrip').textContent = 'УБИТО: ' + state.kills + ' · СМЕРТЕЙ: ' + state.deaths + ' · ТОЧНОСТЬ: ' + acc + '%';
    } else {
      $('#roundLabel').textContent = 'РАУНД';
      $('#roundNum').textContent = state.round;
      $('#enemyLabel').textContent = 'ВРАГИ';
      const total = state.bots.length, aliveN = state.bots.filter(b => b.alive).length;
      $('#enemiesLeft').textContent = aliveN + '/' + total;
      $('#timerBox').textContent = state.phase === 'inter' ? '00:0' + Math.max(0, Math.ceil(state.roundTime)) : fmtTime(state.roundTime);
      $('#timerBox').classList.toggle('low', state.phase === 'fight' && state.roundTime < 15);
      $('#scoreStrip').textContent = 'СЧЁТ ' + state.wins + ' : ' + state.losses + ' · ТОЧНОСТЬ: ' + acc + '%';
    }

    const hp = online && state.dead ? 0 : Math.ceil(p.hp);
    $('#hpNum').textContent = hp;
    $('#hpBar').style.width = clamp(hp, 0, 100) + '%';
    $('#hpBar').classList.toggle('low', hp < 40);
    const ammo = Math.max(0, p.ammo);
    $('#ammoNow').textContent = ammo;
    $('#ammoNow').classList.toggle('low', ammo <= 5);
    $('#ammoMax').textContent = p.reserve;
    const sk = SKINS[SAVE.equipped] || SKINS.ash;
    $('#weaponName').textContent = 'S3-ШТУРМ · ' + sk.name.toUpperCase();

    let hint = '';
    if (p.reload > 0) hint = 'ПЕРЕЗАРЯДКА…';
    else if (ammo === 0 && p.reserve > 0) hint = 'R — ПЕРЕЗАРЯДКА';
    else if (ammo === 0 && p.reserve <= 0) hint = 'ПАТРОНЫ ЗАКОНЧИЛИСЬ';
    else if (p.ads || state.adsTouch) hint = 'ПРИЦЕЛ';
    $('#reloadHint').textContent = hint;
    const rw = $('#reloadWrap');
    if (p.reload > 0) {
      rw.classList.remove('hidden');
      $('#reloadBar').style.width = clamp((1 - p.reload / p.reloadTotal) * 100, 0, 100) + '%';
    } else rw.classList.add('hidden');

    $('#damage').style.opacity = String(clamp(state.damageFlash * 0.88, 0, 1));
    const ch = $('#crosshair');
    ch.classList.toggle('hit', state.hitMarker > 0);
    ch.classList.toggle('kill', state.hitKill > 0);
    ch.classList.toggle('ads', state.adsT > 0.55);
    ch.style.setProperty('--gap', (6.5 + state.recoil * 9 + (Math.hypot(p.vx, p.vz) > 2 ? 2.5 : 0) + (p.onGround ? 0 : 5)) + 'px');

    const dOverlay = $('#deathOverlay');
    if (online && state.dead) {
      dOverlay.classList.remove('hidden');
      $('#deathBy').textContent = state.deathBy || 'Соперник';
      $('#respawnTimer').textContent = Math.max(0, (state.respawnAt - performance.now()) / 1000).toFixed(1);
    } else dOverlay.classList.add('hidden');
  }

  /* ---------- отрисовка мира ---------- */
  function drawWorld() {
    const p = state.player, map = state.map;
    if (!p || !map) return;
    renderer.resize();
    const shakeX = (Math.random() - 0.5) * state.shake * 0.035;
    const shakeY = (Math.random() - 0.5) * state.shake * 0.03;
    const moving = Math.min(1, Math.hypot(p.vx, p.vz) / 4.6);
    const bobY = Math.sin(state.bob * 2) * 0.028 * moving;
    const bobX = Math.cos(state.bob) * 0.022 * moving;
    const eye = [p.pos.x + bobX, p.pos.y + p.eye + bobY, p.pos.z];
    const a = aimAngles();
    const yaw = a.yaw + shakeX;
    const pitch = clamp(a.pitch + shakeY - state.kick * 0.008, -1.52, 1.52);
    const sprintFov = !state.isTouch && Math.hypot(p.vx, p.vz) > 5.6 && !p.ads ? 3.5 : 0;
    const fov = clamp(SAVE.settings.fov * (1 - 0.24 * state.adsT) + sprintFov, 45, 125);

    const info = renderer.begin(eye, yaw, pitch, fov);
    if (!info) return;
    drawFloor(renderer, map);
    for (const b of map.boxes) {
      renderer.box(b.x, b.h / 2, b.z, b.w, b.h, b.d, b.color, 0, b.color === COL.accent ? 0.22 : 0);
      if (b.h > 2.8 && b.kind !== 'container' && b.kind !== 'wall') {
        renderer.box(b.x, b.h + 0.07, b.z, b.w + 0.08, 0.12, b.d + 0.08, COL.accent, 0, 0.55);
      }
    }
    drawDecor(renderer, map);

    if (state.mode === 'solo') {
      for (const b of state.bots) {
        if (b.alive) drawCharacter(renderer, b, b.skin, b.hitFlash > 0, false);
        else if (b.deadT < 7) drawDeadCharacter(renderer, b, b.skin);
      }
    } else {
      for (const rp of state.remotes.values()) {
        if (rp.alive) drawCharacter(renderer, rp, rp.skin, rp.hitFlash > 0, true);
        else if (rp.deadT < 7) drawDeadCharacter(renderer, rp, rp.skin);
      }
    }

    state.vpCache = renderer.VP;
    state.eyeCache = eye;
    state.W = info.W; state.H = info.H;
  }

  function drawCharacter(r, c, skinId, flash, isRemote) {
    const skin = SKINS[skinId] || SKINS.ash;
    const [ar, ag, ab] = hexToRgb(skin.c2).map(v => v / 255);
    const x = c.x, y = c.y || 0, z = c.z, yaw = c.yaw || 0, cr = c.crouch ? 0.72 : 1;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const body = flash ? [1, 0.72, 0.5] : [0.21, 0.25, 0.33];
    const dark = flash ? [0.82, 0.48, 0.3] : [0.13, 0.16, 0.21];
    const vest = flash ? [1, 0.8, 0.62] : [0.3, 0.35, 0.44];
    const accent = flash ? [1, 0.92, 0.75] : [ar, ag, ab];
    const skinCol = flash ? [1, 0.88, 0.76] : [0.62, 0.48, 0.38];
    const s = 1;
    /* ноги */
    r.box(x + cy * 0.17, 0.42 * cr, z - sy * 0.17, 0.23, 0.84 * cr, 0.26, dark, yaw, 0);
    r.box(x - cy * 0.17, 0.42 * cr, z + sy * 0.17, 0.23, 0.84 * cr, 0.26, dark, yaw, 0);
    /* корпус и бронежилет */
    r.box(x, (0.84 + 0.3) * cr, z, 0.66, 0.64 * cr, 0.4, body, yaw, 0);
    r.box(x, (0.98 + 0.24) * cr, z, 0.7, 0.4 * cr, 0.46, vest, yaw, 0);
    /* акцентная полоса */
    r.box(x, (1.04 + 0.2) * cr, z, 0.72, 0.08, 0.48, accent, yaw, 0.35);
    /* голова, шлем */
    const headY = 1.63 * cr;
    r.box(x, headY, z, 0.3, 0.28, 0.3, skinCol, yaw, 0);
    r.box(x, headY + 0.13 * cr, z, 0.36, 0.15, 0.36, dark, yaw, 0);
    r.box(x + sy * 0.17, headY + 0.04 * cr, z + cy * 0.17, 0.24, 0.1, 0.1, accent, yaw, 0.3);
    /* руки и оружие */
    r.box(x + sy * 0.48, 1.12 * cr, z + cy * 0.48, 0.15, 0.15, 0.82, [0.1, 0.12, 0.16], yaw, 0);
    r.box(x + cy * 0.38 + sy * 0.22, 1.1 * cr, z - sy * 0.38 + cy * 0.22, 0.15, 0.48, 0.18, body, yaw, 0);
    r.box(x - cy * 0.38 + sy * 0.3, 1.16 * cr, z + sy * 0.38 + cy * 0.3, 0.15, 0.44, 0.18, body, yaw, 0);
    /* тень-подставка */
    r.box(x, 0.015, z, 1.0, 0.03, 1.0, [0.05, 0.065, 0.09], yaw, 0);
    if (isRemote && c.crouch) r.box(x, 0.05, z, 0.9, 0.04, 0.9, [0.05, 0.065, 0.09], yaw, 0);
  }

  function drawDeadCharacter(r, c, skinId) {
    const skin = SKINS[skinId] || SKINS.ash;
    const [ar, ag, ab] = hexToRgb(skin.c2).map(v => v / 255);
    const t = Math.min(1, (c.deadT || 0) / 0.45);
    r.box(c.x, 0.22 * (1 - t) + 0.03, c.z, 0.8, 0.34, 1.75, [0.17, 0.2, 0.26], c.yaw || 0, 0);
    if (c.deadT < 2.8) {
      r.box(c.x, 0.41, c.z, 0.84, 0.06, 1.1, [ar * 0.85, ag * 0.85, ab * 0.85], c.yaw || 0, 0.2);
      r.box(c.x, 0.2, c.z - 0.2, 1.15, 0.04, 1.15, [0.18, 0.03, 0.05], 0, 0);
    }
  }

  /* ---------- HUD-канвас ---------- */
  function drawHud() {
    const W = hudCv.clientWidth, H = hudCv.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (hudCv.width !== Math.floor(W * dpr) || hudCv.height !== Math.floor(H * dpr)) {
      hudCv.width = Math.floor(W * dpr); hudCv.height = Math.floor(H * dpr);
    }
    const ctx = hctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const p = state.player, vp = state.vpCache;
    if (!p || !vp) return;

    /* подписи и здоровье целей */
    const targets = state.mode === 'solo' ? state.bots : Array.from(state.remotes.values());
    for (const t of targets) {
      if (!t.alive) continue;
      const tp = [t.x, (t.crouch ? 1.78 : 2.12), t.z];
      const hp = M4.project(vp, tp, W, H);
      if (!hp || hp[2] > 75 || hp[0] < -80 || hp[0] > W + 80 || hp[1] < -40 || hp[1] > H + 40) continue;
      const w = clamp(280 / hp[2], 28, 78);
      const alpha = clamp(1.75 - hp[2] / 52, 0.32, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(5,9,14,.72)';
      ctx.fillRect(hp[0] - w / 2 - 1, hp[1] - 1, w + 2, 6);
      ctx.fillStyle = t.hp > 50 ? '#ff5b67' : '#ffb14d';
      ctx.fillRect(hp[0] - w / 2, hp[1], w * clamp(t.hp / 100, 0, 1), 4);
      ctx.fillStyle = 'rgba(232,240,250,.95)';
      ctx.font = '700 10px Bahnschrift, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 4;
      const label = (t.clan ? '[' + t.clan + '] ' : '') + (t.name || 'Игрок');
      ctx.fillText(label.slice(0, 24), hp[0], hp[1] - 6);
      ctx.restore();
    }

    /* трассеры чужих выстрелов */
    for (const tr of state.tracers) {
      const a = M4.project(vp, tr.a, W, H), b = M4.project(vp, tr.b, W, H);
      if (!a || !b) continue;
      const al = clamp(tr.t / (tr.max || 0.16), 0, 1);
      ctx.save();
      ctx.globalAlpha = al * 0.9;
      ctx.strokeStyle = tr.enemy ? '#ff9a62' : '#ffe2a6';
      ctx.lineWidth = tr.enemy ? 2 : 1.4;
      ctx.shadowColor = tr.enemy ? 'rgba(255,110,50,.9)' : 'rgba(255,210,130,.9)';
      ctx.shadowBlur = 7;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.restore();
    }

    /* пули игрока (реальные снаряды) */
    for (const b of state.projectiles) {
      const len = Math.min(b.traveled + 0.3, 2.4);
      const head = M4.project(vp, [b.x, b.y, b.z], W, H);
      const tail = M4.project(vp, [b.x - b.dx * len, b.y - b.dy * len, b.z - b.dz * len], W, H);
      if (!head) continue;
      ctx.save();
      ctx.lineCap = 'round';
      if (tail) {
        const grad = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1]);
        grad.addColorStop(0, 'rgba(255,170,60,0)');
        grad.addColorStop(0.55, 'rgba(255,214,130,.75)');
        grad.addColorStop(1, 'rgba(255,252,235,1)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = clamp(5 / Math.sqrt(head[2]), 1.2, 3.2);
        ctx.shadowColor = 'rgba(255,170,70,.9)'; ctx.shadowBlur = 9;
        ctx.beginPath(); ctx.moveTo(tail[0], tail[1]); ctx.lineTo(head[0], head[1]); ctx.stroke();
      }
      ctx.fillStyle = '#fff7dc';
      ctx.beginPath(); ctx.arc(head[0], head[1], clamp(3.2 / Math.sqrt(head[2]), 1.1, 3), 0, TAU); ctx.fill();
      ctx.restore();
    }

    /* попадания, искры, пулевые отверстия */
    for (const im of state.impacts) {
      const q = M4.project(vp, im.p, W, H);
      if (!q) continue;
      const ratio = clamp(im.t / (im.max || 1), 0, 1);
      if (im.type === 'blood') {
        const al = clamp(ratio * 1.6, 0, 1);
        ctx.fillStyle = 'rgba(190,30,38,' + al + ')';
        ctx.beginPath(); ctx.arc(q[0], q[1], (3.2 + (1 - ratio) * 3.5) * im.size, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,90,80,' + al * 0.55 + ')';
        ctx.beginPath(); ctx.arc(q[0] - 1.5, q[1] - 1.5, 1.5 * im.size, 0, TAU); ctx.fill();
      } else if (im.type === 'spark') {
        const al = clamp(ratio * 1.8, 0, 1);
        ctx.save();
        ctx.globalAlpha = al;
        ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 1.6; ctx.shadowColor = '#ff9a3c'; ctx.shadowBlur = 6;
        for (let k = 0; k < 4; k++) {
          const ang = im.seed + k * 1.57 + 0.4;
          const len = (6 + ((im.seed * 3 + k * 5) % 7)) * (0.5 + ratio * 0.7);
          ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + Math.cos(ang) * len, q[1] + Math.sin(ang) * len); ctx.stroke();
        }
        ctx.restore();
        if (im.t > 0.2) {
          ctx.fillStyle = 'rgba(255,235,190,' + al + ')';
          ctx.beginPath(); ctx.arc(q[0], q[1], 2.2, 0, TAU); ctx.fill();
        }
      } else if (im.type === 'hole') {
        const al = clamp(im.t / 3, 0, 1);
        ctx.save();
        ctx.globalAlpha = al;
        ctx.fillStyle = 'rgba(4,6,10,.85)';
        ctx.beginPath(); ctx.arc(q[0], q[1], 2.6, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(q[0], q[1], 3.6, 0, TAU); ctx.stroke();
        ctx.restore();
      }
    }

    /* всплывающие числа урона */
    for (const pp of state.popups) {
      const q = M4.project(vp, [pp.p[0], pp.p[1] + (1 - pp.t / pp.max) * 0.5, pp.p[2]], W, H);
      if (!q) continue;
      const al = clamp(pp.t / pp.max * 1.5, 0, 1);
      ctx.save();
      ctx.globalAlpha = al;
      ctx.font = '800 ' + (pp.kind === 'head' ? 15 : 13) + 'px Bahnschrift, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)';
      ctx.fillStyle = pp.kind === 'head' ? '#ffd15a' : '#ffffff';
      ctx.strokeText(pp.text, q[0], q[1]); ctx.fillText(pp.text, q[0], q[1]);
      ctx.restore();
    }

    /* хитмаркер */
    if (state.hitMarker > 0 || state.hitKill > 0) {
      const kill = state.hitKill > 0;
      const al = kill ? clamp(state.hitKill / 0.5, 0, 1) : clamp(state.hitMarker / 0.18, 0, 1);
      const cx = W / 2, cy = H / 2, s = 7 + (1 - al) * 5;
      ctx.save();
      ctx.strokeStyle = kill ? 'rgba(90,240,154,' + al + ')' : 'rgba(255,255,255,' + al + ')';
      ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.shadowColor = kill ? 'rgba(60,230,130,.8)' : 'rgba(255,220,150,.7)'; ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(cx - s - 5, cy - s - 5); ctx.lineTo(cx - s, cy - s);
      ctx.moveTo(cx + s + 5, cy - s - 5); ctx.lineTo(cx + s, cy - s);
      ctx.moveTo(cx - s - 5, cy + s + 5); ctx.lineTo(cx - s, cy + s);
      ctx.moveTo(cx + s + 5, cy + s + 5); ctx.lineTo(cx + s, cy + s);
      ctx.stroke();
      ctx.restore();
    }

    /* оружие от первого лица */
    drawWeapon(ctx, W, H);

    /* гильзы */
    for (const c of state.casings) {
      ctx.save();
      ctx.globalAlpha = clamp(c.t / c.max * 2, 0, 1);
      ctx.translate(c.x * W, c.y * H);
      ctx.rotate(c.rot);
      ctx.fillStyle = '#e6b24a';
      ctx.fillRect(-4, -1.6, 8, 3.2);
      ctx.fillStyle = '#fff0b0';
      ctx.fillRect(-4, -1.6, 8, 1);
      ctx.restore();
    }
  }

  /* ---------- оружие от первого лица ---------- */
  function rr(ctx, x, y, w, h, r, fill) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
  }
  function poly(ctx, pts, fill) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) { if (i === 0) ctx.moveTo(pts[i], pts[i + 1]); else ctx.lineTo(pts[i], pts[i + 1]); }
    ctx.closePath();
    if (fill) ctx.fill();
  }

  function drawWeapon(ctx, W, H) {
    const p = state.player; if (!p) return;
    const skin = SKINS[SAVE.equipped] || SKINS.ash;
    const ads = state.adsT;
    const scale = clamp(Math.min(W / 1450, H / 760), 0.5, 1.16) * (1 - 0.05 * ads);
    const move = Math.min(1, Math.hypot(p.vx, p.vz) / 5);
    const breathe = Math.sin(performance.now() * 0.0017) * 2.2;
    const swayX = Math.sin(state.bob) * 10 * scale * move;
    const swayY = Math.abs(Math.cos(state.bob)) * 7 * scale * move + breathe * scale * (1 - ads * 0.6);
    const reloadK = p.reload > 0 ? 1 - p.reload / p.reloadTotal : 0;
    const dip = p.reload > 0 ? Math.sin(clamp(reloadK, 0, 1) * Math.PI) * 150 * scale : 0;
    const kick = state.kick;
    const hipX = W * 0.565, hipY = H - 198 * scale + 22 * scale;
    const adsX = W / 2 - 252 * scale, adsY = H / 2 - 46 * scale;
    const baseX = lerp(hipX, adsX, ads) + swayX - kick * 12 * scale;
    const baseY = lerp(hipY, adsY, ads) + swayY + dip + kick * 14 * scale + (p.onGround ? 0 : 6 * scale);

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.scale(scale, scale);
    if (reloadK > 0) {
      const k = Math.sin(clamp(reloadK, 0, 1) * Math.PI);
      ctx.translate(320, 120); ctx.rotate(k * 0.3); ctx.translate(-320, -120 + k * 20);
    } else {
      ctx.translate(320, 120); ctx.rotate(lerp(-0.018, 0, ads) - kick * 0.012); ctx.translate(-320, -120);
    }

    const gBody = ctx.createLinearGradient(40, 70, 360, 235);
    gBody.addColorStop(0, skin.hi); gBody.addColorStop(0.36, skin.c2); gBody.addColorStop(1, skin.c1);
    const gDark = ctx.createLinearGradient(0, 30, 0, 230);
    gDark.addColorStop(0, '#4b5667'); gDark.addColorStop(0.45, '#262e3a'); gDark.addColorStop(1, '#0e1218');
    const gLens = ctx.createLinearGradient(278, 36, 300, 62);
    gLens.addColorStop(0, '#e5fdff'); gLens.addColorStop(0.5, '#38d0ff'); gLens.addColorStop(1, '#0e4763');

    /* приклад */
    poly(ctx, [14, 119, 25, 112, 47, 180, 32, 185], '#0d1117');
    poly(ctx, [20, 116, 98, 94, 112, 150, 42, 178], gBody);
    poly(ctx, [30, 121, 92, 104, 96, 116, 34, 134], 'rgba(255,255,255,.22)');
    poly(ctx, [46, 156, 104, 136, 107, 146, 50, 167], skin.hi); ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
    /* ствольная коробка */
    poly(ctx, [92, 91, 289, 77, 309, 132, 113, 148], gBody);
    poly(ctx, [100, 96, 280, 84, 282, 92, 104, 106], 'rgba(255,255,255,.2)');
    /* цевьё */
    poly(ctx, [262, 88, 488, 76, 502, 114, 296, 130], gBody);
    poly(ctx, [294, 116, 486, 104, 489, 113, 298, 126], 'rgba(255,255,255,.3)');
    ctx.fillStyle = 'rgba(6,10,15,.85)';
    for (let i = 0; i < 4; i++) {
      const x = 324 + i * 26;
      poly(ctx, [x, 95 - i * 1.5, x + 5, 94.6 - i * 1.5, x + 11, 110 - i * 1.5, x + 6, 110.5 - i * 1.5], 'rgba(6,10,15,.85)');
    }
    /* газовая трубка, ствол, дульный тормоз */
    poly(ctx, [294, 68, 486, 57, 490, 67, 298, 78], gDark);
    rr(ctx, 479, 89, 122, 14, 2, gDark);
    rr(ctx, 500, 92, 84, 3, 1, 'rgba(160,175,195,.5)');
    poly(ctx, [554, 73, 568, 72, 570, 88, 552, 89], '#1a2029');
    poly(ctx, [598, 83, 632, 81, 639, 94, 632, 113, 598, 108], gDark);
    rr(ctx, 606, 88, 26, 2, 1, 'rgba(170,185,205,.55)');
    /* планка и оптика */
    rr(ctx, 118, 75, 164, 10, 2, gDark);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    for (let i = 0; i < 7; i++) ctx.fillRect(130 + i * 22, 71, 8, 5);
    rr(ctx, 210, 55, 92, 11, 2, gDark);
    poly(ctx, [216, 36, 294, 31, 302, 61, 223, 66], gDark);
    poly(ctx, [280, 39, 292, 38, 297, 58, 286, 59], gLens);
    poly(ctx, [222, 39, 275, 36, 277, 42, 224, 45], 'rgba(160,178,200,.35)');
    poly(ctx, [232, 66, 284, 63, 286, 69, 234, 72], '#1a222d');
    ctx.fillStyle = '#ff5d68'; ctx.beginPath(); ctx.arc(322 + 12, 66, 2.4, 0, TAU); ctx.fill();
    /* окно выброса гильз, гравировка */
    rr(ctx, 190, 96, 54, 14, 2, '#080c11');
    rr(ctx, 195, 99, 42, 3, 1, 'rgba(110,130,155,.55)');
    ctx.save();
    ctx.font = '800 18px Bahnschrift, Segoe UI, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.32)';
    ctx.fillText('S3', 130, 127);
    ctx.restore();
    /* магазин */
    ctx.beginPath();
    ctx.moveTo(168, 147); ctx.lineTo(248, 138);
    ctx.quadraticCurveTo(268, 178, 240, 224);
    ctx.lineTo(172, 229);
    ctx.quadraticCurveTo(198, 182, 168, 147);
    ctx.closePath(); ctx.fillStyle = gBody; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(244, 143); ctx.quadraticCurveTo(262, 181, 237, 221); ctx.lineTo(225, 222);
    ctx.quadraticCurveTo(248, 181, 231, 141); ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
    ctx.strokeStyle = 'rgba(8,12,18,.45)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(194, 184); ctx.lineTo(228, 180); ctx.moveTo(190, 202); ctx.lineTo(234, 197); ctx.stroke();
    /* рукоять и спуск */
    poly(ctx, [116, 146, 160, 142, 143, 210, 99, 218], gDark);
    poly(ctx, [123, 152, 140, 150, 127, 203, 111, 207], 'rgba(255,255,255,.14)');
    ctx.strokeStyle = '#131920'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(156, 148); ctx.quadraticCurveTo(180, 170, 207, 146); ctx.stroke();
    ctx.fillStyle = '#1a2029'; ctx.beginPath(); ctx.arc(182, 157, 4, 0, TAU); ctx.fill();

    /* дульная вспышка */
    if (state.muzzleFlash > 0) {
      const a = clamp(state.muzzleFlash / 0.06, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      ctx.translate(634, 96);
      const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, 78);
      gr.addColorStop(0, 'rgba(255,248,214,.98)');
      gr.addColorStop(0.28, 'rgba(255,188,86,.82)');
      gr.addColorStop(1, 'rgba(255,110,20,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(0, 0, 78, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,244,205,.95)';
      poly(ctx, [-6, 0, 56, -22, 26, -3, 74, 2, 28, 7, 52, 24], 'rgba(255,246,214,.92)');
      poly(ctx, [-4, 0, -24, -34, 8, -8, 22, -46, 14, 0, 24, 42, 6, 9, -22, 32], 'rgba(255,206,110,.8)');
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- цикл ---------- */
  function loop(now) {
    if (!state.active) { loopRunning = false; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - state.lastT) / 1000 || 0.016));
    state.lastT = now;
    if (!state.paused && !state.over) update(dt);
    drawWorld();
    drawHud();
    requestAnimationFrame(loop);
  }

  /* ---------- ввод ---------- */
  function bindInput() {
    window.addEventListener('keydown', e => {
      const modalOpen = !$('#modal').classList.contains('hidden');
      const hubOpen = !$('#hub').classList.contains('hidden');
      if (e.code === 'Escape') {
        if (modalOpen) { if (typeof closeModal === 'function') closeModal(); return; }
        if (hubOpen) { if (typeof closeHub === 'function') closeHub(); return; }
        if (state.active && !state.over) {
          if (state.paused) setPaused(false); else setPaused(true);
          e.preventDefault();
        }
        return;
      }
      if (!state.active || state.over) return;
      if (state.paused) return;
      state.keys[e.code] = true;
      if (e.code === 'KeyR' && !e.repeat) reload();
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) jump(); }
      if (e.code === 'Tab') e.preventDefault();
    });
    window.addEventListener('keyup', e => { state.keys[e.code] = false; });
    window.addEventListener('blur', () => { state.keys = {}; state.mouseDown = false; state.ads = false; });

    worldCv.addEventListener('mousedown', e => {
      if (!state.active || state.over || state.paused || state.isTouch) return;
      if (document.pointerLockElement !== worldCv) { lock(); return; }
      if (e.button === 0) { state.mouseDown = true; fire(); }
      else if (e.button === 2) { state.ads = true; }
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) state.mouseDown = false;
      else if (e.button === 2) state.ads = false;
    });
    window.addEventListener('mousemove', e => {
      if (!state.active || state.paused || state.over || state.isTouch) return;
      if (document.pointerLockElement !== worldCv) return;
      const p = state.player; if (!p || (state.mode === 'online' && state.dead)) return;
      const sens = SAVE.settings.sens * 0.0022 * (state.adsT > 0.5 ? 0.68 : 1);
      p.yaw += (e.movementX || 0) * sens;
      p.pitch -= (e.movementY || 0) * sens * (SAVE.settings.invert ? -1 : 1);
      p.pitch = clamp(p.pitch, -1.48, 1.48);
    });
    $('#game').addEventListener('contextmenu', e => e.preventDefault());
    $('#lockHint').addEventListener('click', () => { Sound.resume(); lock(); });
    $('#btnResume').addEventListener('click', () => setPaused(false));
    $('#btnQuit').addEventListener('click', quit);
    $('#btnAgain').addEventListener('click', () => {
      if (state.launching) return;
      $('#results').classList.add('hidden');
      play('solo', state.mapId);
    });
    $('#btnToLobby').addEventListener('click', quit);
    bindTouch();
    window.addEventListener('touchstart', () => {
      if (state.active && !state.isTouch) {
        state.isTouch = true;
        try { if (document.pointerLockElement === worldCv) document.exitPointerLock(); } catch (e) {}
        updateLockUi();
      }
    }, { passive: true });
  }

  function bindTouch() {
    const joy = $('#joyZone'), knob = $('#joyKnob'), look = $('#touchLook');
    function updateJoy(e) {
      const r = joy.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const maxR = r.width * 0.31;
      let dx = (e.clientX - cx) / maxR, dy = (e.clientY - cy) / maxR;
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      state.touchMove.x = dx; state.touchMove.y = -dy;
      knob.style.transform = 'translate(' + (dx * maxR).toFixed(1) + 'px,' + (dy * maxR).toFixed(1) + 'px)';
    }
    function resetJoy() {
      joyPointer = null; state.touchMove.x = 0; state.touchMove.y = 0;
      knob.style.transform = 'translate(0px,0px)';
    }
    joy.addEventListener('pointerdown', e => {
      if (!state.active || state.paused) return;
      e.preventDefault(); joyPointer = e.pointerId;
      try { joy.setPointerCapture(e.pointerId); } catch (err) {}
      updateJoy(e);
    });
    joy.addEventListener('pointermove', e => { if (e.pointerId === joyPointer) { e.preventDefault(); updateJoy(e); } });
    const endJoy = e => { if (e.pointerId === joyPointer) resetJoy(); };
    joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);

    look.addEventListener('pointerdown', e => {
      if (!state.active || state.paused || state.over) return;
      if (lookPointer !== null) return;
      lookPointer = e.pointerId; lookLastX = e.clientX; lookLastY = e.clientY;
      try { look.setPointerCapture(e.pointerId); } catch (err) {}
    });
    look.addEventListener('pointermove', e => {
      if (e.pointerId !== lookPointer) return;
      const p = state.player; if (!p) return;
      const dx = e.clientX - lookLastX, dy = e.clientY - lookLastY;
      lookLastX = e.clientX; lookLastY = e.clientY;
      const sens = 0.0052 * SAVE.settings.sens * (state.adsT > 0.5 ? 0.68 : 1);
      p.yaw += dx * sens;
      p.pitch -= dy * sens * (SAVE.settings.invert ? -1 : 1);
      p.pitch = clamp(p.pitch, -1.48, 1.48);
    });
    const endLook = e => { if (e.pointerId === lookPointer) lookPointer = null; };
    look.addEventListener('pointerup', endLook); look.addEventListener('pointercancel', endLook);

    const fireBtn = $('#tFire');
    fireBtn.addEventListener('pointerdown', e => {
      if (!state.active || state.paused) return;
      e.preventDefault(); fireBtn.classList.add('down');
      state.mouseDown = true; fire();
      try { fireBtn.setPointerCapture(e.pointerId); } catch (err) {}
    });
    const endFire = () => { fireBtn.classList.remove('down'); state.mouseDown = false; };
    fireBtn.addEventListener('pointerup', endFire); fireBtn.addEventListener('pointercancel', endFire);
    $('#tAds').addEventListener('pointerdown', e => {
      e.preventDefault();
      state.adsTouch = !state.adsTouch;
      $('#tAds').classList.toggle('ads-on', state.adsTouch);
    });
    $('#tJump').addEventListener('pointerdown', e => { e.preventDefault(); jump(); });
    $('#tReload').addEventListener('pointerdown', e => { e.preventDefault(); reload(); });
    $('#tCrouch').addEventListener('pointerdown', e => {
      e.preventDefault();
      state.touchCrouch = !state.touchCrouch;
      $('#tCrouch').classList.toggle('down', state.touchCrouch);
    });
  }

  function bindUI() {
    bindInput();
    window.addEventListener('resize', () => { renderer.resize(); if (typeof LobbyScene !== 'undefined') LobbyScene.renderer.resize(); });
    Net.onMessage(onNet);
  }

  return {
    play, quit, bindUI, state, renderer,
    lock, setPaused, fire, reload,
    get player() { return state.player; }
  };
})();

/* публичный отладочный интерфейс (используется автотестами) */
window.SS3 = {
  Game, Net, LobbyScene,
  get SAVE() { return SAVE; },
  SKINS, MAPS
};
