'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))
  ]);
}
const FONT_S = ['01111', '10000', '10000', '01110', '00001', '00001', '11110'];
const FONT_3 = ['11110', '00001', '00001', '01110', '00001', '00001', '11110'];
function insideRound(x, y, rx, ry, rw, rh, rad) {
  if (x < rx || y < ry || x >= rx + rw || y >= ry + rh) return false;
  const cx = Math.min(Math.max(x, rx + rad), rx + rw - rad);
  const cy = Math.min(Math.max(y, ry + rad), ry + rh - rad);
  const dx = x - cx, dy = y - cy;
  return dx * dx + dy * dy <= rad * rad;
}
function makeIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const put = (x, y, r, g, b) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4; buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = 255;
  };
  const s = size / 512;
  const outerR = Math.round(96 * s), outerIn = Math.round(18 * s), innerIn = Math.round(42 * s);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const t = (x + y) / (size * 2);
      let r = Math.round(26 - t * 16), g = Math.round(36 - t * 22), b = Math.round(54 - t * 32);
      if (insideRound(x, y, outerIn, outerIn, size - outerIn * 2, size - outerIn * 2, outerR)) {
        const k = (x + y) / (size * 2);
        r = Math.round(255 - k * 22); g = Math.round(182 - k * 84); b = Math.round(84 - k * 80);
        if (insideRound(x, y, innerIn, innerIn, size - innerIn * 2, size - innerIn * 2, outerR * 0.82)) {
          const tt = (x + y) / (size * 2);
          r = Math.round(20 - tt * 12); g = Math.round(29 - tt * 18); b = Math.round(44 - tt * 26);
        }
      }
      put(x, y, r, g, b);
    }
  }
  const scale = Math.round((size === 192 ? 10 : 26) * (size / (size === 192 ? 192 : 512)));
  const gap = Math.round(scale * 1.1);
  const blockW = scale * 5 * 2 + gap, blockH = scale * 7;
  const sx = Math.round((size - blockW) / 2), sy = Math.round((size - blockH) / 2) - Math.round(size * 0.01);
  const drawLetter = (font, ox) => {
    for (let row = 0; row < 7; row++) for (let col = 0; col < 5; col++) {
      if (font[row][col] !== '1') continue;
      for (let yy = 0; yy < scale; yy++) for (let xx = 0; xx < scale; xx++) {
        const px = ox + col * scale + xx, py = sy + row * scale + yy;
        const grad = (row + col) / 11;
        put(px, py, Math.round(255), Math.round(225 - grad * 55), Math.round(170 - grad * 90));
      }
    }
  };
  drawLetter(FONT_S, sx);
  drawLetter(FONT_3, sx + scale * 5 + gap);
  const barY = sy + blockH + Math.round(size * 0.045);
  const barH = Math.max(3, Math.round(size * 0.024));
  const barX = Math.round(size * 0.30), barW = Math.round(size * 0.40);
  for (let y = barY; y < barY + barH; y++) for (let x = barX; x < barX + barW; x++) {
    const rad = barH / 2, cx = Math.min(Math.max(x, barX + rad), barX + barW - rad), cy = barY + rad;
    if ((x - cx) ** 2 + (y - cy) ** 2 <= rad * rad) put(x, y, 255, 122, 26);
  }
  return encodePng(size, size, buf);
}
const out = path.join(__dirname, '..', 'src', 'icons');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'icon-192.png'), makeIcon(192));
fs.writeFileSync(path.join(out, 'icon-512.png'), makeIcon(512));
console.log('icons written:', fs.readdirSync(out).join(', '));
