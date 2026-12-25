'use strict';
/*
 * Генератор фирменной иконки StandShooter 3 (S3) без внешних зависимостей.
 * Рисует тёмный скруглённый квадрат с оранжевой рамкой и надписью S3,
 * кодирует PNG через zlib и упаковывает ICO (PNG-записи 16..256 px).
 * Запуск: node scripts/make-icon.cjs
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT_DIR = path.join(__dirname, '..', 'resources');

function makeCanvas(w, h) {
  return { w, h, data: new Uint8Array(w * h * 4) };
}

function blendPixel(cv, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= cv.w || y >= cv.h || a <= 0) return;
  const i = (y * cv.w + x) * 4;
  const sa = a / 255;
  const da = cv.data[i + 3] / 255;
  const outA = sa + da * (1 - sa);
  if (outA <= 0) return;
  cv.data[i] = Math.round((r * sa + cv.data[i] * da * (1 - sa)) / outA);
  cv.data[i + 1] = Math.round((g * sa + cv.data[i + 1] * da * (1 - sa)) / outA);
  cv.data[i + 2] = Math.round((b * sa + cv.data[i + 2] * da * (1 - sa)) / outA);
  cv.data[i + 3] = Math.round(outA * 255);
}

function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - (hw - r);
  const dy = Math.abs(py - cy) - (hh - r);
  const ax = Math.max(dx, 0);
  const ay = Math.max(dy, 0);
  return Math.sqrt(ax * ax + ay * ay) + Math.min(Math.max(dx, dy), 0) - r;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// 5x7 bitmap glyphs
const GLYPHS = {
  S: [
    '01111',
    '10000',
    '10000',
    '01110',
    '00001',
    '00001',
    '11110'
  ],
  '3': [
    '11110',
    '00001',
    '00001',
    '01110',
    '00001',
    '00001',
    '11110'
  ]
};

function renderMaster(size) {
  // Рисуем с 4-кратным суперсэмплингом для сглаживания.
  const SS = 4;
  const W = size * SS;
  const cv = makeCanvas(W, W);
  const S = W;

  // Палитра
  const bgTop = [12, 19, 33];
  const bgBot = [5, 7, 12];
  const orTop = [255, 190, 100];
  const orBot = [255, 122, 26];
  const rim = [255, 138, 46];

  const pad = S * 0.045;
  const hw = S / 2 - pad;
  const hh = S / 2 - pad;
  const c = S / 2;
  const radius = S * 0.19;
  const rimWidth = S * 0.032;

  // Геометрия надписи: 2 глифа 5x7, ячейка cell, зазор gap
  const cell = S * 0.088;
  const gap = S * 0.03;
  const textW = cell * 5 * 2 + gap;
  const textH = cell * 7;
  const tx0 = (S - textW) / 2;
  const ty0 = (S - textH) / 2;

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const px = x + 0.5;
      const py = y + 0.5;

      const d = sdRoundRect(px, py, c, c, hw, hh, radius);
      // Внешняя тень/обод
      if (d <= 0) {
        const t = clamp01(py / S);
        let r = lerp(bgTop[0], bgBot[0], t);
        let g = lerp(bgTop[1], bgBot[1], t);
        let b = lerp(bgTop[2], bgBot[2], t);

        // Внутреннее свечение сверху (диагональный блик)
        const glow = clamp01(1 - Math.hypot(px - S * 0.28, py - S * 0.2) / (S * 0.55));
        r += glow * 26;
        g += glow * 22;
        b += glow * 30;

        // Оранжевая рамка
        if (d > -rimWidth) {
          const rt = clamp01(py / S);
          const rr = lerp(orTop[0], orBot[0], rt);
          const rg = lerp(orTop[1], orBot[1], rt);
          const rb = lerp(orTop[2], orBot[2], rt);
          r = rr;
          g = rg;
          b = rb;
        } else {
          // Тонкие угловые насечки-прицел в фирменном стиле
          const inset = S * 0.105;
          const armLen = S * 0.075;
          const armW = S * 0.018;
          const onV = (Math.abs(px - (c - hw + inset + armLen)) < armLen / 2) || (Math.abs(px - (c + hw - inset - armLen)) < armLen / 2);
          const onH = (Math.abs(py - (c - hh + inset + armLen)) < armLen / 2) || (Math.abs(py - (c + hh - inset - armLen)) < armLen / 2);
          const nearX = Math.abs(px - c) > hw - inset - armLen * 2 - armW && Math.abs(px - c) < hw - inset + armW;
          const nearY = Math.abs(py - c) > hh - inset - armLen * 2 - armW && Math.abs(py - c) < hh - inset + armW;
          if ((onV && nearY) || (onH && nearX)) {
            r = lerp(r, rim[0], 0.85);
            g = lerp(g, rim[1], 0.85);
            b = lerp(b, rim[2], 0.85);
          }
        }

        // Надпись S3
        const tx = px - tx0;
        const ty = py - ty0;
        if (tx >= 0 && tx < textW && ty >= 0 && ty < textH) {
          let glyphIndex = -1;
          let gx = 0;
          if (tx < cell * 5) {
            glyphIndex = 0;
            gx = tx;
          } else if (tx >= cell * 5 + gap) {
            glyphIndex = 1;
            gx = tx - cell * 5 - gap;
          }
          if (glyphIndex >= 0) {
            const col = Math.floor(gx / cell);
            const row = Math.floor(ty / cell);
            const chars = glyphIndex === 0 ? GLYPHS.S : GLYPHS['3'];
            if (chars[row] && chars[row][col] === '1') {
              const gt = clamp01(ty / textH);
              r = lerp(orTop[0], orBot[0], gt);
              g = lerp(orTop[1], orBot[1], gt);
              b = lerp(orTop[2], orBot[2], gt);
            }
          }
        }

        // Внешняя тёмная обводка для контраста на светлом фоне
        const edge = clamp01(-d / (S * 0.012));
        const k = 0.55 + 0.45 * edge;
        cv.data[(y * W + x) * 4] = Math.round(clamp01(r / 255) * 255 * k);
        cv.data[(y * W + x) * 4 + 1] = Math.round(clamp01(g / 255) * 255 * k);
        cv.data[(y * W + x) * 4 + 2] = Math.round(clamp01(b / 255) * 255 * k);
        cv.data[(y * W + x) * 4 + 3] = 255;
      }
    }
  }

  // Downsample к целевому размеру
  const out = makeCanvas(size, size);
  const n = SS * SS;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * W + (x * SS + sx)) * 4;
          r += cv.data[i];
          g += cv.data[i + 1];
          b += cv.data[i + 2];
          a += cv.data[i + 3];
        }
      }
      const j = (y * size + x) * 4;
      out.data[j] = Math.round(r / n);
      out.data[j + 1] = Math.round(g / n);
      out.data[j + 2] = Math.round(b / n);
      out.data[j + 3] = Math.round(a / n);
    }
  }
  return out;
}

function downsample(src, size) {
  const dst = makeCanvas(size, size);
  const ratio = src.w / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0, cnt = 0;
      const x0 = Math.floor(x * ratio);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * ratio));
      const y0 = Math.floor(y * ratio);
      const y1 = Math.max(y0 + 1, Math.floor((y + 1) * ratio));
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * src.w + xx) * 4;
          r += src.data[i];
          g += src.data[i + 1];
          b += src.data[i + 2];
          a += src.data[i + 3];
          cnt++;
        }
      }
      const j = (y * size + x) * 4;
      dst.data[j] = Math.round(r / cnt);
      dst.data[j + 1] = Math.round(g / cnt);
      dst.data[j + 2] = Math.round(b / cnt);
      dst.data[j + 3] = Math.round(a / cnt);
    }
  }
  return dst;
}

// ---------- PNG ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(cv) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(cv.w, 0);
  ihdr.writeUInt32BE(cv.h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((cv.w * 4 + 1) * cv.h);
  for (let y = 0; y < cv.h; y++) {
    const rowStart = y * (cv.w * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < cv.w * 4; x++) raw[rowStart + 1 + x] = cv.data[y * cv.w * 4 + x];
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function buildIco(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  const dir = Buffer.alloc(16 * count);
  let offset = 6 + 16 * count;
  entries.forEach((e, i) => {
    const base = i * 16;
    dir[base] = e.size >= 256 ? 0 : e.size;
    dir[base + 1] = e.size >= 256 ? 0 : e.size;
    dir[base + 2] = 0;
    dir[base + 3] = 0;
    dir.writeUInt16LE(1, base + 4);
    dir.writeUInt16LE(32, base + 6);
    dir.writeUInt32LE(e.png.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    offset += e.png.length;
  });
  return Buffer.concat([header, dir, ...entries.map((e) => e.png)]);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const master = renderMaster(256);
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const entries = sizes.map((size) => {
    const cv = size === 256 ? master : downsample(master, size);
    return { size, png: encodePng(cv) };
  });
  const ico = buildIco(entries);
  fs.writeFileSync(path.join(OUT_DIR, 'icon.ico'), ico);
  fs.writeFileSync(path.join(OUT_DIR, 'icon.png'), entries[entries.length - 1].png);
  const png256 = entries[entries.length - 1].png;
  fs.writeFileSync(path.join(OUT_DIR, 'icon-256.png'), png256);
  console.log('ICON_OK', path.join(OUT_DIR, 'icon.ico'), ico.length, 'bytes;', path.join(OUT_DIR, 'icon.png'), png256.length, 'bytes');
}

main();
