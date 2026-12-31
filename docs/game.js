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

/* ---------- 3D-модели из Blender (models-data.js) ---------- */
function rgb01(hex, fallback) {
  const c = hexToRgb(hex || fallback || '#808890');
  return [c[0] / 255, c[1] / 255, c[2] / 255];
}
function skinPalette(skin) {
  const sk = skin || SKINS.ash;
  return [rgb01(sk.c1, '#39485c'), rgb01(sk.c2, '#4f7396'), rgb01(sk.hi, '#d7e4f2'), [0.075, 0.085, 0.105]];
}
function hslToRgb(h, s, l) {
  h = ((h % 1) + 1) % 1;
  const a = s * Math.min(l, 1 - l);
  const f = n => { const k = (n + h * 12) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}
function rainbowPalette(seed) {
  const t = performance.now() * 0.00045;
  const off = (String(seed || '').length * 17 % 100) / 100;
  const h = t + off;
  const out = [hslToRgb(h, 0.95, 0.55), hslToRgb(h + 0.22, 0.95, 0.68), hslToRgb(h + 0.48, 0.9, 0.80), hslToRgb(h + 0.74, 0.75, 0.16)];
  out.rainbow = true;
  return out;
}
const WEAPON_FACTORY = {
  rifle: { c1: '#14161a', c2: '#7a1f24', c3: '#d9a0a0', c4: '#08090b' },
  ak12: { c1: '#16181c', c2: '#b3202a', c3: '#e8e8e8', c4: '#0a0b0d' },
  awp: { c1: '#2b2f2b', c2: '#b3202a', c3: '#e8ece8', c4: '#111316' },
  m110: { c1: '#b01c28', c2: '#e9eef2', c3: '#ffffff', c4: '#141518' },
  m40: { c1: '#204a66', c2: '#38b6d6', c3: '#eef7fb', c4: '#0f1a24' },
  m4a4: { c1: '#2c4a2a', c2: '#7fbf3a', c3: '#e6f2d8', c4: '#11160f' },
  m4a1: { c1: '#2c4a2a', c2: '#7fbf3a', c3: '#e6f2d8', c4: '#11160f' },
  mp5: { c1: '#b21e2a', c2: '#f2f5f7', c3: '#ffffff', c4: '#15171b' },
  galil: { c1: '#191b1d', c2: '#b6d43a', c3: '#e8f2c8', c4: '#0b0c0d' },
  pistol: { c1: '#1f5f8f', c2: '#6ac7ee', c3: '#d6f3ff', c4: '#0d1116' }
};
function weaponPaletteById(weaponId, skinId) {
  if (typeof SAVE !== 'undefined' && SAVE.adminUnlocked && SAVE.adminRainbow && (!skinId || skinId === 'admin_rainbow')) return rainbowPalette(weaponId || 'weapon');
  if (skinId === 'admin_rainbow') return rainbowPalette(weaponId || 'weapon');
  const sid = skinId || (SAVE.weaponSkins && SAVE.weaponSkins[weaponId]) || 'factory';
  if (sid === 'factory' && WEAPON_FACTORY[weaponId]) { const fp = WEAPON_FACTORY[weaponId]; return [rgb01(fp.c1), rgb01(fp.c2), rgb01(fp.c3), rgb01(fp.c4)]; }
  const sk = (typeof WEAPON_SKINS !== 'undefined' && WEAPON_SKINS[sid]) || (typeof WEAPON_SKINS !== 'undefined' ? WEAPON_SKINS.factory : null);
  if (!sk || sk.admin) return [[0.18, 0.23, 0.30], [0.56, 0.65, 0.74], [0.88, 0.92, 0.96], [0.08, 0.10, 0.13]];
  return [rgb01(sk.c1, '#2f3b4d'), rgb01(sk.c2, '#9fb2c8'), rgb01(sk.c3, '#eef4fb'), rgb01(sk.c4, '#141a22')];
}
function weaponPaletteFor(weaponId) {
  const localSkin = (typeof SAVE !== 'undefined' && SAVE.weaponSkins && SAVE.weaponSkins[weaponId]) || 'factory';
  return weaponPaletteById(weaponId, localSkin);
}
function knifePalette(k) {
  if (typeof SAVE !== 'undefined' && SAVE.adminUnlocked && SAVE.adminRainbow) return rainbowPalette('knife' + ((k && k.type) || ''));
  const kn = k || KNIVES.kitchen_steel;
  return [rgb01(kn.c1, '#7c8798'), rgb01(kn.c2, '#dfe7f2'), [0.90, 0.94, 0.99], rgb01(kn.grip, '#202733')];
}
function gloveTintFor(id) {
  const g = (typeof GLOVES !== 'undefined' && GLOVES[id]) || (typeof GLOVES !== 'undefined' ? GLOVES.gloves_default : null);
  if (typeof SAVE !== 'undefined' && SAVE.adminUnlocked && SAVE.adminRainbow) { const p = rainbowPalette('gloves'); return [p[0][0] * 1.25 + 0.12, p[0][1] * 1.25 + 0.12, p[0][2] * 1.25 + 0.12]; }
  if (!g) return [0.55, 0.6, 0.68];
  const c = rgb01(g.c2, '#313b4a');
  return [c[0] * 1.35 + 0.08, c[1] * 1.35 + 0.08, c[2] * 1.35 + 0.08];
}
function charHitboxes(c) {
  const x = +c.x || 0, y = +c.y || 0, z = +c.z || 0, cr = !!c.crouch;
  return { head: [x, y + (cr ? 1.55 : 1.82), z], headR: 0.28, bodyMin: [x - 0.44, y + 0.02, z - 0.44], bodyMax: [x + 0.44, y + (cr ? 1.28 : 1.54), z + 0.44] };
}
function drawModel(r, key, x, y, z, rx, ry, rz, scale, opts) {
  opts = opts || {};
  const data = window.SS3_MODELS && window.SS3_MODELS[key];
  if (!data || !r || !r.ok) return null;
  const s = scale || 1;
  const pal = opts.palette || null;
  const rb = !!(pal && pal.rainbow);
  if (rb && r.setRainbow) r.setRainbow(true);
  if (pal) r.setPalette(pal[0], pal[1], pal[2], pal[3]);
  const baseRoot = M4.modelEuler(M4.create(), x, y, z, s, s, s, rx || 0, ry || 0, rz || 0);
  const root = M4.create();
  root.set(baseRoot);
  if (opts.spinX || opts.spinY || opts.spinZ) {
    const loc = M4.modelEuler(M4.create(), 0, 0, 0, 1, 1, 1, opts.spinX || 0, opts.spinY || 0, opts.spinZ || 0);
    M4.mul(root, baseRoot, loc);
  }
  // Левая рука, нарисованная на правой стороне: зеркалим кисти по X, чтобы большие пальцы смотрели внутрь
  const mirror = opts.mirrorHands ? -1 : 1;
  const baseHands = mirror === -1 ? M4.modelEuler(M4.create(), x, y, z, s * -1, s, s, rx || 0, ry || 0, rz || 0) : baseRoot;
  const glove = opts.glove && !opts.handsNoGlove ? opts.glove : null;
  let drew = false;
  for (const p of data.parts) {
    const isHands = p.viewOnly || p.name === 'hands';
    if (p.viewOnly && (!opts.hands || opts.replaceHands)) continue;
    // кисти не участвуют в вертушке ножа — вращается только сам нож вокруг шарнира в руке
    let mat = isHands ? baseHands : root;
    const lp = opts.parts && opts.parts[p.name];
    if (lp && !isHands) {
      const loc = M4.modelEuler(M4.create(), 0, 0, 0, 1, 1, 1, lp[0] || 0, lp[1] || 0, lp[2] || 0);
      mat = M4.create();
      M4.mul(mat, root, loc);
    }
    if (isHands && glove) { r.setPalette(glove[0], glove[1], glove[2], glove[3]); if (r.drawModelPart(key, p, mat, glove.tint)) drew = true; if (pal) r.setPalette(pal[0], pal[1], pal[2], pal[3]); }
    else if (r.drawModelPart(key, p, mat)) drew = true;
  }
  if (opts.extraHandsKey && opts.hands && (opts.replaceHands || !data.parts.some(p => p.viewOnly))) {
    const hd = window.SS3_MODELS && window.SS3_MODELS[opts.extraHandsKey];
    const hp = hd && hd.parts.find(p => p.viewOnly || p.name === 'hands');
    if (hp) {
      if (glove) { r.setPalette(glove[0], glove[1], glove[2], glove[3]); r.drawModelPart(opts.extraHandsKey, hp, baseHands, glove.tint); if (pal) r.setPalette(pal[0], pal[1], pal[2], pal[3]); }
      else r.drawModelPart(opts.extraHandsKey, hp, baseHands);
    }
  }
  if (opts.stickers && opts.stickers.length && typeof STICKERS !== 'undefined') {
    const pistol = !!opts.isPistol;
    const slots = pistol
      ? [[-0.05, 0.06, -0.07], [-0.05, 0.06, -0.01], [-0.05, 0.06, 0.05], [-0.05, 0.085, 0.01]]
      : [[-0.075, 0.055, -0.24], [-0.075, 0.055, -0.14], [-0.075, 0.055, -0.04], [-0.075, 0.055, 0.06]];
    const sz = pistol ? 0.06 : 0.078;
    for (let i = 0; i < Math.min(opts.stickers.length, slots.length); i++) {
      const st = STICKERS[opts.stickers[i]]; if (!st) continue;
      const pos = slots[i];
      const c1 = rgb01(st.c1, '#333a44'), c2 = rgb01(st.c2, '#f3f7fc');
      if (r.boxMat) {
        r.boxMat(root, pos[0], pos[1], pos[2], 0.016, sz, sz, c1, 0.42);
        r.boxMat(root, pos[0] - 0.008, pos[1], pos[2], 0.016, sz * 0.62, sz * 0.62, c2, 0.5);
        r.boxMat(root, pos[0] - 0.016, pos[1], pos[2], 0.016, sz * 0.24, sz * 0.24, c1, 0.42);
      }
    }
  }
  if (rb && r.setRainbow) r.setRainbow(false);
  return drew ? root : null;
}
function knifeModelKey(k) {
  if (!k) return 'knife_kitchen';
  if (k.type === 'butterfly') return 'knife_butterfly';
  if (k.type === 'karambit') return 'knife_karambit';
  if (k.type === 'm9') return 'knife_m9';
  if (k.type === 'lollipop') return 'knife_lollipop';
  if (k.type === 'tree') return 'knife_tree';
  return 'knife_kitchen';
}
function gloveDrawParams(id) {
  const gid = id || (typeof SAVE !== 'undefined' && SAVE.equippedGlove) || 'gloves_default';
  const g = (typeof GLOVES !== 'undefined' && GLOVES[gid]) || { c1: '#1c222c', c2: '#313b4a' };
  const c1 = rgb01(g.c1, '#1c222c'), c2 = rgb01(g.c2, '#313b4a');
  return { tint: gloveTintFor(gid), glove: [c1, c2, [Math.min(1, c2[0] * 1.2 + 0.1), Math.min(1, c2[1] * 1.2 + 0.1), Math.min(1, c2[2] * 1.2 + 0.1)], c1] };
}
function weaponStickersFor(weaponId) {
  if (typeof SAVE === 'undefined' || !SAVE.weaponStickers) return [];
  const arr = SAVE.weaponStickers[weaponId];
  return Array.isArray(arr) ? arr.slice(0, MAX_STICKERS_PER_WEAPON) : [];
}

/* ---------- 3D-герой (используется в лобби и в бою) ---------- */
function playerPalette(opts, skin) {
  const flash = !!opts.flash;
  const isDed = skin.id === 'ded_moroz', isSneg = skin.id === 'snegurochka', isElf = skin.id === 'elf';
  if (flash) return [[1, 0.72, 0.5], [0.82, 0.48, 0.3], [1, 0.88, 0.76], [0.75, 0.45, 0.28]];
  if (opts.lobbyLook) return [[0.24, 0.33, 0.20], [0.42, 0.31, 0.18], [0.72, 0.54, 0.42], [0.10, 0.11, 0.12]];
  if (isDed) return [[0.66, 0.055, 0.085], [0.12, 0.08, 0.08], [1.0, 0.82, 0.72], [0.95, 0.94, 0.92]];
  if (isSneg) return [[0.12, 0.36, 0.68], [0.08, 0.16, 0.30], [0.98, 0.86, 0.80], [0.92, 0.96, 1.0]];
  if (isElf) return [[0.10, 0.44, 0.20], [0.07, 0.22, 0.12], [0.98, 0.82, 0.72], [0.96, 0.78, 0.24]];
  if (opts.team === 'ct') return [[0.16, 0.29, 0.45], [0.10, 0.14, 0.21], [0.66, 0.50, 0.40], [0.11, 0.14, 0.19]];
  if (opts.team === 't') return [[0.52, 0.25, 0.13], [0.19, 0.16, 0.13], [0.66, 0.50, 0.40], [0.12, 0.11, 0.10]];
  const c = hexToRgb(skin.c2).map(v => v / 255);
  return [[Math.min(1, c[0] * 0.8 + 0.05), Math.min(1, c[1] * 0.7 + 0.06), Math.min(1, c[2] * 0.7 + 0.08)], [0.13, 0.16, 0.22], [0.66, 0.50, 0.40], [0.10, 0.12, 0.16]];
}
const PLAYER_PIV = {
  torso: [0, 1.03, 0], head: [0, 1.46, 0],
  arm_r_upper: [0.25, 1.40, 0], arm_r_lower: [0.288, 1.12, -0.022], hand_r: [0.272, 0.87, -0.115],
  arm_l_upper: [-0.25, 1.40, 0], arm_l_lower: [-0.288, 1.12, -0.022], hand_l: [-0.272, 0.87, -0.115],
  leg_r_upper: [0.115, 0.945, 0], leg_r_lower: [0.118, 0.535, -0.012], foot_r: [0.115, 0.10, -0.02],
  leg_l_upper: [-0.115, 0.945, 0], leg_l_lower: [-0.118, 0.535, -0.012], foot_l: [-0.115, 0.10, -0.02]
};
const PLAYER_CHAIN = {
  torso: ['torso'], head: ['torso', 'head'],
  arm_r_upper: ['torso', 'arm_r_upper'], arm_r_lower: ['torso', 'arm_r_upper', 'arm_r_lower'], hand_r: ['torso', 'arm_r_upper', 'arm_r_lower', 'hand_r'],
  arm_l_upper: ['torso', 'arm_l_upper'], arm_l_lower: ['torso', 'arm_l_upper', 'arm_l_lower'], hand_l: ['torso', 'arm_l_upper', 'arm_l_lower', 'hand_l'],
  leg_r_upper: ['leg_r_upper'], leg_r_lower: ['leg_r_upper', 'leg_r_lower'], foot_r: ['leg_r_upper', 'leg_r_lower', 'foot_r'],
  leg_l_upper: ['leg_l_upper'], leg_l_lower: ['leg_l_upper', 'leg_l_lower'], foot_l: ['leg_l_upper', 'leg_l_lower', 'foot_l']
};
function m4Mul(a, b) { const o = M4.create(); M4.mul(o, a, b); return o; }
function m4T(p) { return M4.modelEuler(M4.create(), p[0], p[1], p[2], 1, 1, 1, 0, 0, 0); }
function m4R(x, y, z) { return M4.modelEuler(M4.create(), 0, 0, 0, 1, 1, 1, x || 0, y || 0, z || 0); }
function jointMat(base, p, ang) {
  let m = m4Mul(base, m4T(p));
  m = m4Mul(m, m4R(ang[0], ang[1], ang[2]));
  m = m4Mul(m, m4T([-p[0], -p[1], -p[2]]));
  return m;
}
function drawHero3D(r, x, y, z, yaw, opts) {
  opts = opts || {};
  const data = window.SS3_MODELS && window.SS3_MODELS.player;
  const skin = SKINS[opts.skin] || SKINS.ash;
  const sc = opts.scale || 1;
  const crouch = !!opts.crouch;
  const wid = opts.weapon || 'rifle';
  const holdGun = wid !== 'knife';
  const walkPhase = opts.walk || 0;
  const movingK = opts.moving != null ? (opts.moving ? 1 : 0) : (opts.walk ? 1 : 0);
  const A = movingK;
  const now = performance.now() * 0.001;
  const sw = Math.sin(walkPhase), cw = Math.cos(walkPhase);
  const cr = crouch ? 1 : 0;
  const hipR = sw * 0.66 * A + cr * 0.70;
  const hipL = -sw * 0.66 * A + cr * 0.70;
  const kneeR = -Math.max(0, cw) * 1.0 * A - 0.08 - cr * 1.05;
  const kneeL = -Math.max(0, -cw) * 1.0 * A - 0.08 - cr * 1.05;
  const footR = -(hipR + kneeR) * 0.62 + Math.max(0, sw) * 0.18 * A;
  const footL = -(hipL + kneeL) * 0.62 + Math.max(0, -sw) * 0.18 * A;
  let shR, elR, shL, elL;
  if (holdGun) {
    shR = 0.92 + sw * 0.06 * A; elR = 0.74;
    shL = 1.12 - sw * 0.05 * A; elL = 0.96;
  } else {
    shR = -sw * 0.52 * A + 0.16; elR = 0.28 + Math.max(0, -sw) * 0.35 * A;
    shL = sw * 0.52 * A + 0.16; elL = 0.28 + Math.max(0, sw) * 0.35 * A;
  }
  if (crouch) { shR += 0.10; shL += 0.10; }
  const idle = A ? 0 : Math.sin(now * 1.7 + (x + z) * 0.6) * 0.02;
  const torsoRx = 0.035 + A * 0.10 + cr * 0.22 + idle;
  const torsoRz = -sw * 0.045 * A;
  const headRx = -0.05 - A * 0.05 - cr * 0.16;
  const ang = {
    torso: [torsoRx, 0, torsoRz], head: [headRx, 0, 0],
    arm_r_upper: [shR, 0, 0.14], arm_r_lower: [elR, 0, 0], hand_r: [0, 0, 0],
    arm_l_upper: [shL, 0, -0.14], arm_l_lower: [elL, 0, 0], hand_l: [0, 0, 0],
    leg_r_upper: [hipR, 0, 0], leg_r_lower: [kneeR, 0, 0], foot_r: [footR, 0, 0],
    leg_l_upper: [hipL, 0, 0], leg_l_lower: [kneeL, 0, 0], foot_l: [footL, 0, 0]
  };
  const bob = A ? Math.abs(sw) * 0.045 * sc : idle * 0.4;
  const baseY = y + (crouch ? -0.22 * sc : 0) + bob;
  if (!data || !r || !r.ok) return;
  const pal = playerPalette(opts, skin);
  r.setPalette(pal[0], pal[1], pal[2], pal[3]);
  const root = M4.modelEuler(M4.create(), x, baseY, z, sc, sc, sc, 0, -yaw, 0);
  for (const part of data.parts) {
    let mat = root;
    const chain = PLAYER_CHAIN[part.name];
    if (chain) for (const jn of chain) mat = jointMat(mat, PLAYER_PIV[jn], ang[jn] || [0, 0, 0]);
    r.drawModelPart('player', part, mat);
  }
  // Оружие в руках: своя объёмная модель для каждого ствола
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const wpLocal = holdGun ? [0.235, 1.20, -0.30] : [0.265, 0.90, -0.17];
  const wx = x + (cs * wpLocal[0] - sn * wpLocal[2]) * sc;
  const wy = baseY + wpLocal[1] * sc;
  const wz = z + (sn * wpLocal[0] + cs * wpLocal[2]) * sc;
  if (!holdGun) {
    const k = KNIVES[opts.knife] || KNIVES.kitchen_steel;
    drawKnife3D(r, wx, wy, wz, -yaw, k, opts.knifeSwing || 0, opts.anim || walkPhase || 0, 1.0 * sc);
  } else {
    const wd = WEAPONS[wid];
    const mk = weaponModelKey(wid === 'pistol' ? 'pistol' : wid);
    const isP = (wd && wd.cat === 'pistol') || wid === 'pistol';
    const gscale = (isP ? 1.0 : (wd && wd.viewScale || 0.92)) * 0.98 * sc;
    const rxc = (isP ? 0.05 : 0.02) + torsoRx * 0.5;
    drawModel(r, mk, wx, wy, wz, rxc, -yaw, -0.06, gscale, {
      palette: weaponPaletteById(wid, opts.wskin), hands: false,
      stickers: Array.isArray(opts.stickers) ? opts.stickers : (opts.remote ? [] : weaponStickersFor(wid)), isPistol: isP
    });
  }
  // Тень под ногами
  r.boxRot(x, 0.015 * sc, z, 1.05 * sc, 0.03, 1.05 * sc, [0.06, 0.09, 0.13], 0, 0, 0, 0);
}

/* ---------- 3D-нож из Blender: кухонный, бабочка (шарнирные рукояти), керамбит, M9 ---------- */
function drawKnife3D(r, x, y, z, yaw, knife, swing, spin, scale) {
  const k = knife || KNIVES.kitchen_steel;
  const key = knifeModelKey(k);
  const pal = knifePalette(k);
  const sw = swing || 0, sc = scale || 1;
  if (k.type === 'butterfly') {
    // Бабочка в руке раскрыта; удар — обычный взмах без раскрытия рукоятей и без вертушки.
    const idle = spin ? Math.sin(spin * 1.3) * 0.02 : 0;
    const splay = 0.24 + idle;
    return drawModel(r, key, x, y, z, 0.32 - sw * 0.65, yaw, 0.05, sc * 1.05, {
      palette: pal, hands: false,
      parts: { handle_a: [splay, 0, 0], handle_b: [-splay, 0, 0] }
    });
  }
  if (k.type === 'm9') {
    const rx = 0.34 - sw * 1.2 + (spin ? Math.sin(spin * 1.4) * 0.12 : 0);
    return drawModel(r, key, x, y, z, rx, yaw, 0.2, sc * 1.3, { palette: pal, hands: false });
  }
  const rx = (k.type === 'karambit' ? 0.18 : 0.32) - sw * 1.1;
  return drawModel(r, key, x, y, z, rx, yaw, 0.22, sc * 0.95, { palette: pal, hands: false });
}

/* ---------- Зимняя 3D-сцена лобби с игроком в центре ---------- */
const LobbyScene = (() => {
  const canvas = $('#sceneCanvas');
  const renderer = new Renderer(canvas, [0.085, 0.05, 0.22]);
  renderer.skyTop = [0.022, 0.012, 0.075];
  renderer.sun = [0.34, 0.19, 0.66];
  let running = false, t0 = performance.now(), fpsT = 0, frames = 0;

  function drawStars(r, now) {
    const q = (SAVE.settings && SAVE.settings.quality) || 'medium';
    const n = q === 'low' ? 35 : ((r.perfScale || 1) < 0.8 ? 55 : 95);
    for (let i = 0; i < n; i++) {
      const r1 = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
      const r2 = ((Math.sin(i * 78.233) * 12543.159) % 1 + 1) % 1;
      const r3 = ((Math.sin(i * 37.719) * 9876.543) % 1 + 1) % 1;
      const x = (r1 * 2 - 1) * 7.2;
      const y = 0.35 + r2 * 5.8;
      const z = -3.2 - r3 * 10;
      const tw = 0.5 + 0.5 * Math.sin(now * 0.0012 + i * 2.1);
      const sz = 0.006 + r3 * 0.013;
      const col = i % 5 === 0 ? [0.86, 0.74, 1.0] : (i % 5 === 1 ? [0.62, 0.80, 1.0] : [0.95, 0.93, 1.0]);
      r.box(x, y, z, sz, sz, sz, col, 0, 0.25 + 0.25 * tw);
    }
    const twinkle = 0.5 + 0.5 * Math.sin(now * 0.0008);
    r.box(-2.9, 3.5, -7.5, 0.045, 0.045, 0.045, [0.80, 0.60, 1.0], 0, 0.3 + 0.3 * twinkle);
    r.box(3.2, 2.8, -8.5, 0.038, 0.038, 0.038, [0.58, 0.82, 1.0], 0, 0.3 + 0.3 * (1 - twinkle));
  }

  function draw(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - t0) / 1000)); t0 = now;
    renderer.resize();
    if (renderer.ok) {
      const eye = [0, 1.95, 3.25];
      renderer.begin(eye, 0, -0.117, 30.5);
      // Герой по центру, лицом к игроку, медленно поворачивается и держит выбранный нож
      const yaw = Math.PI + Math.sin(now * 0.00035) * 0.2;
      const heroOpts = {
        skin: SAVE.equipped, knife: SAVE.equippedKnife, weapon: 'knife', winter: true,
        scale: 1.12, anim: now * 0.0022
      };
      if (SAVE.equipped === 'ded_moroz') { heroOpts.skin = 'ash'; heroOpts.lobbyLook = true; }
      drawHero3D(renderer, 0, 0.11, 0, yaw, heroOpts);
      drawStars(renderer, now);
    }
    frames++; fpsT += dt;
    if (fpsT > 0.6) {
      const fps = frames / fpsT;
      const el = $('#sceneFps');
      if (el) el.textContent = Math.round(fps) + ' FPS';
      if (fps < 34 && renderer.perfScale > 0.55) { renderer.perfScale = Math.max(0.55, renderer.perfScale - 0.12); document.body.classList.add('low-perf'); }
      else if (fps > 54 && renderer.perfScale < 1) { renderer.perfScale = Math.min(1, renderer.perfScale + 0.05); if (renderer.perfScale >= 0.95) document.body.classList.remove('low-perf'); }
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
  const DEFUSE_TIME = 10;
  const DEFUSE_FAST = 4;
  const MAX_MONEY = 16000;
  const SITE_RADIUS = 2.2;
  const DEFUSE_RADIUS = 2.6;

  const state = {
    active: false, launching: false, paused: false, over: false, phase: 'idle',
    mode: 'tdm', gameMode: 'tdm', mapId: 'core', map: null, player: null,
    bots: [], remotes: new Map(), projectiles: [], tracers: [], impacts: [], popups: [], casings: [],
    round: 1, roundTime: ROUND_TIME, wins: 0, losses: 0, kills: 0, deaths: 0, shots: 0, hits: 0, headshots: 0,
    scoreCT: 0, scoreT: 0, money: 800, armor: 0, hasDefuse: false, primaryAvail: true,
    team: 'ct', primaryId: null, secondaryId: 'usp', grenades: { he: 0, flash: 0, smoke: 0, molotov: 0 },
    roundKills: 0, roundEarned: 0, lastRoundBonus: 0, lastRoundReason: '', roundLog: [],
    inspectT: 0, inspectTotal: 1.25, scoreboardOpen: false, spectating: null, spectateIndex: 0,
    bombHeld: false, bombSelected: false, plantT: 0, liveGrenades: [], smokes: [], fires: [], flashT: 0, grenadeCd: 0, fireTick: 0,
    weapon: 'rifle', buyOpen: false, bomb: null, bombSite: null, planting: null, defuseT: 0, defuseNeed: DEFUSE_TIME, defusing: false,
    flowField: null, knifeSwing: 0, matchEnded: false, roundToastTimer: 0,
    target: TARGET_ONLINE, onlineTime: 0, roundOver: false, dead: false, respawnAt: 0, deathBy: '',
    keys: {}, mouseDown: false, ads: false, adsTouch: false, adsT: 0,
    touchMove: { x: 0, y: 0 }, touchCrouch: false,
    pointerLocked: false, wantUnlock: false, isTouch: false,
    recoil: 0, recoilYaw: 0, kick: 0, shake: 0, hitMarker: 0, hitKill: 0,
    bob: 0, damageFlash: 0, fireCd: 0, stepT: 0, muzzleFlash: 0, netAcc: 0, saveAcc: 0,
    interTimer: 0, lastT: 0, isPausedFromLock: false,
    roomMode: 'ffa', teamWins: 0, teamLosses: 0, totalKills: 0, totalDeaths: 0, teamRoundActive: false, duelRecorded: false,
    vpCache: null, eyeCache: [0, 0, 0], W: 0, H: 0
  };

  /* ---------- создание сущностей ---------- */
  function makePlayer(map) {
    const sp = map.spawns[0] || { x: 0, z: 16, yaw: 0 };
    return {
      pos: { x: sp.x, y: 0, z: sp.z }, vx: 0, vz: 0, vy: 0,
      yaw: sp.yaw || 0, pitch: 0, hp: 100, maxHp: 100,
      ammo: 12, mag: 12, reserve: 48, maxReserve: 48,
      slots: { knife: { ammo: 0, reserve: 0 } },
      reload: 0, reloadTotal: 1.2, crouch: false, onGround: true, eye: 1.62, ads: false
    };
  }

  /* ---------- команда, оружие: слоты и переключение ---------- */
  function enemyTeam() { return state.team === 'ct' ? 't' : 'ct'; }
  function primaryWeaponId() {
    return state.primaryId && WEAPONS[state.primaryId] ? state.primaryId : null;
  }
  function secondaryWeaponId() {
    if (state.secondaryId && WEAPONS[state.secondaryId]) return state.secondaryId;
    return teamDefaultPistol(state.team);
  }
  function weaponAvailable(id) {
    if (!WEAPONS[id]) return false;
    if (id === 'knife') return true;
    if (id === 'rifle') return id === primaryWeaponId();
    if (id === 'pistol') return id === secondaryWeaponId();
    if (WEAPONS[id].cat === 'pistol') return id === secondaryWeaponId();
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
    p.maxReserve = w.reserve;
    state.muzzleFlash = 0; state.knifeSwing = 0; state.inspectT = 0;
    state.ads = false; state.adsTouch = false;
    const ta = $('#tAds'); if (ta) ta.classList.remove('ads-on');
  }
  function selectWeapon(id, silent) {
    const p = state.player; if (!p) return false;
    if (id === 'pistol') id = secondaryWeaponId();
    if (id === 'rifle') id = primaryWeaponId() || 'rifle';
    if (!weaponAvailable(id)) return false;
    if (state.weapon === id) { const w = WEAPONS[id]; p.mag = w.mag; p.reloadTotal = w.reload || 1; return true; }
    equipWeapon(id);
    if (!silent) Sound.ui();
    return true;
  }
  function selectSlot(n) {
    if (!state.active || state.over || state.paused || state.buyOpen || state.phase !== 'fight' || state.dead) return false;
    let id = null;
    if (n === 1) id = primaryWeaponId();
    else if (n === 2) id = secondaryWeaponId();
    else if (n === 3) id = 'knife';
    if (id && WEAPONS[id]) return selectWeapon(id, false);
    return false;
  }
  function initPlayerLoadout(p) {
    const sec = secondaryWeaponId();
    const prim = primaryWeaponId();
    p.slots = { knife: { ammo: 0, reserve: 0 } };
    if (prim && WEAPONS[prim]) p.slots[prim] = { ammo: WEAPONS[prim].mag, reserve: WEAPONS[prim].reserve };
    if (sec && WEAPONS[sec]) p.slots[sec] = { ammo: WEAPONS[sec].mag, reserve: WEAPONS[sec].reserve };
    const start = (prim && state.primaryAvail && WEAPONS[prim]) ? prim : (WEAPONS[sec] ? sec : 'knife');
    state.weapon = ''; state.bombSelected = false;
    equipWeapon(start);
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
      crouch: !!p.crouch, hitFlash: 0, deadT: 0,
      weapon: (p.weapon && (WEAPONS[p.weapon] || p.weapon === 'knife')) ? p.weapon : 'rifle',
      knife: (p.knife && KNIVES[p.knife]) ? p.knife : 'kitchen_steel',
      wskin: (p.wskin && WEAPON_SKINS[p.wskin]) ? p.wskin : 'factory',
      ping: Math.round(+p.ping || 0)
    };
  }

  function botSpawnPoints(map) {
    return map.spawns.map(s => ({ x: s.x, z: s.z, yaw: s.yaw }));
  }

  const BOT_SKINS = ['ded_moroz', 'ded_moroz', 'ded_moroz', 'ded_moroz', 'ded_moroz'];

  function makeBot(id, team, x, z, lookX, lookZ, idx) {
    const prefix = team === 'ct' ? 'СПЕЦНАЗ-0' : 'ТЕРРОРИСТ-0';
    const name = prefix + (idx + 1);
    const weapons = team === 'ct' ? ['m4a4', 'm4a1', 'mp5', 'awp', 'm16'] : ['ak12', 'galil', 'mp5', 'awp', 'val'];
    return {
      id, name, team, x, z, spawnX: x, spawnZ: z, y: 0, yaw: Math.atan2(lookX - x, -(lookZ - z)),
      hp: 100, maxHp: 100, alive: true, deadT: 0, hitFlash: 0,
      fireCd: rnd(0.4, 0.8), react: rnd(0.22, 0.52), strafe: Math.random() < 0.5 ? 1 : -1,
      speed: 3.0 + Math.random() * 1.0, wp: null, wpT: 0, stuckT: 0, lx: x, lz: z,
      jumpVy: 0, onGround: true, jumpCd: rnd(0.6, 1.8), crouch: false, crouchT: rnd(0.5, 1.5),
      burstLeft: 0, burstCd: rnd(0.2, 0.6), aimErr: rnd(0.02, 0.12),
      skin: 'ded_moroz',
      weapon: weapons[(idx + id) % weapons.length],
      kills: 0, deaths: 0, money: 800 + idx * 450,
      armor: (id % 2) * 50, bought: ['', 'броня', 'броня · дым', 'броня · флеш'][id % 4],
      stun: 0, defuseT: 0,
      bomb: false, plantT: 0, planting: false
    };
  }

  function botCountsFor(mode) {
    if (mode === 'allies') return { enemies: 2, allies: 1 };
    if (mode === 'tsarev') return { enemies: 5, allies: 3 };
    if (mode === 'duel') return { enemies: 1, allies: 0 };
    if (mode === 'bomb') return { enemies: 3, allies: 1 };
    if (mode === 'online') {
      const rm = state.roomMode;
      if (rm === 'allies') return { enemies: 2, allies: 0 };
      if (rm === 'tsarev') return { enemies: 5, allies: 3 };
      return { enemies: 0, allies: 0 };
    }
    return { enemies: 3, allies: 1 };
  }
  function spawnTeamBots(map, mode) {
    const p = state.player;
    const counts = botCountsFor(mode);
    if (!counts.enemies && !counts.allies) return [];
    const pts = botSpawnPoints(map);
    const far = pts.slice().sort((a, b) =>
      Math.hypot(b.x - p.pos.x, b.z - p.pos.z) - Math.hypot(a.x - p.pos.x, a.z - p.pos.z));
    const near = pts.slice().sort((a, b) =>
      Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z));
    const bots = [];
    const foe = enemyTeam();
    for (let i = 0; i < counts.enemies; i++) {
      const sp = far[(i + 1) % far.length];
      let x = sp.x + rnd(-0.8, 0.8), z = sp.z + rnd(-0.8, 0.8);
      if (!validSpot(map, x, z, 0.45)) { x = sp.x; z = sp.z; }
      bots.push(makeBot(bots.length, foe, x, z, p.pos.x, p.pos.z, i));
    }
    for (let i = 0; i < counts.allies; i++) {
      const sp = near[(i + 1) % near.length] || near[0];
      let x = sp.x + rnd(-0.6, 0.6), z = sp.z + rnd(-0.6, 0.6);
      if (!validSpot(map, x, z, 0.45)) { x = sp.x; z = sp.z; }
      bots.push(makeBot(bots.length, state.team, x, z, p.pos.x, p.pos.z, 3 + i));
    }
    return bots;
  }

  function reassignBomb() {
    if (state.mode !== 'bomb' || state.bomb) return;
    if (state.team === 't' && state.bombHeld && !state.dead) return;
    const ts = state.bots.filter(b => b.alive && b.team === 't');
    if (!ts.length) return;
    const site = state.bombSite || { x: 0, z: 0 };
    ts.sort((a, b) => Math.hypot(a.x - site.x, a.z - site.z) - Math.hypot(b.x - site.x, b.z - site.z));
    ts[0].bomb = true; ts[0].plantT = 0;
  }

  /* ---------- точка закладки бомбы и поле маршрутов ---------- */
  const BOMB_SITES = { core: { x: 14, z: -12 }, port: { x: 15, z: 0 }, dunes: { x: 14, z: 10 } };
  function mapBombSites(map) {
    if (map && Array.isArray(map.sites) && map.sites.length) return map.sites.map(s => ({ id: s.id || 'A', x: s.x, z: s.z }));
    const pref = (map && BOMB_SITES[map.id]) || { x: 0, z: 0 };
    return [{ id: 'A', x: pref.x, z: pref.z }];
  }
  function pickBombSite(map) {
    const list = mapBombSites(map);
    const picked = list[Math.floor(Math.random() * list.length)] || { id: 'A', x: 0, z: 0 };
    const pref = picked;
    if (validSpot(map, pref.x, pref.z, 0.8)) return { id: pref.id || 'A', x: pref.x, z: pref.z };
    let best = null, bd = Infinity;
    for (let dx = -10; dx <= 10; dx += 0.5) {
      for (let dz = -10; dz <= 10; dz += 0.5) {
        const x = pref.x + dx, z = pref.z + dz;
        if (!validSpot(map, x, z, 0.8)) continue;
        const d = Math.hypot(dx, dz);
        if (d < bd) { bd = d; best = { x, z }; }
      }
    }
    return best ? { id: pref.id || 'A', x: best.x, z: best.z } : { id: pref.id || 'A', x: pref.x, z: pref.z };
  }

  function buildFlowField(map, tx, tz, cellOpt) {
    const size = map.size, cell = cellOpt || 1.0, n = Math.ceil(size * 2 / cell), origin = -size;
    const dist = new Float32Array(n * n).fill(Infinity);
    const walk = new Uint8Array(n * n);
    const isMaze = !!(map.meta && map.meta.id === 'maze');
    const limMap = size - 1.5;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = origin + (i + 0.5) * cell, z = origin + (j + 0.5) * cell;
        if (Math.abs(x) > limMap || Math.abs(z) > limMap) continue;
        let ok = true;
        if (isMaze) {
          for (let bi = 0; bi < map.boxes.length; bi++) {
            const b = map.boxes[bi];
            if (b.dead) continue;
            if (Math.abs(x - b.x) < b.w / 2 + 0.72 && Math.abs(z - b.z) < b.d / 2 + 0.72) { ok = false; break; }
          }
        } else ok = validSpot(map, x, z, 0.55);
        if (ok) walk[j * n + i] = 1;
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

  /* ---------- экран загрузки карты ---------- */
  function drawMapPreview(mapId) {
    const cv = $('#loadPreview'); if (!cv) return;
    const ctx = cv.getContext('2d'); const W = cv.width, H = cv.height;
    const meta = MAPS[mapId] || MAPS.core; const api = (typeof Shared !== 'undefined') ? Shared : window.SS3Shared;
    let map = null; try { map = api.buildMap(mapId); } catch (e) {}
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2b1a70'); g.addColorStop(0.5, '#1a1048'); g.addColorStop(1, '#0b0726');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(170,150,255,.16)'; ctx.lineWidth = 1;
    for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.moveTo(i * W / 10, 0); ctx.lineTo(i * W / 10, H); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i * H / 10); ctx.lineTo(W, i * H / 10); ctx.stroke(); }
    if (map && map.boxes && map.size) {
      const sc = Math.min(W, H) * 0.44 / map.size;
      for (const b of map.boxes) {
        if (b.kind === 'wall' || b.kind === 'block' || b.kind === 'crate' || b.kind === 'container' || b.kind === 'stone') {
          const c = b.color || [0.4, 0.35, 0.7];
          ctx.fillStyle = 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',.72)';
          ctx.fillRect(W / 2 + b.x * sc - b.w * sc / 2, H / 2 + b.z * sc - b.d * sc / 2, Math.max(1, b.w * sc), Math.max(1, b.d * sc));
        }
      }
      if (meta.exit) { ctx.fillStyle = '#6cf09a'; ctx.beginPath(); ctx.arc(W / 2 + meta.exit.x * sc, H / 2 + meta.exit.z * sc, 7, 0, 6.283); ctx.fill(); }
      if (meta.start) { ctx.fillStyle = '#ffb357'; ctx.beginPath(); ctx.arc(W / 2 + meta.start.x * sc, H / 2 + meta.start.z * sc, 6, 0, 6.283); ctx.fill(); }
    } else { ctx.fillStyle = 'rgba(190,175,255,.5)'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText((meta.name || '').toUpperCase(), W / 2, H / 2); }
    ctx.strokeStyle = 'rgba(180,165,255,.45)'; ctx.lineWidth = 2; ctx.strokeRect(8, 8, W - 16, H - 16);
  }
  async function showMapLoading(mapId) {
    const meta = MAPS[mapId] || MAPS.core;
    const name = $('#loadMapName'), desc = $('#loadMapDesc'), rounds = $('#loadMapRounds'), size = $('#loadMapSize');
    if (name) name.textContent = meta.name || 'КАРТА';
    if (desc) desc.textContent = meta.desc || '';
    if (rounds) rounds.textContent = 'РАУНДОВ ДО ПОБЕДЫ: ' + (WINS_NEEDED || 5) + ' · ИГРОКОВ: до ' + (meta.maxPlayers || 12);
    if (size) size.textContent = (meta.sub || '') + ' · ' + (meta.tag || '');
    drawMapPreview(mapId);
    const bar = $('#loadMapBar'), pct = $('#loadMapPct'), step = $('#loadingSub');
    const steps = ['Загрузка данных карты…', 'Построение геометрии…', 'Расстановка укрытий…', 'Синхронизация с сервером…', 'Готово к бою!'];
    for (let i = 0; i <= 100; i += 4) {
      if (bar) bar.style.width = i + '%';
      if (pct) pct.textContent = i + '%';
      if (step) step.textContent = steps[Math.min(steps.length - 1, Math.floor(i / 21))];
      await delay(90);
    }
  }

  /* ---------- запуск матча ---------- */
  async function play(mode, mapId, opts) {
    if (state.launching || (state.active && !state.over)) return;
    state.launching = true;
    opts = opts || {};
    const SOLO_MODES = ['bomb', 'allies', 'tsarev', 'duel', 'escape'];
    mode = mode === 'online' ? 'online' : (SOLO_MODES.includes(mode) ? mode : 'tdm');
    if (mode === 'tsarev' && !MAPS[mapId]) mapId = 'sandstone';
    if (mode === 'escape') mapId = 'maze';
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
    const loadPromise = showMapLoading(mapId);

    let joined = null, actualMode = mode, actualMapId = mapId;
    if (mode === 'online') {
      $('#loadingSub').textContent = 'подключение к единой сети…';
      const ok = await Net.waitOnline(7000);
      if (ok) {
        try {
          const jopts = {};
          const cm = (opts.create && opts.create.mode) || opts.mode || opts.roomMode || '';
          if (['duel', 'allies', 'tsarev', 'custom', 'ffa'].includes(cm)) jopts.mode = cm;
          const mp = (opts.create && opts.create.maxPlayers) || opts.maxPlayers;
          if (mp) jopts.maxPlayers = +mp;
          if (opts.create && opts.create.name) jopts.name = opts.create.name;
          else if (opts.name) jopts.name = opts.name;
          joined = await Net.join(mapId, jopts);
        }
        catch (e) { toast('Единая сеть временно недоступна — запускаю бой с ботами', 3200, 'bad'); }
      } else {
        toast('Единая сеть временно недоступна — запускаю бой с ботами', 3400, 'bad');
      }
      if (joined && MAPS[joined.map]) actualMapId = joined.map;
      if (!joined) actualMode = 'tdm';
      $('#loadingSub').textContent = 'подготовка карты «' + MAPS[actualMapId].name + '»…';
    }
    await loadPromise;
    loading.classList.add('hidden');
    state.launching = false;
    initMatch({ mode: actualMode, mapId: actualMapId, joined });
  }

  function initMatch(opts) {
    const mapId = MAPS[opts.mapId] ? opts.mapId : 'core';
    clearTimeout(state.interTimer); clearTimeout(state.roundToastTimer);
    state.mapId = mapId;
    state.map = buildMap(mapId);
    if (state.map && state.map.boxes) for (const bx of state.map.boxes) if (bx.kind === 'barrel') { bx.dead = false; bx.hp = 2; }
    const IMODES = ['bomb', 'allies', 'tsarev', 'duel', 'escape'];
    state.mode = opts.mode === 'online' ? 'online' : (IMODES.includes(opts.mode) ? opts.mode : 'tdm');
    state.gameMode = state.mode;
    state.roomMode = 'ffa';
    state.team = state.mode === 'online' ? 'ct' : (state.mode === 'bomb' ? 't' : (state.mode === 'tdm' ? (SAVE.side === 't' ? 't' : 'ct') : 'ct'));
    state.teamWins = 0; state.teamLosses = 0; state.totalKills = 0; state.totalDeaths = 0; state.teamRoundActive = false; state.duelRecorded = false;
    state.primaryId = null;
    state.secondaryId = teamDefaultPistol(state.team);
    state.grenades = { he: 0, flash: 0, smoke: 0, molotov: 0 };
    state.roundKills = 0; state.roundEarned = 0; state.lastRoundBonus = 0; state.lastRoundReason = ''; state.roundLog = [];
    state.inspectT = 0; state.inspectTotal = 1.25; state.scoreboardOpen = false; state.spectating = null; state.spectateIndex = 0;
    state.bombHeld = false; state.plantT = 0; state.liveGrenades = []; state.smokes = []; state.fires = []; state.flashT = 0; state.grenadeCd = 0;
    renderer.setLook(state.map.meta);
    state.player = makePlayer(state.map);
    state.bots = []; state.remotes.clear();
    state.projectiles = []; state.tracers = []; state.impacts = []; state.popups = []; state.casings = [];
    state.active = true; state.paused = false; state.over = false; state.phase = 'fight';
    state.round = 1; state.roundTime = ROUND_TIME; state.wins = 0; state.losses = 0;
    state.scoreCT = 0; state.scoreT = 0; state.money = 800; state.armor = 0; state.hasDefuse = false;
    state.primaryAvail = false;
    state.weapon = secondaryWeaponId(); state.buyOpen = false; state.bomb = null; state.planting = null;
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
    const spEl = $('#scoreboard'); if (spEl) spEl.classList.add('hidden');
    const specEl = $('#spectateOverlay'); if (specEl) specEl.classList.add('hidden');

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
    const bh = $('#buyHint'); if (bh) bh.classList.remove('hidden');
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
    state.bomb = null; state.planting = null; state.defuseT = 0; state.defusing = false; state.bombHeld = false; state.plantT = 0;
    state.defuseNeed = state.hasDefuse ? DEFUSE_FAST : DEFUSE_TIME;
    state.dead = false; state.deathBy = ''; state.respawnAt = 0; state.spectating = null; state.spectateIndex = 0;
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {};
    state.recoil = 0; state.recoilYaw = 0; state.kick = 0; state.shake = 0; state.damageFlash = 0;
    state.hitMarker = 0; state.hitKill = 0; state.muzzleFlash = 0; state.fireCd = 0; state.knifeSwing = 0;
    state.inspectT = 0; state.roundKills = 0; state.roundEarned = 0; state.flashT = 0; state.grenadeCd = 0;
    state.liveGrenades = []; state.smokes = []; state.fires = [];
    state.projectiles = []; state.tracers = []; state.impacts = []; state.popups = []; state.casings = [];
    const sp = map.spawns[0] || { x: 0, z: 16, yaw: 0 };
    p.pos.x = sp.x; p.pos.z = sp.z; p.pos.y = 0; p.vx = 0; p.vz = 0; p.vy = 0;
    p.yaw = sp.yaw || 0; p.pitch = 0; p.hp = p.maxHp; p.eye = 1.62; p.crouch = false; p.onGround = true;
    initPlayerLoadout(p);
    state.bots = spawnTeamBots(map, state.mode);
    state.escapeExit = null;
    if (state.mode === 'escape') {
      const mm = map.meta || {};
      const st = mm.start || { x: -90, z: 90 };
      state.escapeExit = mm.exit || { x: 90, z: -90 };
      p.pos.x = st.x; p.pos.z = st.z; p.yaw = 0;
      const boss = makeBot(0, 't', st.x + 2.6, st.z - 2.6, st.x, st.z, 0);
      if (!validSpot(map, boss.x, boss.z, 0.55)) { boss.x = st.x; boss.z = st.z; }
      boss.name = 'СНЕГУРОЧКА'; boss.skin = 'snegurochka'; boss.weapon = 'knife'; boss.knife = 'm9_steel';
      boss.hp = boss.maxHp = 500; boss.speed = 4.65; boss.boss = true; boss.chase = true; boss.team = 't';
      boss.attackCd = 0; boss.knifeSwing = 0; boss.crouch = false; boss.armor = 0; boss.bought = 'нож M9';
      state.bots = [boss];
      state.escapeFlow = null; state.escapeFlowT = 0;
      state.exitFlow = buildFlowField(map, state.escapeExit.x, state.escapeExit.z, 2.0);
    }
    state.flowField = null;
    if (state.mode === 'bomb') {
      state.bombSite = pickBombSite(map);
      state.flowField = buildFlowField(map, state.bombSite.x, state.bombSite.z);
      if (state.team === 't') state.bombHeld = true;
      else {
        const ts = state.bots.filter(b => b.team === 't');
        if (ts.length) { ts[0].bomb = true; ts[0].plantT = 0; }
      }
    }
    let sub;
    if (state.mode === 'bomb') sub = state.team === 't' ? 'заложите бомбу на точке или устраните спецназ (E — закладка)' : 'защитите точку и разминируйте бомбу (E — разминирование)';
    else if (state.mode === 'allies') sub = 'Союзники 2×2 · калибровка · до ' + WINS_NEEDED + ' побед';
    else if (state.mode === 'tsarev') sub = 'Царёвы 5×5 · калибровка · до ' + WINS_NEEDED + ' побед';
    else if (state.mode === 'duel') sub = 'Дуэль 1×1 · калибровка · до ' + WINS_NEEDED + ' побед';
    else if (state.mode === 'escape') sub = 'ПОБЕГ ОТ СНЕГУРОЧКИ · бегите к зелёному выходу, она гонится с ножом';
    else sub = 'уничтожьте противников · ' + WINS_NEEDED + ' побед';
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
    state.team = 'ct';
    state.primaryId = null; state.secondaryId = 'usp'; state.primaryAvail = false;
    state.grenades = { he: 0, flash: 0, smoke: 0, molotov: 0 };
    state.armor = 0; state.hasDefuse = false; state.money = 800;
    state.roundKills = 0; state.roundEarned = 0; state.lastRoundBonus = 0; state.lastRoundReason = ''; state.roundLog = [];
    state.round = 1;
    initPlayerLoadout(p);
    state.target = +joined.target || TARGET_ONLINE;
    state.kills = +you.kills || 0;
    state.deaths = +you.deaths || 0;
    state.remotes.clear();
    (joined.players || []).forEach(sp => { if (sp && sp.id && sp.id !== Net.id) state.remotes.set(sp.id, makeRemote(sp)); });
    const lobbyMode = (joined.lobby && joined.lobby.mode) || 'ffa';
    state.roomMode = lobbyMode;
    state.teamWins = 0; state.teamLosses = 0; state.totalKills = 0; state.totalDeaths = 0; state.duelRecorded = false;
    state.round = 1; state.roundOver = false; state.teamRoundActive = false;
    const teamRoom = lobbyMode === 'allies' || lobbyMode === 'tsarev';
    if (teamRoom) {
      state.team = 'ct';
      if (state.player) { state.player.hp = state.player.maxHp; state.player.pos.y = 0; }
      state.bots = spawnTeamBots(state.map, 'online');
      state.teamRoundActive = true;
      initPlayerLoadout(p);
      state.kills = 0; state.deaths = 0; state.dead = false;
    }
    if (joined.lobby) {
      const l = joined.lobby;
      const title = l.mode === 'duel' ? 'ДУЭЛЬ 1×1' : (l.mode === 'allies' ? 'СОЮЗНИКИ 2×2' : (l.mode === 'tsarev' ? 'ЦАРЁВЫ 5×5' : 'ЛОББИ'));
      let sub;
      if (l.mode === 'duel') sub = 'калибровка 1×1 · до ' + state.target + ' убийств';
      else if (l.mode === 'allies') sub = 'вы с другом против 2 ботов · до ' + WINS_NEEDED + ' побед';
      else if (l.mode === 'tsarev') sub = '5×5 · Сэндстоун · до ' + WINS_NEEDED + ' побед';
      else sub = 'до ' + state.target + ' убийств · игроков ' + (state.remotes.size + 1) + '/' + (l.maxPlayers || 12);
      banner(title + (l.name ? ' · ' + l.name : ''), sub, '');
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
    const wskin = SAVE.adminUnlocked && SAVE.adminRainbow ? 'admin_rainbow' : ((SAVE.weaponSkins && SAVE.weaponSkins[state.weapon]) || 'factory');
    Net.send({
      t: 'input', x: +p.pos.x.toFixed(3), z: +p.pos.z.toFixed(3), y: +p.pos.y.toFixed(3),
      yaw: +a.yaw.toFixed(4), pitch: +a.pitch.toFixed(4), crouch: !!p.crouch,
      weapon: state.weapon, knife: SAVE.equippedKnife || 'kitchen_steel', wskin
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
          if (sp.weapon && (WEAPONS[sp.weapon] || sp.weapon === 'knife')) rp.weapon = sp.weapon;
          if (sp.knife && KNIVES[sp.knife]) rp.knife = sp.knife;
          if (sp.wskin && WEAPON_SKINS[sp.wskin]) rp.wskin = sp.wskin;
          if (sp.ping != null) rp.ping = Math.round(+sp.ping || 0);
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
          state.roundKills = (state.roundKills || 0) + 1;
          state.money = Math.min(MAX_MONEY, (state.money || 0) + 300);
          state.roundEarned = (state.roundEarned || 0) + 300;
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
        if ((state.roomMode === 'allies' || state.roomMode === 'tsarev') && !state.teamRoundActive) {
          p.hp = p.maxHp; sendNetInput(); break;
        }
        p.pos.x = +m.x || p.pos.x; p.pos.z = +m.z || p.pos.z; p.pos.y = 0;
        if (Number.isFinite(+m.yaw)) p.yaw = +m.yaw;
        p.pitch = 0; p.vy = 0; p.hp = m.hp == null ? 100 : +m.hp;
        p.reload = 0; p.vx = 0; p.vz = 0; initPlayerLoadout(p);
        state.damageFlash = 0; state.recoil = 0; state.recoilYaw = 0; state.inspectT = 0;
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
        state.roundOver = true; state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {}; state.buyOpen = false;
        const bonus = ROUND_INCOME;
        state.money = Math.min(MAX_MONEY, (state.money || 0) + bonus);
        state.roundEarned = (state.roundEarned || 0) + bonus;
        state.lastRoundBonus = bonus; state.lastRoundReason = 'онлайн-раунд';
        state.roundLog.push({ round: state.round, bonus, kills: state.roundKills, earned: state.roundEarned, reason: 'онлайн-раунд' });
        feed('РАУНД ' + state.round + ': <b>+$' + bonus + '</b> за раунд · киллы +$' + Math.max(0, state.roundEarned - bonus), false);
        let duelCalib = '';
        if (state.roomMode === 'duel' && !state.duelRecorded) {
          state.duelRecorded = true;
          const won = m.winnerId === Net.id || (m.winnerName && m.winnerName === (SAVE.name || 'Игрок'));
          const kd = state.deaths ? state.kills / state.deaths : (state.kills || 1);
          const res = calibRecord('duel', won, kd);
          if (res && res.awarded) { const rk = calibRankById(res.awarded); duelCalib = ' · КАЛИБРОВКА ЗАВЕРШЕНА · РАНГ: ' + (rk ? rk.name : res.awarded); }
          else if (res) duelCalib = ' · КАЛИБРОВКА ДУЭЛИ: ' + res.w + ' побед / ' + res.l + ' поражений из ' + CALIB_GAMES;
          if (typeof renderProfile === 'function') renderProfile();
        }
        banner('РАУНД ЗАВЕРШЁН', (m.winnerName || 'Победитель') + ' набирает ' + state.target + ' убийств · +$' + bonus + duelCalib, 'win');
        if (duelCalib) toast((m.winnerId === Net.id ? 'Вы победили в дуэли' : 'Вы проиграли дуэль') + duelCalib, 4200, 'ok');
        Sound.roundWin();
        break;
      }
      case 'round_start': {
        state.roundOver = false; state.dead = false; state.deathBy = ''; state.respawnAt = 0; state.duelRecorded = false;
        state.kills = 0; state.deaths = 0;
        state.round = (state.round || 1) + 1; state.roundKills = 0; state.roundEarned = 0;
        state.target = +m.target || state.target;
        p.hp = p.maxHp; p.reload = 0; initPlayerLoadout(p);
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
    const a = aimAngles();
    const cosP = Math.cos(a.pitch);
    const dir = [Math.sin(a.yaw) * cosP, Math.sin(a.pitch), -Math.cos(a.yaw) * cosP];
    const eye = [p.pos.x, p.pos.y + p.eye, p.pos.z];
    if (state.mode === 'online') {
      if (Net.status === 'online') {
        sendNetInput();
        Net.send({ t: 'shoot', dir: [+dir[0].toFixed(5), +dir[1].toFixed(5), +dir[2].toFixed(5)], weapon: 'knife' });
      }
      return;
    }
    let best = null, bestD = 1e9, headHit = false;
    for (const b of state.bots) {
      if (!b.alive || b.team === state.team) continue;
      const d = Math.hypot(b.x - p.pos.x, b.z - p.pos.z);
      if (d > w.range + 0.6) continue;
      const hb = charHitboxes(b);
      const chest = [b.x, (hb.bodyMin[1] + hb.bodyMax[1]) * 0.5, b.z];
      const toC = [chest[0] - eye[0], chest[1] - eye[1], chest[2] - eye[2]];
      const dl = Math.hypot(toC[0], toC[1], toC[2]) || 1;
      const tw = rayWorld(state.map, eye, [toC[0] / dl, toC[1] / dl, toC[2] / dl], dl);
      if (tw < dl - 0.35) continue;
      const dotTo = pt => { const v = [pt[0] - eye[0], pt[1] - eye[1], pt[2] - eye[2]]; const vl = Math.hypot(v[0], v[1], v[2]) || 1; return (v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]) / vl; };
      const dh = dotTo(hb.head), db = dotTo(chest);
      if (Math.max(dh, db) < 0.42) continue;
      if (d < bestD) { bestD = d; best = b; headHit = dh >= db; }
    }
    if (best) {
      state.hits++; if (headHit) state.headshots++;
      const hb = charHitboxes(best);
      addImpact([best.x, headHit ? hb.head[1] : (hb.bodyMin[1] + hb.bodyMax[1]) * 0.5, best.z], 'blood');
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
    state.inspectT = 0;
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
    if (w.id === 'dualies') { state.dualSide = state.dualSide === 0 ? 1 : 0; state.dualKick = 1; }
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

    const pellets = Math.max(1, w.pellets || 1);
    for (let pi = 0; pi < pellets; pi++) {
      let pdx = dx, pdy = dy, pdz = dz;
      if (pellets > 1) {
        const sx = rnd(-1, 1) * (w.spread || 0.01) * 1.4, sy = rnd(-1, 1) * (w.spread || 0.01) * 0.9;
        pdx += sx; pdy += sy;
        const pl = Math.hypot(pdx, pdy, pdz) || 1; pdx /= pl; pdy /= pl; pdz /= pl;
      }
      state.projectiles.push({
        x: eye[0], y: eye[1], z: eye[2], dx: pdx, dy: pdy, dz: pdz, speed: w.speed || 220, traveled: 0, maxDist: w.range || 175,
        age: 0, owner: 'local', dmg: pellets > 1 ? (w.damage || 16) : (w.damage || 32), headDmg: pellets > 1 ? (w.head || 24) : (w.head || 100), weapon: w.id
      });
    }
    if (state.mode === 'online' && Net.status === 'online') {
      sendNetInput();
      Net.send({ t: 'shoot', dir: [+dx.toFixed(5), +dy.toFixed(5), +dz.toFixed(5)], weapon: state.weapon });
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

  function damageBarrel(bx, pos) {
    if (!bx || bx.dead) return;
    bx.hp = (bx.hp == null ? 2 : bx.hp) - 1;
    addImpact(pos || [bx.x, 0.8, bx.z], 'spark');
    if (bx.hp > 0) {
      Sound.hit();
      addPopup([bx.x, 1.7, bx.z], 'БОЧКА: ЕЩЁ 1 ВЫСТРЕЛ', 'dmg');
      return;
    }
    bx.dead = true;
    state.fires.push({ x: bx.x, z: bx.z, r: 4.2, t: 0, dur: 8, tick: 0 });
    state.shake = Math.min(1, (state.shake || 0) + 0.9);
    Sound.shot(true);
    addPopup([bx.x, 1.9, bx.z], 'ВЗРЫВ!', 'head');
    feed('<b>БОЧКА ВЗОРВАЛАСЬ</b> — огонь как молотов', false);
    for (let i = 0; i < 10; i++) addImpact([bx.x + rnd(-1.6, 1.6), 0.4 + rnd(0, 1.8), bx.z + rnd(-1.6, 1.6)], 'spark');
    for (const bot of state.bots) {
      if (!bot.alive) continue;
      const d = Math.hypot(bot.x - bx.x, bot.z - bx.z);
      if (d <= 4.0) damageBot(bot, Math.max(12, Math.round(60 * (1 - d / 4.0 * 0.7))), false, true);
    }
    const pl = state.player;
    if (pl && !state.dead && state.mode !== 'online') {
      const d = Math.hypot(pl.pos.x - bx.x, pl.pos.z - bx.z);
      if (d <= 4.0) hurtPlayer(Math.max(8, Math.round(45 * (1 - d / 4.0 * 0.7))));
    }
  }

  function damageBot(b, dmg, head, byPlayer) {
    if (!b || !b.alive) return;
    if (state.mode !== 'online' && state.phase !== 'fight') return;
    if (b.boss) {
      b.hitFlash = 0.16;
      if (byPlayer) { state.hitMarker = 0.1; addPopup([b.x, 2.05, b.z], 'БЕГИТЕ!', 'dmg'); }
      return;
    }
    b.hp -= dmg; b.hitFlash = 0.2;
    addPopup([b.x, 2.0, b.z], '-' + Math.round(dmg) + (head ? ' ХЕДШОТ' : ''), head ? 'head' : 'dmg');
    if (b.hp <= 0) {
      b.hp = 0; b.alive = false; b.deadT = 0; b.plantT = 0; b.planting = false; b.deaths = (b.deaths || 0) + 1;
      if (byPlayer) {
        state.kills++;
        if (state.mode !== 'online') {
          state.roundKills = (state.roundKills || 0) + 1;
          state.money = Math.min(MAX_MONEY, state.money + 300);
          state.roundEarned = (state.roundEarned || 0) + 300;
        }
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
    state.dead = true; state.deathBy = 'Противник';
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {}; state.inspectT = 0;
    p.hp = 0; state.damageFlash = 1; state.shake = 1;
    if (state.mode === 'bomb' && state.team === 't' && state.bombHeld) { state.bombHeld = false; reassignBomb(); }
    Sound.lose();
    state.spectateIndex = 0; state.spectating = null;
    const allies = state.bots.filter(b => b.team === state.team && b.alive);
    if (allies.length) showRoundToast('ВЫ УСТРАНЕНЫ', 'НАБЛЮДЕНИЕ · СТРЕЛКИ ← →', 2000);
    if (state.mode === 'escape') endRound('t', 'СНЕГУРОЧКА ПОЙМАЛА ВАС!');
  }

  /* ---------- бомба и раунды ---------- */
  function plantBomb(x, z) {
    if (state.bomb) return;
    state.bomb = { planted: true, x, z, timer: BOMB_TIMER, defuse: 0 };
    state.planting = null; state.plantT = 0; state.bombHeld = false;
    state.defuseT = 0; state.defusing = false;
    for (const b of state.bots) { if (b.team === 't') { b.plantT = 0; b.bomb = false; b.planting = false; } }
    const tTeam = state.team === 't';
    showRoundToast('БОМБА ЗАЛОЖЕНА', tTeam ? 'ЗАЩИЩАЙТЕ БОМБУ ДО ВЗРЫВА' : 'РАЗМИНИРУЙТЕ ЗА ' + BOMB_TIMER + ' С · УДЕРЖИВАЙТЕ E', 2200);
    Sound.roundStart();
    feed(tTeam ? '<b>БОМБА ЗАЛОЖЕНА</b> — защищайте её до взрыва' : '<b>БОМБА ЗАЛОЖЕНА</b> — подойдите и удерживайте E для разминирования', !tTeam);
  }

  function updateDefuse(dt) {
    const p = state.player; if (!p) return;
    const b = state.bomb;
    if (!b || !b.planted || state.phase !== 'fight' || state.dead || state.team !== 'ct') {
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

  function teamAliveCount(team) {
    let n = (state.team === team && !state.dead) ? 1 : 0;
    for (const b of state.bots) if (b.alive && b.team === team) n++;
    return n;
  }

  function checkRoundEnd() {
    if (state.mode === 'online') {
      if (state.roomMode === 'allies' || state.roomMode === 'tsarev') checkOnlineTeamRoundEnd();
      return;
    }
    if (state.phase !== 'fight' || state.over) return;
    const tAlive = teamAliveCount('t');
    const ctAlive = teamAliveCount('ct');
    const bomb = state.bomb;
    if (state.mode === 'bomb') {
      if (bomb && bomb.planted) {
        if (bomb.timer <= 0) endRound('t', 'БОМБА ВЗОРВАЛАСЬ · ТЕРРОРИСТЫ ПОБЕЖДАЮТ');
        return;
      }
      if (tAlive === 0) { endRound('ct', 'СПЕЦНАЗ ПОБЕЖДАЕТ'); return; }
      if (ctAlive === 0) { endRound('t', 'ТЕРРОРИСТЫ ПОБЕЖДАЮТ'); return; }
      if (state.roundTime <= 0) { endRound('ct', 'СПЕЦНАЗ ПОБЕЖДАЕТ ПО ВРЕМЕНИ'); return; }
    } else {
      if (tAlive === 0) { endRound('ct', 'СПЕЦНАЗ ПОБЕЖДАЕТ'); return; }
      if (ctAlive === 0) { endRound('t', 'ТЕРРОРИСТЫ ПОБЕЖДАЮТ'); return; }
      if (state.roundTime <= 0) { endRound('ct', 'СПЕЦНАЗ ПОБЕЖДАЕТ ПО ВРЕМЕНИ'); return; }
    }
  }

  function endRound(winner, reason) {
    if (state.mode === 'online' || state.phase !== 'fight' || state.over) return;
    state.phase = 'inter';
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.scoreboardOpen = false;
    state.defusing = false; state.defuseT = 0; state.planting = null;
    if (winner === 'ct') state.scoreCT++; else state.scoreT++;
    const byTime = /ВРЕМЕНИ/i.test(reason || '') || (state.roundTime <= 0 && !(state.bomb && state.bomb.planted));
    const bonus = (byTime && state.roundKills === 0) ? 0 : ROUND_INCOME;
    state.money = Math.min(MAX_MONEY, state.money + bonus);
    state.roundEarned += bonus;
    state.lastRoundBonus = bonus;
    state.lastRoundReason = reason || '';
    state.roundLog.push({ round: state.round, bonus, kills: state.roundKills, earned: state.roundEarned, reason: state.lastRoundReason });
    feed('РАУНД ' + state.round + ': <b>' + (bonus ? '+$' + bonus : '$0') + '</b> за раунд · киллы +$' + Math.max(0, state.roundEarned - bonus), false);
    const title = 'РАУНД ' + state.round + ' · ' + (TEAM_INFO[winner] || TEAM_INFO.ct).name;
    const txt = (reason || (winner === 'ct' ? 'СПЕЦНАЗ ПОБЕЖДАЕТ' : 'ТЕРРОРИСТЫ ПОБЕЖДАЮТ')) + ' · ' + (bonus ? '+$' + bonus : 'без награды');
    showRoundToast(title, txt, 2400);
    if (winner === state.team) Sound.roundWin(); else Sound.lose();
    feed('<b>' + (winner === 'ct' ? 'СПЕЦНАЗ' : 'ТЕРРОРИСТЫ') + '</b> побеждают раунд', winner !== state.team);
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

  function checkOnlineTeamRoundEnd() {
    if (state.roomMode !== 'allies' && state.roomMode !== 'tsarev') return;
    if (!state.teamRoundActive || state.over) return;
    const enemiesLeft = state.bots.filter(b => b.alive && b.team === 't').length;
    const allyBotsLeft = state.bots.filter(b => b.alive && b.team === 'ct').length;
    if (enemiesLeft === 0) { onlineTeamRoundEnd(true); return; }
    if (state.dead && allyBotsLeft === 0) { onlineTeamRoundEnd(false); return; }
  }
  function onlineTeamRoundEnd(won) {
    if (!state.teamRoundActive || state.over) return;
    state.teamRoundActive = false;
    state.totalKills = (state.totalKills || 0) + (state.kills || 0);
    state.totalDeaths = (state.totalDeaths || 0) + (state.deaths || 0);
    if (won) state.teamWins = (state.teamWins || 0) + 1; else state.teamLosses = (state.teamLosses || 0) + 1;
    state.mouseDown = false; state.ads = false; state.adsTouch = false;
    showRoundToast(won ? 'РАУНД ВЫИГРАН' : 'РАУНД ПРОИГРАН', 'СЧЁТ МАТЧА ' + state.teamWins + ' : ' + state.teamLosses + ' · до ' + WINS_NEEDED + ' побед', 2200);
    if (won) Sound.roundWin(); else Sound.lose();
    if (state.teamWins >= WINS_NEEDED || state.teamLosses >= WINS_NEEDED) { finishOnlineTeamMatch(); return; }
    clearTimeout(state.interTimer);
    state.interTimer = setTimeout(() => {
      if (!state.active || state.over || state.mode !== 'online') return;
      if (state.roomMode !== 'allies' && state.roomMode !== 'tsarev') return;
      resetOnlineTeamRound();
    }, 2800);
  }
  function resetOnlineTeamRound() {
    const p = state.player, map = state.map; if (!p || !map) return;
    const sp = map.spawns[Math.floor(Math.random() * map.spawns.length)] || map.spawns[0] || { x: 0, z: 0, yaw: 0 };
    p.pos.x = sp.x; p.pos.z = sp.z; p.pos.y = 0; p.vx = 0; p.vz = 0; p.vy = 0; p.yaw = sp.yaw || 0; p.pitch = 0; p.hp = p.maxHp;
    state.dead = false; state.deathBy = ''; state.respawnAt = 0; state.inspectT = 0; state.kills = 0; state.deaths = 0;
    state.round = (state.round || 1) + 1;
    state.bots = spawnTeamBots(map, 'online');
    state.teamRoundActive = true;
    initPlayerLoadout(p);
    showRoundToast('РАУНД ' + state.round, 'СЧЁТ ' + state.teamWins + ' : ' + state.teamLosses, 1800);
    Sound.roundStart();
    sendNetInput();
  }
  function finishOnlineTeamMatch() {
    if (state.over) return;
    const won = (state.teamWins || 0) > (state.teamLosses || 0);
    const mode = state.roomMode === 'allies' ? 'allies' : 'tsarev';
    const kd = state.totalDeaths ? state.totalKills / state.totalDeaths : (state.totalKills || 1);
    const res = calibRecord(mode, won, kd);
    state.over = true; state.phase = 'over'; state.matchEnded = true;
    state.wantUnlock = true;
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {}; state.buyOpen = false;
    const bm = $('#buyMenu'); if (bm) bm.classList.add('hidden');
    try { if (document.pointerLockElement === worldCv) document.exitPointerLock(); } catch (e) {}
    state.pointerLocked = false;
    if (Net.status === 'online') Net.leave();
    saveNow();
    if (typeof renderProfile === 'function') renderProfile();
    if (won) Sound.roundWin(); else Sound.lose();
    const mt = $('#matchToast'); if (mt) mt.classList.remove('hidden');
    const mtitle = $('#matchTitle');
    if (mtitle) mtitle.textContent = won ? 'ПОБЕДА СОЮЗНИКОВ' : 'ПОРАЖЕНИЕ';
    const mtext = $('#matchText');
    let calibTxt = '';
    if (res && res.awarded) { const rk = calibRankById(res.awarded); calibTxt = ' · КАЛИБРОВКА ЗАВЕРШЕНА · РАНГ: ' + (rk ? rk.name : res.awarded); }
    else if (res) calibTxt = ' · КАЛИБРОВКА ' + CALIB_MODE_NAMES[mode] + ': ' + res.w + ' побед / ' + res.l + ' поражений из ' + CALIB_GAMES;
    if (mtext) mtext.textContent = 'СЧЁТ ' + (state.teamWins || 0) + ' : ' + (state.teamLosses || 0) + ' · УБИТО: ' + (state.totalKills || 0) + calibTxt;
    $('#deathOverlay').classList.add('hidden');
    $('#lockHint').classList.add('hidden');
    $('#touchUI').classList.add('hidden');
    $('#crosshair').classList.add('hidden');
    updateLockUi();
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
    const ctWon = state.scoreCT > state.scoreT;
    const won = (state.team === 'ct') === ctWon;
    const acc = state.shots ? Math.round(state.hits / state.shots * 100) : 0;
    const baseCoins = state.kills * 10 + state.scoreCT * 60 + (won ? 150 : 40);
    const coins = coinBonus(baseCoins);
    const crystals = 0;
    const gainedXp = addXpToSave(state.kills * 12 + state.scoreCT * 55 + (won ? 60 : 15));
    SAVE.silver += coins;
    SAVE.kills += state.kills; SAVE.shots += state.shots; SAVE.hits += state.hits;
    SAVE.wins += state.scoreCT;
    SAVE.bestRound = Math.max(SAVE.bestRound || 0, state.round);
    let calibTxt = '';
    if (CALIB_MODES.includes(state.mode)) {
      const kd = state.deaths ? state.kills / state.deaths : (state.kills || 1);
      const res = calibRecord(state.mode, won, kd);
      if (res && res.awarded) { const rk = calibRankById(res.awarded); calibTxt = ' · КАЛИБРОВКА ЗАВЕРШЕНА · РАНГ: ' + (rk ? rk.name : res.awarded); }
      else if (res) calibTxt = ' · КАЛИБРОВКА ' + CALIB_MODE_NAMES[state.mode] + ': ' + res.w + ' побед / ' + res.l + ' поражений из ' + CALIB_GAMES;
    }
    saveNow();
    if (typeof renderProfile === 'function') renderProfile();
    if (typeof renderMaps === 'function') renderMaps();

    if (won) Sound.roundWin(); else Sound.lose();
    const mt = $('#matchToast'); if (mt) mt.classList.remove('hidden');
    const mtitle = $('#matchTitle');
    if (mtitle) mtitle.textContent = state.mode === 'duel' ? (won ? 'ДУЭЛЬ ВЫИГРАНА' : 'ДУЭЛЬ ПРОИГРАНА') : (ctWon ? 'ПОБЕДА СПЕЦНАЗА' : 'ПОБЕДА ТЕРРОРИСТОВ');
    const mtext = $('#matchText');
    if (mtext) {
      mtext.textContent = 'СЧЁТ ' + state.scoreCT + ' : ' + state.scoreT + ' · УБИТО: ' + state.kills + ' · ТОЧНОСТЬ: ' + acc + '% · +' + coins + ' ◆ серебра · +' + gainedXp + ' XP' + calibTxt;
    }
    $('#deathOverlay').classList.add('hidden');
    $('#lockHint').classList.add('hidden');
    $('#touchUI').classList.add('hidden');
    $('#crosshair').classList.add('hidden');
    const scEl = $('#scopeOverlay'); if (scEl) { scEl.style.opacity = '0'; scEl.classList.remove('on'); }
    $('#crosshair').classList.remove('scoped');
    const gScope = $('#game'); if (gScope) gScope.classList.remove('scoped');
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
    state.weapon = 'rifle'; state.knifeSwing = 0; state.inspectT = 0; state.scoreboardOpen = false; state.spectating = null;
    state.liveGrenades = []; state.smokes = []; state.fires = []; state.flashT = 0;
    const spEl = $('#scoreboard'); if (spEl) spEl.classList.add('hidden');
    const specEl = $('#spectateOverlay'); if (specEl) specEl.classList.add('hidden');
    const flEl = $('#flashOverlay'); if (flEl) flEl.style.opacity = '0';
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
    if (state.mode === 'escape' && state.phase === 'fight' && state.player && state.escapeExit && !state.dead) {
      const ep = state.player.pos, ex = state.escapeExit;
      if (Math.hypot(ep.x - ex.x, ep.z - ex.z) < 4.5) {
        state.scoreCT = WINS_NEEDED - 1; state.scoreT = 0;
        endRound('ct', 'ПОБЕГ УДАЛСЯ!');
        return;
      }
    }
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
    const curW = WEAPONS[state.weapon] || WEAPONS.rifle;
    const wantAds = alive && !state.roundOver && (state.ads || state.adsTouch) && p.reload <= 0 && !curW.knife && state.inspectT <= 0;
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
    state.dualKick = Math.max(0, (state.dualKick || 0) - dt * 7.5);
    state.recoil = Math.max(0, state.recoil - dt * 2.8);
    state.recoilYaw = lerp(state.recoilYaw, 0, Math.min(1, dt * 5));
    state.hitMarker = Math.max(0, state.hitMarker - dt);
    state.hitKill = Math.max(0, state.hitKill - dt);
    state.shake = Math.max(0, state.shake - dt * 3.2);
    state.damageFlash = Math.max(0, state.damageFlash - dt * 1.7);
    state.knifeSwing = Math.max(0, state.knifeSwing - dt);
    state.inspectT = Math.max(0, state.inspectT - dt);
    state.grenadeCd = Math.max(0, state.grenadeCd - dt);
    state.flashT = Math.max(0, state.flashT - dt);
    updateGrenades(dt);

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
      const prevX = rp.x, prevZ = rp.z;
      const jump = Math.hypot(rp.tx - rp.x, rp.tz - rp.z) > 7;
      if (jump) { rp.x = rp.tx; rp.z = rp.tz; rp.y = rp.ty; rp.yaw = rp.tyaw; }
      else {
        rp.x = lerp(rp.x, rp.tx, Math.min(1, dt * 13));
        rp.z = lerp(rp.z, rp.tz, Math.min(1, dt * 13));
        rp.y = lerp(rp.y, rp.ty, Math.min(1, dt * 13));
        rp.yaw = lerpAngle(rp.yaw, rp.tyaw, Math.min(1, dt * 15));
      }
      const rpMoved = Math.hypot(rp.x - prevX, rp.z - prevZ);
      rp.walk = (rp.walk || 0) + rpMoved * 2.6;
      rp.moving = rpMoved > dt * 0.5;
    }

    if (!onlineMode) {
      if (state.phase === 'fight' && state.mode === 'bomb' && state.team === 't' && state.bombHeld && !state.dead) {
        const nearSite = mapBombSites(state.map).find(s => Math.hypot(p.pos.x - s.x, p.pos.z - s.z) <= SITE_RADIUS);
        if (nearSite && k.KeyE && !state.buyOpen) {
          state.bombSite = nearSite;
          state.plantT += dt;
          state.planting = { x: p.pos.x, z: p.pos.z, t: state.plantT, total: PLANT_TIME };
          if (state.plantT >= PLANT_TIME) { plantBomb(p.pos.x, p.pos.z); }
        } else { state.plantT = 0; }
      }
      if (state.phase === 'fight') updateBots(dt);
      if (state.phase === 'fight' && !state.over) {
        updateDefuse(dt);
        checkRoundEnd();
      }
    } else if (Net.status === 'online') {
      state.netAcc += dt;
      if (state.netAcc >= 0.05) { state.netAcc = 0; if (!state.dead || state.roomMode === 'allies' || state.roomMode === 'tsarev') sendNetInput(); }
      if (state.roomMode === 'allies' || state.roomMode === 'tsarev') {
        if (state.teamRoundActive && !state.over) {
          updateBots(dt);
          checkOnlineTeamRoundEnd();
        }
      }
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
        let bestT = null, hitBot = null, head = false, hitBarrel = null;
        const tw = rayWorld(map, o, d, step + 0.03);
        if (tw < step + 0.03) bestT = tw;
        for (const bx of map.boxes) {
          if (bx.kind !== 'barrel' || bx.dead) continue;
          const tb = rayAABB(o, d, [bx.x - bx.w / 2, 0, bx.z - bx.d / 2], [bx.x + bx.w / 2, bx.h, bx.z + bx.d / 2]);
          if (tb != null && tb <= step + 0.03 && (bestT == null || tb <= bestT + 0.03)) { bestT = tb; hitBarrel = bx; }
        }
        if (state.mode !== 'online') {
          for (const bot of state.bots) {
            if (!bot.alive || bot.team === state.team) continue;
            const hb = charHitboxes(bot);
            const th = raySphere(o, d, hb.head, hb.headR);
            const tb = rayAABB(o, d, hb.bodyMin, hb.bodyMax);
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
          } else if (hitBarrel) {
            damageBarrel(hitBarrel, hp);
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
    const ex = b.x, ey = (b.y || 0) + (b.crouch ? 1.12 : 1.62), ez = b.z;
    let best = null, bestScore = 1e9;
    const consider = (tx, ty, tz, kind, botRef) => {
      const dx = tx - ex, dy = ty - ey, dz = tz - ez;
      const dl = Math.hypot(dx, dy, dz) || 1;
      const d2 = Math.hypot(tx - b.x, tz - b.z);
      if (d2 > 36) return;
      const tw = rayWorld(map, [ex, ey, ez], [dx / dl, dy / dl, dz / dl], dl);
      const los = tw >= dl - 0.45;
      if (!los && d2 > 7) return;
      const score = d2 + (los ? 0 : 30);
      if (score < bestScore) {
        bestScore = score;
        best = { kind, bot: botRef, x: tx, y: ty, z: tz, dist: d2, los };
      }
    };
    if (b.team !== state.team && playerAlive) consider(p.pos.x, p.pos.y + p.eye - 0.1, p.pos.z, 'player', null);
    for (const a of state.bots) if (a.alive && a.team !== b.team) consider(a.x, (a.y || 0) + (a.crouch ? 0.95 : 1.35), a.z, 'bot', a);
    return best;
  }

  function botShoot(b, target) {
    const map = state.map;
    const dx = target.x - b.x, dz = target.z - b.z;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist, nz = dz / dist;
    const muzzle = [b.x + nx * 0.62, (b.y || 0) + (b.crouch ? 1.02 : 1.36), b.z + nz * 0.62];
    const toT = [target.x, target.y + rnd(-0.18, 0.10), target.z];
    const d2 = [toT[0] - muzzle[0], toT[1] - muzzle[1], toT[2] - muzzle[2]];
    const l2 = Math.hypot(d2[0], d2[1], d2[2]) || 1;
    d2[0] /= l2; d2[1] /= l2; d2[2] /= l2;
    const tw = rayWorld(map, muzzle, d2, l2);
    if (tw < l2 - 0.4) return;
    const end = [muzzle[0] + d2[0] * tw, muzzle[1] + d2[1] * tw, muzzle[2] + d2[2] * tw];
    state.tracers.push({ a: muzzle, b: end, t: 0.16, max: 0.16, enemy: b.team === 't', seed: Math.random() * 100 });
    Sound.enemyShot(dist);
    const chance = clamp(0.68 - dist * 0.012, 0.22, 0.56);
    if (Math.random() < chance) {
      const wd = WEAPONS[b.weapon];
      const dmg = Math.max(12, Math.round((wd ? wd.damage : 28) * rnd(0.42, 0.72)));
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
      const prevBX = b.x, prevBZ = b.z;
      b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (state.mode === 'escape' && b.boss) {
        b.planting = false; b.crouch = false;
        if (b.knifeSwing > 0) b.knifeSwing = Math.max(0, b.knifeSwing - dt);
        if (b.attackCd > 0) b.attackCd = Math.max(0, b.attackCd - dt);
        const dxp = p.pos.x - b.x, dzp = p.pos.z - b.z;
        const distP = Math.hypot(dxp, dzp) || 0.001;
        let mvx = dxp / distP, mvz = dzp / distP;
        let seesP = false;
        if (state.map) {
          const eyeB = [b.x, 1.35, b.z], eyeP = [p.pos.x, 1.25, p.pos.z];
          const ldx = eyeP[0] - eyeB[0], ldy = eyeP[1] - eyeB[1], ldz = eyeP[2] - eyeB[2];
          const ldl = Math.hypot(ldx, ldy, ldz) || 1;
          const lmax = Math.min(ldl, 20);
          const hitW = rayWorld(state.map, eyeB, [ldx / ldl, ldy / ldl, ldz / ldl], lmax);
          seesP = hitW >= lmax - 0.35;
        }
        if (!seesP || distP > 24) {
          const nowT = performance.now();
          if (!state.escapeFlow || nowT - (state.escapeFlowT || 0) > 700) {
            state.escapeFlow = buildFlowField(state.map, p.pos.x, p.pos.z, 2.0);
            state.escapeFlowT = nowT;
          }
          const fd = flowDir(state.escapeFlow, b.x, b.z);
          if (fd) { mvx = fd.x; mvz = fd.z; }
        }
        const spBoss = b.speed || 4.65;
        b.x += mvx * spBoss * dt; b.z += mvz * spBoss * dt;
        resolveMove(state.map.boxes, b, 0.48);
        const limB = state.map.size - 1.5;
        b.x = clamp(b.x, -limB, limB); b.z = clamp(b.z, -limB, limB);
        b.yaw = Math.atan2(dxp, -dzp);
        const movedB = Math.hypot(b.x - prevBX, b.z - prevBZ);
        b.walk = (b.walk || 0) + movedB * 2.8;
        b.moving = movedB > dt * 0.35;
        if (fight && !state.dead && distP < 1.9 && b.attackCd <= 0) {
          b.attackCd = 1.0; b.knifeSwing = 0.32;
          hurtPlayer(34);
          if (state.over || state.dead || state.phase !== 'fight') return;
        }
        continue;
      }
      b.planting = false;
      b.jumpCd = Math.max(0, (b.jumpCd || 0) - dt);
      b.crouchT = Math.max(0, (b.crouchT || 0) - dt);
      b.burstCd = Math.max(0, (b.burstCd || 0) - dt);
      if (!b.onGround) {
        b.jumpVy = (b.jumpVy || 0) - 15 * dt;
        b.y = (b.y || 0) + b.jumpVy * dt;
        if (b.y <= 0) { b.y = 0; b.jumpVy = 0; b.onGround = true; }
      }

      const target = pickTarget(b, p, playerAlive);
      const sees = !!(target && target.los && target.dist < 34);
      const aimYaw = (sees && target) ? Math.atan2(target.x - b.x, -(target.z - b.z)) : null;
      if (aimYaw != null) b.aimYaw = aimYaw;
      if (b.crouchT <= 0) {
        b.crouch = (sees && target && target.dist > 7 && Math.random() < 0.5) || Math.random() < 0.18;
        b.crouchT = rnd(0.8, 2.0);
      }
      if (b.onGround && b.jumpCd <= 0 && ((sees && Math.random() < dt * 0.85) || Math.random() < dt * 0.32 || b.stuckT > 1.3)) {
        b.jumpVy = 5.4; b.onGround = false; b.jumpCd = rnd(1.4, 2.8);
      }

      if (sees && fight) {
        b.react = Math.max(0, b.react - dt);
        b.fireCd = Math.max(0, b.fireCd - dt);
        if (b.react <= 0) {
          if ((b.burstLeft || 0) <= 0 && b.burstCd <= 0) { b.burstLeft = 2 + (b.id % 2); b.burstCd = rnd(0.55, 1.1); }
          if ((b.burstLeft || 0) > 0 && b.fireCd <= 0) {
            b.fireCd = rnd(0.24, 0.40);
            b.burstLeft--;
            botShoot(b, target);
            if (state.phase !== 'fight' || state.over) return;
          }
        }
      } else { b.burstLeft = 0; }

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
        } else if (b.team === state.team && playerAlive) {
          const dP = Math.hypot(p.pos.x - b.x, p.pos.z - b.z);
          if (dP > 6.5) { tx = p.pos.x; tz = p.pos.z; }
          else {
            const ang = b.id * 1.9 + performance.now() * 0.00015;
            const fx = p.pos.x + Math.cos(ang) * 5.2, fz = p.pos.z + Math.sin(ang) * 5.2;
            if (validSpot(map, fx, fz, 0.5)) { tx = fx; tz = fz; } else { tx = p.pos.x; tz = p.pos.z; }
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
          const sp = b.speed * (fight ? 1 : 0.45) * (sees ? 0.95 : 1) * (b.crouch ? 0.68 : 1) * (b.onGround ? 1 : 1.08);
          b.x += (mdx / ml) * sp * dt; b.z += (mdz / ml) * sp * dt;
          resolveMove(map.boxes, b, 0.42);
          b.moveYaw = Math.atan2(mdx, -mdz);
          if (!sees || aimYaw == null) b.yaw = lerpAngle(b.yaw || 0, b.moveYaw, Math.min(1, dt * 11));
        }
      }
      if (sees && aimYaw != null) b.yaw = lerpAngle(b.yaw || 0, aimYaw, Math.min(1, dt * 14));
      b.x = clamp(b.x, -map.size + 1.5, map.size - 1.5);
      b.z = clamp(b.z, -map.size + 1.5, map.size - 1.5);

      b.stuckT += dt;
      if (b.stuckT > 1.2) {
        if (Math.hypot(b.x - b.lx, b.z - b.lz) < 0.25) { b.wpT = 0; b.strafe *= -1; }
        b.lx = b.x; b.lz = b.z; b.stuckT = 0;
      }
      if (Math.random() < dt * 0.3) b.strafe *= -1;
      const bMoved = Math.hypot(b.x - prevBX, b.z - prevBZ);
      b.walk = (b.walk || 0) + bMoved * 2.7;
      b.moving = bMoved > dt * 0.6;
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

  function loadoutTextFor(team, weaponId, armor, hasDefuse, nades, fallback) {
    if (fallback) return fallback;
    const arr = [];
    if (weaponId && WEAPONS[weaponId]) arr.push(WEAPONS[weaponId].short);
    if (armor > 0) arr.push('броня');
    if (hasDefuse) arr.push('дефьюзер');
    for (const g of GRENADE_ORDER) { const c = nades && nades[g] || 0; if (c > 0) arr.push(GRENADES[g].short + '×' + c); }
    return arr.join(' · ') || 'нож';
  }
  function renderScoreboardRows() {
    const rows = [];
    if (state.mode === 'online') {
      const myPing = (typeof Net !== 'undefined' && Net.ping) ? Math.round(Net.ping) : 0;
      rows.push({ name: SAVE.name || 'Вы', team: 'ct', kills: state.kills, deaths: state.deaths, ping: myPing, money: state.money || 0, loadout: loadoutTextFor('ct', state.weapon, 0, false, state.grenades, ''), me: true });
      for (const rp of state.remotes.values()) rows.push({ name: rp.name, team: 'ct', kills: rp.kills || 0, deaths: rp.deaths || 0, ping: Math.round(+rp.ping || 0), money: 0, loadout: 'в сети', me: false });
    } else {
      rows.push({ name: SAVE.name || 'Вы', team: state.team, kills: state.kills, deaths: state.deaths, ping: null, money: Math.round(state.money || 0), loadout: loadoutTextFor(state.team, state.weapon, state.armor, state.hasDefuse, state.grenades, ''), me: true });
      for (const b of state.bots) rows.push({ name: b.name, team: b.team, kills: b.kills || 0, deaths: b.deaths || 0, ping: null, money: b.money || 0, loadout: loadoutTextFor(b.team, b.weapon, b.armor || 0, false, null, b.bought || ''), me: false, dead: !b.alive });
    }
    rows.sort((a, b) => (a.team === b.team ? b.kills - a.kills : (a.team === 'ct' ? -1 : 1)));
    return rows.map(r => {
      const pingCell = state.mode === 'online' ? (r.ping > 0 ? r.ping + ' мс' : '—') : '—';
      return '<tr class="' + (r.me ? 'me ' : '') + (r.dead ? 'dead ' : '') + 'team-' + r.team + '"><td>' + esc(r.name) + '</td><td>' + (TEAM_INFO[r.team] || TEAM_INFO.ct).short + '</td><td>' + r.kills + '</td><td>' + r.deaths + '</td><td>' + pingCell + '</td><td>' + (state.mode === 'online' ? '—' : '$' + r.money) + '</td><td>' + esc(r.loadout) + '</td></tr>';
    }).join('');
  }
  function updateCombatUi() {
    const online = state.mode === 'online';
    const ctAlive = online ? Array.from(state.remotes.values()).filter(r => r.alive).length + (state.dead ? 0 : 1) : teamAliveCount('ct');
    const tAlive = online ? 0 : teamAliveCount('t');
    const total = online ? state.remotes.size + 1 : state.bots.length + 1;
    const aliveEl = $('#aliveStrip');
    if (aliveEl) aliveEl.innerHTML = online ? ('ИГРОКОВ В БОЮ: <b>' + ctAlive + '/' + total + '</b>') : ('СПЕЦНАЗ: <b>' + ctAlive + '</b> · ТЕРРОРИСТЫ: <b>' + tAlive + '</b> · ВСЕГО: <b>' + total + '</b>');
    const teamBadge = $('#teamBadge'); if (teamBadge) { teamBadge.textContent = (TEAM_INFO[state.team] || TEAM_INFO.ct).name; teamBadge.className = 'team-badge team-' + state.team; }
    const nadeEl = $('#nadeBar');
    if (nadeEl) {
      nadeEl.innerHTML = GRENADE_ORDER.map(id => {
        const g = GRENADES[id], c = state.grenades[id] || 0;
        return '<span class="nade-chip' + (c ? '' : ' empty') + '"><kbd>' + g.key + '</kbd> ' + esc(g.short) + (c ? ' ×' + c : '') + '</span>';
      }).join('');
    }
    const fl = $('#flashOverlay'); if (fl) fl.style.opacity = String(clamp(state.flashT / 2.2, 0, 1));
    // боковая панель: игроки, закуп, баланс и заработок
    const panel = $('#sidePanel');
    if (panel) {
      const rowHtml = (name, team, kills, deaths, money, loadout, me, dead) =>
        '<div class="sp-row' + (me ? ' me' : '') + (dead ? ' dead' : '') + ' team-' + team + '"><i class="sp-dot"></i><span class="sp-name">' + esc(name) + '</span><span class="sp-kd">' + kills + '/' + deaths + '</span><span class="sp-money">' + (online ? '' : '$' + money) + '</span><small class="sp-load">' + esc(loadout) + '</small></div>';
      let rows = '';
      rows += rowHtml(SAVE.name || 'Вы', state.team, state.kills, state.deaths, Math.round(state.money || 0), loadoutTextFor(state.team, state.weapon, state.armor, state.hasDefuse, state.grenades, ''), true, state.dead);
      if (online) {
        for (const rp of state.remotes.values()) rows += rowHtml(rp.name, 'ct', rp.kills || 0, rp.deaths || 0, 0, 'в сети', false, !rp.alive);
      } else {
        for (const b of state.bots) rows += rowHtml(b.name, b.team, b.kills || 0, b.deaths || 0, b.money || 0, loadoutTextFor(b.team, b.weapon, b.armor || 0, false, null, b.bought || ''), false, !b.alive);
      }
      const last = state.roundLog && state.roundLog.length ? state.roundLog[state.roundLog.length - 1] : null;
      const html = '<div class="sp-head"><b>СОСТАВ И ЗАКУП</b><span>' + (TEAM_INFO[state.team] || TEAM_INFO.ct).short + '</span></div>' +
        '<div class="sp-list">' + rows + '</div>' +
        '<div class="sp-foot"><div><span>БАЛАНС</span><b>$' + Math.max(0, Math.round(state.money || 0)) + '</b></div>' +
        '<div><span>ЗА РАУНД</span><b>+' + (state.roundEarned || 0) + '$</b></div>' +
        '<div><span>' + (last ? 'ИТОГ РАУНДА ' + last.round : 'ДОХОД') + '</span><b>' + (last ? (last.bonus ? '+$' + last.bonus : '$0') + ' · киллы +$' + Math.max(0, last.earned - last.bonus) : '+' + ROUND_INCOME + '$') + '</b></div></div>';
      if (state._panelHtml !== html) { state._panelHtml = html; panel.innerHTML = html; }
    }
    const sb = $('#scoreboard');
    if (sb) {
      if (state.scoreboardOpen) {
        sb.classList.remove('hidden');
        const body = $('#scoreboardBody'); if (body) body.innerHTML = renderScoreboardRows();
      } else sb.classList.add('hidden');
    }
    const spec = getSpectateTarget();
    const specEl = $('#spectateOverlay');
    if (specEl) {
      if (spec) {
        specEl.classList.remove('hidden');
        const nm = $('#specName'); if (nm) nm.textContent = spec.name;
        const info = $('#specInfo'); if (info) info.textContent = 'здоровье ' + Math.max(0, Math.round(spec.hp)) + ' · союзников живо: ' + aliveAllies().length + ' · стрелки ← →';
      } else specEl.classList.add('hidden');
    }
    const dOverlay = $('#deathOverlay');
    if (dOverlay) {
      if (online && state.dead) dOverlay.classList.remove('hidden');
      else if (!online && state.dead && !spec) {
        dOverlay.classList.remove('hidden');
        const by = $('#deathBy'); if (by) by.textContent = state.deathBy || 'Противник';
        const rt = $('#respawnTimer'); if (rt && rt.parentElement) rt.parentElement.textContent = 'Раунд завершается…';
      } else dOverlay.classList.add('hidden');
    }
  }

  function updateHudDom() {
    const p = state.player; if (!p) return;
    const online = state.mode === 'online';
    const acc = state.shots ? Math.round(state.hits / state.shots * 100) : 0;

    if (online) {
      const teamRoom = state.roomMode === 'allies' || state.roomMode === 'tsarev';
      if (teamRoom) {
        $('#roundLabel').textContent = 'РАУНД';
        $('#roundNum').textContent = state.round || 1;
        $('#enemyLabel').textContent = 'ВРАГИ';
        $('#enemiesLeft').textContent = state.bots.filter(b => b.alive && b.team === 't').length;
        $('#timerBox').textContent = (state.teamWins || 0) + ' : ' + (state.teamLosses || 0);
        $('#timerBox').classList.remove('low');
        $('#scoreStrip').textContent = CALIB_MODES_SHORT[state.roomMode] + ' · СЧЁТ МАТЧА ' + (state.teamWins || 0) + ' : ' + (state.teamLosses || 0) + ' · УБИТО: ' + ((state.totalKills || 0) + state.kills) + ' · ТОЧНОСТЬ: ' + acc + '%';
      } else if (state.roomMode === 'duel') {
        $('#roundLabel').textContent = 'ДУЭЛЬ';
        $('#roundNum').textContent = state.target;
        $('#enemyLabel').textContent = 'В СЕТИ';
        const aliveN = Array.from(state.remotes.values()).filter(r => r.alive).length + (state.dead ? 0 : 1);
        $('#enemiesLeft').textContent = aliveN + '/' + (state.remotes.size + 1);
        $('#timerBox').textContent = fmtTime(state.onlineTime);
        $('#timerBox').classList.remove('low');
        $('#scoreStrip').textContent = 'ДУЭЛЬ 1×1 · КАЛИБРОВКА · УБИТО: ' + state.kills + ' · СМЕРТЕЙ: ' + state.deaths;
      } else {
        $('#roundLabel').textContent = 'ЦЕЛЬ';
        $('#roundNum').textContent = state.target;
        $('#enemyLabel').textContent = 'В СЕТИ';
        const aliveN = Array.from(state.remotes.values()).filter(r => r.alive).length + (state.dead ? 0 : 1);
        $('#enemiesLeft').textContent = aliveN + '/' + (state.remotes.size + 1);
        $('#timerBox').textContent = fmtTime(state.onlineTime);
        $('#timerBox').classList.remove('low');
        $('#scoreStrip').textContent = 'УБИТО: ' + state.kills + ' · СМЕРТЕЙ: ' + state.deaths + ' · ТОЧНОСТЬ: ' + acc + '%';
      }
    } else {
      $('#roundLabel').textContent = 'РАУНД';
      $('#roundNum').textContent = state.round;
      $('#enemyLabel').textContent = 'ПРОТИВНИКИ';
      const enemies = state.bots.filter(b => b.team === enemyTeam());
      $('#enemiesLeft').textContent = enemies.filter(b => b.alive).length;
      if (state.mode === 'bomb' && state.bomb && state.bomb.planted) {
        $('#timerBox').textContent = fmtTime(state.bomb.timer);
        $('#timerBox').classList.toggle('low', state.bomb.timer < 10);
      } else {
        $('#timerBox').textContent = fmtTime(state.roundTime);
        $('#timerBox').classList.toggle('low', state.phase === 'fight' && state.roundTime < 15);
      }
      $('#scoreStrip').textContent = 'ВЫ: ' + (TEAM_INFO[state.team] || TEAM_INFO.ct).name + ' · СПЕЦНАЗ ' + state.scoreCT + ' : ' + state.scoreT + ' ТЕРРОРИСТЫ · УБИТО: ' + state.kills + ' · $' + Math.round(state.money || 0);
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
    updateTouchWeaponWidget();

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
    const scope = $('#scopeOverlay');
    const scoped = !w.knife && !w.oneShot && !(online && state.dead) && !state.roundOver && state.adsT > 0.32;
    if (scope) {
      scope.style.opacity = scoped ? String(clamp((state.adsT - 0.32) / 0.36, 0, 1)) : '0';
      scope.classList.toggle('on', scoped && state.adsT > 0.55);
    }
    ch.classList.toggle('scoped', scoped && state.adsT > 0.55);
    const gEl = $('#game'); if (gEl) gEl.classList.toggle('scoped', scoped && state.adsT > 0.55);
    const cross = (SAVE.settings && SAVE.settings.cross) || {};
    const baseGap = Number.isFinite(+cross.gap) ? +cross.gap : 7;
    const moving = Math.hypot(p.vx, p.vz) > 2;
    const chGap = baseGap + state.recoil * 8 + (moving ? 2 : 0) + (p.onGround ? 0 : 4);
    ch.style.setProperty('--ch-gap', Math.round(chGap * 100) / 100 + 'px');
    ch.style.setProperty('--gap', (6.5 + state.recoil * 9 + (moving ? 2.5 : 0) + (p.onGround ? 0 : 5)) + 'px');

    updateCombatUi();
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
    const spec = getSpectateTarget();
    const a = aimAngles();
    const eye = [spec ? spec.x : p.pos.x + bobX, spec ? 1.58 : p.pos.y + p.eye + bobY, spec ? spec.z : p.pos.z];
    const yaw = (spec ? spec.yaw : a.yaw) + shakeX;
    const pitch = spec ? -0.05 : clamp(a.pitch + shakeY - state.kick * 0.008, -1.52, 1.52);
    const sprintFov = !state.isTouch && Math.hypot(p.vx, p.vz) > 5.6 && !p.ads ? 3.5 : 0;
    const fov = clamp(SAVE.settings.fov * (1 - 0.24 * state.adsT) + sprintFov, 1, 120);

    const info = renderer.begin(eye, yaw, pitch, fov);
    if (!info) return;
    drawFloor(renderer, map);
    const nowB = performance.now();
    for (const b of map.boxes) {
      if (b.dead) continue;
      if (b.kind === 'barrel') {
        const flash = b.hp === 1 && Math.sin(nowB * 0.012 + b.x) > 0.2;
        const bc = flash ? [1.0, 0.62, 0.15] : [0.72, 0.20, 0.11];
        renderer.boxRot(b.x, 0.55, b.z, 0.66, 1.08, 0.66, bc, 0, 0, 0, flash ? 0.55 : 0.05);
        renderer.boxRot(b.x, 0.32, b.z, 0.72, 0.07, 0.72, [0.22, 0.20, 0.18], 0, 0, 0, 0.02);
        renderer.boxRot(b.x, 0.78, b.z, 0.72, 0.07, 0.72, [0.22, 0.20, 0.18], 0, 0, 0, 0.02);
        renderer.boxRot(b.x, 1.10, b.z, 0.54, 0.06, 0.54, [0.86, 0.44, 0.12], 0, 0, 0, 0.12);
        continue;
      }
      renderer.box(b.x, b.h / 2, b.z, b.w, b.h, b.d, b.color, 0, 0);
      if (b.h > 2.8 && b.kind !== 'container' && b.kind !== 'wall') {
        renderer.box(b.x, b.h + 0.07, b.z, b.w + 0.08, 0.12, b.d + 0.08, COL.accent, 0, 0.35);
      }
    }
    drawDecor(renderer, map);

    if (state.mode !== 'online') {
      for (const b of state.bots) {
        if (b === spec) continue;
        if (b.alive) drawCharacter(renderer, b, b.skin, b.hitFlash > 0, false);
        else if (b.deadT < 7) drawDeadCharacter(renderer, b, b.skin);
      }
      const nowMs = performance.now();
      if (state.mode === 'bomb' && (!state.bomb || !state.bomb.planted)) {
        const sites = mapBombSites(state.map);
        const pulse = 0.5 + 0.5 * Math.abs(Math.sin(nowMs * 0.003));
        for (const s of sites) {
          renderer.box(s.x, 0.06, s.z, 4.0, 0.08, 4.0, [0.45 * pulse + 0.2, 0.16 * pulse, 0.05], 0, 0.35 + 0.4 * pulse);
          renderer.box(s.x, 0.12, s.z, 2.0, 0.05, 2.0, [0.98, 0.44, 0.1], 0, 0.7);
          renderer.box(s.x, 1.6, s.z, 0.09, 3.2, 0.09, [0.98, 0.5, 0.14], 0, 0.55);
        }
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

    for (const g of state.liveGrenades) {
      const gc = GRENADES[g.type] ? hexToRgb(GRENADES[g.type].color).map(v => v / 255) : [0.7, 0.2, 0.15];
      renderer.boxRot(g.x, g.y, g.z, 0.07, 0.11, 0.07, gc, 0, 0, 0, 0.25);
    }
    for (const s of state.smokes) {
      const k = Math.min(1, s.t * 1.5) * Math.max(0, 1 - (s.t - s.dur + 1.5) / 1.5);
      for (let i = 0; i < 5; i++) {
        const ang = i * 1.26 + s.x;
        renderer.box(s.x + Math.cos(ang) * 1.3, 0.75 + Math.sin(i * 1.7 + s.t) * 0.18, s.z + Math.sin(ang) * 1.3,
          1.5 * k, 1.25 * k, 1.5 * k, [0.52, 0.56, 0.61], ang, 0.05);
      }
    }
    for (const f of state.fires) {
      for (let i = 0; i < 5; i++) {
        const ang = i * 1.26 + f.x;
        const h = 0.45 + Math.abs(Math.sin(f.t * 8 + i)) * 0.55;
        renderer.box(f.x + Math.cos(ang) * 0.9, h / 2, f.z + Math.sin(ang) * 0.9, 0.5, h, 0.5, i % 2 ? [1.0, 0.42, 0.08] : [1.0, 0.76, 0.2], ang, 0.9);
      }
    }
    state.vpCache = renderer.VP;
    state.eyeCache = eye;
    state.W = info.W; state.H = info.H;
    drawViewModel(fov, spec);
  }

  /* ---------- 3D-оружие и руки от первого лица (модели из Blender) ---------- */
  function drawViewModel(fov, spec) {
    const p = spec ? { vx: 0, vz: 0, reload: 0, reloadTotal: 1 } : state.player;
    if (!p || !renderer.ok || (!spec && state.dead)) return;
    if (!renderer.beginView(Math.max(10, (fov || 88) - 8 * state.adsT))) return;
    const R = renderer;
    const ads = state.adsT;
    const move = Math.min(1, Math.hypot(p.vx, p.vz) / 5);
    const t = performance.now();
    const bobX = Math.sin(state.bob) * 0.018 * move * (1 - ads * 0.85);
    const bobY = Math.abs(Math.cos(state.bob)) * 0.012 * move * (1 - ads * 0.85) + Math.sin(t * 0.0017) * 0.004 * (1 - ads * 0.7);
    const reloadK = p.reload > 0 ? 1 - p.reload / p.reloadTotal : 0;
    const dip = reloadK > 0 ? Math.sin(clamp(reloadK, 0, 1) * Math.PI) * 0.24 : 0;
    const kick = spec ? 0 : state.kick;
    const insp = (!spec && state.inspectT > 0) ? clamp(1 - state.inspectT / state.inspectTotal, 0, 1) : 0;
    const insP = Math.sin(insp * Math.PI);
    const vwId = spec ? (spec.weapon || 'rifle') : state.weapon;
    const w = WEAPONS[vwId] || WEAPONS.rifle;
    const gp = gloveDrawParams();
    const handOpts = { glove: gp.glove, mirrorHands: true };
    if (w.knife) {
      const k = KNIVES[spec ? (spec.knife || 'kitchen_steel') : SAVE.equippedKnife] || KNIVES.kitchen_steel;
      const kp = knifePalette(k);
      const swRaw = state.knifeSwing > 0 ? 1 - state.knifeSwing / 0.32 : 0;
      const sw = state.knifeSwing > 0 ? Math.sin(clamp(swRaw, 0, 1) * Math.PI) : 0;
      const drop = dip + Math.abs(bobY) * 0.3;
      const key = knifeModelKey(k);
      if (k.type === 'butterfly') {
        // Бабочка: в руке и при ударе сложена/не раскрывается и не крутится.
        // При осмотре раскрывается и крутится раскрытой на пальце, как ёлочка.
        const it = t * 0.001, u = insp;
        const spinY = u > 0 ? (Math.sin(u * Math.PI) * Math.PI * 3 + u * Math.PI * 2) : 0;
        const openIn = u > 0 ? Math.min(1, u / 0.14) : 0;
        const openOut = u > 0.86 ? Math.max(0, (1 - u) / 0.14) : 1;
        const openK = u > 0 ? Math.min(openIn, openOut) : 0;
        const splay = 0.055 + 0.31 * openK + (u > 0 ? Math.sin(u * Math.PI) * 0.025 : Math.sin(it * 1.9) * 0.012);
        const px = 0.225 + bobX - sw * 0.14 - insP * 0.03;
        const py = -0.2 + bobY - drop + sw * 0.07 + insP * 0.11 + Math.sin(it * 1.4) * 0.005;
        const pz = -0.46 - sw * 0.08 + insP * 0.03;
        const rx = 0.98 - sw * 1.25 + Math.sin(it * 1.25) * 0.025 + insP * 0.25;
        const ry = 0.19 - sw * 0.16 + insP * 0.38;
        const rz = -0.34 + sw * 0.85 - insP * 0.15;
        drawModel(R, key, px, py, pz, rx, ry, rz, 1.12, {
          palette: kp, hands: true, spinX: 0, spinY, spinZ: 0, mirrorHands: false,
          parts: { handle_a: [splay, 0, 0], handle_b: [-splay, 0, 0] }, isPistol: false,
          glove: gp.glove
        });
        return;
      }
      if (k.type === 'lollipop' || k.type === 'tree') {
        const it = t * 0.001;
        const u = insp;
        const spinY = u > 0 ? Math.sin(u * Math.PI) * Math.PI * 3 + u * Math.PI * 2 : Math.sin(it * 1.6) * 0.16;
        const px = 0.235 + bobX - sw * 0.13 - insP * 0.03;
        const py = -0.195 + bobY - drop + sw * 0.06 + insP * 0.11 + Math.sin(it * 1.4) * 0.006;
        const pz = -0.45 - sw * 0.08 + insP * 0.03;
        const rx = 0.78 - sw * 1.30 + Math.sin(it * 1.2) * 0.03 + insP * 0.30;
        const ry = 0.24 - sw * 0.18 + insP * 0.40;
        const rz = -0.36 + sw * 0.85 - insP * 0.15;
        drawModel(R, key, px, py, pz, rx, ry, rz, k.type === 'tree' ? 1.18 : 1.05, {
          palette: kp, hands: true, spinY, mirrorHands: false, glove: gp.glove, isPistol: false
        });
        return;
      }
      if (k.type === 'm9') {
        // M9: тяжёлый штык-нож с bowie-клинком и ребристой рукоятью, удар широкий рубящий.
        const p2 = insP;
        const px = 0.245 + bobX - sw * 0.24 - p2 * 0.04;
        const py = -0.195 + bobY - drop + sw * 0.09 + p2 * 0.10;
        const pz = -0.47 - sw * 0.13 + p2 * 0.03;
        const rx = 0.86 - sw * 1.55 + p2 * 0.50 + Math.sin(insp * Math.PI * 2) * 0.18;
        const ry = 0.24 - sw * 0.32 + (insp > 0 ? insp * Math.PI * 2 : 0);
        const rz = -0.40 + sw * 0.95 - p2 * 0.22;
        drawModel(R, key, px, py, pz, rx, ry, rz, 1.22, { palette: kp, hands: true, mirrorHands: false, glove: gp.glove, isPistol: false });
        return;
      }
      if (k.type === 'karambit') {
        // Керамбит: изогнутый коготь, кольцо навершия, вращение на пальце при осмотре.
        const spinT = insp > 0 ? insp : 0;
        const spinX = spinT * Math.PI * 2;
        const px = 0.250 + bobX - sw * 0.16 - insP * 0.03;
        const py = -0.190 + bobY - drop + sw * 0.055 + insP * 0.08;
        const pz = -0.45 - sw * 0.09;
        const rx = 0.54 - sw * 1.15 + bobY * 0.8 + insP * 0.25;
        const ry = 0.16 - sw * 0.18 + insP * 0.55;
        const rz = -0.32 + sw * 0.85 - insP * 0.3;
        drawModel(R, key, px, py, pz, rx, ry, rz, 1.06, { palette: kp, hands: true, spinX, mirrorHands: false, glove: gp.glove, isPistol: false });
        return;
      }
      const rx = 0.92 - sw * 1.35 + bobY * 0.8 + insP * 0.25;
      const ry = 0.24 - sw * 0.18 + insP * 0.55;
      const rz = -0.46 + sw * 0.85;
      drawModel(R, key, 0.255 + bobX - sw * 0.17 - insP * 0.04, -0.195 + bobY - drop + sw * 0.055 + insP * 0.08, -0.43 - sw * 0.09,
        rx, ry, rz, 1.03, { palette: kp, hands: true, spinX: insp > 0 ? insp * Math.PI * 2 : 0, isPistol: false, mirrorHands: false, glove: gp.glove });
      return;
    }
    const isPistol = w.cat === 'pistol';
    const blend = clamp((ads - 0.12) / 0.68, 0, 1);
    if (w.id === 'dualies') {
      // Две беретты: правая и левая в отдельных руках; после каждого выстрела отдача и вспышка чередуются.
      const side = state.dualSide === 1 ? 1 : 0; // 0 — правая, 1 — левая
      const dk = state.dualKick || 0;
      const bp = weaponPaletteById('dualies');
      const baseX = 0.145, baseY = -0.205, baseZ = -0.385;
      for (const s of [0, 1]) {
        const isL = s === 1, sgn = isL ? -1 : 1;
        const kk = side === s ? dk : 0;
        const px = sgn * (baseX + 0.010) + (isL ? -bobX : bobX) * 0.5 - sgn * insP * 0.04;
        const py = baseY + bobY - dip + kk * 0.030 + insP * 0.07;
        const pz = baseZ + kk * 0.062 + (isL ? 0.008 : 0) + insP * 0.03;
        const rx = 0.035 - kk * 0.34 + dip * 0.5 - insP * 0.20;
        const ry = -sgn * (0.075 - blend * 0.075) + insP * 0.45 * sgn;
        const rz = sgn * (-0.035) * (1 - blend) + sgn * 0.03;
        drawModel(R, 'beretta', px, py, pz, rx, ry, rz, 1.48, {
          palette: bp, hands: true, extraHandsKey: 'hand_single', replaceHands: true,
          mirrorHands: isL, glove: gp.glove, isPistol: true
        });
        if (state.muzzleFlash > 0 && side === s && ads < 0.6) {
          const mx = px + sgn * 0.012, my = py + 0.052 * 1.08, mz = pz - 0.19;
          R.boxRot(mx, my, mz, 0.14, 0.14, 0.2, [1.0, 0.72, 0.24], 0, 0, 0, 0.95);
          R.boxRot(mx, my, mz - 0.09, 0.065, 0.065, 0.2, [1.0, 0.94, 0.76], 0, 0, 0, 1);
        }
      }
      return;
    }
    const key = weaponModelKey(vwId);
    const hs = w.handsKey || (isPistol ? 'pistol' : 'rifle');
    const sc = (w.viewScale || (isPistol ? 1.05 : 0.92)) * 1.42;
    const hipX = isPistol ? (w.id === 'dualies' ? 0.115 : 0.125) : 0.115;
    const hipY = isPistol ? -0.200 : (w.cat === 'sniper' || w.cat === 'heavy' ? -0.225 : -0.235);
    const hipZ = isPistol ? -0.38 : (w.cat === 'sniper' ? -0.46 : (w.cat === 'heavy' ? -0.42 : -0.40));
    const adsY = -0.46, adsZ = -0.45;
    const px = lerp(hipX + bobX, 0.0, blend) + insP * 0.05;
    const py = lerp(hipY + bobY - dip - kick * 0.014, adsY, blend) + insP * 0.10;
    const pz = lerp(hipZ + kick * 0.05, adsZ, blend) + insP * 0.04;
    const rx = lerp((isPistol ? 0.02 : 0.015) - kick * 0.035 + dip * 0.55, 0.02, blend) - insP * 0.22;
    const ry = lerp(isPistol ? 0.035 : 0.018, 0, blend) + insP * 0.75;
    const rz = lerp(isPistol ? -0.035 : -0.030, 0, blend) - insP * 0.45;
    drawModel(R, key, px, py, pz, rx, ry, rz, sc, {
      palette: weaponPaletteById(vwId, spec ? spec.wskin : undefined), hands: true,
      extraHandsKey: hs === 'pistol' ? 'hands_pistol' : 'hands_rifle',
      replaceHands: true, mirrorHands: false, handsNoGlove: true,
      stickers: spec ? [] : weaponStickersFor(state.weapon), isPistol
    });
    if (state.muzzleFlash > 0 && ads < 0.55) {
      const my = py + (isPistol ? 0.055 : 0.032) * sc;
      const mz = pz - (isPistol ? 0.145 : (w.cat === 'sniper' ? 0.85 : (w.cat === 'heavy' ? 0.72 : 0.58))) * sc;
      R.boxRot(px, my, mz, 0.15, 0.15, 0.2, [1.0, 0.70, 0.22], 0, 0, 0, 0.95);
      R.boxRot(px, my, mz - 0.10, 0.07, 0.07, 0.2, [1.0, 0.92, 0.70], 0, 0, 0, 1);
    }
  }

  function drawCharacter(r, c, skinId, flash, isRemote) {
    const wid = c.weapon || (state.mode === 'bomb' ? 'pistol' : 'rifle');
    const knifeId = c.knife || (isRemote ? 'kitchen_steel' : SAVE.equippedKnife);
    drawHero3D(r, c.x, c.y || 0, c.z, c.yaw || 0, {
      skin: skinId, team: c.team, flash: flash, crouch: !!c.crouch, weapon: wid,
      knife: knifeId || 'kitchen_steel', wskin: isRemote ? c.wskin : null, remote: isRemote,
      knifeSwing: c.knifeSwing > 0 ? Math.sin(clamp(1 - c.knifeSwing / 0.32, 0, 1) * Math.PI) : 0,
      stickers: isRemote ? [] : weaponStickersFor(wid), scale: 1.24, walk: c.walk || 0, moving: !!c.moving,
      glove: gloveDrawParams().glove, mirrorHands: false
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
  function drawEscapeMinimap(ctx, W, H, p, nowMs) {
    const map = state.map; if (!map || !p) return;
    const R = clamp(Math.min(W, H) * 0.105, 52, 84);
    const cx = 16 + R, cy = 56 + R;
    const sc = (R - 6) / (map.size + 2);
    const toX = (x) => cx + x * sc, toY = (z) => cy + z * sc;
    ctx.save();
    // фон и рамка
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    const bg = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R);
    bg.addColorStop(0, 'rgba(24,46,74,.92)'); bg.addColorStop(1, 'rgba(6,12,22,.92)');
    ctx.fillStyle = bg; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R - 1, 0, Math.PI * 2); ctx.clip();
    // стены лабиринта
    const walls = state._escapeWalls && state._escapeWalls.map === map ? state._escapeWalls.list : (() => {
      const list = [];
      for (const b of map.boxes) if (b.kind === 'wall' || (b.h && b.h > 1.5 && b.kind !== 'platform')) list.push(b);
      state._escapeWalls = { map, list };
      return list;
    })();
    ctx.fillStyle = 'rgba(120,180,235,.72)';
    for (const b of walls) {
      const w = Math.max(1, b.w * sc), d = Math.max(1, b.d * sc);
      ctx.fillRect(toX(b.x) - w / 2, toY(b.z) - d / 2, w, d);
    }
    // подсказка маршрута: линия по полю от выхода к игроку
    if (state.exitFlow) {
      let sx = p.pos.x, sz = p.pos.z;
      ctx.beginPath(); ctx.moveTo(toX(sx), toY(sz));
      for (let i = 0; i < 170; i++) {
        const fd = flowDir(state.exitFlow, sx, sz);
        if (!fd) break;
        sx += fd.x * 1.8; sz += fd.z * 1.8;
        ctx.lineTo(toX(sx), toY(sz));
        if (state.escapeExit && Math.hypot(sx - state.escapeExit.x, sz - state.escapeExit.z) < 2.2) break;
      }
      ctx.strokeStyle = 'rgba(120,255,170,.55)'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 3]);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash([]);
    }
    // выход
    const ex = state.escapeExit;
    if (ex) {
      const exx = toX(ex.x), exy = toY(ex.z), pr = 3.2 + Math.sin(nowMs * 0.006) * 1.1;
      ctx.fillStyle = 'rgba(80,255,150,.28)'; ctx.beginPath(); ctx.arc(exx, exy, pr + 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#54ff9a'; ctx.beginPath(); ctx.arc(exx, exy, pr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#eafff2'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    // Снегурочка
    const boss = state.bots.find(b => b && b.boss && b.alive);
    if (boss) {
      const bx = toX(boss.x), by = toY(boss.z);
      ctx.fillStyle = 'rgba(255,60,80,.26)'; ctx.beginPath(); ctx.arc(bx, by, 7 + Math.sin(nowMs * 0.009) * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff4354'; ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.1; ctx.stroke();
    }
    // игрок (стрелка по направлению взгляда)
    const px = toX(p.pos.x), py = toY(p.pos.z);
    ctx.save(); ctx.translate(px, py); ctx.rotate(p.yaw || 0);
    ctx.fillStyle = '#4fd6ff'; ctx.strokeStyle = '#f2fbff'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(0, -5.2); ctx.lineTo(3.7, 4.2); ctx.lineTo(0, 2.2); ctx.lineTo(-3.7, 4.2); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.restore();
    // рамка
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(170,225,255,.75)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R + 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(10,20,34,.65)'; ctx.lineWidth = 2; ctx.stroke();
    // расстояние до выхода
    if (state.escapeExit) {
      const dist = Math.max(0, Math.round(Math.hypot(p.pos.x - state.escapeExit.x, p.pos.z - state.escapeExit.z)));
      ctx.font = '800 ' + Math.max(9, Math.round(R * 0.155)) + 'px Bahnschrift, Segoe UI, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(6,12,22,.8)';
      const label = 'ВЫХОД ' + dist + ' м';
      const tw = ctx.measureText(label).width + 12;
      ctx.fillRect(cx - tw / 2, cy + R - 13, tw, 17);
      ctx.fillStyle = '#9dffc4'; ctx.fillText(label, cx, cy + R - 4);
    }
    ctx.restore();
  }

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
    const snowHudT = performance.now() * 0.001;
    if (state.mode === 'escape') drawEscapeMinimap(ctx, W, H, p, snowHudT * 1000);
    for (let i = 0; i < 38; i++) {
      const sx = ((i * 137.5 + snowHudT * (28 + (i % 5) * 11)) % W + W) % W;
      const sy = ((i * 83.3 + snowHudT * (44 + (i % 7) * 16)) % (H + 20)) - 10;
      ctx.fillStyle = 'rgba(235,246,255,' + (0.28 + (i % 4) * 0.11) + ')';
      ctx.beginPath(); ctx.arc(sx, sy, 1.1 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
    }

    /* подписи и здоровье целей */
    const targets = state.mode === 'online' ? Array.from(state.remotes.values()) : state.bots;
    for (const t of targets) {
      if (!t.alive) continue;
      if (state.spectating && t === state.spectating) continue;
      const ally = t.team === 'ct';
      const enemyTeam = t.team === 't';
      const tp = [t.x, (t.crouch ? 1.78 : 2.12), t.z];
      const hp = M4.project(vp, tp, W, H);
      if (!hp || hp[2] > 75 || hp[0] < -80 || hp[0] > W + 80 || hp[1] < -40 || hp[1] > H + 40) continue;
      // Не показываем ники и полоски сквозь стены: только прямая видимость (без ESP).
      const eye = state.eyeCache;
      if (eye && state.map) {
        const losTo = (pt) => {
          const dx = pt[0] - eye[0], dy = pt[1] - eye[1], dz = pt[2] - eye[2];
          const dl = Math.hypot(dx, dy, dz);
          if (dl < 1.2) return true;
          const tw = rayWorld(state.map, eye, [dx / dl, dy / dl, dz / dl], dl);
          return tw >= dl - 0.42;
        };
        const topVisible = losTo(tp);
        const chestVisible = losTo([t.x, t.crouch ? 0.95 : 1.35, t.z]);
        if (!topVisible && !chestVisible) continue;
      }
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

    if (state.mode === 'bomb' && state.map && Array.isArray(state.map.sites) && state.map.sites.length && (!state.bomb || !state.bomb.planted)) {
      for (const s of state.map.sites) {
        const pt = M4.project(vp, [s.x, 3.3, s.z], W, H);
        if (!pt || pt[2] > 95 || pt[0] < -60 || pt[0] > W + 60 || pt[1] < -30 || pt[1] > H + 30) continue;
        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.font = '800 12px Bahnschrift, Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd6e6';
        ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 5;
        ctx.fillText('ПЛЕНТ ' + (s.id || 'A'), pt[0], pt[1]);
        ctx.restore();
      }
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
    const kick = spec ? 0 : state.kick;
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
    const kick = spec ? 0 : state.kick;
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
  let perfAcc = 0, perfFrames = 0;
  function loop(now) {
    if (!state.active) { loopRunning = false; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - state.lastT) / 1000 || 0.016));
    state.lastT = now;
    perfAcc += dt; perfFrames++;
    if (perfAcc >= 1.2) {
      const fps = perfFrames / perfAcc; perfFrames = 0; perfAcc = 0;
      if (fps < 32 && renderer.perfScale > 0.5) { renderer.perfScale = Math.max(0.5, renderer.perfScale - 0.12); document.body.classList.add('low-perf'); }
      else if (fps > 52 && renderer.perfScale < 1) { renderer.perfScale = Math.min(1, renderer.perfScale + 0.05); if (renderer.perfScale >= 0.95) document.body.classList.remove('low-perf'); }
    }
    if (!state.paused && !state.over && !state.buyOpen) update(dt);
    drawWorld();
    drawHud();
    requestAnimationFrame(loop);
  }

  /* ---------- магазин в бою: столбцы по категориям, гранаты и броня снизу ---------- */
  function buyInfo(id) {
    const p = state.player;
    if (!p || !state.active) return null;
    const money = state.money;
    if (GRENADES[id]) {
      const g = GRENADES[id], cnt = state.grenades[id] || 0;
      return { price: g.price, money: '$' + g.price, label: g.name, disabled: money < g.price || cnt >= g.max,
        meta: 'есть ' + cnt + '/' + g.max, count: cnt, max: g.max };
    }
    if (id === 'armor') return { price: ARMOR_PRICE, money: '$' + ARMOR_PRICE, label: 'Броня 100', meta: 'сейчас ' + Math.round(state.armor || 0), disabled: money < ARMOR_PRICE || state.armor >= 100 };
    if (id === 'ammo') {
      let full = true;
      for (const k in (p.slots || {})) {
        const w = WEAPONS[k]; const s = p.slots[k];
        if (w && !w.knife && s && (s.ammo < w.mag || s.reserve < w.reserve)) full = false;
      }
      return { price: 150, money: '$150', label: 'Боеприпасы', meta: 'полный боезапас', disabled: money < 150 || full };
    }
    if (id === 'defuse') {
      if (state.team !== 'ct' || state.mode !== 'bomb') return null;
      return { price: DEFUSE_PRICE, money: '$' + DEFUSE_PRICE, label: 'Дефьюзер', meta: 'разминирование 4 с вместо 10 с', disabled: money < DEFUSE_PRICE || state.hasDefuse };
    }
    const w = WEAPONS[id];
    if (!w || w.knife || w.cat === 'knife') return null;
    if (w.side !== 'both' && w.side !== state.team) return null;
    const pistol = w.cat === 'pistol';
    const cur = pistol ? secondaryWeaponId() : primaryWeaponId();
    if (cur === id) {
      const inHand = state.weapon === id;
      return { price: 0, money: inHand ? 'В РУКАХ' : 'В НАЛИЧИИ', label: inHand ? 'В РУКАХ' : 'ЭКИПИРОВАТЬ', meta: 'куплено', disabled: inHand, owned: true };
    }
    return { price: w.price, money: '$' + w.price, label: 'КУПИТЬ', meta: (w.damage + (w.pellets ? '×' + w.pellets : '')) + ' урон' + (w.scoped ? ' · прицел' : ''), disabled: money < w.price };
  }

  function renderBuyList() {
    const moneyEl = $('#buyMoney');
    if (moneyEl) moneyEl.textContent = '$ ' + Math.max(0, Math.round(state.money || 0));
    const teamEl = $('#buyTeam'); if (teamEl) teamEl.textContent = (TEAM_INFO[state.team] || TEAM_INFO.ct).name;
    const earnedEl = $('#buyEarned'); if (earnedEl) earnedEl.textContent = 'за раунд: +$' + (state.roundEarned || 0) + ' · киллов: ' + (state.roundKills || 0);
    const colsEl = $('#buyColumns'); if (!colsEl) return;
    const cols = BUY_MENU[state.team] || BUY_MENU.ct;
    const html = [];
    for (const col of cols) {
      html.push('<section class="buy-col" data-cat="' + col.id + '"><h4>' + esc(col.name) + '</h4>');
      for (const id of col.items) {
        const w = WEAPONS[id], info = buyInfo(id);
        if (!w || !info) continue;
        const own = info.owned ? ' owned' : '';
        html.push('<button type="button" class="buy-item' + own + '" data-buy-id="' + id + '"' + (info.disabled ? ' disabled' : '') + '>' +
          '<span class="bi-name">' + esc(w.name) + '</span>' +
          '<span class="bi-meta">' + esc(info.meta || '') + '</span>' +
          '<span class="bi-price">' + esc(info.money) + '</span></button>');
      }
      html.push('</section>');
    }
    colsEl.innerHTML = html.join('');
    const bot = [];
    bot.push('<div class="buy-bottom-group"><h4>ГРАНАТЫ</h4><div class="buy-bottom-row">');
    for (const id of GRENADE_ORDER) {
      const g = GRENADES[id], info = buyInfo(id);
      bot.push('<button type="button" class="buy-item buy-nade" data-buy-id="' + id + '"' + (info.disabled ? ' disabled' : '') + '>' +
        '<span class="bi-name">' + esc(g.name) + ' <i>' + info.count + '/' + info.max + '</i></span>' +
        '<span class="bi-meta">клавиша ' + g.key + '</span><span class="bi-price">' + esc(info.money) + '</span></button>');
    }
    bot.push('</div></div><div class="buy-bottom-group"><h4>ЗАЩИТА И ПРИПАСЫ</h4><div class="buy-bottom-row">');
    for (const id of ['armor', 'ammo', 'defuse']) {
      const info = buyInfo(id); if (!info) continue;
      const nm = id === 'armor' ? 'БРОНЯ' : (id === 'ammo' ? 'ПАТРОНЫ' : 'ДЕФЬЮЗЕР');
      bot.push('<button type="button" class="buy-item buy-support" data-buy-id="' + id + '"' + (info.disabled ? ' disabled' : '') + '>' +
        '<span class="bi-name">' + esc(info.label) + '</span><span class="bi-meta">' + esc(info.meta || '') + '</span>' +
        '<span class="bi-price">' + esc(info.money) + '</span></button>');
    }
    bot.push('</div></div>');
    const bottomEl = $('#buyBottom'); if (bottomEl) bottomEl.innerHTML = bot.join('');
  }

  function openBuyMenu() {
    if (state.buyOpen) return;
    if (!state.active || state.over || state.paused || state.phase !== 'fight' || state.dead || state.roundOver) return;
    const menu = $('#buyMenu'); if (!menu) return;
    state.buyOpen = true;
    state.mouseDown = false; state.ads = false; state.adsTouch = false; state.keys = {}; state.inspectT = 0;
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
    if (!state.buyOpen) return;
    const p = state.player; if (!p) return;
    const info = buyInfo(id);
    if (!info || info.disabled) return;
    if (state.money < info.price) return;
    state.money -= info.price;
    if (GRENADES[id]) {
      state.grenades[id] = Math.min(GRENADES[id].max, (state.grenades[id] || 0) + 1);
    } else if (id === 'armor') {
      state.armor = 100;
    } else if (id === 'defuse') {
      state.hasDefuse = true; state.defuseNeed = DEFUSE_FAST;
    } else if (id === 'ammo') {
      for (const k in (p.slots || {})) {
        const w = WEAPONS[k];
        if (w && !w.knife) p.slots[k] = { ammo: w.mag, reserve: w.reserve };
      }
      equipWeapon(state.weapon);
    } else {
      const w = WEAPONS[id]; if (!w) return;
      if (w.cat === 'pistol') {
        state.secondaryId = id;
        p.slots[id] = { ammo: w.mag, reserve: w.reserve };
      } else {
        state.primaryId = id; state.primaryAvail = true;
        p.slots[id] = { ammo: w.mag, reserve: w.reserve };
      }
      equipWeapon(id);
    }
    Sound.ui();
    renderBuyList();
    updateHudDom();
  }

  /* ---------- осмотр оружия на V, гранаты, наблюдатель ---------- */
  function startInspect() {
    const p = state.player; if (!p) return;
    if (!state.active || state.over || state.paused || state.buyOpen || state.phase !== 'fight' || state.dead || p.reload > 0) return;
    state.inspectT = state.inspectTotal = (state.weapon === 'knife' ? 1.8 : 1.25);
    state.ads = false; state.adsTouch = false;
    const ta = $('#tAds'); if (ta) ta.classList.remove('ads-on');
  }

  function throwGrenade(type) {
    const g = GRENADES[type], p = state.player; if (!g || !p) return;
    if (!state.active || state.over || state.paused || state.buyOpen || state.dead || state.phase !== 'fight') return;
    if ((state.grenades[type] || 0) <= 0) { toast('Нет гранаты: ' + g.name, 1200, 'bad'); return; }
    if (state.grenadeCd > 0) return;
    state.grenades[type]--;
    state.grenadeCd = 0.75;
    const a = aimAngles(), cosP = Math.cos(a.pitch);
    const dx = Math.sin(a.yaw) * cosP, dz = -Math.cos(a.yaw) * cosP, dy = Math.sin(a.pitch) + 0.12;
    const dl = Math.hypot(dx, dy, dz) || 1;
    state.liveGrenades.push({ type, x: p.pos.x + dx * 0.45, y: p.pos.y + p.eye - 0.12, z: p.pos.z + dz * 0.45,
      vx: dx / dl * 11, vy: dy / dl * 11 + 2.2, vz: dz / dl * 11, t: 0, fuse: g.fuse });
    state.inspectT = 0;
    Sound.step();
  }

  function explodeGrenade(g) {
    const G = GRENADES[g.type]; if (!G) return;
    if (g.type === 'he') {
      Sound.shot(true); state.shake = 1;
      for (const b of state.bots) {
        if (!b.alive || b.team === state.team) continue;
        const d = Math.hypot(b.x - g.x, b.z - g.z);
        if (d <= G.radius) damageBot(b, Math.max(16, Math.round(G.dmg * (1 - d / G.radius * 0.65))), false, true);
      }
      for (let i = 0; i < 6; i++) addImpact([g.x + rnd(-1, 1), 0.4 + rnd(0, 1.2), g.z + rnd(-1, 1)], 'spark');
    } else if (g.type === 'flash') {
      const p = state.player, d = Math.hypot(p.pos.x - g.x, p.pos.z - g.z);
      if (!state.dead && d <= G.radius) state.flashT = Math.max(state.flashT, G.blind * (1 - d / G.radius * 0.5));
      for (const b of state.bots) if (b.alive && b.team !== state.team && Math.hypot(b.x - g.x, b.z - g.z) <= G.radius) b.stun = Math.max(b.stun || 0, G.blind * 0.8);
      Sound.roundStart();
    } else if (g.type === 'smoke') {
      state.smokes.push({ x: g.x, z: g.z, r: G.radius, t: 0, dur: G.dur });
    } else if (g.type === 'molotov') {
      state.fires.push({ x: g.x, z: g.z, r: G.radius, t: 0, dur: G.dur, tick: 0 });
      Sound.shot(false);
    }
  }

  function updateGrenades(dt) {
    const map = state.map; if (!map) return;
    for (let i = state.liveGrenades.length - 1; i >= 0; i--) {
      const g = state.liveGrenades[i];
      g.t += dt; g.vy -= 13 * dt;
      let nx = g.x + g.vx * dt, nz = g.z + g.vz * dt;
      const lim = map.size - 0.8;
      const cx = clamp(nx, -lim, lim), cz = clamp(nz, -lim, lim);
      if (Math.abs(cx - nx) > 1e-4) g.vx *= -0.35;
      if (Math.abs(cz - nz) > 1e-4) g.vz *= -0.35;
      g.x = cx; g.z = cz;
      let ny = g.y + g.vy * dt;
      if (ny <= 0.10) { g.y = 0.10; g.vy = Math.abs(g.vy) * 0.28; g.vx *= 0.7; g.vz *= 0.7; if (Math.abs(g.vy) < 0.5) g.vy = 0; }
      else g.y = ny;
      if (g.t >= g.fuse) { explodeGrenade(g); state.liveGrenades.splice(i, 1); }
    }
    for (let i = state.smokes.length - 1; i >= 0; i--) {
      const s = state.smokes[i]; s.t += dt; if (s.t >= s.dur) state.smokes.splice(i, 1);
    }
    for (let i = state.fires.length - 1; i >= 0; i--) {
      const f = state.fires[i]; f.t += dt; f.tick = (f.tick || 0) + dt;
      if (f.tick >= 0.5) {
        f.tick = 0;
        for (const b of state.bots) if (b.alive && b.team !== state.team && Math.hypot(b.x - f.x, b.z - f.z) <= f.r) damageBot(b, 11, false, true);
        const p = state.player; if (!state.dead && Math.hypot(p.pos.x - f.x, p.pos.z - f.z) <= f.r) hurtPlayer(7);
      }
      if (f.t >= f.dur) state.fires.splice(i, 1);
    }
  }

  function aliveAllies() { return state.bots.filter(b => b.alive && b.team === state.team); }
  function getSpectateTarget() {
    if (state.mode === 'online' || !state.dead || state.phase !== 'fight') return null;
    const a = aliveAllies(); if (!a.length) return null;
    state.spectateIndex = ((state.spectateIndex || 0) % a.length + a.length) % a.length;
    state.spectating = a[state.spectateIndex];
    return state.spectating;
  }
  function cycleSpectate(dir) {
    const a = aliveAllies(); if (!a.length) return;
    state.spectateIndex = ((state.spectateIndex || 0) + (dir < 0 ? a.length - 1 : 1)) % a.length;
    state.spectating = a[state.spectateIndex];
    Sound.ui();
  }

  /* ---------- ввод ---------- */
  function bindInput() {
    window.addEventListener('keydown', e => {
      const modalOpen = !$('#modal').classList.contains('hidden');
      const hubOpen = !$('#hub').classList.contains('hidden');
      if (e.code === 'Escape') {
        if (state.scoreboardOpen) { state.scoreboardOpen = false; e.preventDefault(); return; }
        if (modalOpen) { if (typeof closeModal === 'function') closeModal(); return; }
        if (hubOpen) { if (typeof closeHub === 'function') closeHub(); return; }
        const tlEditor = $('#touchLayout');
        if (tlEditor && !tlEditor.classList.contains('hidden')) { closeTouchLayoutEditor(false); e.preventDefault(); return; }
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
      if (e.code === 'KeyB' && !e.repeat) { openBuyMenu(); e.preventDefault(); }
      if (e.code === 'KeyR' && !e.repeat) reload();
      if (e.code === 'KeyV' && !e.repeat) { e.preventDefault(); startInspect(); }
      if (e.code === 'Digit1' || e.code === 'Numpad1') { if (!e.repeat) { e.preventDefault(); selectSlot(1); } }
      if (e.code === 'Digit2' || e.code === 'Numpad2') { if (!e.repeat) { e.preventDefault(); selectSlot(2); } }
      if (e.code === 'Digit3' || e.code === 'Numpad3') { if (!e.repeat) { e.preventDefault(); selectSlot(3); } }
      const nadeIdx = { Digit4: 0, Digit5: 1, Digit6: 2, Digit7: 3 }[e.code];
      if (nadeIdx != null && !e.repeat) { e.preventDefault(); throwGrenade(GRENADE_ORDER[nadeIdx]); }
      if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && state.dead && state.mode !== 'online') {
        e.preventDefault(); cycleSpectate(e.code === 'ArrowLeft' ? -1 : 1);
      }
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) jump(); }
      if (e.code === 'Tab') { e.preventDefault(); state.scoreboardOpen = true; }
    });
    window.addEventListener('keyup', e => {
      state.keys[e.code] = false;
      if (e.code === 'Tab') state.scoreboardOpen = false;
    });
    window.addEventListener('blur', () => { state.keys = {}; state.mouseDown = false; state.ads = false; state.scoreboardOpen = false; });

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
      if (state.mode === 'online') { quit(); return; }
      play(state.gameMode || 'tdm', state.mapId);
    });
    const btnMatchLobby = $('#btnMatchLobby');
    if (btnMatchLobby) btnMatchLobby.addEventListener('click', quit);
    const buyCloseBtn = $('#buyClose');
    if (buyCloseBtn) buyCloseBtn.addEventListener('click', closeBuyMenu);
    const buyListEl = $('#buyMenu');
    if (buyListEl) buyListEl.addEventListener('click', e => {
      const btn = e.target && e.target.closest ? e.target.closest('[data-buy-id]') : null;
      if (!btn || btn.disabled) return;
      buyItem(btn.getAttribute('data-buy-id'));
    });
    const specPrev = $('#specPrev'), specNext = $('#specNext');
    if (specPrev) specPrev.addEventListener('click', () => cycleSpectate(-1));
    if (specNext) specNext.addEventListener('click', () => cycleSpectate(1));
    const touchShopBtn = $('#touchShop');
    if (touchShopBtn) touchShopBtn.addEventListener('click', e => { e.preventDefault(); openBuyMenu(); });
    const tMenuBtn = $('#tMenu');
    if (tMenuBtn) tMenuBtn.addEventListener('pointerdown', e => { e.preventDefault(); if (state.active && !state.over) setPaused(true); });
    const tInspectBtn = $('#tInspect');
    if (tInspectBtn) tInspectBtn.addEventListener('pointerdown', e => { e.preventDefault(); startInspect(); });
    const touchLayoutBtn = $('#btnTouchLayout');
    if (touchLayoutBtn) touchLayoutBtn.addEventListener('click', openTouchLayoutEditor);
    const tlSave = $('#tlSave'); if (tlSave) tlSave.addEventListener('click', () => closeTouchLayoutEditor(true));
    const tlClose = $('#tlClose'); if (tlClose) tlClose.addEventListener('click', () => closeTouchLayoutEditor(false));
    const tlReset = $('#tlReset'); if (tlReset) tlReset.addEventListener('click', () => {
      touchEditDraft = JSON.parse(JSON.stringify(TOUCH_DEFAULTS));
      const sc = $('#tlScale'); if (sc) sc.value = '100';
      const sv = $('#tlScaleVal'); if (sv) sv.textContent = '100%';
      const ed = $('#touchLayout'); if (ed) ed.style.setProperty('--t-scale', '1');
      renderTouchEditorNodes();
    });
    const tlScale = $('#tlScale'); if (tlScale) tlScale.addEventListener('input', e => {
      const v = clamp(+e.target.value || 100, 70, 130);
      const sv = $('#tlScaleVal'); if (sv) sv.textContent = v + '%';
      const ed = $('#touchLayout'); if (ed) ed.style.setProperty('--t-scale', (v / 100).toFixed(2));
    });
    applyTouchLayout();
    bindTouch();
    window.addEventListener('touchstart', () => {
      if (state.active && !state.isTouch) {
        state.isTouch = true;
        try { if (document.pointerLockElement === worldCv) document.exitPointerLock(); } catch (e) {}
        updateLockUi();
      }
    }, { passive: true });
  }

  /* ---------- раскладка сенсорных кнопок ---------- */
  const TOUCH_DEFAULTS = {
    fire: { x: 84, y: 72 }, ads: { x: 67, y: 59 }, reload: { x: 92, y: 40 }, wheel: { x: 71, y: 44 },
    jump: { x: 76, y: 84 }, crouch: { x: 57, y: 79 }, inspect: { x: 77, y: 30 },
    shop: { x: 50, y: 16 }, menu: { x: 93, y: 14 }, joy: { x: 14, y: 75 }
  };
  const TOUCH_LABELS = { fire: 'ОГОНЬ', ads: 'ПРИЦЕЛ', reload: 'ПЕРЕЗ.', jump: 'ПРЫЖОК', crouch: 'СЕСТЬ', inspect: 'ОСМОТР', shop: 'МАГАЗИН', menu: 'МЕНЮ', joy: 'ДЖОЙСТИК', wheel: 'СМЕНА ОРУЖИЯ' };
  let touchEditDraft = null;

  function touchLayoutData() {
    const src = (SAVE.settings && SAVE.settings.touchLayout) || {};
    const out = {};
    for (const k in TOUCH_DEFAULTS) {
      const p = src[k] || {};
      out[k] = {
        x: clamp(Number.isFinite(+p.x) ? +p.x : TOUCH_DEFAULTS[k].x, 3, 97),
        y: clamp(Number.isFinite(+p.y) ? +p.y : TOUCH_DEFAULTS[k].y, 3, 97)
      };
    }
    return out;
  }
  function touchScaleValue() {
    const v = +((SAVE.settings && SAVE.settings.touchScale) || 100);
    return clamp(Number.isFinite(v) ? v : 100, 70, 130);
  }
  function applyTouchLayout() {
    const ui = $('#touchUI'); if (!ui) return;
    const data = touchLayoutData();
    ui.style.setProperty('--t-scale', (touchScaleValue() / 100).toFixed(2));
    $$('[data-tctl]', ui).forEach(el => {
      const p = data[el.dataset.tctl]; if (!p) return;
      el.style.left = p.x + '%'; el.style.top = p.y + '%';
    });
  }
  function renderTouchEditorNodes() {
    const field = $('#tlField'); if (!field || !touchEditDraft) return;
    field.innerHTML = '';
    for (const k in TOUCH_DEFAULTS) {
      const p = touchEditDraft[k];
      const el = document.createElement(k === 'joy' ? 'div' : 'button');
      if (k !== 'joy') el.type = 'button';
      el.className = 'tl-node ' + (k === 'joy' ? 'tl-joy' : 'tl-btn tl-' + k);
      el.dataset.ctl = k;
      el.innerHTML = k === 'joy' ? '<span class="tl-joy-base"><i></i></span><em>' + TOUCH_LABELS[k] + '</em>' : TOUCH_LABELS[k];
      el.style.left = p.x + '%'; el.style.top = p.y + '%';
      let drag = null;
      el.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        const r = field.getBoundingClientRect();
        drag = { id: e.pointerId, r, sx: e.clientX, sy: e.clientY, px: p.x, py: p.y };
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
        el.classList.add('drag');
      });
      el.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        e.preventDefault();
        const nx = clamp(drag.px + (e.clientX - drag.sx) / drag.r.width * 100, 3, 97);
        const ny = clamp(drag.py + (e.clientY - drag.sy) / drag.r.height * 100, 3, 97);
        touchEditDraft[k] = { x: Math.round(nx * 10) / 10, y: Math.round(ny * 10) / 10 };
        el.style.left = nx + '%'; el.style.top = ny + '%';
      });
      const end = e => { if (drag && e.pointerId === drag.id) { drag = null; el.classList.remove('drag'); } };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      field.appendChild(el);
    }
  }
  function openTouchLayoutEditor() {
    if (!state.active || state.over) return;
    if (!state.paused) setPaused(true);
    $('#pause').classList.add('hidden');
    touchEditDraft = touchLayoutData();
    const ed = $('#touchLayout'); if (!ed) return;
    ed.classList.remove('hidden'); ed.setAttribute('aria-hidden', 'false');
    ed.style.setProperty('--t-scale', (touchScaleValue() / 100).toFixed(2));
    const sc = $('#tlScale'); if (sc) sc.value = String(touchScaleValue());
    const sv = $('#tlScaleVal'); if (sv) sv.textContent = touchScaleValue() + '%';
    renderTouchEditorNodes();
  }
  function closeTouchLayoutEditor(save) {
    const ed = $('#touchLayout');
    if (save && touchEditDraft) {
      SAVE.settings.touchLayout = touchEditDraft;
      const sc = +((($('#tlScale') || {}).value) || 100);
      SAVE.settings.touchScale = clamp(Number.isFinite(sc) ? sc : 100, 70, 130);
      saveNow();
      applyTouchLayout();
      if (typeof toast === 'function') toast('Раскладка кнопок сохранена', 1800, 'ok');
    }
    touchEditDraft = null;
    if (ed) { ed.classList.add('hidden'); ed.setAttribute('aria-hidden', 'true'); }
    if (state.active && !state.over) {
      $('#pause').classList.remove('hidden');
      updatePauseStats();
    }
  }

  function touchHasBomb() {
    return state.mode === 'bomb' && state.team === 't' && !!state.bombHeld && !state.dead && !state.over;
  }
  function drawTouchWeaponIcon(kind, label) {
    const cv = $('#tWeaponIcon'); if (!cv || !cv.getContext) return;
    const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    const stroke = '#eaf6ff', accent = '#7ee0ff', dark = 'rgba(8,14,24,.55)';
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (kind === 'bomb') {
      g.fillStyle = '#2b3340'; g.strokeStyle = stroke; g.lineWidth = 4;
      g.beginPath(); g.roundRect(26, 24, 68, 34, 8); g.fill(); g.stroke();
      g.fillStyle = '#ff4b57'; g.beginPath(); g.arc(78, 41, 5 + (Math.sin(performance.now() / 140) > 0 ? 2 : 0), 0, 7); g.fill();
      g.strokeStyle = accent; g.lineWidth = 3; g.beginPath(); g.moveTo(32, 26); g.quadraticCurveTo(18, 10, 42, 14); g.stroke();
    } else if (kind === 'knife') {
      g.fillStyle = '#b8c6d8'; g.strokeStyle = stroke; g.lineWidth = 3;
      g.beginPath(); g.moveTo(16, 52); g.lineTo(74, 18); g.lineTo(92, 16); g.lineTo(82, 32); g.lineTo(38, 58); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#3a2b22'; g.beginPath(); g.roundRect(8, 48, 34, 12, 5); g.fill(); g.stroke();
    } else if (kind === 'pistol') {
      g.fillStyle = '#c6d3e2'; g.strokeStyle = stroke; g.lineWidth = 3;
      g.beginPath(); g.moveTo(20, 24); g.lineTo(98, 24); g.lineTo(98, 38); g.lineTo(54, 38); g.lineTo(46, 58); g.lineTo(26, 58); g.lineTo(32, 38); g.lineTo(20, 38); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = dark; g.lineWidth = 2; g.beginPath(); g.moveTo(26, 30); g.lineTo(88, 30); g.stroke();
    } else {
      g.fillStyle = '#b9c7d8'; g.strokeStyle = stroke; g.lineWidth = 3;
      g.beginPath(); g.moveTo(8, 34); g.lineTo(28, 28); g.lineTo(78, 28); g.lineTo(78, 22); g.lineTo(112, 22); g.lineTo(112, 34); g.lineTo(86, 36); g.lineTo(80, 46); g.lineTo(62, 46); g.lineTo(58, 38); g.lineTo(42, 38); g.lineTo(38, 54); g.lineTo(26, 54); g.lineTo(30, 38); g.lineTo(8, 42); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = accent; g.fillRect(46, 31, 22, 4);
    }
    const lab = $('#tWeaponLabel'); if (lab) lab.textContent = label;
  }
  function updateTouchWeaponWidget() {
    const w = $('#tWeaponWheel'); if (!w) return;
    const hasBomb = touchHasBomb();
    if (state.bombSelected && !hasBomb) state.bombSelected = false;
    let kind = 'rifle', label = 'ОРУЖИЕ';
    if (state.bombSelected && hasBomb) { kind = 'bomb'; label = 'БОМБА'; }
    else if (state.weapon === 'knife') { kind = 'knife'; label = 'НОЖ'; }
    else if (WEAPONS[state.weapon] && (WEAPONS[state.weapon].cat === 'pistol' || state.weapon === secondaryWeaponId())) { kind = 'pistol'; label = (WEAPONS[state.weapon].name || 'ПИСТОЛЕТ').toUpperCase(); }
    else if (WEAPONS[state.weapon]) { kind = 'rifle'; label = (WEAPONS[state.weapon].name || 'ОРУЖИЕ').toUpperCase(); }
    w.classList.toggle('has-bomb', hasBomb);
    w.classList.toggle('bomb-on', !!state.bombSelected && hasBomb);
    w.dataset.kind = kind;
    drawTouchWeaponIcon(kind, label);
  }
  function touchWheelAction(dir) {
    if (!state.active || state.over || state.paused || state.buyOpen || state.dead || state.phase !== 'fight') return;
    const w = $('#tWeaponWheel');
    if (dir === 'left') { state.bombSelected = false; if (!selectSlot(3)) toast('Нож недоступен', 1000); }
    else if (dir === 'right') { state.bombSelected = false; if (!selectSlot(2)) toast('Пистолета нет', 1000); }
    else if (dir === 'down') { state.bombSelected = false; if (!selectSlot(1)) toast(state.primaryId ? 'Основное оружие недоступно' : 'Основного оружия нет', 1200); }
    else if (dir === 'up') {
      if (touchHasBomb()) { state.bombSelected = true; toast('БОМБА В РУКАХ — зажмите E на точке', 1600); }
      else { toast('Бомбы у вас нет', 1200); }
    }
    if (w) { w.classList.remove('swipe-left', 'swipe-right', 'swipe-up', 'swipe-down'); void w.offsetWidth; w.classList.add('swipe-' + dir); }
    updateTouchWeaponWidget();
  }
  function bindTouchWeaponWheel() {
    const w = $('#tWeaponWheel'); if (!w) return;
    let drag = null;
    w.addEventListener('pointerdown', e => {
      if (!state.active || state.over) return;
      e.preventDefault(); e.stopPropagation();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false };
      w.classList.add('down');
      try { w.setPointerCapture(e.pointerId); } catch (err) {}
    });
    w.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id || drag.used) return;
      e.preventDefault(); e.stopPropagation();
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      const th = Math.max(18, w.getBoundingClientRect().width * 0.22);
      if (Math.max(Math.abs(dx), Math.abs(dy)) < th) return;
      drag.used = true;
      if (Math.abs(dx) >= Math.abs(dy)) touchWheelAction(dx < 0 ? 'left' : 'right');
      else touchWheelAction(dy < 0 ? 'up' : 'down');
    });
    const end = e => {
      if (drag && e.pointerId === drag.id) { drag = null; w.classList.remove('down'); }
    };
    w.addEventListener('pointerup', end); w.addEventListener('pointercancel', end);
    updateTouchWeaponWidget();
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
    bindTouchWeaponWheel();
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

