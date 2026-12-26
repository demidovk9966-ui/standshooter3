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
      id: 'core', name: 'ЯДРО', sub: 'большая арена · 64 м', tag: 'Большая карта · ближний бой',
      desc: 'Большая арена «Ядро» (64×64 м): центральная платформа, внешние бастионы, ярусы и укрытия по периметру.',
      fog: [0.055, 0.075, 0.105], sky: [0.035, 0.055, 0.09], accent: '#ff7a1a', size: 64, maxPlayers: 16
    },
    port: {
      id: 'port', name: 'ПОРТ', sub: 'большой порт · 68 м', tag: 'Большая карта · средняя дистанция',
      desc: 'Большой порт (68×68 м): контейнерные терминалы, склады, краны и дальние причалы.',
      fog: [0.05, 0.07, 0.095], sky: [0.03, 0.045, 0.07], accent: '#38d0ff', size: 68, maxPlayers: 16
    },
    dunes: {
      id: 'dunes', name: 'ДЮНЫ', sub: 'большая пустыня · 72 м', tag: 'Большая карта · дальняя дистанция',
      desc: 'Большие Дюны (72×72 м): открытая пустынная арена с руинами, обелисками и дальними прострелами.',
      fog: [0.15, 0.12, 0.085], sky: [0.12, 0.10, 0.08], accent: '#ffc548', size: 72, maxPlayers: 16
    },
    sakura: {
      id: 'sakura', name: 'САКУРА', sub: 'огромная карта · 100 м', tag: 'Огромная карта · 2 плента A/B',
      desc: 'Огромная «Сакура» (100×100 м) в духе Standoff 2: длинные коридоры, тории в центре, обходы через сад и два плента — A и B.',
      fog: [0.10, 0.07, 0.105], sky: [0.08, 0.05, 0.10], accent: '#ff7fb0', size: 100, maxPlayers: 16,
      sites: [{ id: 'A', x: -22, z: -14 }, { id: 'B', x: 22, z: -14 }]
    },
    sandstone: {
      id: 'sandstone', name: 'СЭНДСТОУН', sub: 'огромная карта · 120 м', tag: 'Огромная карта · 5×5 · пленты A/B',
      desc: 'Огромный «Сэндстоун» (120×120 м) в духе Standoff 2: спавны Т и КТ, мид, пленты A и B, Дом, Апарты и Пески — с длинными проходами и обходами.',
      fog: [0.16, 0.125, 0.085], sky: [0.13, 0.10, 0.07], accent: '#ffb14d', size: 120, maxPlayers: 16,
      sites: [{ id: 'A', x: 32, z: -12 }, { id: 'B', x: -32, z: -12 }]
    },
    mirage: {
      id: 'mirage', name: 'МИРАЖ', sub: 'заправка · 104 м', tag: 'Большая карта · заправка · взрывные бочки',
      desc: 'Большая заправка «Мираж» (104×104 м): навес с колонками, магазин, гараж, закусочная и пленты A и B. Красные бочки взрываются от двух попаданий и поджигают всё вокруг, как молотов.',
      fog: [0.15, 0.13, 0.10], sky: [0.12, 0.11, 0.09], accent: '#ff9a3c', size: 104, maxPlayers: 16, barrels: true,
      sites: [{ id: 'A', x: -28, z: 4 }, { id: 'B', x: 28, z: -8 }]
    },
    bazar: {
      id: 'bazar', name: 'БАЗАР', sub: 'восточный рынок · 108 м', tag: 'Большая карта · 2 плента A/B',
      desc: 'Большой восточный «Базар» (108×108 м): ряды лавок, площадь с фонтаном, узкие проходы и два плента — A и B.',
      fog: [0.14, 0.10, 0.075], sky: [0.11, 0.08, 0.06], accent: '#ffb14d', size: 108, maxPlayers: 16,
      sites: [{ id: 'A', x: -30, z: 0 }, { id: 'B', x: 30, z: 0 }]
    },
    depot: {
      id: 'depot', name: 'ДЕПО', sub: 'железнодорожное депо · 112 м', tag: 'Большая карта · 2 плента A/B',
      desc: 'Большое «Депо» (112×112 м): длинные склады, вагоны и контейнеры, центральная платформа и два плента — A и B.',
      fog: [0.07, 0.085, 0.11], sky: [0.045, 0.06, 0.085], accent: '#5ac8ff', size: 112, maxPlayers: 16,
      sites: [{ id: 'A', x: -32, z: 0 }, { id: 'B', x: 32, z: 0 }]
    },
    fortress: {
      id: 'fortress', name: 'КРЕПОСТЬ', sub: 'каменная цитадель · 116 м', tag: 'Большая карта · 2 плента A/B',
      desc: 'Большая «Крепость» (116×116 м): ворота, стены цитадели, башни, дозорная площадка и два плента — A и B.',
      fog: [0.10, 0.09, 0.085], sky: [0.075, 0.07, 0.07], accent: '#ffc548', size: 116, maxPlayers: 16,
      sites: [{ id: 'A', x: -34, z: 0 }, { id: 'B', x: 34, z: 0 }]
    }
  };

  const SPAWNS = {
    core: [[0, 19], [0, -19], [11, 19], [-11, 19], [11, -19], [-11, -19], [19, 15], [-19, 15], [19, -15], [-19, -15], [26, 0], [-26, 0], [0, 26], [0, -26], [23, 23], [-23, -23]],
    port: [[0, 21], [0, -21], [-17, 20], [17, 20], [-17, -20], [17, -20], [22, 8], [-22, 8], [22, -8], [-22, -8], [29, 0], [-29, 0], [0, 30], [0, -30], [26, 25], [-26, -25]],
    dunes: [[0, 23.5], [0, -23.5], [13.8, 19], [-13.8, 19], [-13.8, -19], [13.8, -19], [22.3, 7.3], [-22.3, 7.3], [-22.3, -7.3], [22.3, -7.3], [32, 0], [-32, 0], [0, 32], [0, -32], [27, 27], [-27, -27]],
    sakura: [[0, 43], [-16, 41], [16, 41], [-38, 34], [38, 34], [-8, 36], [8, 36], [0, 35], [-24, 43], [24, 43], [-14, -40], [14, -40], [0, -43], [-30, -36], [30, -36], [40, 0], [-40, 0]],
    sandstone: [[0, 52], [-12, 52], [12, 52], [-24, 50], [24, 50], [-6, 56], [6, 56], [0, 47], [-18, 54], [18, 54], [0, -48], [-12, -48], [12, -48], [-24, -47], [24, -47], [-6, -52], [6, -52], [0, -44], [-18, -51], [18, -51]],
    mirage: [[0, 44], [-10, 43], [10, 43], [-20, 42], [20, 42], [-5, 47], [5, 47], [0, 40], [-15, 46], [15, 46], [0, -40], [-10, -39], [10, -39], [-20, -38], [20, -38], [-5, -43], [5, -43], [0, -36], [-15, -42], [15, -42]],
    bazar: [[0, 46], [-12, 45], [12, 45], [-22, 44], [22, 44], [-6, 49], [6, 49], [0, 42], [-17, 48], [17, 48], [0, -46], [-12, -45], [12, -45], [-22, -44], [22, -44], [-6, -49], [6, -49], [0, -42], [-17, -48], [17, -48]],
    depot: [[0, 48], [-12, 47], [12, 47], [-22, 46], [22, 46], [-6, 51], [6, 51], [0, 44], [-17, 50], [17, 50], [0, -48], [-12, -47], [12, -47], [-22, -46], [22, -46], [-6, -51], [6, -51], [0, -44], [-17, -50], [17, -50]],
    fortress: [[0, 50], [-12, 49], [12, 49], [-22, 48], [22, 48], [-6, 53], [6, 53], [0, 46], [-17, 52], [17, 52], [0, -50], [-12, -49], [12, -49], [-22, -48], [22, -48], [-6, -53], [6, -53], [0, -46], [-17, -52], [17, -52]]
  };

  const CACHE = {};

  function buildExtraMap(id, s, add, dec, boxes) {
    const W = COL.wall, WH = COL.wallHi, crate = COL.crate, crateHi = COL.crateHi;
    const sand = [0.66, 0.54, 0.34], sandHi = [0.78, 0.66, 0.44];
    const addBarrel = (x, z) => {
      const b = { x, z, w: 0.74, d: 0.74, h: 1.15, color: [0.72, 0.20, 0.11], kind: 'barrel', hp: 2, dead: false };
      boxes.push(b);
    };
    const markSite = (id2, x, z, tx) => {
      dec(x, 0.04, z, 10, 0.06, 10, tx ? [0.98, 0.62, 0.16] : [0.20, 0.72, 0.98]);
      dec(x, 0.09, z, 7, 0.05, 7, tx ? [1.0, 0.80, 0.36] : [0.55, 0.88, 1.0]);
    };
    if (id === 'mirage') {
      const clay = [0.62, 0.46, 0.32], brick = [0.55, 0.38, 0.27], roof = [0.40, 0.29, 0.22], metal = [0.30, 0.33, 0.37], red = [0.74, 0.16, 0.12];
      // магазин (запад) и гараж (восток)
      add(-32, 30, 16, 12, 4.6, clay, 'block');
      add(-32, 30, 16.6, 12.6, 0.24, roof, 'block');
      dec(-32, 4.8, 30, 16.4, 0.26, 12.4, roof);
      add(32, 34, 16, 10, 4.4, brick, 'block');
      dec(32, 4.6, 34, 16.4, 0.26, 10.4, roof);
      add(24, 21, 5, 5, 2.2, crateHi, 'crate');
      add(-22, 17, 4, 4, 2.0, crate, 'crate');
      // коридоры от спавна Т: мид и боковые проезды
      add(-11, 34, 1.6, 20, 4.6, W, 'wall');
      add(11, 34, 1.6, 20, 4.6, W, 'wall');
      add(-25, 34, 1.6, 18, 4.6, WH, 'wall');
      add(25, 12, 1.6, 12, 4.6, WH, 'wall');
      // верхняя часть: стены к спавну КТ
      add(-11, -30, 1.6, 22, 4.6, W, 'wall');
      add(11, -30, 1.6, 22, 4.6, W, 'wall');
      add(-24, -24, 1.6, 20, 4.6, WH, 'wall');
      add(24, -24, 1.6, 20, 4.6, WH, 'wall');
      add(-17, 10, 10, 1.6, 4.4, WH, 'wall');
      add(17, -14, 10, 1.6, 4.4, WH, 'wall');
      // навес заправки: колонны и крыша, топливные колонки
      for (const px of [-8, 8]) for (const pz of [0, 12]) add(px, pz, 0.9, 0.9, 4.2, metal, 'block');
      dec(0, 4.35, 6, 19, 0.35, 16, roof);
      dec(0, 4.6, 6, 19.4, 0.18, 16.4, red);
      for (const pz of [1, 6, 11]) {
        add(0, pz, 1.5, 2.3, 1.9, red, 'block');
        dec(0, 1.98, pz, 1.1, 0.28, 1.7, [0.94, 0.94, 0.92]);
      }
      // пленты A и B
      markSite('A', -28, 4, true);
      markSite('B', 28, -8, true);
      add(-35, 2, 4, 4, 2.3, crate, 'crate');
      add(-23, 9, 3.4, 3.4, 1.8, crateHi, 'crate');
      add(24, -12, 3.6, 3.6, 2.2, crate, 'crate');
      add(34, -4, 3.8, 3.8, 1.8, crateHi, 'crate');
      // бочки с топливом
      for (const b of [[-6, 6], [6, 6], [-6, 14], [6, 14], [-21, -2], [21, -16], [15, 21], [-15, -18], [19, -28], [-18, 26], [30, 20], [-30, -14], [0, -6], [0, 19]]) addBarrel(b[0], b[1]);
      // разметка
      dec(0, 0.035, 44, 12, 0.05, 6, [0.95, 0.36, 0.12]);
      dec(0, 0.035, -40, 12, 0.05, 6, [0.22, 0.72, 0.98]);
      for (let i = 0; i < 18; i++) { const a2 = i * 2.39996, rad = ((i * 5 + 3) % 10) / 10; dec(Math.cos(a2) * (s * 0.8 * rad), 0.014, Math.sin(a2) * (s * 0.8 * rad), 2.6 + (i % 3) * 1.2, 0.028, 1.9 + (i % 2) * 1.1, i % 2 ? sand : sandHi, a2); }
    } else if (id === 'bazar') {
      const brick = [0.60, 0.40, 0.26], roof = [0.42, 0.26, 0.20], warm = [0.82, 0.58, 0.28], green = [0.22, 0.44, 0.30];
      const stall = (x, z, w, d, h, col) => { add(x, z, w, d, h, col || brick, 'block'); dec(x, h + 0.16, z, w + 0.7, 0.22, d + 0.7, roof); };
      stall(-30, 26, 14, 8, 3.6); stall(-40, 10, 8, 14, 3.4); stall(-30, -10, 14, 10, 3.8); stall(-40, -28, 8, 10, 3.4); stall(-20, -30, 12, 8, 3.6);
      stall(30, 26, 14, 8, 3.6, [0.52, 0.42, 0.30]); stall(40, 10, 8, 14, 3.4, [0.52, 0.42, 0.30]); stall(30, -10, 14, 10, 3.8, [0.52, 0.42, 0.30]); stall(40, -28, 8, 10, 3.4, [0.52, 0.42, 0.30]); stall(20, -32, 12, 8, 3.6, [0.52, 0.42, 0.30]);
      stall(-13, -40, 10, 6, 3.2, green); stall(13, -40, 10, 6, 3.2, green);
      stall(-14, 38, 10, 6, 3.2, warm); stall(14, 38, 10, 6, 3.2, warm);
      add(-11, 12, 5, 5, 2.4, crateHi, 'crate'); add(11, 12, 5, 5, 2.4, crate, 'crate');
      add(-11, -14, 5, 5, 2.4, crate, 'crate'); add(11, -14, 5, 5, 2.4, crateHi, 'crate');
      // фонтан в центре
      add(0, 0, 6, 6, 1.3, [0.40, 0.44, 0.48], 'block');
      dec(0, 1.38, 0, 4.4, 0.2, 4.4, [0.22, 0.62, 0.86]);
      dec(0, 1.9, 0, 0.8, 1.2, 0.8, [0.62, 0.76, 0.86]);
      // пленты A и B
      markSite('A', -30, 0, true); markSite('B', 30, 0, true);
      add(-24, 4, 3.6, 3.6, 2.0, crate, 'crate'); add(-36, -4, 3.4, 3.4, 1.8, crateHi, 'crate');
      add(24, -4, 3.6, 3.6, 2.0, crate, 'crate'); add(36, 4, 3.4, 3.4, 1.8, crateHi, 'crate');
      dec(0, 0.035, 46, 12, 0.05, 6, [0.95, 0.36, 0.12]);
      dec(0, 0.035, -46, 12, 0.05, 6, [0.22, 0.72, 0.98]);
      for (const p of [[-22, 18], [22, 18], [-22, -20], [22, -20], [0, 20], [0, -22], [-18, 0], [18, 0]]) {
        dec(p[0], 3.2, p[1], 0.4, 5.2, 0.4, [0.30, 0.24, 0.19]);
        dec(p[0], 5.6, p[1], 1.2, 0.5, 1.2, warm);
      }
      for (let i = 0; i < 22; i++) { const a2 = i * 2.39996, rad = ((i * 5 + 3) % 10) / 10; dec(Math.cos(a2) * (s * 0.82 * rad), 0.014, Math.sin(a2) * (s * 0.82 * rad), 2.4 + (i % 3) * 1.2, 0.028, 1.8 + (i % 2) * 1.1, i % 2 ? sand : sandHi, a2); }
    } else if (id === 'depot') {
      const brick = [0.34, 0.36, 0.40], roof = [0.24, 0.27, 0.31], rail = [0.20, 0.22, 0.26], cont1 = [0.56, 0.24, 0.16], cont2 = [0.16, 0.36, 0.46], cont3 = [0.22, 0.42, 0.28];
      // четыре длинных склада
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        add(sx * 38, sz * 28, 18, 18, 5.0, brick, 'block');
        dec(sx * 38, 5.2, sz * 28, 18.4, 0.24, 18.4, roof);
        dec(sx * 38, 2.6, sz * 28 + (sz === 1 ? -9.06 : 9.06), 4.2, 2.2, 0.12, rail);
      }
      // стены коридоров от спавнов
      add(-19, 30, 1.6, 22, 4.8, W, 'wall'); add(19, 30, 1.6, 22, 4.8, W, 'wall');
      add(-19, -30, 1.6, 22, 4.8, W, 'wall'); add(19, -30, 1.6, 22, 4.8, W, 'wall');
      // центральная платформа и вагоны
      add(0, 0, 6, 28, 1.1, [0.42, 0.44, 0.46], 'platform');
      dec(0, 1.2, 0, 4.6, 0.12, 27, [0.72, 0.58, 0.22]);
      add(-8, 16, 4, 10, 2.7, cont1, 'container'); add(8, 16, 4, 10, 2.7, cont2, 'container');
      add(-8, -16, 4, 10, 2.7, cont2, 'container'); add(8, -16, 4, 10, 2.7, cont3, 'container');
      // составные вагоны у стен
      add(-26, 0, 4, 14, 2.9, cont3, 'container'); add(26, 0, 4, 14, 2.9, cont1, 'container');
      add(-10, 40, 8, 4, 1.6, crateHi, 'crate'); add(10, 40, 8, 4, 1.6, crate, 'crate');
      add(-10, -40, 8, 4, 1.6, crate, 'crate'); add(10, -40, 8, 4, 1.6, crateHi, 'crate');
      // пленты A и B
      markSite('A', -32, 0, true); markSite('B', 32, 0, true);
      add(-34, 6, 3.6, 3.6, 2.2, crate, 'crate'); add(-28, -6, 3.2, 3.2, 1.8, crateHi, 'crate');
      add(34, -6, 3.6, 3.6, 2.2, crate, 'crate'); add(28, 6, 3.2, 3.2, 1.8, crateHi, 'crate');
      dec(0, 0.035, 48, 12, 0.05, 6, [0.95, 0.36, 0.12]);
      dec(0, 0.035, -48, 12, 0.05, 6, [0.22, 0.72, 0.98]);
      for (let i = 0; i < 24; i++) { const a2 = i * 2.39996, rad = ((i * 5 + 3) % 10) / 10; dec(Math.cos(a2) * (s * 0.84 * rad), 0.014, Math.sin(a2) * (s * 0.84 * rad), 2.4 + (i % 3) * 1.2, 0.028, 1.8 + (i % 2) * 1.1, i % 2 ? [0.24, 0.26, 0.30] : [0.30, 0.33, 0.38], a2); }
    } else {
      // fortress
      const stone = [0.42, 0.40, 0.37], stoneHi = [0.52, 0.50, 0.46], dark = [0.24, 0.23, 0.22], torch = [1.0, 0.56, 0.16];
      // воротные стены (юг и север) с проходом по центру
      add(-29, 32, 22, 1.8, 5.4, stone, 'wall'); add(29, 32, 22, 1.8, 5.4, stone, 'wall');
      add(-29, -32, 22, 1.8, 5.4, stone, 'wall'); add(29, -32, 22, 1.8, 5.4, stone, 'wall');
      for (const sx of [-40, 40]) { dec(sx, 6.2, 32, 3.2, 1.6, 3.6, stoneHi); dec(sx, 6.2, -32, 3.2, 1.6, 3.6, stoneHi); }
      // угловые башни
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        add(sx * 46, sz * 46, 10, 10, 7.0, stone, 'block');
        dec(sx * 46, 7.3, sz * 46, 11, 0.5, 11, stoneHi);
        dec(sx * 46, 8.6, sz * 46, 7, 2.2, 7, stone);
        dec(sx * 46, 10.0, sz * 46, 8, 0.6, 8, stoneHi);
      }
      // боковые стены к плентам (с проходом по центру)
      add(-23, 18, 1.8, 14, 5.0, stone, 'wall'); add(-23, -18, 1.8, 14, 5.0, stone, 'wall');
      add(23, 18, 1.8, 14, 5.0, stone, 'wall'); add(23, -18, 1.8, 14, 5.0, stone, 'wall');
      // центральная цитадель
      add(0, 0, 12, 10, 4.4, stoneHi, 'block');
      dec(0, 4.6, 0, 13, 0.4, 11, dark);
      add(-8, 0, 2.4, 2.4, 1.6, crate, 'crate'); add(8, 0, 2.4, 2.4, 1.6, crateHi, 'crate');
      add(0, 10, 4.4, 4.4, 2.4, dark, 'block'); add(0, -10, 4.4, 4.4, 2.4, dark, 'block');
      // пленты
      markSite('A', -34, 0, true); markSite('B', 34, 0, true);
      add(-40, 8, 4, 4, 2.4, crate, 'crate'); add(-30, -9, 3.6, 3.6, 1.9, crateHi, 'crate');
      add(40, -8, 4, 4, 2.4, crate, 'crate'); add(30, 9, 3.6, 3.6, 1.9, crateHi, 'crate');
      dec(0, 0.035, 50, 12, 0.05, 6, [0.95, 0.36, 0.12]);
      dec(0, 0.035, -50, 12, 0.05, 6, [0.22, 0.72, 0.98]);
      for (const p of [[-17, 22], [17, 22], [-17, -22], [17, -22], [-14, 32], [14, 32], [-14, -32], [14, -32]]) {
        dec(p[0], 2.6, p[1], 0.5, 5.0, 0.5, dark);
        dec(p[0], 5.3, p[1], 0.8, 0.6, 0.8, torch);
      }
      for (let i = 0; i < 20; i++) { const a2 = i * 2.39996, rad = ((i * 5 + 3) % 10) / 10; dec(Math.cos(a2) * (s * 0.82 * rad), 0.014, Math.sin(a2) * (s * 0.82 * rad), 2.6 + (i % 3) * 1.2, 0.028, 2.0 + (i % 2) * 1.1, i % 2 ? stone : stoneHi, a2); }
    }
  }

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
      // Большие внешние кварталы «Ядра»
      add(-27, -16, 1.4, 11, 4.6, COL.wall);
      add(27, 16, 1.4, 11, 4.6, COL.wall);
      add(-16, -27, 11, 1.4, 4.2, COL.wallHi);
      add(16, 27, 11, 1.4, 4.2, COL.wallHi);
      add(-27, 12, 4.4, 4.4, 2.4, COL.crateHi, 'crate');
      add(27, -12, 4.4, 4.4, 2.4, COL.crate, 'crate');
      add(22, 26, 3.2, 5.2, 3.4, COL.metal);
      add(-22, -26, 3.2, 5.2, 3.4, COL.metal);
      add(-8, 25, 6.5, 1.6, 2.7, COL.accent);
      add(8, -25, 6.5, 1.6, 2.7, COL.accent);
      add(25, 4, 1.6, 7, 3.1, COL.metalHi);
      add(-25, -4, 1.6, 7, 3.1, COL.metalHi);
      dec(0, 4.55, -27.5, 18, 0.2, 1.5, COL.cyan);
      dec(0, 4.55, 27.5, 18, 0.2, 1.5, COL.cyan);
      dec(-27.5, 4.55, 0, 1.5, 0.2, 18, COL.accent);
      dec(27.5, 4.55, 0, 1.5, 0.2, 18, COL.accent);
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
      // Большой порт: дальние причалы, склады и контейнерные ряды
      add(-28, -18, 10, 4.2, 3.4, COL.contBlue, 'container');
      add(28, 18, 10, 4.2, 3.4, COL.cont, 'container');
      add(-28, 15, 8, 3.6, 2.9, COL.contGreen, 'container');
      add(28, -15, 8, 3.6, 2.9, COL.contBlue, 'container');
      add(-13, -28, 9, 4.2, 3.2, COL.cont, 'container');
      add(13, 28, 9, 4.2, 3.2, COL.contGreen, 'container');
      add(-22, -26, 3.2, 8, 4.8, COL.metal);
      add(22, 26, 3.2, 8, 4.8, COL.metal);
      add(0, -30, 11, 1.4, 2.6, COL.metal);
      add(0, 30, 11, 1.4, 2.6, COL.metal);
      add(-30, 0, 1.4, 9, 3.4, COL.metalHi);
      add(30, 0, 1.4, 9, 3.4, COL.metalHi);
      dec(0, 6.1, -32, 24, 0.18, 1.3, COL.cyan);
      dec(0, 6.1, 32, 24, 0.18, 1.3, COL.accent2);
    } else if (id === 'sakura') {
      const pink = [0.98, 0.52, 0.70], pinkHi = [1.0, 0.78, 0.88], wood = [0.35, 0.24, 0.23], stone = [0.32, 0.34, 0.39], roof = [0.45, 0.16, 0.23];
      add(-26, 28, 12, 1.4, 4.6, COL.wall);
      add(26, 28, 12, 1.4, 4.6, COL.wall);
      add(-12, 34, 1.4, 8, 4.8, COL.wall);
      add(-12, 16, 1.4, 8, 4.8, COL.wall);
      add(-12, -2, 1.4, 8, 4.8, COL.wall);
      add(-12, -30, 1.4, 10, 4.8, COL.wall);
      add(12, 32, 1.4, 10, 4.8, COL.wall);
      add(12, 14, 1.4, 10, 4.8, COL.wall);
      add(12, -2, 1.4, 8, 4.8, COL.wall);
      add(12, -30, 1.4, 10, 4.8, COL.wall);
      add(-32, 10, 1.4, 16, 4.4, COL.wall);
      add(-32, -16, 1.4, 12, 4.4, COL.wall);
      add(32, 10, 1.4, 16, 4.4, COL.wall);
      add(32, -16, 1.4, 12, 4.4, COL.wall);
      add(-32, 38, 10, 1.4, 4.2, COL.wall);
      add(32, 38, 10, 1.4, 4.2, COL.wall);
      add(-25, -17, 2.2, 2.2, 2.2, COL.crate, 'crate');
      add(-19, -18, 2.2, 2.2, 1.8, COL.crateHi, 'crate');
      add(-22, -6, 8, 1.2, 2.4, wood);
      add(-27, -10, 2.4, 2.4, 2.6, pinkHi);
      add(25, -17, 2.2, 2.2, 2.2, COL.crate, 'crate');
      add(19, -18, 2.2, 2.2, 1.8, COL.crateHi, 'crate');
      add(22, -6, 8, 1.2, 2.4, wood);
      add(27, -10, 2.4, 2.4, 2.6, pinkHi);
      add(-5, 6, 2.4, 2.4, 2.6, wood, 'crate');
      add(5, 6, 2.4, 2.4, 2.6, wood, 'crate');
      add(-5, -8, 2.2, 2.2, 2.2, COL.crate, 'crate');
      add(5, -8, 2.2, 2.2, 2.2, COL.crate, 'crate');
      add(0, 17, 4.2, 1.4, 2.3, COL.wallHi);
      add(0, -18, 4.2, 1.4, 2.3, COL.wallHi);
      add(-19, 6, 2.4, 2.4, 2.0, pinkHi);
      add(19, 6, 2.4, 2.4, 2.0, pinkHi);
      [[-37, 24], [37, 24], [-37, -4], [37, -4], [-25, -34], [25, -34]].forEach(p => add(p[0], p[1], 2.6, 2.6, 2.2, p[0] < 0 ? COL.crate : COL.crateHi, 'crate'));
      dec(-22, 0.035, -14, 6.2, 0.07, 6.2, pink);
      dec(-22, 0.08, -14, 4.4, 0.05, 4.4, pinkHi);
      dec(22, 0.035, -14, 6.2, 0.07, 6.2, pink);
      dec(22, 0.08, -14, 4.4, 0.05, 4.4, pinkHi);
      [[0, 22], [0, -24], [-22, 8], [22, 8]].forEach(p => {
        dec(p[0] - 3.4, 2.4, p[1], 0.45, 4.8, 0.45, roof);
        dec(p[0] + 3.4, 2.4, p[1], 0.45, 4.8, 0.45, roof);
        dec(p[0], 4.9, p[1], 8.2, 0.45, 0.7, roof);
        dec(p[0], 5.45, p[1], 9.2, 0.3, 0.9, pinkHi);
      });
      [[-42, 42], [42, 42], [-42, -42], [42, -42], [-18, 20], [18, 20], [-36, -26], [36, -26], [0, 6], [-20, -26], [20, -26], [-38, 0], [38, 0]].forEach((p, i) => {
        dec(p[0], 2.2, p[1], 0.55, 4.4, 0.55, wood);
        dec(p[0], 4.9, p[1], 4.4, 1.2, 4.4, i % 2 ? pink : pinkHi, i * 0.4);
        dec(p[0], 5.7, p[1], 3.0, 1.0, 3.0, pinkHi, i * 0.7);
        dec(p[0] + 0.9, 4.3, p[1] - 0.7, 2.6, 0.9, 2.6, pink, i * 0.3);
      });
      [[-16, -10], [-28, -18], [16, -10], [28, -18], [0, 30], [0, -34]].forEach(p => {
        dec(p[0], 1.8, p[1], 0.22, 3.6, 0.22, stone);
        dec(p[0], 3.75, p[1], 0.6, 0.45, 0.6, pinkHi);
      });
      dec(0, 5.26, -s + 0.1, 26, 0.14, 0.2, pink);
      dec(0, 5.26, s - 0.1, 26, 0.14, 0.2, pink);
      dec(-s + 0.1, 5.26, 0, 0.2, 0.14, 26, roof);
      dec(s - 0.1, 5.26, 0, 0.2, 0.14, 26, roof);
    } else if (id === 'sandstone') {
      const sand = [0.66, 0.54, 0.34], sandHi = [0.78, 0.66, 0.44], clay = [0.60, 0.42, 0.28], brick = [0.55, 0.38, 0.27], roofS = [0.40, 0.29, 0.21];
      const W = COL.wall, WH = COL.wallHi;
      // ===== СРЕДНЯЯ ЛИНИЯ (МИД): стены по бокам от спавна Т до центра =====
      add(-9, 29, 1.6, 30, 5, W, 'wall');
      add(9, 29, 1.6, 30, 5, W, 'wall');
      // ===== ЗАПАДНАЯ ЛИНИЯ (к пленту B) =====
      add(-25, 40, 1.6, 8, 5, WH, 'wall');
      add(-25, 15, 1.6, 6, 5, WH, 'wall');
      add(-43, 28, 1.6, 32, 5, W, 'wall');
      // ===== ВОСТОЧНАЯ ЛИНИЯ (через Пески и Апарты к пленту A) =====
      add(25, 40, 1.6, 8, 5, WH, 'wall');
      add(25, 15, 1.6, 6, 5, WH, 'wall');
      add(43, 28, 1.6, 32, 5, W, 'wall');
      // Дом: уютная постройка на западе со входом с восточной стороны
      add(-34, 38, 16, 8, 4.6, clay, 'block');
      add(-39, 27, 7, 7, 3.8, brick, 'block');
      add(-32.5, 22, 4.5, 3.5, 1.9, COL.crate, 'crate');
      add(-41, 33, 3, 3, 2.4, COL.crateHi, 'crate');
      // Апарты: двухэтажное здание на востоке
      add(34, 39, 16, 7, 4.8, clay, 'block');
      add(38.5, 31, 6, 7, 3.6, brick, 'block');
      add(31, 32, 4, 4, 2.2, COL.crateHi, 'crate');
      // Пески: открытая песчаная зона с барханами и ящиками
      add(31, 22, 3, 3, 1.8, COL.crate, 'crate');
      add(37, 24.5, 2.4, 2.4, 1.4, COL.crateHi, 'crate');
      add(35, 19, 4, 1, 1.1, sand, 'block');
      dec(35, 0.03, 25, 18, 0.06, 24, sand);
      dec(35, 0.06, 25, 14, 0.05, 18, sandHi);
      // ===== ЦЕНТР: площадка мида и развязки к плентам =====
      add(-20, -23, 1.6, 8, 5, W, 'wall');
      add(-20, -4, 1.6, 8, 5, W, 'wall');
      add(20, -23, 1.6, 8, 5, W, 'wall');
      add(20, -4, 1.6, 8, 5, W, 'wall');
      add(0, -12, 3.2, 1.6, 2.2, WH, 'wall');
      add(-6, 8, 4, 3.4, 2.3, COL.crateHi, 'crate');
      add(6, 8, 4, 3.4, 2.3, COL.crate, 'crate');
      add(0, 2, 5, 1.4, 2.4, WH, 'wall');
      // ===== ПЛЕНТ B (запад) =====
      dec(-32, 0.035, -12, 9, 0.07, 9, [0.98, 0.62, 0.16]);
      dec(-32, 0.08, -12, 6.4, 0.05, 6.4, [1.0, 0.78, 0.32]);
      add(-36, -18, 4, 4, 2.3, COL.crate, 'crate');
      add(-28, -19, 3, 3, 1.7, COL.crateHi, 'crate');
      add(-38, -8, 3.4, 3.4, 2.0, brick, 'block');
      add(-27, -4, 3.6, 1.4, 2.2, WH, 'wall');
      // ===== ПЛЕНТ A (восток) =====
      dec(32, 0.035, -12, 9, 0.07, 9, [0.98, 0.62, 0.16]);
      dec(32, 0.08, -12, 6.4, 0.05, 6.4, [1.0, 0.78, 0.32]);
      add(36, -18, 4, 4, 2.3, COL.crate, 'crate');
      add(28, -19, 3, 3, 1.7, COL.crateHi, 'crate');
      add(38, -8, 3.4, 3.4, 2.0, brick, 'block');
      add(27, -4, 3.6, 1.4, 2.2, WH, 'wall');
      // ===== СПАВН КТ (север) и проходы к плентам =====
      add(-35, -34, 14, 1.6, 5, W, 'wall');
      add(-11, -34, 14, 1.6, 5, W, 'wall');
      add(11, -34, 14, 1.6, 5, W, 'wall');
      add(35, -34, 14, 1.6, 5, W, 'wall');
      add(-30, -46, 5, 1.6, 2.4, WH, 'wall');
      add(30, -46, 5, 1.6, 2.4, WH, 'wall');
      add(0, -44, 6, 1.6, 2.2, COL.crateHi, 'crate');
      add(-40, -50, 1.6, 8, 4.4, W, 'wall');
      add(40, -50, 1.6, 8, 4.4, W, 'wall');
      add(-44, -12, 1.6, 14, 4.8, W, 'wall');
      add(44, -12, 1.6, 14, 4.8, W, 'wall');
      // ===== ДЕКОР: крыши, вывески, песчаные барханы вдоль стен =====
      dec(-34, 4.66, 38, 16.4, 0.24, 8.4, roofS);
      dec(34, 4.86, 39, 16.4, 0.24, 7.4, roofS);
      dec(-39, 3.86, 27, 7.4, 0.22, 7.4, roofS);
      dec(38.5, 3.66, 31, 6.4, 0.22, 7.4, roofS);
      for (const p of [[-9, 44], [9, 44], [-25, 44], [25, 44], [-44, 44], [44, 44], [-44, 12], [44, 12]]) {
        dec(p[0], 5.7, p[1], 1.9, 0.5, 1.9, sandHi);
        dec(p[0], 6.05, p[1], 0.3, 0.4, 0.3, COL.accent);
      }
      // указатели зон (цветные метки на полу)
      dec(0, 0.04, 46, 6, 0.05, 6, [0.95, 0.36, 0.12]);      // T spawn
      dec(0, 0.04, -46, 6, 0.05, 6, [0.22, 0.72, 0.98]);     // CT spawn
      dec(0, 0.04, 26, 4, 0.05, 10, sandHi);                 // mid
      dec(-34, 0.04, 30, 10, 0.05, 10, clay);                // Дом
      dec(36, 0.04, 33, 10, 0.05, 10, [0.72, 0.44, 0.30]);   // Апарты
      for (let i = 0; i < 26; i++) {
        const a2 = i * 2.39996, rad = ((i * 5 + 3) % 10) / 10;
        const px = Math.cos(a2) * (s * 0.82 * rad), pz = Math.sin(a2) * (s * 0.82 * rad);
        dec(px, 0.014, pz, 2.4 + (i % 3) * 1.3, 0.028, 1.8 + (i % 2) * 1.2, i % 2 ? sand : sandHi, a2);
      }
    } else if (id === 'mirage' || id === 'bazar' || id === 'depot' || id === 'fortress') {
      buildExtraMap(id, s, add, dec, boxes);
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
      // Большие Дюны: руины, скальные гряды и дальние обелиски
      [[-30, -14, 9, 2.2, 2.8], [30, 14, 9, 2.2, 2.8], [-14, -30, 2.2, 9, 2.6], [14, 30, 2.2, 9, 2.6]].forEach(b => add(b[0], b[1], b[2], b[3], b[4], COL.sandHi, 'stone'));
      [[-29, 14, 4, 4, 2.4], [29, -14, 4, 4, 2.4], [-24, -28, 4.6, 4.6, 2.9], [24, 28, 4.6, 4.6, 2.9], [0, -30, 8, 2, 1.8], [0, 30, 8, 2, 1.8], [-30, 0, 2, 8, 1.9], [30, 0,2, 8, 1.9]].forEach(b => add(b[0], b[1], b[2], b[3], b[4], COL.sand, 'stone'));
      [[-31, -31], [31, 31], [-31, 31], [31, -31]].forEach(p => { dec(p[0], 4.2, p[1], 1.4, 8.4, 1.4, COL.sandHi); dec(p[0], 8.5, p[1], 1.8, 0.3, 1.8, COL.accent); });
      dec(0, 1.17, -30, 8.2, 0.1, 2.1, COL.accent2);
      dec(0, 1.17, 30, 8.2, 0.1, 2.1, COL.accent2);
    }

    // Зимний снег на всех картах: шапки на укрытиях и снежные наносы
    const snowCap = [0.88, 0.94, 1.0], snowCap2 = [0.76, 0.85, 0.96];
    for (const b of boxes) {
      if (b.h >= 0.8 && b.kind !== 'barrel') decor.push({ x: b.x, y: b.h + 0.04, z: b.z, w: b.w + 0.14, h: 0.14, d: b.d + 0.14, color: snowCap, rot: 0 });
    }
    for (let i = 0; i < 14; i++) {
      const a2 = i * 2.39996, rad = ((i * 7 + 5) % 10) / 10;
      decor.push({ x: Math.cos(a2) * (s * 0.78 * rad), y: 0.012, z: Math.sin(a2) * (s * 0.78 * rad), w: 2.2 + (i % 3) * 1.1, h: 0.026, d: 1.8 + (i % 2) * 1.2, color: i % 2 ? snowCap : snowCap2, rot: a2 });
    }

    const map = {
      id, meta, boxes, decor, size: s, h: H,
      sites: Array.isArray(meta.sites) ? meta.sites.map(x => ({ id: x.id, x: x.x, z: x.z })) : [],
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
        if (b.dead) continue;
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
      const bx = map.boxes[i];
      if (bx.dead) continue;
      const t = rayBox(o[0], o[1], o[2], d[0], d[1], d[2], bx);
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
      if (b.kind === 'wall' || b.dead) continue;
      if (hitsBox(x, z, r + 0.1, b)) return false;
    }
    return true;
  }

  function pickSpawn(map, taken) {
    const used = taken || [];
    // Первые 10 точек — классические спавны (сохраняют старый баланс и тесты);
    // дальше подключаются дополнительные точки большой карты.
    const pool = used.length < 10 && map.spawns.length > 10 ? map.spawns.slice(0, 10) : map.spawns;
    const best = [];
    for (let i = 0; i < pool.length; i++) {
      const sp = pool[i];
      let minD = 1e9;
      for (let j = 0; j < used.length; j++) {
        const d = Math.hypot(used[j].x - sp.x, used[j].z - sp.z);
        if (d < minD) minD = d;
      }
      best.push({ sp, minD });
    }
    best.sort((a, b) => b.minD - a.minD);
    const pick = best[0] ? best[0].sp : pool[0];
    return { x: pick.x, z: pick.z, yaw: pick.yaw };
  }

  return { COL, MAPS, SPAWNS, buildMap, hitsBox, resolveMove, rayBox, rayWorld, raySphere, rayAABB, clamp, validSpot, pickSpawn };
});
