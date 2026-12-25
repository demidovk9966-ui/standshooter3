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

/* ---------- 3D-герой (используется в лобби и в бою) ---------- */
function drawHero3D(r, x, y, z, yaw, opts) {
  opts = opts || {};
  const skin = SKINS[opts.skin] || SKINS.ash;
  let ar, ag, ab;
  if (opts.team === 'ct') { ar = 0.20; ag = 0.78; ab = 0.98; }
  else if (opts.team === 't') { ar = 0.98; ag = 0.32; ab = 0.16; }
  else { const c = hexToRgb(skin.c2).map(v => v / 255); ar = c[0]; ag = c[1]; ab = c[2]; }
  const flash = !!opts.flash;
  const cr = opts.crouch ? 0.72 : 1;
  const sc = opts.scale || 1;
  const body = flash ? [1, 0.72, 0.5] : [0.19, 0.24, 0.33];
  const dark = flash ? [0.82, 0.48, 0.3] : [0.10, 0.13, 0.19];
  const vest = flash ? [1, 0.8, 0.62] : [0.27, 0.33, 0.43];
  const accent = flash ? [1, 0.92, 0.75] : [ar, ag, ab];
  const skinCol = flash ? [1, 0.88, 0.76] : [0.66, 0.50, 0.40];
  const glove = flash ? [1, 0.85, 0.7] : [0.08, 0.10, 0.13];
  const scarf = opts.winter ? [0.78, 0.16, 0.18] : [0.32, 0.16, 0.10];
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const bob = opts.anim ? Math.sin(opts.anim) * 0.015 : 0;
  const S = (v) => v * sc;
  const P = (lx, ly, lz) => [x + (cy * lx + sy * lz) * sc, y + ly * sc, z + (-sy * lx + cy * lz) * sc];

  // Ноги: бедро, голень, ботинок
  const stride = opts.walk ? Math.sin(opts.walk) * 0.12 : 0;
  for (const side of [-1, 1]) {
    const fx = side * 0.17, off = side * stride;
    let p = P(fx, 0.79 * cr, off);
    r.boxRot(p[0], p[1], p[2], S(0.23), S(0.43 * cr), S(0.25), [0.15, 0.19, 0.27], 0, yaw, 0, 0);
    p = P(fx, 0.39 * cr, off * 0.4);
    r.boxRot(p[0], p[1], p[2], S(0.21), S(0.42 * cr), S(0.23), dark, 0, yaw, 0, 0);
    p = P(fx, 0.09 * cr, off * 0.3 + 0.08);
    r.boxRot(p[0], p[1], p[2], S(0.26), S(0.18), S(0.38), [0.06, 0.075, 0.10], 0, yaw, 0, 0);
  }
  // Таз, корпус, разгрузка, ремень
  let p = P(0, 0.92 * cr + bob, 0);
  r.boxRot(p[0], p[1], p[2], S(0.56), S(0.20), S(0.33), dark, 0, yaw, 0, 0);
  p = P(0, 1.20 * cr + bob, 0);
  r.boxRot(p[0], p[1], p[2], S(0.64), S(0.56 * cr), S(0.37), body, 0, yaw, 0, 0);
  p = P(0, 1.26 * cr + bob, 0.015);
  r.boxRot(p[0], p[1], p[2], S(0.69), S(0.40 * cr), S(0.43), vest, 0, yaw, 0, 0);
  p = P(0, 1.10 * cr + bob, 0.015);
  r.boxRot(p[0], p[1], p[2], S(0.70), S(0.075), S(0.44), accent, 0, yaw, 0, 0.25);
  // Покет-подсумки
  for (const bx of [-0.22, 0.0, 0.22]) {
    p = P(bx, 1.30 * cr + bob, 0.23);
    r.boxRot(p[0], p[1], p[2], S(0.16), S(0.15 * cr), S(0.06), [0.14, 0.17, 0.23], 0, yaw, 0, 0);
  }
  // Шея и голова
  p = P(0, 1.54 * cr + bob, 0);
  r.boxRot(p[0], p[1], p[2], S(0.18), S(0.12), S(0.18), skinCol, 0, yaw, 0, 0);
  p = P(0, 1.69 * cr + bob, 0);
  r.boxRot(p[0], p[1], p[2], S(0.28), S(0.27), S(0.28), skinCol, 0, yaw, 0, 0);
  // Зимняя шапка/шлем и визор
  p = P(0, 1.81 * cr + bob, 0);
  r.boxRot(p[0], p[1], p[2], S(0.34), S(0.16), S(0.34), opts.winter ? [0.16, 0.20, 0.28] : dark, 0, yaw, 0, 0);
  if (opts.winter) {
    p = P(0, 1.90 * cr + bob, 0);
    r.boxRot(p[0], p[1], p[2], S(0.13), S(0.10), S(0.13), [0.86, 0.9, 0.96], 0, yaw, 0, 0.15);
  }
  p = P(0, 1.69 * cr + bob, 0.145);
  r.boxRot(p[0], p[1], p[2], S(0.25), S(0.095), S(0.05), [0.08, 0.13, 0.19], 0, yaw, 0, 0.25);
  // Шарф (зимний)
  p = P(0, 1.48 * cr + bob, 0.04);
  r.boxRot(p[0], p[1], p[2], S(0.36), S(0.11), S(0.36), scarf, 0, yaw, 0, 0);
  p = P(0.19, 1.30 * cr + bob, 0.16);
  r.boxRot(p[0], p[1], p[2], S(0.11), S(0.34), S(0.09), scarf, 0.1, yaw, 0, 0);
  // Руки: плечо, предплечье, кисть
  const armSwing = opts.walk ? Math.sin(opts.walk) * 0.16 : 0;
  for (const side of [-1, 1]) {
    const ax = side * 0.42, sw = side * armSwing;
    p = P(ax, 1.37 * cr + bob, sw * 0.4);
    r.boxRot(p[0], p[1], p[2], S(0.19), S(0.34), S(0.21), body, sw * 0.5, yaw, side * 0.12, 0);
    p = P(ax + side * 0.03, 1.10 * cr + bob, sw * 0.8 + 0.12);
    r.boxRot(p[0], p[1], p[2], S(0.16), S(0.32), S(0.18), glove, sw * 0.8, yaw, side * 0.08, 0);
  }
  // Оружие в руках: винтовка/пистолет/нож
  const wid = opts.weapon || 'rifle';
  const wp = P(0.27, 1.15 * cr + bob, 0.34);
  if (wid === 'knife') {
    const k = KNIVES[opts.knife] || KNIVES.kitchen_steel;
    drawKnife3D(r, wp[0], wp[1], wp[2], yaw, k, 0, opts.anim || 0, 1);
  } else if (wid === 'pistol') {
    r.boxRot(wp[0], wp[1] + 0.06 * sc, wp[2] + 0.10 * sc, S(0.12), S(0.20), S(0.38), [0.12, 0.14, 0.18], 0, yaw, 0, 0);
    r.boxRot(wp[0], wp[1] - 0.06 * sc, wp[2] + 0.03 * sc, S(0.11), S(0.22), S(0.14), [0.22, 0.26, 0.32], 0, yaw, 0.25, 0);
  } else {
    r.boxRot(wp[0], wp[1], wp[2] + 0.18 * sc, S(0.13), S(0.20), S(0.95), [0.13, 0.16, 0.21], 0, yaw, 0, 0);
    r.boxRot(wp[0], wp[1] + 0.04 * sc, wp[2] + 0.62 * sc, S(0.055), S(0.075), S(0.54), [0.20, 0.24, 0.30], 0, yaw, 0, 0);
    r.boxRot(wp[0], wp[1] - 0.13 * sc, wp[2] + 0.12 * sc, S(0.10), S(0.28), S(0.18), [0.22, 0.26, 0.33], 0, yaw, 0.16, 0);
    r.boxRot(wp[0], wp[1] + 0.14 * sc, wp[2] + 0.30 * sc, S(0.075), S(0.075), S(0.30), [0.72, 0.32, 0.10], 0, yaw, 0, 0.15);
  }
  // Тень под ногами
  r.boxRot(x, 0.015 * sc, z, S(1.05), S(0.03), S(1.05), [0.06, 0.09, 0.13], 0, yaw, 0, 0);
}

/* ---------- 3D-нож: кухонный, бабочка, керамбит ---------- */
function drawKnife3D(r, x, y, z, yaw, knife, swing, spin, scale) {
  const k = knife || KNIVES.kitchen_steel;
  const s = scale || 1;
  const c1 = hexToRgb(k.c1).map(v => v / 255);
  const c2 = hexToRgb(k.c2).map(v => v / 255);
  const grip = hexToRgb(k.grip).map(v => v / 255);
  const steel = [0.72, 0.79, 0.88];
  const edge = [0.92, 0.96, 1.0];
  const sw = swing || 0;
  if (k.type === 'butterfly') {
    // Нож-бабочка: две рукояти и клинок вращаются вокруг кисти (анимация «вертушки»).
    const a = spin * 2.7;
    const p = [x, y, z];
    r.boxRot(p[0], p[1], p[2], 0.055 * s, 0.36 * s, 0.075 * s, grip, 0, yaw, a, 0);
    r.boxRot(p[0] + 0.06 * s * Math.cos(a), p[1] + 0.24 * s * Math.sin(a), p[2], 0.045 * s, 0.30 * s, 0.065 * s, c1, 0, yaw, a + 0.18, 0.12);
    r.boxRot(p[0] - 0.045 * s * Math.sin(a), p[1] + 0.34 * s * Math.cos(a), p[2] - 0.03 * s, 0.07 * s, 0.34 * s, 0.045 * s, c2, 0, yaw, a + 0.12, 0.35);
    r.boxRot(p[0] - 0.045 * s * Math.sin(a), p[1] + 0.38 * s * Math.cos(a), p[2] - 0.03 * s, 0.025 * s, 0.29 * s, 0.035 * s, edge, 0, yaw, a + 0.12, 0.5);
  } else if (k.type === 'karambit') {
    r.boxRot(x, y - 0.02 * s, z, 0.07 * s, 0.28 * s, 0.085 * s, grip, 0.15 + sw * 0.9, yaw, 0.25, 0);
    r.boxRot(x, y - 0.20 * s, z + 0.05 * s, 0.11 * s, 0.045 * s, 0.10 * s, c1, 0, yaw, 0.25, 0.1);
    r.boxRot(x - 0.02 * s, y + 0.17 * s, z + 0.01 * s, 0.075 * s, 0.27 * s, 0.065 * s, c2, 0.55 + sw, yaw, 0.38, 0.35);
    r.boxRot(x - 0.05 * s, y + 0.30 * s, z - 0.04 * s, 0.07 * s, 0.20 * s, 0.05 * s, edge, 1.12 + sw, yaw, 0.2, 0.55);
    // Кольцо на рукояти
    for (const q of [-1, 1]) {
      r.boxRot(x + q * 0.055 * s, y - 0.24 * s, z + 0.05 * s, 0.035 * s, 0.11 * s, 0.035 * s, c1, 0, yaw, 0, 0.15);
      r.boxRot(x, y - 0.24 * s, z + 0.05 * s + q * 0.055 * s, 0.11 * s, 0.035 * s, 0.035 * s, c1, 0, yaw, 0, 0.15);
    }
  } else {
    // Кухонный нож: прямая сталь, тёмная или дамасская рукоять.
    r.boxRot(x, y - 0.02 * s, z, 0.075 * s, 0.25 * s, 0.09 * s, grip, 0.1 + sw * 0.9, yaw, 0.1, 0);
    r.boxRot(x, y + 0.04 * s, z, 0.09 * s, 0.055 * s, 0.11 * s, c1, 0, yaw, 0.1, 0.15);
    r.boxRot(x - 0.015 * s, y + 0.30 * s, z - 0.02 * s, 0.075 * s, 0.50 * s, 0.042 * s, steel, 0.12 + sw, yaw, 0.16, 0.3);
    r.boxRot(x - 0.015 * s, y + 0.31 * s, z - 0.02 * s, 0.028 * s, 0.46 * s, 0.032 * s, edge, 0.12 + sw, yaw, 0.16, 0.55);
    if (k.id === 'kitchen_damascus') {
      for (let i = 0; i < 4; i++) r.boxRot(x - 0.015 * s, y + (0.14 + i * 0.105) * s, z - 0.02 * s, 0.07 * s, 0.016 * s, 0.045 * s, c2, 0.12 + sw, yaw, 0.16, 0.35);
    }
  }
}

/* ---------- Зимняя 3D-сцена лобби с игроком в центре ---------- */
const LobbyScene = (() => {
  const canvas = $('#sceneCanvas');
  const renderer = new Renderer(canvas, [0.075, 0.105, 0.155]);
  let running = false, t0 = performance.now(), fpsT = 0, frames = 0;

  function drawSnow(r, now) {
    for (let i = 0; i < 70; i++) {
      const seed = i * 12.9898;
      const x = ((Math.sin(seed) * 13.5 + 14) % 28) - 14;
      const z = ((Math.cos(seed * 1.7) * 9 + 10) % 18) - 8;
      const fall = ((now * 0.00035 * (0.5 + (i % 5) * 0.12) + i * 0.37) % 1);
      const y = 7.2 - fall * 7.2;
      const drift = Math.sin(now * 0.0006 + i) * 0.25;
      const sz = 0.035 + (i % 3) * 0.018;
      r.box(x + drift, y, z, sz, sz, sz, [0.88, 0.94, 1.0], 0, 0.35);
    }
  }

  function draw(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - t0) / 1000)); t0 = now;
    renderer.resize();
    if (renderer.ok) {
      const eye = [0, 2.45, 7.1];
      renderer.begin(eye, 0, -0.155, 44);
      // Снежная арена
      for (let ix = -7; ix <= 7; ix++) {
        for (let iz = -5; iz <= 5; iz++) {
          const col = (ix + iz) % 2 ? [0.76, 0.84, 0.92] : [0.68, 0.78, 0.88];
          renderer.box(ix * 3.2, -0.08, iz * 3.2 - 1.5, 3.2, 0.16, 3.2, col, 0, 0);
        }
      }
      // Ледяной подиум под героем
      renderer.box(0, 0.035, 0, 3.4, 0.07, 3.4, [0.82, 0.90, 0.99], 0, 0.12);
      renderer.box(0, 0.085, 0, 2.7, 0.04, 2.7, [0.22, 0.55, 0.78], 0, 0.35);
      // Задник: ледяные колонны, зимние ели, гирлянда
      for (const side of [-1, 1]) {
        renderer.box(side * 5.4, 2.1, -2.8, 0.9, 4.2, 0.9, [0.56, 0.69, 0.82], 0, 0);
        renderer.box(side * 5.4, 4.3, -2.8, 1.25, 0.22, 1.25, [0.30, 0.72, 0.94], 0, 0.4);
        for (const tz of [-6.5, -4.8]) {
          const tx = side * (7.6 + (tz === -6.5 ? 0.7 : 0));
          renderer.box(tx, 1.25, tz, 2.3, 2.5, 2.3, [0.10, 0.34, 0.24], 0.4, 0);
          renderer.box(tx, 2.65, tz, 1.6, 1.5, 1.6, [0.14, 0.44, 0.30], 0.2, 0);
          renderer.box(tx, 3.65, tz, 0.9, 1.0, 0.9, [0.20, 0.54, 0.38], 0, 0);
          renderer.box(tx, 1.9, tz + 0.8, 0.6, 0.45, 0.7, [0.86, 0.92, 0.98], 0, 0.2);
          renderer.box(tx, 3.15, tz + 0.55, 0.45, 0.35, 0.5, [0.90, 0.96, 1.0], 0, 0.25);
        }
      }
      for (let i = -4; i <= 4; i++) {
        const c = i % 2 ? [1.0, 0.50, 0.16] : [0.25, 0.80, 1.0];
        renderer.box(i * 1.15, 4.45 + Math.sin(i * 1.3) * 0.2, -5.6, 0.18, 0.18, 0.18, c, 0, 0.85);
      }
      renderer.box(0, 3.9, -5.9, 11, 0.12, 0.12, [0.35, 0.42, 0.52], 0, 0.15);
      // Сугробы
      for (const [sx, sz, sw] of [[-3.6, 0.6, 1.5], [3.8, 0.2, 1.8], [-2.8, -3.0, 1.2], [2.9, -3.4, 1.4]]) {
        renderer.box(sx, 0.22, sz, sw, 0.44, sw * 0.7, [0.86, 0.92, 0.98], 0.25, 0.08);
      }
      // Герой по центру, медленно поворачивается и держит выбранный нож
      const yaw = 0.55 + Math.sin(now * 0.00035) * 0.28;
      drawHero3D(renderer, 0, 0.11, 0, yaw, {
        skin: SAVE.equipped, knife: SAVE.equippedKnife, weapon: 'knife', winter: true,
        scale: 1.08, anim: now * 0.0022
      });
      drawSnow(renderer, now);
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
  const MAG_SIZE = WEAPONS.rifle.mag;
  const MAX_RESERVE = WEAPONS.rifle.reserve;
  const FIRE_CD = WEAPONS.rifle.fireCd;
  const ROUND_TIME = 60;
  const WINS_NEEDED = 5;
  const BOMB_TIMER = 35;
  const PLANT_TIME = 3;
  const DEFUSE_TIME = 4;
  const DEFUSE_FAST = 2;
  const SITE_RADIUS = 2.2;
  const DEFUSE_RADIUS = 2.6;

  const state = {
    active: false, launching: false, paused: false, over: false, phase: 'idle',
    mode: 'tdm', gameMode: 'tdm', mapId: 'core', map: null, player: null,
    bots: [], remotes: new Map(), projectiles: [], tracers: [], impacts: [], popups: [], casings: [],
    round: 1, roundTime: ROUND_TIME, wins: 0, losses: 0, kills: 0, deaths: 0, shots: 0, hits: 0, headshots: 0,
    scoreCT: 0, scoreT: 0, money: 800, armor: 0, hasDefuse: false, primaryAvail: true,
    weapon: 'rifle', buyOpen: false, bomb: null, bombSite: null, planting: null, defuseT: 0, defuseNeed: DEFUSE_TIME, defusing: false,
    flowField: null, knifeSwing: 0, matchEnded: false, roundToastTimer: 0,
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
      ammo: WEAPONS.rifle.mag, mag: WEAPONS.rifle.mag, reserve: WEAPONS.rifle.reserve, maxReserve: WEAPONS.rifle.reserve,
      slots: {
        rifle: { ammo: WEAPONS.rifle.mag, reserve: WEAPONS.rifle.reserve },
        pistol: { ammo: WEAPONS.pistol.mag, reserve: WEAPONS.pistol.reserve },
        knife: { ammo: 0, reserve: 0 }
      },
      reload: 0, reloadTotal: WEAPONS.rifle.reload, crouch: false, onGround: true, eye: 1.62, ads: false
    };
  }

  /* ---------- оружие: слоты и переключение ---------- */
  function primaryWeaponId() {
    const eq = SAVE.equippedWeapon;
    return (WEAPONS[eq] && eq !== 'knife' && eq !== 'pistol') ? eq : 'rifle';
  }
  function weaponAvailable(id) {
    if (!WEAPONS[id]) return false;
    if (state.mode === 'online') return id === 'rifle';
    if (id === 'pistol' || id === 'knife') return true;
    return id === primaryWeaponId() && !!state.primaryAvail;
  }
  function storeSlot(p) {
    if (!p || !p.slots) return;
    const id = state.weapon;
    if (id === 'knife') { p.slots.knife = { ammo: 0, reserve: 0 }; return; }
    if (WEAPONS[id]) p.slots[id] = { ammo: p.ammo, reserve: p.reserve };
  }
  function equipWeapon(id) {
    const p = state.player;
    if (!p || !WEAPONS[id]) return;
    if (!p.slots) p.slots = {};
    if (state.weapon !== id) storeSlot(p);
    const w = WEAPONS[id];
    state.weapon = id;
    if (w.knife) { p.ammo = 0; p.reserve = 0; }
    else {
      const sl = p.slots[id] || (p.slots[id] = { ammo: w.mag, reserve: w.reserve });
      p.ammo = sl.ammo; p.reserve = sl.reserve;
    }
    p.mag = w.mag; p.reloadTotal = w.reload || 1; p.reload = 0;
    state.muzzleFlash = 0; state.knifeSwing = 0;
    state.ads = false; state.adsTouch = false;
    const ta = $('#tAds'); if (ta) ta.classList.remove('ads-on');
  }
  function selectWeapon(id, silent) {
    const p = state.player; if (!p) return false;
    if (!weaponAvailable(id)) return false;
    if (state.weapon === id) { const w = WEAPONS[id]; p.mag = w.mag; p.reloadTotal = w.reload || 1; return true; }
    equipWeapon(id);
    if (!silent) Sound.ui();
    return true;
  }
  function selectSlot(n) {
    if (state.mode === 'online') return;
    if (!state.active || state.over || state.paused || state.buyOpen || state.phase !== 'fight' || state.dead) return;
    let id = null;
    if (n === 1) id = primaryWeaponId();
    else if (n === 2) id = 'pistol';
    else if (n === 3) id = 'knife';
    if (id) selectWeapon(id, false);
  }
  function initPlayerLoadout(p) {
    const prim = primaryWeaponId();
    p.slots = {
      rifle: { ammo: WEAPONS.rifle.mag, reserve: WEAPONS.rifle.reserve },
      pistol: { ammo: WEAPONS.pistol.mag, reserve: WEAPONS.pistol.reserve },
      knife: { ammo: 0, reserve: 0 }
    };
    if (prim !== 'rifle' && WEAPONS[prim]) p.slots[prim] = { ammo: WEAPONS[prim].mag, reserve: WEAPONS[prim].reserve };
    const start = (state.mode === 'bomb' || !state.primaryAvail) ? 'pistol' : prim;
    const id = WEAPONS[start] ? start : 'pistol';
    state.weapon = '';
    equipWeapon(id);
    p.reload = 0;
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

  const BOT_SKINS = ['blood', 'hunter', 'frost', 'void', 'neon'];

  function makeBot(id, team, x, z, lookX, lookZ, idx) {
    const name = team === 'ct' ? 'СПЕЦНАЗ-01' : 'ТЕРРОРИСТ-0' + (idx + 1);
    return {
      id, name, team, x, z, spawnX: x, spawnZ: z, y: 0, yaw: Math.atan2(lookX - x, lookZ - z),
      hp: 100, maxHp: 100, alive: true, deadT: 0, hitFlash: 0,
      fireCd: rnd(0.8, 1.7), react: rnd(0.3, 0.8), strafe: Math.random() < 0.5 ? 1 : -1,
      speed: 2.4 + Math.random() * 1.1, wp: null, wpT: 0, stuckT: 0, lx: x, lz: z,
      skin: team === 'ct' ? 'neon' : BOT_SKINS[idx % BOT_SKINS.length],
      bomb: false, plantT: 0, planting: false
    };
  }

  function spawnTeamBots(map, mode) {
    const p = state.player;
    const pts = botSpawnPoints(map);
    const far = pts.slice().sort((a, b) =>
      Math.hypot(b.x - p.pos.x, b.z - p.pos.z) - Math.hypot(a.x - p.pos.x, a.z - p.pos.z));
    const bots = [];
    const tCount = 3;
    for (let i = 0; i < tCount; i++) {
      const sp = far[(i + 1) % far.length];
      let x = sp.x + rnd(-0.8, 0.8), z = sp.z + rnd(-0.8, 0.8);
      if (!validSpot(map, x, z, 0.45)) { x = sp.x; z = sp.z; }
      bots.push(makeBot(bots.length, 't', x, z, p.pos.x, p.pos.z, i));
    }
    if (mode === 'tdm') {
      const near = pts.slice().sort((a, b) =>
        Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z));
      const sp = near[1] || near[0];
      let x = sp.x, z = sp.z;
      if (!validSpot(map, x, z, 0.45)) { x = sp.x; z = sp.z; }
      bots.push(makeBot(bots.length, 'ct', x, z, p.pos.x, p.pos.z, 0));
    }
    return bots;
  }

  function reassignBomb() {
    if (state.mode !== 'bomb' || state.bomb) return;
    const ts = state.bots.filter(b => b.alive && b.team === 't');
    if (!ts.length) return;
    const site = state.bombSite || { x: 0, z: 0 };
    ts.sort((a, b) => Math.hypot(a.x - site.x, a.z - site.z) - Math.hypot(b.x - site.x, b.z - site.z));
    ts[0].bomb = true; ts[0].plantT = 0;
  }

  /* ---------- точка закладки бомбы и поле маршрутов ---------- */
  const BOMB_SITES = { core: { x: 14, z: -12 }, port: { x: 15, z: 0 }, dunes: { x: 14, z: 10 } };
  function pickBombSite(map) {
    const pref = BOMB_SITES[map.id] || { x: 0, z: 0 };
    if (validSpot(map, pref.x, pref.z, 0.8)) return { x: pref.x, z: pref.z };
    let best = null, bd = Infinity;
    for (let dx = -10; dx <= 10; dx += 0.5) {
      for (let dz = -10; dz <= 10; dz += 0.5) {
        const x = pref.x + dx, z = pref.z + dz;
        if (!validSpot(map, x, z, 0.8)) continue;
        const d = Math.hypot(dx, dz);
        if (d < bd) { bd = d; best = { x, z }; }
      }
    }
    return best || { x: pref.x, z: pref.z };
  }

  function buildFlowField(map, tx, tz) {
    const size = map.size, cell = 1.0, n = Math.ceil(size * 2 / cell), origin = -size;
    const dist = new Float32Array(n * n).fill(Infinity);
    const walk = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = origin + (i + 0.5) * cell, z = origin + (j + 0.5) * cell;
        if (validSpot(map, x, z, 0.55)) walk[j * n + i] = 1;
      }
    }
    let si = -1, sj = -1, bd = Infinity;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        if (!walk[j * n + i]) continue;
        const d = Math.hypot(origin + (i + 0.5) * cell - tx, origin + (j + 0.5) * cell - tz);
        if (d < bd) { bd = d; si = i; sj = j; }
      }
    }
    if (si < 0) return null;
    dist[sj * n + si] = 0;
    const qi = [si], qj = [sj]; let head = 0;
    while (head < qi.length) {
      const i = qi[head], j = qj[head]; head++;
      const d0 = dist[j * n + i];
      for (let k = 0; k < 4; k++) {
        const ni = i + (k === 0 ? 1 : k === 1 ? -1 : 0);
        const nj = j + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const idx = nj * n + ni;
        if (!walk[idx] || dist[idx] <= d0 + 1) continue;
        dist[idx] = d0 + 1; qi.push(ni); qj.push(nj);
      }
    }
    return { n, cell, origin, dist, walk };
  }

  function flowDir(field, x, z) {
    if (!field) return null;
    const n = field.n, cell = field.cell, origin = field.origin, dist = field.dist, walk = field.walk;
    let ci = clamp(Math.floor((x - origin) / cell), 0, n - 1);
    let cj = clamp(Math.floor((z - origin) / cell), 0, n - 1);
    if (!Number.isFinite(dist[cj * n + ci])) {
      let best = null, bd = Infinity;
      for (let dj = -3; dj <= 3; dj++) {
        for (let di = -3; di <= 3; di++) {
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= n || j >= n) continue;
          const d = dist[j * n + i];
          if (Number.isFinite(d) && d < bd) { bd = d; best = { i, j }; }
        }
      }
      if (!best) return null;
      ci = best.i; cj = best.j;
    }
    let best = null, bestD = dist[cj * n + ci];
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        if (di && dj && (!walk[j * n + ci] || !walk[cj * n + i])) continue;
        const d = dist[j * n + i];
        if (d < bestD - 1e-6) { bestD = d; best = { i, j }; }
      }
    }
    const ti = best ? best.i : ci, tj = best ? best.j : cj;
    const cx = origin + (ti + 0.5) * cell, cz = origin + (tj + 0.5) * cell;
    const dx = cx - x, dz = cz - z;
    const l = Math.hypot(dx, dz);
    if (l < 0.12) return null;
    return { x: dx / l, z: dz / l };
  }

  /* ---------- запуск матча ---------- */
  async function play(mode, mapId, opts) {
    if (state.launching || (state.active && !state.over)) return;
    state.launching = true;
    opts = opts || {};
    mode = mode === 'online' ? 'online' : (mode === 'bomb' ? 'bomb' : 'tdm');
    mapId = MAPS[mapId] ? mapId : 'core';
    Sound.resume(); Sound.ui();
    LobbyScene.stop();
    state.buyOpen = false;
    $('#game').classList.remove('hidden');
    $('#pause').classList.add('hidden');
    $('#results').classList.add('hidden');
    $('#deathOverlay').classList.add('hidden');
    $('#lockHint').classList.add('hidden');
    $('#touchUI').classList.add('hidden');
    const bm0 = $('#buyMenu'); if (bm0) bm0.classList.add('hidden');
    hideRoundToast(); hideMatchToast();
    const loading = $('#loading');
    loading.classList.remove('hidden');
    $('#loadingSub').textContent = 'подготовка карты «' + MAPS[mapId].name + '»…';

    let joined = null, actualMode = mode, actualMapId = mapId;
    if (mode === 'online') {
      $('#loadingSub').textContent = opts.create ? 'создание лобби…' : (opts.roomId ? 'подключение к лобби…' : 'подключение к онлайн-серверу…');
      const ok = await Net.waitOnline(2200);
      if (ok) {
        try {
          if (opts.create) joined = await Net.createLobby(Object.assign({ map: mapId }, opts.create));
          else if (opts.roomId) joined = await Net.joinLobby(opts.roomId);
          else joined = await Net.join(mapId);
        } catch (e) {
          const code = e && e.message;
          const msg = code === 'room_full' ? 'Лобби заполнено — возврат в лобби' : (code === 'room_not_found' ? 'Лобби уже закрыто' : 'Онлайн-недоступен — запускаю командный бой с ботами');
          toast(msg, 3200, 'bad');
        }
      } else {
        toast('Онлайн-сервер недоступен — запускаю командный бой с ботами', 3400, 'bad');
      }
      if (joined && MAPS[joined.map]) actualMapId = joined.map;
      if (!joined) actualMode = 'tdm';
      $('#loadingSub').textContent = 'подготовка карты «' + MAPS[actualMapId].name + '»…';
    }
    await delay(mode === 'online' && joined ? 140 : 420);
    loading.classList.add('hidden');
    state.launching = false;
    initMatch({ mode: actualMode, mapId: actualMapId, joined });
  }

  function initMatch(opts) {
    const mapId = MAPS[opts.mapId] ? opts.mapId : 'core';
    clearTimeout(state.interTimer); clearTimeout(state.roundToastTimer);
    state.mapId = mapId;
    state.map = buildMap(mapId);
    state.mode = opts.mode === 'online' ? 'online' : (opts.mode === 'bomb' ? 'bomb' : 'tdm');
    state.gameMode = state.mode;
    renderer.setLook(state.map.meta);
    state.player = makePlayer(state.map);
    state.bots = []; state.remotes.clear();
    state.projectiles = []; state.tracers = []; state.impacts = []; state.popups = []; state.casings = [];
    state.active = true; state.paused = false; state.over = false; state.phase = 'fight';
    state.round = 1; state.roundTime = ROUND_TIME; state.wins = 0; state.losses = 0;
    state.scoreCT = 0; state.scoreT = 0; state.money = 800; state.armor = 0; state.hasDefuse = false;
    state.primaryAvail = state.mode !== 'bomb';
    state.weapon = 'rifle'; state.buyOpen = false; state.bomb = null; state.planting = null;
    state.defuseT = 0; state.defuseNeed = DEFUSE_TIME; state.defusing = false;
    state.flowField = null; state.knifeSwing = 0; state.matchEnded = false;
    state.bombSite = state.mode === 'bomb' ? pickBombSite(state.map) : null;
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
    hideRoundToast(); hideMatchToast();
    const bm = $('#buyMenu'); if (bm) bm.classList.add('hidden');
    const bh = $('#buyHint'); if (bh) bh.classList.toggle('hidden', state.mode === 'online');
    applyCrosshair();

    if (state.mode === 'online') setupOnline(opts.joined || {});
    else setupSoloMatch();

    updateLockUi();
    updateHudDom();
    if (!loopRunning) { loopRunning = true; requestAnimationFrame(loop); }
  }

  function setupSoloMatch() {
    state.phase = 'fight';
    startRound();
  }

  function startRound() {
    const p = state.player, map = state.map;
    if (!p || !map) return;
    state.phase = 'fight';
    state.roundTime = ROUND_TIME;
    state.bomb = null; state.planting = null; state.defuseT = 0; state.defusing = false;
    state.defuseNeed = state.hasDefuse ? DEFUSE_FAST : DEFUSE_TIME;
    state.armor = 0;
    state.dead = false; state.deathBy = ''; state.respawnAt = 0;
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {};
    state.recoil = 0; state.recoilYaw = 0; state.kick = 0; state.shake = 0; state.damageFlash = 0;
    state.hitMarker = 0; state.hitKill = 0; state.muzzleFlash = 0; state.fireCd = 0; state.knifeSwing = 0;
    state.projectiles = []; state.tracers = []; state.impacts = []; state.popups = []; state.casings = [];
    const sp = map.spawns[0] || { x: 0, z: 16, yaw: 0 };
    p.pos.x = sp.x; p.pos.z = sp.z; p.pos.y = 0; p.vx = 0; p.vz = 0; p.vy = 0;
    p.yaw = sp.yaw || 0; p.pitch = 0; p.hp = p.maxHp; p.eye = 1.62; p.crouch = false; p.onGround = true;
    initPlayerLoadout(p);
    state.bots = spawnTeamBots(map, state.mode);
    state.flowField = null;
    if (state.mode === 'bomb') {
      if (!state.bombSite) state.bombSite = pickBombSite(map);
      state.flowField = buildFlowField(map, state.bombSite.x, state.bombSite.z);
      const ts = state.bots.filter(b => b.team === 't');
      if (ts.length) { ts[0].bomb = true; ts[0].plantT = 0; }
    }
    const sub = state.mode === 'bomb'
      ? 'заложите бомбу или устраните террористов'
      : 'уничтожьте террористов · ' + WINS_NEEDED + ' побед';
    showRoundToast('РАУНД ' + state.round, sub, 2200);
    Sound.roundStart();
    updateHudDom();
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
    state.weapon = 'rifle'; state.primaryAvail = true;
    p.slots = {
      rifle: { ammo: MAG_SIZE, reserve: MAX_RESERVE },
      pistol: { ammo: WEAPONS.pistol.mag, reserve: WEAPONS.pistol.reserve },
      knife: { ammo: 0, reserve: 0 }
    };
    p.ammo = MAG_SIZE; p.reserve = MAX_RESERVE; p.mag = WEAPONS.rifle.mag;
    p.reloadTotal = WEAPONS.rifle.reload; p.reload = 0;
    state.target = +joined.target || TARGET_ONLINE;
    state.kills = +you.kills || 0;
    state.deaths = +you.deaths || 0;
    state.remotes.clear();
    (joined.players || []).forEach(sp => { if (sp && sp.id && sp.id !== Net.id) state.remotes.set(sp.id, makeRemote(sp)); });
    if (joined.lobby) {
      const l = joined.lobby;
      const title = l.mode === 'duel' ? 'ДУЭЛЬ 1×1' : 'ЛОББИ';
      banner(title + (l.name ? ' · ' + l.name : ''), (l.mode === 'duel' ? 'до ' + state.target + ' убийств' : 'до ' + state.target + ' убийств · игроков ' + (state.remotes.size + 1) + '/' + (l.maxPlayers || 12)), '');
    } else {
      banner('ОНЛАЙН-БОЙ', 'свободная перестрелка · цель ' + state.target + ' убийств', '');
    }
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

  function showRoundToast(title, text, ms) {
    const el = $('#roundToast'); if (!el) return;
    const tt = $('#roundToastTitle'), tx = $('#roundToastText');
    if (tt) tt.textContent = title || '';
    if (tx) tx.textContent = text || '';
    el.classList.remove('hidden');
    clearTimeout(state.roundToastTimer);
    state.roundToastTimer = setTimeout(() => {
      const e = $('#roundToast'); if (e) e.classList.add('hidden');
    }, ms || 2200);
  }
  function hideRoundToast() {
    clearTimeout(state.roundToastTimer);
    const e = $('#roundToast'); if (e) e.classList.add('hidden');
  }
  function hideMatchToast() {
    const e = $('#matchToast'); if (e) e.classList.add('hidden');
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
    if (!state.active || state.over || state.paused || state.buyOpen || state.isTouch) return;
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
    const uiFight = inFight && !state.buyOpen;
    const needLock = uiFight && !state.isTouch && !state.pointerLocked;
    $('#lockHint').classList.toggle('hidden', !needLock);
    $('#touchUI').classList.toggle('hidden', !(uiFight && state.isTouch));
    worldCv.classList.toggle('pointerless', state.pointerLocked || state.isTouch);
    const ch = $('#crosshair');
    if (!inFight || state.buyOpen) ch.classList.add('hidden'); else ch.classList.remove('hidden');
  }

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === worldCv;
    state.pointerLocked = locked;
    updateLockUi();
    if (!state.active || state.over || state.isTouch) return;
    if (!locked && !state.paused && !state.wantUnlock && !state.buyOpen) setPaused(true);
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
    else txt = 'Раунд ' + state.round + ' · счёт ' + state.scoreCT + ' : ' + state.scoreT + ' · убийств: ' + state.kills + ' · точность: ' + acc + '% · здоровье: ' + Math.ceil(p.hp);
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
    if (m.t === 'kicked') {
      toast(m.reason || 'Аккаунт открыт в другой вкладке или на другом устройстве', 3800, 'bad');
      return;
    }
    if (m.t === 'lobby_kicked') {
      toast(m.reason || 'Вас исключили из лобби', 3200, 'bad');
      if (state.active && state.mode === 'online') { saveNow(); quit(); }
      return;
    }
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
          SAVE.kills++; SAVE.silver += coinBonus(25); addXpToSave(15); saveNow(); if (typeof renderProfile === 'function') renderProfile();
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
    if (!p || !state.active || state.paused || state.over || state.dead || state.roundOver || state.buyOpen) return;
    if (state.mode !== 'online' && state.phase !== 'fight') return;
    const w = WEAPONS[state.weapon] || WEAPONS.rifle;
    if (w.knife) return;
    if (p.reload > 0 || p.ammo >= w.mag || p.reserve <= 0) return;
    p.reloadTotal = w.reload || 1;
    p.reload = p.reloadTotal;
    state.ads = false; state.adsTouch = false;
    $('#tAds').classList.remove('ads-on');
    Sound.reload();
  }

  function finishReload() {
    const p = state.player; if (!p) return;
    const w = WEAPONS[state.weapon] || WEAPONS.rifle;
    if (w.knife) return;
    const need = Math.min(w.mag - p.ammo, p.reserve);
    p.ammo += need; p.reserve -= need;
    const sl = p.slots && p.slots[state.weapon];
    if (sl) { sl.ammo = p.ammo; sl.reserve = p.reserve; }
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

  function knifeAttack() {
    const p = state.player; if (!p) return;
    const w = WEAPONS.knife;
    state.fireCd = w.fireCd; state.kick = 0.8; state.knifeSwing = 0.32; state.muzzleFlash = 0;
    Sound.step();
    if (state.mode === 'online') return;
    const a = aimAngles();
    const cosP = Math.cos(a.pitch);
    const dir = [Math.sin(a.yaw) * cosP, Math.sin(a.pitch), -Math.cos(a.yaw) * cosP];
    const eye = [p.pos.x, p.pos.y + p.eye, p.pos.z];
    let best = null, bestD = 1e9, headHit = false;
    for (const b of state.bots) {
      if (!b.alive || b.team === 'ct') continue;
      const d = Math.hypot(b.x - p.pos.x, b.z - p.pos.z);
      if (d > w.range + 0.35) continue;
      const toChest = [b.x - eye[0], 1.0 - eye[1], b.z - eye[2]];
      const dl = Math.hypot(toChest[0], toChest[1], toChest[2]) || 1;
      const tw = rayWorld(state.map, eye, [toChest[0] / dl, toChest[1] / dl, toChest[2] / dl], dl);
      if (tw < dl - 0.5) continue;
      const dots = [];
      for (const pt of [[b.x, 1.67, b.z], [b.x, 1.05, b.z]]) {
        const v = [pt[0] - eye[0], pt[1] - eye[1], pt[2] - eye[2]];
        const vl = Math.hypot(v[0], v[1], v[2]) || 1;
        dots.push((v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]) / vl);
      }
      if (Math.max(dots[0], dots[1]) < 0.55) continue;
      const head = dots[0] >= 0.88;
      if (d < bestD) { bestD = d; best = b; headHit = head; }
    }
    if (best) {
      state.hits++; if (headHit) state.headshots++;
      addImpact([best.x, headHit ? 1.67 : 1.1, best.z], 'blood');
      damageBot(best, headHit ? w.head : w.damage, headHit, true);
    }
  }

  function fire() {
    const p = state.player;
    if (!p || !state.active || state.paused || state.over || state.buyOpen) return;
    if (state.mode !== 'online' && state.phase !== 'fight') return;
    if (state.mode === 'online' && (state.dead || state.roundOver)) return;
    if (state.mode !== 'online' && state.dead) return;
    if (state.fireCd > 0 || p.reload > 0) return;
    const w = WEAPONS[state.weapon] || WEAPONS.rifle;
    if (w.knife) { knifeAttack(); return; }
    if (p.ammo <= 0) {
      if (p.reserve > 0) reload();
      else { Sound.empty(); state.fireCd = 0.25; }
      return;
    }
    p.ammo--; state.shots++;
    if (state.mode === 'online') SAVE.shots++;
    else {
      const sl = p.slots && p.slots[state.weapon];
      if (sl) sl.ammo = p.ammo;
    }
    state.fireCd = w.fireCd; state.muzzleFlash = 0.06; state.kick = 1;
    const adsK = state.adsT;
    state.recoil = Math.min(1.7, state.recoil + (w.id === 'pistol' ? 0.3 : 0.38) * (adsK > 0.5 ? 0.72 : 1));
    state.recoilYaw = clamp(state.recoilYaw + rnd(-1, 1) * 0.008 * (0.4 + state.recoil * 0.6), -0.07, 0.07);
    Sound.shot(adsK > 0.5);
    spawnCasing();

    const a = aimAngles();
    const cosP = Math.cos(a.pitch);
    let dx = Math.sin(a.yaw) * cosP, dy = Math.sin(a.pitch), dz = -Math.cos(a.yaw) * cosP;
    const spread = ((w.spread || 0.0042) + state.recoil * 0.0058) * (adsK > 0.5 ? 0.42 : 1) * (p.onGround ? 1 : 1.8) * (p.crouch ? 0.72 : 1);
    dx += rnd(-spread, spread); dy += rnd(-spread, spread); dz += rnd(-spread, spread);
    const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    const eye = [p.pos.x, p.pos.y + p.eye, p.pos.z];

    state.projectiles.push({
      x: eye[0], y: eye[1], z: eye[2], dx, dy, dz, speed: w.speed || 220, traveled: 0, maxDist: w.range || 175,
      age: 0, owner: 'local', dmg: w.damage, headDmg: w.head, weapon: w.id
    });
    if (state.mode === 'online' && Net.status === 'online') {
      sendNetInput();
      Net.send({ t: 'shoot', dir: [+dx.toFixed(5), +dy.toFixed(5), +dz.toFixed(5)] });
    }
  }

  function jump() {
    const p = state.player;
    if (!p || !state.active || state.paused || state.over || state.roundOver || state.buyOpen) return;
    if (state.mode === 'online' && state.dead) return;
    if (state.mode !== 'online' && (state.dead || state.phase !== 'fight')) return;
    if (!p.onGround) return;
    p.vy = 5.35; p.onGround = false; Sound.jump();
  }

  function damageBot(b, dmg, head, byPlayer) {
    if (!b || !b.alive) return;
    if (state.mode !== 'online' && state.phase !== 'fight') return;
    b.hp -= dmg; b.hitFlash = 0.2;
    addPopup([b.x, 2.0, b.z], '-' + Math.round(dmg) + (head ? ' ХЕДШОТ' : ''), head ? 'head' : 'dmg');
    if (b.hp <= 0) {
      b.hp = 0; b.alive = false; b.deadT = 0; b.plantT = 0; b.planting = false;
      if (byPlayer) {
        state.kills++;
        if (state.mode !== 'online') state.money += 300;
        state.hitKill = 0.38; Sound.kill();
        feed('ВЫ → <b>' + esc(b.name) + '</b>' + (head ? ' · ХЕДШОТ' : ''), false);
      } else {
        Sound.kill();
        if (b.team === 'ct') feed('<b>ТЕРРОРИСТ</b> → ' + esc(b.name), true);
        else feed('<b>СОЮЗНИК</b> → ' + esc(b.name) + (head ? ' · ХЕДШОТ' : ''), false);
      }
      if (b.bomb) { b.bomb = false; reassignBomb(); }
    } else if (byPlayer) {
      state.hitMarker = 0.18; Sound.hit();
    }
  }

  function hurtPlayer(dmg) {
    const p = state.player;
    if (!p || state.over || state.phase !== 'fight' || state.dead) return;
    if (state.mode === 'online') return;
    let d = dmg;
    if (state.armor > 0) {
      const absorb = Math.min(state.armor, d * 0.5);
      state.armor -= absorb; d -= absorb;
    }
    p.hp = Math.max(0, p.hp - d);
    state.damageFlash = 1; state.shake = Math.min(1, state.shake + 0.5);
    Sound.hurt();
    if (p.hp <= 0) onPlayerDeath();
  }

  function onPlayerDeath() {
    const p = state.player; if (!p) return;
    state.dead = true; state.deathBy = 'Террорист';
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {};
    p.hp = 0; state.damageFlash = 1; state.shake = 1;
    Sound.lose();
    if (state.mode === 'bomb') {
      if (state.bomb && state.bomb.planted) {
        showRoundToast('ВЫ УСТРАНЕНЫ', 'БОМБА ПРОДОЛЖАЕТ ТИКАТЬ', 1800);
      } else {
        endRound('t', 'ТЕРРОРИСТЫ ПОБЕЖДАЮТ');
      }
      return;
    }
    const ctAlive = state.bots.some(b => b.team === 'ct' && b.alive);
    if (!ctAlive) endRound('t', 'ТЕРРОРИСТЫ ПОБЕЖДАЮТ');
    else showRoundToast('ВЫ УСТРАНЕНЫ', 'СОЮЗНИК ПРОДОЛЖАЕТ БОЙ', 1800);
  }

  /* ---------- бомба и раунды ---------- */
  function plantBomb(x, z) {
    if (state.bomb) return;
    state.bomb = { planted: true, x, z, timer: BOMB_TIMER, defuse: 0 };
    state.planting = null;
    state.defuseT = 0; state.defusing = false;
    for (const b of state.bots) { if (b.team === 't') { b.plantT = 0; b.bomb = false; b.planting = false; } }
    showRoundToast('БОМБА ЗАЛОЖЕНА', 'РАЗМИНИРУЙТЕ ЗА ' + BOMB_TIMER + ' С · УДЕРЖИВАЙТЕ E', 2200);
    Sound.roundStart();
    feed('<b>БОМБА ЗАЛОЖЕНА</b> — подойдите и удерживайте E для разминирования', true);
  }

  function updateDefuse(dt) {
    const p = state.player; if (!p) return;
    const b = state.bomb;
    if (!b || !b.planted || state.phase !== 'fight' || state.dead) {
      state.defuseT = 0; state.defusing = false; return;
    }
    const need = state.hasDefuse ? DEFUSE_FAST : DEFUSE_TIME;
    state.defuseNeed = need;
    const d = Math.hypot(p.pos.x - b.x, p.pos.z - b.z);
    if (d <= DEFUSE_RADIUS && state.keys.KeyE && !state.buyOpen) {
      state.defuseT += dt; state.defusing = true;
      b.defuse = clamp(state.defuseT / need, 0, 1);
      if (state.defuseT >= need) {
        state.defuseT = 0; state.defusing = false;
        endRound('ct', 'БОМБА РАЗМИНИРОВАНА · СПЕЦНАЗ ПОБЕЖДАЕТ');
      }
    } else {
      state.defuseT = 0; state.defusing = false; b.defuse = 0;
    }
  }

  function checkRoundEnd() {
    if (state.mode === 'online' || state.phase !== 'fight' || state.over) return;
    const tAlive = state.bots.filter(b => b.team === 't' && b.alive).length;
    const ctAlive = state.bots.filter(b => b.team === 'ct' && b.alive).length;
    const bomb = state.bomb;
    if (state.mode === 'bomb') {
      if (bomb && bomb.planted) {
        if (bomb.timer <= 0) endRound('t', 'БОМБА ВЗОРВАЛАСЬ · ТЕРРОРИСТЫ ПОБЕЖДАЮТ');
        return;
      }
      if (tAlive === 0) { endRound('ct', 'СПЕЦНАЗ ПОБЕЖДАЕТ'); return; }
      if (state.dead) { endRound('t', 'ТЕРРОРИСТЫ ПОБЕЖДАЮТ'); return; }
      if (state.roundTime <= 0) { endRound('ct', 'СПЕЦНАЗ ПОБЕЖДАЕТ ПО ВРЕМЕНИ'); return; }
    } else {
      if (tAlive === 0) { endRound('ct', 'СПЕЦНАЗ ПОБЕЖДАЕТ'); return; }
      if (state.dead && ctAlive === 0) { endRound('t', 'ТЕРРОРИСТЫ ПОБЕЖДАЮТ'); return; }
      if (state.roundTime <= 0) { endRound('ct', 'СПЕЦНАЗ ПОБЕЖДАЕТ ПО ВРЕМЕНИ'); return; }
    }
  }

  function endRound(winner, reason) {
    if (state.mode === 'online' || state.phase !== 'fight' || state.over) return;
    state.phase = 'inter';
    state.mouseDown = false; state.ads = false; state.adsTouch = false;
    state.defusing = false; state.defuseT = 0; state.planting = null;
    if (winner === 'ct') state.scoreCT++; else state.scoreT++;
    state.money += 2000;
    const title = 'РАУНД ' + state.round;
    const txt = reason || (winner === 'ct' ? 'СПЕЦНАЗ ПОБЕЖДАЕТ' : 'ТЕРРОРИСТЫ ПОБЕЖДАЮТ');
    showRoundToast(title, txt, 2200);
    if (winner === 'ct') Sound.roundWin(); else Sound.lose();
    feed('<b>' + (winner === 'ct' ? 'СПЕЦНАЗ' : 'ТЕРРОРИСТЫ') + '</b> побеждают раунд', winner !== 'ct');
    if (state.scoreCT >= WINS_NEEDED || state.scoreT >= WINS_NEEDED) {
      finishMatch();
      return;
    }
    clearTimeout(state.interTimer);
    state.interTimer = setTimeout(() => {
      if (!state.active || state.over || state.mode === 'online' || state.phase !== 'inter') return;
      if (state.scoreCT >= WINS_NEEDED || state.scoreT >= WINS_NEEDED) { finishMatch(); return; }
      state.round++;
      startRound();
    }, 3000);
  }

  function finishMatch() {
    if (state.mode === 'online' || state.over) return;
    clearTimeout(state.interTimer); clearTimeout(state.roundToastTimer); hideRoundToast();
    state.over = true; state.phase = 'over'; state.matchEnded = true;
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {}; state.buyOpen = false;
    const bm = $('#buyMenu'); if (bm) bm.classList.add('hidden');
    state.wantUnlock = true;
    try { if (document.pointerLockElement === worldCv) document.exitPointerLock(); } catch (e) {}
    state.pointerLocked = false;
    const won = state.scoreCT > state.scoreT;
    const acc = state.shots ? Math.round(state.hits / state.shots * 100) : 0;
    const baseCoins = state.kills * 10 + state.scoreCT * 60 + (won ? 150 : 40);
    const coins = coinBonus(baseCoins);
    const crystals = 0;
    const gainedXp = addXpToSave(state.kills * 12 + state.scoreCT * 55 + (won ? 60 : 15));
    SAVE.silver += coins;
    SAVE.kills += state.kills; SAVE.shots += state.shots; SAVE.hits += state.hits;
    SAVE.wins += state.scoreCT;
    SAVE.bestRound = Math.max(SAVE.bestRound || 0, state.round);
    saveNow();
    if (typeof renderProfile === 'function') renderProfile();
    if (typeof renderMaps === 'function') renderMaps();

    if (won) Sound.roundWin(); else Sound.lose();
    const mt = $('#matchToast'); if (mt) mt.classList.remove('hidden');
    const mtitle = $('#matchTitle');
    if (mtitle) mtitle.textContent = won ? 'ПОБЕДА СПЕЦНАЗА' : 'ПОБЕДА ТЕРРОРИСТОВ';
    const mtext = $('#matchText');
    if (mtext) {
      mtext.textContent = 'СЧЁТ ' + state.scoreCT + ' : ' + state.scoreT + ' · УБИТО: ' + state.kills + ' · ТОЧНОСТЬ: ' + acc + '% · +' + coins + ' ◆ серебра · +' + gainedXp + ' XP';
    }
    $('#deathOverlay').classList.add('hidden');
    $('#lockHint').classList.add('hidden');
    $('#touchUI').classList.add('hidden');
    $('#crosshair').classList.add('hidden');
    $('#results').classList.add('hidden');
    updateLockUi();
  }

  function quit() {
    clearTimeout(state.interTimer); clearTimeout(state.roundToastTimer);
    if (state.active && state.mode === 'online' && Net.status === 'online') {
      Net.leave();
      saveNow();
    }
    state.active = false; state.over = false; state.paused = false; state.launching = false; state.dead = false;
    state.phase = 'idle'; state.mode = 'tdm'; state.roundOver = false; state.matchEnded = false;
    state.buyOpen = false; state.bomb = null; state.bombSite = null; state.planting = null;
    state.defuseT = 0; state.defusing = false; state.dead = false; state.flowField = null;
    state.scoreCT = 0; state.scoreT = 0; state.money = 0; state.armor = 0; state.hasDefuse = false;
    state.kills = 0; state.deaths = 0; state.shots = 0; state.hits = 0; state.headshots = 0;
    state.weapon = 'rifle'; state.knifeSwing = 0;
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {}; state.touchMove = { x: 0, y: 0 }; state.touchCrouch = false;
    state.wantUnlock = true;
    if (document.pointerLockElement === worldCv) { try { document.exitPointerLock(); } catch (e) {} }
    state.pointerLocked = false;
    hideRoundToast(); hideMatchToast();
    const bm = $('#buyMenu'); if (bm) bm.classList.add('hidden');
    $('#game').classList.add('hidden');
    $('#pause').classList.add('hidden');
    $('#results').classList.add('hidden');
    $('#deathOverlay').classList.add('hidden');
    $('#lockHint').classList.add('hidden');
    $('#touchUI').classList.add('hidden');
    $('#loading').classList.add('hidden');
    $('#banner').className = 'banner';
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
    if (state.buyOpen) return;
    const p = state.player;
    if (!p) return;
    const k = state.keys;
    const onlineMode = state.mode === 'online';
    const alive = onlineMode ? (!state.dead && !state.roundOver) : (state.phase === 'fight' && !state.dead && !state.over);

    if (!onlineMode) {
      if (state.phase === 'fight') {
        if (state.mode === 'bomb' && state.bomb && state.bomb.planted) {
          state.bomb.timer = Math.max(0, state.bomb.timer - dt);
        } else {
          state.roundTime = Math.max(0, state.roundTime - dt);
        }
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
    if (!alive || state.roundOver || (!onlineMode && state.phase !== 'fight')) { mx = 0; mz = 0; }
    const mlen = Math.hypot(mx, mz);
    if (mlen > 1) { mx /= mlen; mz /= mlen; }
    const crouch = alive && (k.ControlLeft || k.ControlRight || k.KeyC || state.touchCrouch);
    p.crouch = crouch;
    const sprint = !crouch && !p.ads && mz > 0.35 && Math.abs(mx) < 0.75 && (
      state.isTouch ? mlen > 0.92 : !!(k.ShiftLeft || k.ShiftRight));
    let speed = crouch ? 2.3 : (p.ads ? 3.0 : (sprint ? 6.5 : 4.6));
    if (state.dead) speed = 0;
    if (!onlineMode && state.phase !== 'fight') speed *= 0.55;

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
    if (alive) movePlayer(dt);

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
    state.knifeSwing = Math.max(0, state.knifeSwing - dt);

    if (state.mouseDown && alive && !state.roundOver && state.fireCd <= 0 && p.reload <= 0) {
      if (onlineMode || state.phase === 'fight') fire();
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

    if (!onlineMode) {
      if (state.phase === 'fight') updateBots(dt);
      if (state.phase === 'fight' && !state.over) {
        updateDefuse(dt);
        checkRoundEnd();
      }
    } else if (Net.status === 'online') {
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
        if (state.mode !== 'online') {
          for (const bot of state.bots) {
            if (!bot.alive || bot.team === 'ct') continue;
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
            const dmg = head ? (b.headDmg || 100) : (b.dmg || 32);
            damageBot(hitBot, dmg, head, true);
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

  function pickTarget(b, p, playerAlive) {
    const map = state.map;
    const ex = b.x, ey = 1.55, ez = b.z;
    let best = null, bestScore = 1e9;
    const consider = (tx, ty, tz, kind, botRef) => {
      const dx = tx - ex, dy = ty - ey, dz = tz - ez;
      const dl = Math.hypot(dx, dy, dz) || 1;
      const d2 = Math.hypot(tx - b.x, tz - b.z);
      if (d2 > 34) return;
      const tw = rayWorld(map, [ex, ey, ez], [dx / dl, dy / dl, dz / dl], dl);
      const los = tw >= dl - 0.45;
      const score = d2 + (los ? 0 : 30);
      if (score < bestScore) {
        bestScore = score;
        best = { kind, bot: botRef, x: tx, y: ty, z: tz, dist: d2, los };
      }
    };
    if (b.team === 't') {
      if (playerAlive) consider(p.pos.x, p.pos.y + p.eye - 0.1, p.pos.z, 'player', null);
      for (const a of state.bots) if (a.alive && a.team === 'ct') consider(a.x, 1.3, a.z, 'bot', a);
    } else {
      for (const e of state.bots) if (e.alive && e.team === 't') consider(e.x, 1.3, e.z, 'bot', e);
    }
    return best;
  }

  function botShoot(b, target) {
    const map = state.map;
    const dx = target.x - b.x, dz = target.z - b.z;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist, nz = dz / dist;
    const muzzle = [b.x + nx * 0.62, 1.36, b.z + nz * 0.62];
    const toT = [target.x, target.y + rnd(-0.25, 0.12), target.z];
    const d2 = [toT[0] - muzzle[0], toT[1] - muzzle[1], toT[2] - muzzle[2]];
    const l2 = Math.hypot(d2[0], d2[1], d2[2]) || 1;
    d2[0] /= l2; d2[1] /= l2; d2[2] /= l2;
    const tw = rayWorld(map, muzzle, d2, l2);
    const end = [muzzle[0] + d2[0] * tw, muzzle[1] + d2[1] * tw, muzzle[2] + d2[2] * tw];
    state.tracers.push({ a: muzzle, b: end, t: 0.16, max: 0.16, enemy: b.team === 't', seed: Math.random() * 100 });
    Sound.enemyShot(dist);
    const chance = clamp(0.52 - dist * 0.012, 0.16, 0.46);
    if (tw >= l2 - 0.4 && Math.random() < chance) {
      const dmg = Math.round(rnd(20, 30));
      if (target.kind === 'player') hurtPlayer(dmg);
      else if (target.bot && target.bot.alive) damageBot(target.bot, dmg, false, false);
    }
  }

  function updateBots(dt) {
    const p = state.player, map = state.map;
    const playerAlive = !state.dead && p.hp > 0;
    const fight = state.phase === 'fight' && !state.over;
    state.planting = null;
    const site = state.bombSite;
    if (state.mode === 'bomb' && !state.bomb && !state.bots.some(b => b.alive && b.team === 't' && b.bomb)) reassignBomb();

    for (const b of state.bots) {
      if (!b.alive) { b.deadT += dt; continue; }
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      b.planting = false;

      const target = pickTarget(b, p, playerAlive);
      if (target) b.yaw = Math.atan2(target.x - b.x, target.z - b.z);
      const sees = !!(target && target.los && target.dist < 27);

      if (sees && fight) {
        b.react = Math.max(0, b.react - dt);
        if (b.react <= 0) {
          b.fireCd -= dt;
          if (b.fireCd <= 0) {
            b.fireCd = rnd(0.55, 1.1);
            botShoot(b, target);
            if (state.phase !== 'fight' || state.over) return;
          }
        }
      }

      let tx = null, tz = null;
      const planted = state.mode === 'bomb' && state.bomb && state.bomb.planted;
      if (state.mode === 'bomb' && site) {
        if (!planted && b.bomb) {
          const dSite = Math.hypot(site.x - b.x, site.z - b.z);
          if (dSite <= SITE_RADIUS) {
            b.planting = true;
            if (fight) b.plantT += dt;
            state.planting = { x: b.x, z: b.z, t: b.plantT, total: PLANT_TIME };
            if (b.plantT >= PLANT_TIME && fight) {
              plantBomb(b.x, b.z);
              if (state.phase !== 'fight' || state.over) return;
            }
            tx = b.x; tz = b.z;
          } else {
            b.plantT = 0;
            tx = site.x; tz = site.z;
          }
        } else if (!planted) {
          const ang = b.id * 2.1 + 0.4;
          const px = site.x + Math.cos(ang) * 3.0, pz = site.z + Math.sin(ang) * 3.0;
          const ap = validSpot(map, px, pz, 0.5) ? { x: px, z: pz } : site;
          if (Math.hypot(ap.x - b.x, ap.z - b.z) > 1.6) { tx = ap.x; tz = ap.z; }
        } else {
          const dSite = Math.hypot(site.x - b.x, site.z - b.z);
          if (dSite > 7 && !sees) { tx = site.x; tz = site.z; }
        }
      }

      if (tx == null) {
        if (sees && target) {
          const dx = target.x - b.x, dz = target.z - b.z;
          const dist = Math.hypot(dx, dz) || 0.001;
          const want = 7 + (b.id % 3) * 2.4;
          const k2 = dist > want ? 1 : (dist < want - 3 ? -0.8 : 0);
          const nx = dx / dist, nz = dz / dist;
          tx = b.x + nx * k2 * 2.2 + (-nz) * b.strafe * 2.0;
          tz = b.z + nz * k2 * 2.2 + nx * b.strafe * 2.0;
        } else if (state.mode === 'bomb' && site) {
          tx = site.x; tz = site.z;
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
      }

      if (tx != null && !b.planting) {
        let mdx = tx - b.x, mdz = tz - b.z, ml = Math.hypot(mdx, mdz);
        let useFlow = false;
        if (state.mode === 'bomb' && state.flowField) {
          if (!planted) useFlow = !sees || b.bomb;
          else useFlow = !sees && Math.hypot(site.x - b.x, site.z - b.z) > 7;
        }
        if (useFlow) {
          const fd = flowDir(state.flowField, b.x, b.z);
          if (fd) { mdx = fd.x; mdz = fd.z; ml = 1; }
        }
        if (ml > 0.3) {
          const sp = b.speed * (fight ? 1 : 0.45) * (sees ? 0.9 : 1);
          b.x += (mdx / ml) * sp * dt; b.z += (mdz / ml) * sp * dt;
          resolveMove(map.boxes, b, 0.42);
        }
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

  function applyCrosshair() {
    const ch = $('#crosshair'); if (!ch) return;
    const c = (SAVE.settings && SAVE.settings.cross) || { color: '#f3f7fc', size: 8, thick: 2, gap: 7, dot: true };
    ch.style.setProperty('--ch-color', c.color || '#f3f7fc');
    ch.style.setProperty('--ch-len', (Number.isFinite(+c.size) ? +c.size : 8) + 'px');
    ch.style.setProperty('--ch-thick', (Number.isFinite(+c.thick) ? +c.thick : 2) + 'px');
    ch.style.setProperty('--ch-gap', (Number.isFinite(+c.gap) ? +c.gap : 7) + 'px');
    ch.classList.toggle('no-dot', !c.dot);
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
      const enemies = state.bots.filter(b => b.team === 't');
      $('#enemiesLeft').textContent = enemies.filter(b => b.alive).length;
      if (state.mode === 'bomb' && state.bomb && state.bomb.planted) {
        $('#timerBox').textContent = fmtTime(state.bomb.timer);
        $('#timerBox').classList.toggle('low', state.bomb.timer < 10);
      } else {
        $('#timerBox').textContent = fmtTime(state.roundTime);
        $('#timerBox').classList.toggle('low', state.phase === 'fight' && state.roundTime < 15);
      }
      $('#scoreStrip').textContent = 'СПЕЦНАЗ ' + state.scoreCT + ' : ' + state.scoreT + ' ТЕРРОРИСТЫ · УБИТО: ' + state.kills;
    }

    const hp = online && state.dead ? 0 : Math.ceil(p.hp);
    $('#hpNum').textContent = hp;
    $('#hpBar').style.width = clamp(hp, 0, 100) + '%';
    $('#hpBar').classList.toggle('low', hp < 40);
    const armorEl = $('#armorNum');
    if (armorEl) armorEl.textContent = Math.ceil(state.armor || 0);
    const w = WEAPONS[state.weapon] || WEAPONS.rifle;
    const ammo = w.knife ? 0 : Math.max(0, p.ammo);
    $('#ammoNow').textContent = ammo;
    $('#ammoNow').classList.toggle('low', !w.knife && ammo <= Math.max(1, Math.floor((w.mag || 1) * 0.2)));
    $('#ammoMax').textContent = w.knife ? 0 : p.reserve;
    const sk = SKINS[SAVE.equipped] || SKINS.ash;
    $('#weaponName').textContent = w.name + ' · ' + sk.name.toUpperCase();

    let hint = '';
    if (p.reload > 0) hint = 'ПЕРЕЗАРЯДКА…';
    else if (w.knife) hint = 'ЛКМ — УДАР НОЖОМ';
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
    const cross = (SAVE.settings && SAVE.settings.cross) || {};
    const baseGap = Number.isFinite(+cross.gap) ? +cross.gap : 7;
    const moving = Math.hypot(p.vx, p.vz) > 2;
    const chGap = baseGap + state.recoil * 8 + (moving ? 2 : 0) + (p.onGround ? 0 : 4);
    ch.style.setProperty('--ch-gap', Math.round(chGap * 100) / 100 + 'px');
    ch.style.setProperty('--gap', (6.5 + state.recoil * 9 + (moving ? 2.5 : 0) + (p.onGround ? 0 : 5)) + 'px');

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
      renderer.box(b.x, b.h / 2, b.z, b.w, b.h, b.d, b.color, 0, 0);
      if (b.h > 2.8 && b.kind !== 'container' && b.kind !== 'wall') {
        renderer.box(b.x, b.h + 0.07, b.z, b.w + 0.08, 0.12, b.d + 0.08, COL.accent, 0, 0.35);
      }
    }
    drawDecor(renderer, map);

    if (state.mode !== 'online') {
      for (const b of state.bots) {
        if (b.alive) drawCharacter(renderer, b, b.skin, b.hitFlash > 0, false);
        else if (b.deadT < 7) drawDeadCharacter(renderer, b, b.skin);
      }
      const nowMs = performance.now();
      if (state.mode === 'bomb' && state.bombSite && (!state.bomb || !state.bomb.planted)) {
        const s = state.bombSite;
        const pulse = 0.5 + 0.5 * Math.abs(Math.sin(nowMs * 0.003));
        renderer.box(s.x, 0.06, s.z, 4.0, 0.08, 4.0, [0.45 * pulse + 0.2, 0.16 * pulse, 0.05], 0, 0.35 + 0.4 * pulse);
        renderer.box(s.x, 0.12, s.z, 2.0, 0.05, 2.0, [0.98, 0.44, 0.1], 0, 0.7);
        renderer.box(s.x, 1.6, s.z, 0.09, 3.2, 0.09, [0.98, 0.5, 0.14], 0, 0.55);
      }
      if (state.mode === 'bomb' && state.bomb && state.bomb.planted) {
        const bmb = state.bomb;
        const blink = 0.5 + 0.5 * Math.abs(Math.sin(nowMs * 0.008));
        renderer.box(bmb.x, 0.22, bmb.z, 0.55, 0.42, 0.55, [0.95 * blink, 0.12 * blink, 0.09 * blink], 0.45, 0.9);
        renderer.box(bmb.x, 1.1, bmb.z, 0.09, 1.9, 0.09, [1.0, 0.24, 0.16], 0, 0.95);
        renderer.box(bmb.x, 2.15, bmb.z, 0.32, 0.32, 0.32, [1.0 * blink, 0.3 * blink, 0.2 * blink], nowMs * 0.001, 0.95);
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
    drawViewModel(fov);
  }

  /* ---------- 3D-оружие и руки от первого лица ---------- */
  function drawViewModel(fov) {
    const p = state.player; if (!p || !renderer.ok || state.mode === 'online') return;
    if (!renderer.beginView(Math.max(45, (fov || 88) - 8 * state.adsT))) return;
    const R = renderer;
    const ads = state.adsT;
    const move = Math.min(1, Math.hypot(p.vx, p.vz) / 5);
    const t = performance.now();
    const bobX = Math.sin(state.bob) * 0.018 * move;
    const bobY = Math.abs(Math.cos(state.bob)) * 0.012 * move + Math.sin(t * 0.0017) * 0.004;
    const reloadK = p.reload > 0 ? 1 - p.reload / p.reloadTotal : 0;
    const dip = reloadK > 0 ? Math.sin(clamp(reloadK, 0, 1) * Math.PI) * 0.22 : 0;
    const kick = state.kick;
    const glove = [0.085, 0.10, 0.13];
    const sleeve = [0.18, 0.23, 0.31];
    const skinCol = [0.62, 0.47, 0.37];
    const cx = (ads > 0.5 ? 0.02 : 0.24) + bobX * (1 - ads * 0.5);
    const cy = -0.23 + bobY + dip - kick * 0.012;
    const cz = -0.56 - ads * 0.05 + kick * 0.05;
    const sk = SKINS[SAVE.equipped] || SKINS.ash;
    const s1 = hexToRgb(sk.c1).map(v => v / 255), s2 = hexToRgb(sk.c2).map(v => v / 255), sh = hexToRgb(sk.hi).map(v => v / 255);
    if (state.weapon === 'knife') {
      const k = KNIVES[SAVE.equippedKnife] || KNIVES.kitchen_steel;
      const sw = state.knifeSwing > 0 ? Math.sin((1 - state.knifeSwing / 0.32) * Math.PI) : 0;
      const spin = k.type === 'butterfly' ? t * 0.0045 + (state.knifeSwing > 0 ? sw * 4.2 : 0) : 0;
      // Правая рука и предплечье
      R.boxRot(0.29 + bobX - sw * 0.10, -0.27 + bobY + dip, -0.46, 0.16, 0.18, 0.22, glove, 0, -0.22, -0.18, 0);
      R.boxRot(0.39 + bobX - sw * 0.13, -0.42 + bobY + dip, -0.27, 0.17, 0.34, 0.19, sleeve, 0, -0.25, -0.35, 0);
      R.boxRot(0.33 + bobX, -0.36 + bobY + dip, -0.39, 0.10, 0.24, 0.13, skinCol, 0, -0.2, -0.2, 0);
      drawKnife3D(R, 0.29 + bobX - sw * 0.16, -0.11 + bobY + dip + sw * 0.12, -0.55 - sw * 0.12, 0.18 - sw * 0.9, k, sw, spin, 1.25);
      return;
    }
    if (state.weapon === 'pistol') {
      R.boxRot(cx, cy + 0.07, cz - 0.02, 0.11, 0.19, 0.42, [0.22, 0.26, 0.33], 0, -0.03 - kick * 0.03, 0, 0);
      R.boxRot(cx, cy + 0.03, cz - 0.25, 0.075, 0.085, 0.22, [0.10, 0.12, 0.16], 0, 0, 0, 0);
      R.boxRot(cx, cy - 0.08, cz + 0.06, 0.10, 0.27, 0.14, [0.15, 0.18, 0.24], 0, 0, 0.2, 0);
      R.boxRot(cx, cy + 0.16, cz - 0.02, 0.115, 0.035, 0.24, s2, 0, 0, 0, 0.12);
      R.boxRot(cx + 0.01, cy - 0.17, cz - 0.05, 0.17, 0.19, 0.21, glove, 0, 0, 0.18, 0);
      R.boxRot(cx + 0.20, cy - 0.32, cz + 0.10, 0.18, 0.37, 0.20, sleeve, 0, 0.3, 0.35, 0);
      R.boxRot(cx - 0.05, cy - 0.15, cz - 0.19, 0.15, 0.17, 0.22, glove, 0, -0.3, -0.2, 0);
      R.boxRot(cx - 0.20, cy - 0.31, cz - 0.03, 0.17, 0.38, 0.19, sleeve, 0, -0.35, -0.45, 0);
      if (state.muzzleFlash > 0) R.boxRot(cx, cy + 0.04, cz - 0.5, 0.16, 0.16, 0.16, [1, 0.72, 0.25], 0, 0, 0, 0.95);
      return;
    }
    // Винтовка S3-AK: 3D-модель из корпуса, ствола, магазина, приклада и оптики + две руки
    const gx = cx - 0.05, gy = cy + 0.03, gz = cz;
    R.boxRot(gx, gy, gz, 0.105, 0.135, 0.48, s1, 0, -0.04 - kick * 0.02, 0, 0);
    R.boxRot(gx + 0.005, gy + 0.035, gz - 0.04, 0.115, 0.055, 0.42, s2, 0, 0, 0, 0.06);
    R.boxRot(gx - 0.005, gy + 0.085, gz - 0.10, 0.07, 0.065, 0.26, sh, 0, 0, 0, 0.1);
    R.boxRot(gx, gy - 0.01, gz - 0.42, 0.062, 0.075, 0.42, [0.18, 0.22, 0.28], 0, 0, 0, 0);
    R.boxRot(gx, gy + 0.055, gz - 0.30, 0.048, 0.05, 0.32, s2, 0, 0, 0, 0.12);
    R.boxRot(gx, gy + 0.01, gz - 0.66, 0.05, 0.06, 0.12, [0.12, 0.14, 0.18], 0, 0, 0, 0);
    R.boxRot(gx, gy - 0.14, gz - 0.04, 0.085, 0.26, 0.17, s1, 0.22, 0, 0, 0);
    R.boxRot(gx, gy - 0.10, gz - 0.16, 0.08, 0.21, 0.16, s2, 0.32, 0, 0, 0.08);
    R.boxRot(gx, gy - 0.02, gz + 0.27, 0.095, 0.16, 0.30, [0.12, 0.15, 0.20], 0, 0, 0, 0);
    R.boxRot(gx, gy + 0.115, gz + 0.06, 0.06, 0.06, 0.28, [0.10, 0.12, 0.16], 0, 0, 0, 0);
    R.boxRot(gx, gy + 0.155, gz - 0.02, 0.055, 0.06, 0.15, [0.28, 0.72, 0.95], 0, 0, 0, 0.35);
    // Правая рука на рукояти, левая на цевье
    R.boxRot(gx + 0.02, gy - 0.19, gz + 0.10, 0.16, 0.19, 0.20, glove, 0, 0, 0.1, 0);
    R.boxRot(gx + 0.20, gy - 0.36, gz + 0.22, 0.18, 0.40, 0.20, sleeve, 0.1, 0.25, 0.35, 0);
    R.boxRot(gx - 0.02, gy - 0.07, gz - 0.27, 0.17, 0.16, 0.25, glove, 0, 0.05, -0.15, 0);
    R.boxRot(gx - 0.21, gy - 0.25, gz - 0.16, 0.17, 0.40, 0.20, sleeve, -0.1, -0.22, -0.4, 0);
    if (state.muzzleFlash > 0) {
      R.boxRot(gx, gy + 0.03, gz - 0.77, 0.18, 0.18, 0.22, [1.0, 0.70, 0.22], 0, 0, 0, 0.95);
      R.boxRot(gx, gy + 0.03, gz - 0.89, 0.08, 0.08, 0.22, [1.0, 0.92, 0.70], 0, 0, 0, 1);
    }
  }

  function drawCharacter(r, c, skinId, flash, isRemote) {
    const wid = c.weapon || (state.mode === 'bomb' ? 'pistol' : 'rifle');
    drawHero3D(r, c.x, c.y || 0, c.z, c.yaw || 0, {
      skin: skinId, team: c.team, flash: flash, crouch: !!c.crouch, weapon: wid,
      knife: SAVE.equippedKnife, scale: 1, walk: c.walk || 0
    });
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
    const targets = state.mode === 'online' ? Array.from(state.remotes.values()) : state.bots;
    for (const t of targets) {
      if (!t.alive) continue;
      const ally = t.team === 'ct';
      const enemyTeam = t.team === 't';
      const tp = [t.x, (t.crouch ? 1.78 : 2.12), t.z];
      const hp = M4.project(vp, tp, W, H);
      if (!hp || hp[2] > 75 || hp[0] < -80 || hp[0] > W + 80 || hp[1] < -40 || hp[1] > H + 40) continue;
      const w = clamp(280 / hp[2], 28, 78);
      const alpha = clamp(1.75 - hp[2] / 52, 0.32, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(5,9,14,.72)';
      ctx.fillRect(hp[0] - w / 2 - 1, hp[1] - 1, w + 2, 6);
      ctx.fillStyle = ally ? (t.hp > 50 ? '#38d0ff' : '#ffb14d') : (t.hp > 50 ? '#ff5b67' : '#ffb14d');
      ctx.fillRect(hp[0] - w / 2, hp[1], w * clamp(t.hp / 100, 0, 1), 4);
      ctx.fillStyle = ally ? '#7fe3ff' : (enemyTeam ? '#ff8a7d' : 'rgba(232,240,250,.95)');
      ctx.font = '700 10px Bahnschrift, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 4;
      const label = (t.clan ? '[' + t.clan + '] ' : '') + (t.name || 'Игрок');
      ctx.fillText(label.slice(0, 24), hp[0], hp[1] - 6);
      ctx.restore();
    }

    drawRoundOverlay(ctx, W, H);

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
    if (!renderer.ok) drawWeapon(ctx, W, H); // 2D-фолбэк, если WebGL недоступен; в обычном режиме оружие и руки рисуются в 3D
    // Зимний снег поверх HUD
    const snowT = performance.now() * 0.00012;
    ctx.save();
    for (let i = 0; i < 45; i++) {
      const sx = ((Math.sin(i * 17.13) * 0.5 + 0.5 + Math.sin(snowT * 0.7 + i) * 0.015) * W + W) % W;
      const sy = ((i * 0.173 + snowT * (0.7 + (i % 4) * 0.12)) % 1) * H;
      ctx.globalAlpha = 0.20 + (i % 3) * 0.09;
      ctx.fillStyle = '#eaf6ff';
      ctx.beginPath(); ctx.arc(sx, sy, 1 + (i % 3) * 0.8, 0, TAU); ctx.fill();
    }
    ctx.restore();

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

  function drawRoundOverlay(ctx, W, H) {
    if (state.mode === 'online') return;
    const lines = [];
    if (state.mode === 'bomb' && state.planting && state.planting.t > 0 && state.phase === 'fight') {
      lines.push({ label: 'ЗАКЛАДКА БОМБЫ', frac: clamp(state.planting.t / (state.planting.total || PLANT_TIME), 0, 1), col: '#ff8a3c' });
    }
    if (state.mode === 'bomb' && state.bomb && state.bomb.planted && state.phase === 'fight') {
      const need = state.hasDefuse ? DEFUSE_FAST : DEFUSE_TIME;
      if (state.defuseT > 0) {
        lines.push({ label: 'РАЗМИНИРОВАНИЕ' + (state.hasDefuse ? ' · НАБОР ×2' : ''), frac: clamp(state.defuseT / (state.defuseNeed || need), 0, 1), col: '#5af09a' });
      } else if (!state.dead) {
        const p = state.player;
        if (p && Math.hypot(p.pos.x - state.bomb.x, p.pos.z - state.bomb.z) <= DEFUSE_RADIUS) {
          lines.push({ label: 'УДЕРЖИВАЙТЕ E — РАЗМИНИРОВАНИЕ ' + (state.hasDefuse ? '2 С' : '4 С'), frac: 0, col: '#5af09a', hintOnly: true });
        }
      }
    }
    if (!lines.length) return;
    let y = H * 0.15;
    for (const ln of lines) {
      const bw = Math.min(300, W * 0.55), bx = W / 2 - bw / 2;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '800 12px Bahnschrift, Segoe UI, sans-serif';
      ctx.fillStyle = 'rgba(5,9,14,.72)';
      ctx.fillRect(bx - 2, y - 13, bw + 4, ln.hintOnly ? 26 : 34);
      ctx.fillStyle = ln.col;
      ctx.fillText(ln.label, W / 2, y + 1);
      if (!ln.hintOnly) {
        ctx.fillStyle = 'rgba(255,255,255,.15)';
        ctx.fillRect(bx, y + 8, bw, 7);
        ctx.fillStyle = ln.col;
        ctx.fillRect(bx, y + 8, bw * clamp(ln.frac, 0, 1), 7);
      }
      ctx.restore();
      y += 44;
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
    const wid = state.weapon || 'rifle';
    if (wid === 'knife') { drawKnife(ctx, W, H); return; }
    if (wid === 'pistol') { drawPistol(ctx, W, H); return; }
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

  function drawPistol(ctx, W, H) {
    const p = state.player; if (!p) return;
    const skin = SKINS[SAVE.equipped] || SKINS.ash;
    const ads = state.adsT;
    const scale = clamp(Math.min(W / 1450, H / 760), 0.5, 1.16) * (1 - 0.03 * ads);
    const move = Math.min(1, Math.hypot(p.vx, p.vz) / 5);
    const breathe = Math.sin(performance.now() * 0.0017) * 2.0;
    const swayX = Math.sin(state.bob) * 8 * scale * move;
    const swayY = Math.abs(Math.cos(state.bob)) * 6 * scale * move + breathe * scale * (1 - ads * 0.6);
    const reloadK = p.reload > 0 ? 1 - p.reload / p.reloadTotal : 0;
    const dip = p.reload > 0 ? Math.sin(clamp(reloadK, 0, 1) * Math.PI) * 120 * scale : 0;
    const kick = state.kick;
    const hipX = W * 0.60, hipY = H - 150 * scale;
    const adsX = W / 2 - 80 * scale, adsY = H / 2 + 26 * scale;
    const baseX = lerp(hipX, adsX, ads) + swayX - kick * 10 * scale;
    const baseY = lerp(hipY, adsY, ads) + swayY + dip + kick * 12 * scale;
    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.scale(scale, scale);
    ctx.translate(90, 60);
    ctx.rotate(lerp(-0.03, 0, ads) - kick * 0.03 + (reloadK > 0 ? Math.sin(reloadK * Math.PI) * 0.5 : 0));
    ctx.translate(-90, -60);
    const gBody = ctx.createLinearGradient(0, 0, 190, 140);
    gBody.addColorStop(0, skin.hi); gBody.addColorStop(0.4, skin.c2); gBody.addColorStop(1, skin.c1);
    const gDark = ctx.createLinearGradient(0, 10, 0, 160);
    gDark.addColorStop(0, '#4b5667'); gDark.addColorStop(0.5, '#232a35'); gDark.addColorStop(1, '#0e1218');
    poly(ctx, [14, 66, 52, 60, 44, 150, 10, 156], gDark);
    poly(ctx, [20, 74, 34, 72, 28, 140, 16, 142], 'rgba(255,255,255,.12)');
    poly(ctx, [30, 22, 178, 12, 186, 44, 36, 58], gBody);
    poly(ctx, [42, 27, 168, 18, 170, 26, 44, 36], 'rgba(255,255,255,.24)');
    rr(ctx, 176, 24, 22, 16, 3, gDark);
    ctx.strokeStyle = '#131920'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(58, 62); ctx.quadraticCurveTo(86, 86, 104, 54); ctx.stroke();
    rr(ctx, 46, 12, 12, 10, 2, gDark);
    rr(ctx, 162, 4, 10, 10, 2, gDark);
    ctx.fillStyle = 'rgba(6,10,15,.75)';
    for (let i = 0; i < 5; i++) ctx.fillRect(64 + i * 20, 26 - i * 0.8, 4, 22);
    if (state.muzzleFlash > 0) {
      const a = clamp(state.muzzleFlash / 0.06, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a;
      ctx.translate(204, 30);
      const gr = ctx.createRadialGradient(0, 0, 2, 0, 0, 54);
      gr.addColorStop(0, 'rgba(255,248,214,.98)');
      gr.addColorStop(0.3, 'rgba(255,188,86,.82)');
      gr.addColorStop(1, 'rgba(255,110,20,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(0, 0, 54, 0, TAU); ctx.fill();
      poly(ctx, [-4, 0, 44, -18, 20, -2, 58, 2, 22, 6, 42, 20], 'rgba(255,246,214,.92)');
      ctx.restore();
    }
    ctx.restore();
  }

  function drawKnife(ctx, W, H) {
    const p = state.player; if (!p) return;
    const skin = SKINS[SAVE.equipped] || SKINS.ash;
    const ads = state.adsT;
    const scale = clamp(Math.min(W / 1450, H / 760), 0.5, 1.16);
    const move = Math.min(1, Math.hypot(p.vx, p.vz) / 5);
    const swayX = Math.sin(state.bob) * 12 * scale * move;
    const swayY = Math.abs(Math.cos(state.bob)) * 9 * scale * move;
    const swingT = state.knifeSwing > 0 ? 1 - state.knifeSwing / 0.32 : 0;
    const sw = state.knifeSwing > 0 ? Math.sin(clamp(swingT, 0, 1) * Math.PI) : 0;
    const baseX = W * 0.80 + swayX - sw * 220 * scale;
    const baseY = H - 120 * scale + swayY + sw * 40 * scale;
    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.scale(scale, scale);
    ctx.translate(60, 150);
    ctx.rotate(-0.55 + sw * 1.15 - ads * 0.25);
    ctx.translate(-60, -150);
    poly(ctx, [46, 128, 66, 118, 92, 176, 72, 190], '#141a22');
    poly(ctx, [52, 130, 62, 125, 82, 172, 72, 180], 'rgba(255,255,255,.12)');
    poly(ctx, [64, 108, 110, 96, 112, 114, 68, 128], '#2c333f');
    const gB = ctx.createLinearGradient(80, 110, 250, 20);
    gB.addColorStop(0, '#7c8798'); gB.addColorStop(0.45, '#dfe7f2'); gB.addColorStop(1, '#ffffff');
    poly(ctx, [90, 104, 236, 22, 262, 34, 116, 122], gB);
    poly(ctx, [96, 106, 236, 26, 244, 30, 108, 112], 'rgba(255,255,255,.7)');
    ctx.strokeStyle = skin.c2; ctx.lineWidth = 3; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(104, 100); ctx.lineTo(224, 34); ctx.stroke();
    ctx.globalAlpha = 1;
    if (sw > 0.05) {
      ctx.save();
      ctx.globalAlpha = sw * 0.55;
      ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(60, 150, 150, -1.5, -0.4); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- цикл ---------- */
  function loop(now) {
    if (!state.active) { loopRunning = false; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - state.lastT) / 1000 || 0.016));
    state.lastT = now;
    if (!state.paused && !state.over && !state.buyOpen) update(dt);
    drawWorld();
    drawHud();
    requestAnimationFrame(loop);
  }

  /* ---------- магазин в бою ---------- */
  const BUY_ITEMS = ['rifle', 'pistol', 'knife', 'ammo', 'armor', 'defuse'];

  function buyInfo(id) {
    const p = state.player;
    if (!p || state.mode === 'online') return null;
    const money = state.money;
    if (id === 'rifle') {
      const prim = primaryWeaponId();
      if (state.primaryAvail) {
        const inHand = state.weapon === prim;
        return { price: 0, money: inHand ? 'В РУКАХ' : 'В НАЛИЧИИ', label: inHand ? 'ВИНТОВКА · В РУКАХ' : 'ЭКИПИРОВАТЬ ВИНТОВКУ', disabled: inHand };
      }
      return { price: WEAPONS.rifle.price, money: '◆ ' + WEAPONS.rifle.price, label: 'КУПИТЬ ВИНТОВКУ', disabled: money < WEAPONS.rifle.price };
    }
    if (id === 'pistol') {
      const sl = p.slots && p.slots.pistol ? p.slots.pistol : { ammo: 0, reserve: 0 };
      const full = sl.ammo >= WEAPONS.pistol.mag && sl.reserve >= WEAPONS.pistol.reserve;
      return { price: 300, money: '◆ 300', label: full ? 'ПИСТОЛЕТ · ЭКИПИРОВАТЬ' : 'ПИСТОЛЕТ · ПАТРОНЫ 12/60', disabled: money < 300 || (full && state.weapon === 'pistol') };
    }
    if (id === 'knife') {
      return { price: 200, money: '◆ 200', label: 'БОЕВОЙ НОЖ', disabled: money < 200 || state.weapon === 'knife' };
    }
    if (id === 'ammo') {
      const prim = primaryWeaponId();
      let full = true;
      if (state.primaryAvail && p.slots && p.slots[prim]) {
        const w = WEAPONS[prim], s = p.slots[prim];
        if (s.ammo < w.mag || s.reserve < w.reserve) full = false;
      }
      const sp = p.slots && p.slots.pistol;
      if (sp && (sp.ammo < WEAPONS.pistol.mag || sp.reserve < WEAPONS.pistol.reserve)) full = false;
      return { price: 150, money: '◆ 150', label: 'БОЕПРИПАСЫ · ПОЛНЫЙ БОЕЗАПАС', disabled: money < 150 || full };
    }
    if (id === 'armor') {
      return { price: 500, money: '◆ 500', label: 'БРОНЕЖИЛЕТ · +100', disabled: money < 500 || state.armor >= 100 };
    }
    if (id === 'defuse') {
      if (state.mode !== 'bomb') return null;
      return { price: 400, money: '◆ 400', label: 'НАБОР ДЛЯ РАЗМИНИРОВАНИЯ · ×2', disabled: money < 400 || state.hasDefuse };
    }
    return null;
  }

  function renderBuyList() {
    const list = $('#buyList'); if (!list) return;
    const moneyEl = $('#buyMoney');
    if (moneyEl) moneyEl.textContent = '◆ ' + Math.max(0, Math.round(state.money || 0));
    const html = [];
    for (const id of BUY_ITEMS) {
      const info = buyInfo(id);
      if (!info) continue;
      html.push('<button type="button" class="buy-item" data-buy-id="' + id + '" data-price="' + info.price + '"' + (info.disabled ? ' disabled' : '') + '>' +
        '<span class="bi-name">' + esc(info.label) + '</span>' +
        '<span class="bi-price">' + esc(info.money) + '</span></button>');
    }
    list.innerHTML = html.join('');
  }

  function openBuyMenu() {
    if (state.mode === 'online' || state.buyOpen) return;
    if (!state.active || state.over || state.paused || state.phase !== 'fight' || state.dead) return;
    const menu = $('#buyMenu'); if (!menu) return;
    state.buyOpen = true;
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {};
    state.wantUnlock = true;
    try { if (document.pointerLockElement === worldCv) document.exitPointerLock(); } catch (e) {}
    renderBuyList();
    menu.classList.remove('hidden');
    updateLockUi();
  }

  function closeBuyMenu() {
    if (!state.buyOpen) return;
    state.buyOpen = false;
    const menu = $('#buyMenu'); if (menu) menu.classList.add('hidden');
    state.wantUnlock = false;
    state.lastT = performance.now();
    if (!state.isTouch) lock();
    updateLockUi();
  }

  function buyItem(id) {
    if (!state.buyOpen || state.mode === 'online') return;
    const p = state.player; if (!p) return;
    const info = buyInfo(id);
    if (!info || info.disabled) return;
    if (state.money < info.price) return;
    state.money -= info.price;
    if (id === 'rifle') {
      const prim = primaryWeaponId();
      if (!state.primaryAvail) {
        state.primaryAvail = true;
        p.slots[prim] = { ammo: WEAPONS[prim].mag, reserve: WEAPONS[prim].reserve };
        equipWeapon(prim);
      } else equipWeapon(prim);
    } else if (id === 'pistol') {
      p.slots.pistol = { ammo: WEAPONS.pistol.mag, reserve: WEAPONS.pistol.reserve };
      equipWeapon('pistol');
    } else if (id === 'knife') {
      equipWeapon('knife');
    } else if (id === 'ammo') {
      const prim = primaryWeaponId();
      if (state.primaryAvail) p.slots[prim] = { ammo: WEAPONS[prim].mag, reserve: WEAPONS[prim].reserve };
      p.slots.pistol = { ammo: WEAPONS.pistol.mag, reserve: WEAPONS.pistol.reserve };
      equipWeapon(state.weapon);
    } else if (id === 'armor') {
      state.armor = 100;
    } else if (id === 'defuse') {
      state.hasDefuse = true;
      state.defuseNeed = DEFUSE_FAST;
    }
    Sound.ui();
    renderBuyList();
    updateHudDom();
  }

  /* ---------- ввод ---------- */
  function bindInput() {
    window.addEventListener('keydown', e => {
      const modalOpen = !$('#modal').classList.contains('hidden');
      const hubOpen = !$('#hub').classList.contains('hidden');
      if (e.code === 'Escape') {
        if (modalOpen) { if (typeof closeModal === 'function') closeModal(); return; }
        if (hubOpen) { if (typeof closeHub === 'function') closeHub(); return; }
        if (state.buyOpen) { closeBuyMenu(); e.preventDefault(); return; }
        if (state.active && !state.over) {
          if (state.paused) setPaused(false); else setPaused(true);
          e.preventDefault();
        }
        return;
      }
      if (!state.active || state.over) return;
      if (state.paused) return;
      if (state.buyOpen) {
        if (e.code === 'KeyB' && !e.repeat) { closeBuyMenu(); e.preventDefault(); }
        return;
      }
      state.keys[e.code] = true;
      if (e.code === 'KeyB' && !e.repeat && state.mode !== 'online') { openBuyMenu(); e.preventDefault(); }
      if (e.code === 'KeyR' && !e.repeat) reload();
      if (e.code === 'Digit1' || e.code === 'Numpad1') { if (!e.repeat) { e.preventDefault(); selectSlot(1); } }
      if (e.code === 'Digit2' || e.code === 'Numpad2') { if (!e.repeat) { e.preventDefault(); selectSlot(2); } }
      if (e.code === 'Digit3' || e.code === 'Numpad3') { if (!e.repeat) { e.preventDefault(); selectSlot(3); } }
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) jump(); }
      if (e.code === 'Tab') e.preventDefault();
    });
    window.addEventListener('keyup', e => { state.keys[e.code] = false; });
    window.addEventListener('blur', () => { state.keys = {}; state.mouseDown = false; state.ads = false; });

    worldCv.addEventListener('mousedown', e => {
      if (!state.active || state.over || state.paused || state.isTouch || state.buyOpen) return;
      if (document.pointerLockElement !== worldCv) { lock(); return; }
      if (e.button === 0) { state.mouseDown = true; fire(); }
      else if (e.button === 2) { state.ads = true; }
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) state.mouseDown = false;
      else if (e.button === 2) state.ads = false;
    });
    window.addEventListener('mousemove', e => {
      if (!state.active || state.paused || state.over || state.isTouch || state.buyOpen) return;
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
      play(state.gameMode || 'tdm', state.mapId);
    });
    $('#btnToLobby').addEventListener('click', quit);
    const btnRematch = $('#btnRematch');
    if (btnRematch) btnRematch.addEventListener('click', () => {
      if (state.launching) return;
      hideMatchToast();
      play(state.gameMode || 'tdm', state.mapId);
    });
    const btnMatchLobby = $('#btnMatchLobby');
    if (btnMatchLobby) btnMatchLobby.addEventListener('click', quit);
    const buyCloseBtn = $('#buyClose');
    if (buyCloseBtn) buyCloseBtn.addEventListener('click', closeBuyMenu);
    const buyListEl = $('#buyList');
    if (buyListEl) buyListEl.addEventListener('click', e => {
      const btn = e.target && e.target.closest ? e.target.closest('[data-buy-id]') : null;
      if (!btn || btn.disabled) return;
      buyItem(btn.getAttribute('data-buy-id'));
    });
    const touchShopBtn = $('#touchShop');
    if (touchShopBtn) touchShopBtn.addEventListener('click', e => { e.preventDefault(); openBuyMenu(); });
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
      if (!state.active || state.paused || state.buyOpen) return;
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
    lock, setPaused, fire, reload, applyCrosshair,
    openBuyMenu, closeBuyMenu, buyItem, selectSlot, selectWeapon,
    get player() { return state.player; }
  };
})();

/* публичный отладочный интерфейс (используется автотестами) */
window.SS3 = {
  Game, Net, LobbyScene,
  get SAVE() { return SAVE; },
  SKINS, MAPS
};

