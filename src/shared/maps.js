/* СТАНДШУТЕР 3 — общие данные карт и геометрия (браузер + сервер) */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SS3Shared = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COL = {
    floorA: [0.165, 0.19, 0.235],
    floorB: [0.205, 0.232, 0.282],
    wall: [0.24, 0.28, 0.345],
    wallHi: [0.30, 0.34, 0.41],
    crate: [0.42, 0.33, 0.22],
    crateHi: [0.52, 0.41, 0.27],
    metal: [0.25, 0.30, 0.37],
    metalHi: [0.36, 0.42, 0.50],
    accent: [0.98, 0.44, 0.10],
    accent2: [1.0, 0.62, 0.24],
    cyan: [0.20, 0.76, 0.96],
    sand: [0.52, 0.44, 0.30],
    sandHi: [0.64, 0.55, 0.38],
    cont: [0.55, 0.20, 0.14],
    contBlue: [0.13, 0.32, 0.44],
    contGreen: [0.18, 0.40, 0.28],
    dark: [0.10, 0.13, 0.18]
  };

  const MAPS = {
    core: {
      id: 'core', name: 'ЯДРО', sub: 'центр · симметрия', tag: 'Ближний бой',
      desc: 'Арена «Ядро»: симметричная карта с центральной платформой и укрытиями по углам.',
      fog: [0.055, 0.075, 0.105], sky: [0.035, 0.055, 0.09], accent: '#ff7a1a', size: 46, maxPlayers: 12
    },
    port: {
      id: 'port', name: 'ПОРТ', sub: 'контейнеры · коридоры', tag: 'Средняя дистанция',
      desc: 'Порт: длинные контейнерные коридоры, прострелы и рискованные обходы.',
      fog: [0.05, 0.07, 0.095], sky: [0.03, 0.045, 0.07], accent: '#38d0ff', size: 50, maxPlayers: 12
    },
    dunes: {
      id: 'dunes', name: 'ДЮНЫ', sub: 'открытая пустыня', tag: 'Дальняя дистанция',
      desc: 'Дюны: открытая пустынная арена, низкие стены и долгие прострелы.',
      fog: [0.15, 0.12, 0.085], sky: [0.12, 0.10, 0.08], accent: '#ffc548', size: 52, maxPlayers: 12
    }
  };

  const SPAWNS = {
    core: [[0, 19], [0, -19], [11, 19], [-11, 19], [11, -19], [-11, -19], [19, 15], [-19, 15], [19, -15], [-19, -15]],
    port: [[0, 21], [0, -21], [-17, 20], [17, 20], [-17, -20], [17, -20], [22, 8], [-22, 8], [22, -8], [-22, -8]],
    dunes: [[0, 23.5], [0, -23.5], [13.8, 19], [-13.8, 19], [-13.8, -19], [13.8, -19], [22.3, 7.3], [-22.3, 7.3], [-22.3, -7.3], [22.3, -7.3]]
  };

  const CACHE = {};

  function buildMap(id) {
    if (!MAPS[id]) id = 'core';
    if (CACHE[id]) return CACHE[id];
    const meta = MAPS[id];
    const s = meta.size / 2;
    const boxes = [];
    const decor = [];
    const T = 1.2, H = 5.2;
    const add = (x, z, w, d, h, color, kind) => boxes.push({ x, z, w, d, h, color: color || COL.wall, kind: kind || 'block' });
    const dec = (x, y, z, w, h, d, color, rot) => decor.push({ x, y, z, w, h, d, color, rot: rot || 0 });

    // Внешние стены
    add(0, -s, s * 2 + T, T, H, COL.wall, 'wall');
    add(0, s, s * 2 + T, T, H, COL.wall, 'wall');
    add(-s, 0, T, s * 2, H, COL.wall, 'wall');
    add(s, 0, T, s * 2, H, COL.wall, 'wall');

    if (id === 'core') {
      add(0, 0, 10, 10, 0.8, COL.metal, 'platform');
      add(-4.2, -4.2, 1.1, 1.1, 3.4, COL.metalHi);
      add(4.2, -4.2, 1.1, 1.1, 3.4, COL.metalHi);
      add(-4.2, 4.2, 1.1, 1.1, 3.4, COL.metalHi);
      add(4.2, 4.2, 1.1, 1.1, 3.4, COL.metalHi);
      add(0, -7.5, 6, 1.1, 2.4, COL.accent);
      add(0, 7.5, 6, 1.1, 2.4, COL.accent);
      [[-11, -11], [11, -11], [-11, 11], [11, 11]].forEach((p, i) => {
        add(p[0], p[1], 3.2, 3.2, i % 2 ? 2.2 : 1.6, i % 2 ? COL.crate : COL.crateHi, 'crate');
        add(p[0] + 3.6, p[1], 2.2, 4.4, 1.8, COL.wallHi);
      });
      add(-16, 0, 2.6, 8, 2.6, COL.metal);
      add(16, 0, 2.6, 8, 2.6, COL.metal);
      add(-6, 17, 8, 1.2, 2.2, COL.wallHi);
      add(6, -17, 8, 1.2, 2.2, COL.wallHi);
      add(-18, 8, 1.2, 9, 3.6, COL.wall);
      add(18, -8, 1.2, 9, 3.6, COL.wall);
      // Декоративные неоновые полосы и вышки по углам
      dec(0, 0.86, 0, 10.4, 0.08, 0.28, COL.cyan);
      dec(0, 0.86, 0, 0.28, 0.08, 10.4, COL.cyan);
      dec(0, 2.46, -7.5, 6.1, 0.12, 1.2, COL.accent2);
      dec(0, 2.46, 7.5, 6.1, 0.12, 1.2, COL.accent2);
      [[-20, -19], [20, -19], [-20, 19], [20, 19]].forEach(p => {
        dec(p[0], 3.0, p[1], 0.5, 6, 0.5, COL.metalHi);
        dec(p[0], 6.1, p[1], 0.9, 0.25, 0.9, COL.accent);
      });
      dec(0, 5.26, -s + 0.1, 14, 0.14, 0.2, COL.cyan);
      dec(0, 5.26, s - 0.1, 14, 0.14, 0.2, COL.cyan);
      dec(-s + 0.1, 5.26, 0, 0.2, 0.14, 14, COL.accent);
      dec(s - 0.1, 5.26, 0, 0.2, 0.14, 14, COL.accent);
    } else if (id === 'port') {
      for (let i = 0; i < 6; i++) {
        const x = -16 + (i % 3) * 16;
        const z = i < 3 ? -10 : 10;
        const c = i % 3 === 0 ? COL.cont : (i % 3 === 1 ? COL.contBlue : COL.contGreen);
        add(x, z, 7.5, 3, 2.9, c, 'container');
        // Гофра на контейнерах
        for (let k = -3; k <= 3; k++) dec(x + k * 1.0, 1.45, z, 0.14, 2.7, 3.06, [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8]);
      }
      add(0, 0, 12, 4, 2.6, COL.cont);
      add(-8, 0, 3, 3, 1.4, COL.crate, 'crate');
      add(8, 0, 3, 3, 1.4, COL.crate, 'crate');
      add(-20, -4, 1, 12, 4, COL.metal);
      add(20, 4, 1, 12, 4, COL.metal);
      add(0, -18, 16, 1, 2.2, COL.metal);
      add(0, 18, 16, 1, 2.2, COL.metal);
      add(-12, 14, 4, 4, 3.2, COL.contBlue);
      add(12, -14, 4, 4, 3.2, COL.cont);
      add(0, 9, 2, 2, 1.2, COL.crateHi, 'crate');
      add(0, -9, 2, 2, 1.2, COL.crateHi, 'crate');
      // Краны и портовые огни
      [[-22, -22], [22, 22]].forEach(p => {
        dec(p[0], 6, p[1], 1.1, 12, 1.1, COL.metal);
        dec(p[0] + (p[0] < 0 ? 3 : -3), 11.7, p[1], 7.5, 0.6, 0.8, COL.accent);
      });
      dec(0, 2.7, 0, 12.2, 0.1, 4.2, COL.cyan);
      dec(0, 2.4, 18, 16.2, 0.12, 1.2, COL.accent2);
      dec(0, 2.4, -18, 16.2, 0.12, 1.2, COL.accent2);
      dec(-20, 4.1, -4, 1.2, 0.12, 12.2, COL.cyan);
      dec(20, 4.1, 4, 1.2, 0.12, 12.2, COL.cyan);
    } else {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        add(Math.cos(a) * 12, Math.sin(a) * 12, 5, 1.2, 1.4, COL.sandHi);
      }
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.4;
        add(Math.cos(a) * 20, Math.sin(a) * 20, 3.4, 3.4, 2.1 + (i % 3) * 0.4, i % 3 === 0 ? COL.wallHi : COL.sand, 'stone');
      }
      add(0, 0, 5, 5, 1.1, COL.sandHi, 'platform');
      add(-6, -4, 2.4, 2.4, 1.8, COL.crate, 'crate');
      add(6, 4, 2.4, 2.4, 1.8, COL.crate, 'crate');
      add(-14, 6, 6, 1, 1.2, COL.sand);
      add(14, -6, 6, 1, 1.2, COL.sand);
      // Обелиски и разметка
      [[-22, -22], [22, -22], [-22, 22], [22, 22]].forEach(p => {
        dec(p[0], 3.3, p[1], 1.2, 6.6, 1.2, COL.sandHi);
        dec(p[0], 6.7, p[1], 1.4, 0.25, 1.4, COL.accent);
      });
      dec(0, 1.17, 0, 5.2, 0.08, 5.2, COL.accent2);
      dec(-14, 1.27, 6, 6.2, 0.08, 1.2, COL.cyan);
      dec(14, 1.27, -6, 6.2, 0.08, 1.2, COL.cyan);
    }

    const map = {
      id, meta, boxes, decor, size: s, h: H,
      spawns: (SPAWNS[id] || SPAWNS.core).map(p => ({ x: p[0], z: p[1], yaw: Math.atan2(-p[0], p[1]) }))
    };
    CACHE[id] = map;
    return map;
  }

  function hitsBox(px, pz, r, b) {
    return Math.abs(px - b.x) < b.w / 2 + r && Math.abs(pz - b.z) < b.d / 2 + r;
  }

  function resolveMove(boxes, pos, r) {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        const hw = b.w / 2 + r, hd = b.d / 2 + r;
        const dx = pos.x - b.x, dz = pos.z - b.z;
        if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
          const ox = hw - Math.abs(dx), oz = hd - Math.abs(dz);
          if (ox < oz) pos.x = b.x + Math.sign(dx || 1) * hw;
          else pos.z = b.z + Math.sign(dz || 1) * hd;
        }
      }
    }
  }

  function rayBox(ox, oy, oz, dx, dy, dz, b) {
    const hx = b.w / 2, hz = b.d / 2;
    const minx = b.x - hx, maxx = b.x + hx;
    const miny = 0, maxy = b.h;
    const minz = b.z - hz, maxz = b.z + hz;
    let t0 = 0, t1 = 1e9;
    let miss = false;
    const axis = (o, d, mn, mx) => {
      if (Math.abs(d) < 1e-8) { if (o < mn || o > mx) miss = true; return; }
      let a = (mn - o) / d, c = (mx - o) / d;
      if (a > c) { const t = a; a = c; c = t; }
      if (a > t0) t0 = a;
      if (c < t1) t1 = c;
      if (t0 > t1) miss = true;
    };
    axis(ox, dx, minx, maxx);
    axis(oy, dy, miny, maxy);
    axis(oz, dz, minz, maxz);
    if (miss || t0 > t1 || t0 < 0) return null;
    return t0;
  }

  function rayWorld(map, o, d, maxT) {
    let best = maxT == null ? 200 : maxT;
    for (let i = 0; i < map.boxes.length; i++) {
      const t = rayBox(o[0], o[1], o[2], d[0], d[1], d[2], map.boxes[i]);
      if (t != null && t > 0.01 && t < best) best = t;
    }
    return best;
  }

  function raySphere(o, d, c, r) {
    const ox = o[0] - c[0], oy = o[1] - c[1], oz = o[2] - c[2];
    const b = ox * d[0] + oy * d[1] + oz * d[2];
    const cc = ox * ox + oy * oy + oz * oz - r * r;
    const disc = b * b - cc;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    return t > 0 ? t : null;
  }

  function rayAABB(o, d, min, max) {
    let t0 = 0, t1 = 1e9;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-8) { if (o[i] < min[i] || o[i] > max[i]) return null; continue; }
      let a = (min[i] - o[i]) / d[i], b = (max[i] - o[i]) / d[i];
      if (a > b) { const t = a; a = b; b = t; }
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) return null;
    }
    return t0 >= 0 ? t0 : (t1 >= 0 ? 0 : null);
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // Проверка позиции: не в стене и внутри арены
  function validSpot(map, x, z, r) {
    r = r || 0.42;
    const lim = map.size - 1.4 - r;
    if (Math.abs(x) > lim || Math.abs(z) > lim) return false;
    for (let i = 0; i < map.boxes.length; i++) {
      const b = map.boxes[i];
      if (b.kind === 'wall') continue;
      if (hitsBox(x, z, r + 0.1, b)) return false;
    }
    return true;
  }

  function pickSpawn(map, taken) {
    const used = taken || [];
    const best = [];
    for (let i = 0; i < map.spawns.length; i++) {
      const sp = map.spawns[i];
      let minD = 1e9;
      for (let j = 0; j < used.length; j++) {
        const d = Math.hypot(used[j].x - sp.x, used[j].z - sp.z);
        if (d < minD) minD = d;
      }
      best.push({ sp, minD });
    }
    best.sort((a, b) => b.minD - a.minD);
    const pick = best[0] ? best[0].sp : map.spawns[0];
    return { x: pick.x, z: pick.z, yaw: pick.yaw };
  }

  return { COL, MAPS, SPAWNS, buildMap, hitsBox, resolveMove, rayBox, rayWorld, raySphere, rayAABB, clamp, validSpot, pickSpawn };
});
