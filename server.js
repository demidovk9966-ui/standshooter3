'use strict';

/*
 * СТАНДШУТЕР 3 — игровой сервер (http + ws, без фреймворков).
 * Запуск: node server.js   (порт: PORT, по умолчанию 8080)
 * Экспорт: { startServer, createServer }
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const shared = require('./src/shared/maps.js');

const { buildMap, resolveMove, rayWorld, raySphere, rayAABB, pickSpawn, clamp } = shared;

const SRC_DIR = path.join(__dirname, 'src');
const MAP_IDS = ['core', 'port', 'dunes'];

const MAX_PLAYERS = 12;
const ROUND_TARGET = 20;
const MAX_MSG_BYTES = 8 * 1024;
const PING_INTERVAL_MS = 25000;
const SNAPSHOT_INTERVAL_MS = 1000 / 15;
const SHOOT_COOLDOWN_MS = 90;
const SHOT_RANGE = 160;
const RESPAWN_DELAY_MS = 3500;
const ROUND_RESET_MS = 6000;

const PLAYER_RADIUS = 0.42;
const MAX_STEP = 1.8;
const MAX_Y = 2.2;
const MAX_PITCH = 1.48;
const EYE_STAND = 1.62;
const EYE_CROUCH = 1.12;
const BODY_HALF = 0.42;
const BODY_TOP = 1.52;
const BODY_BOTTOM = 0.02;
const HEAD_Y = 1.68;
const HEAD_R = 0.27;
const DMG_BODY = 32;
const DMG_HEAD = 100;
const SCORE_KILL = 100;
const SCORE_HEAD = 150;

const MAX_NAME_LEN = 16;
const MAX_CLAN_LEN = 5;
const MAX_SKIN_LEN = 16;
const MAX_CHAT_LEN = 160;
const DEFAULT_NAME = 'Игрок';
const DEFAULT_SKIN = 'ash';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.manifest': 'application/manifest+json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8'
};

function noop() {}

// ---------------------------------------------------------------- санитизация

const STRIP_RE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g;

function sanitizeText(value, maxLen, fallback) {
  let s;
  if (typeof value === 'string') s = value;
  else if (typeof value === 'number' && Number.isFinite(value)) s = String(value);
  else s = '';
  s = s.replace(STRIP_RE, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  if (maxLen > 0) {
    const chars = Array.from(s);
    if (chars.length > maxLen) s = chars.slice(0, maxLen).join('').trim();
  }
  return s || (fallback || '');
}

function sanitizeName(v) {
  return sanitizeText(v, MAX_NAME_LEN, DEFAULT_NAME);
}

function sanitizeClan(v) {
  const s = sanitizeText(v, MAX_CLAN_LEN, '');
  return Array.from(s.toUpperCase()).slice(0, MAX_CLAN_LEN).join('');
}

function sanitizeSkin(v) {
  return sanitizeText(v, MAX_SKIN_LEN, DEFAULT_SKIN);
}

function sanitizeLevel(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.round(clamp(n, 1, 100));
}

function num(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

function round3(v) {
  return Math.round(v * 1000) / 1000;
}

// ------------------------------------------------------------------- сервер

function startServer(options) {
  const opts = options || {};

  let port;
  if (opts.port !== undefined && opts.port !== null) port = Number(opts.port);
  else if (process.env.PORT !== undefined && process.env.PORT !== '') port = Number(process.env.PORT);
  else port = 8080;
  if (!Number.isFinite(port) || port < 0 || port > 65535) port = 8080;
  port = Math.floor(port);

  const host = opts.host || '0.0.0.0';

  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const clients = new Map(); // ws -> client
    const usedIds = new Set();

    const rooms = {};
    for (const id of MAP_IDS) {
      rooms[id] = { id, map: buildMap(id), players: new Map(), roundActive: true, roundTimer: null };
    }

    let pingTimer = null;
    let snapshotTimer = null;
    let closed = false;
    let closePromise = null;

    // ------------------------------------------------------------- утилиты

    function newId() {
      let id;
      do {
        id = crypto.randomBytes(3).toString('hex');
      } while (usedIds.has(id));
      usedIds.add(id);
      return id;
    }

    function send(ws, obj) {
      if (!ws || ws.readyState !== 1) return;
      try {
        ws.send(JSON.stringify(obj));
      } catch (_) { /* соединение уже недоступно */ }
    }

    function publicPlayer(p) {
      return {
        id: p.id,
        name: p.name,
        clan: p.clan,
        level: p.level,
        skin: p.skin,
        x: round3(p.x),
        y: round3(p.y),
        z: round3(p.z),
        yaw: Math.round(p.yaw * 10000) / 10000,
        pitch: Math.round(p.pitch * 10000) / 10000,
        hp: p.hp,
        alive: p.alive,
        kills: p.kills,
        deaths: p.deaths,
        score: p.score,
        crouch: p.crouch
      };
    }

    function roomList(room) {
      const out = [];
      for (const p of room.players.values()) out.push(publicPlayer(p));
      return out;
    }

    function scoresList(room) {
      const out = [];
      for (const p of room.players.values()) {
        out.push({ id: p.id, kills: p.kills, deaths: p.deaths, score: p.score });
      }
      return out;
    }

    function roomsCounts() {
      const out = {};
      for (const id of MAP_IDS) out[id] = rooms[id].players.size;
      return out;
    }

    function onlineCount() {
      let n = 0;
      for (const c of clients.values()) if (c.hello) n += 1;
      return n;
    }

    function presenceList() {
      const out = [];
      for (const c of clients.values()) {
        if (!c.hello) continue;
        out.push({
          id: c.id,
          name: c.name,
          clan: c.clan,
          level: c.level,
          status: c.roomId ? 'playing' : 'lobby',
          map: c.roomId || null,
          skin: c.skin
        });
      }
      return out;
    }

    function presenceMessage() {
      return {
        t: 'presence',
        online: onlineCount(),
        rooms: roomsCounts(),
        players: presenceList()
      };
    }

    function broadcastPresence() {
      const msg = presenceMessage();
      for (const c of clients.values()) {
        if (c.hello) send(c.ws, msg);
      }
    }

    function broadcastRoom(room, obj, exceptId) {
      for (const p of room.players.values()) {
        if (exceptId && p.id === exceptId) continue;
        send(p.client.ws, obj);
      }
    }

    // -------------------------------------------------------- профиль, лобби

    function applyProfile(client, msg, partial) {
      if (!partial || msg.name !== undefined) client.name = sanitizeName(msg.name);
      if (!partial || msg.clan !== undefined) client.clan = sanitizeClan(msg.clan);
      if (!partial || msg.level !== undefined) client.level = sanitizeLevel(msg.level);
      if (!partial || msg.skin !== undefined) client.skin = sanitizeSkin(msg.skin);
      if (client.player) {
        client.player.name = client.name;
        client.player.clan = client.clan;
        client.player.level = client.level;
        client.player.skin = client.skin;
      }
    }

    function sendWelcome(client) {
      send(client.ws, {
        t: 'welcome',
        id: client.id,
        name: client.name,
        online: onlineCount(),
        rooms: roomsCounts(),
        players: presenceList()
      });
    }

    function registerClient(client, msg) {
      client.hello = true;
      client.id = newId();
      applyProfile(client, msg);
      sendWelcome(client);
      broadcastPresence();
    }

    function handleHello(client, msg) {
      if (!client.hello) {
        registerClient(client, msg);
        return;
      }
      const oldName = client.name;
      const oldClan = client.clan;
      const oldLevel = client.level;
      const oldSkin = client.skin;
      applyProfile(client, msg, true);
      const changed = oldName !== client.name || oldClan !== client.clan || oldLevel !== client.level || oldSkin !== client.skin;
      sendWelcome(client);
      if (changed) broadcastPresence();
      else broadcastPresence();
    }

    // ------------------------------------------------------------- комнаты

    function sendJoined(client) {
      const room = rooms[client.roomId];
      const p = client.player;
      send(client.ws, {
        t: 'joined',
        map: room.id,
        you: publicPlayer(p),
        players: roomList(room),
        target: ROUND_TARGET,
        maxPlayers: MAX_PLAYERS
      });
    }

    function handleJoin(client, msg) {
      if (!client.hello) registerClient(client, msg);
      else applyProfile(client, msg, true);

      const mapId = MAP_IDS.indexOf(msg.map) >= 0 ? msg.map : 'core';

      if (client.roomId === mapId) {
        const cur = rooms[mapId];
        const me = client.player;
        if (me) broadcastRoom(cur, { t: 'player_update', player: publicPlayer(me) }, me.id);
        sendJoined(client);
        broadcastPresence();
        return;
      }

      if (client.roomId) removeFromRoom(client);

      const room = rooms[mapId];
      if (room.players.size >= MAX_PLAYERS) {
        send(client.ws, { t: 'error', code: 'room_full', map: mapId, maxPlayers: MAX_PLAYERS });
        broadcastPresence();
        return;
      }

      const taken = [];
      for (const q of room.players.values()) taken.push({ x: q.x, z: q.z });
      const spawn = pickSpawn(room.map, taken);

      const player = {
        id: client.id,
        name: client.name,
        clan: client.clan,
        level: client.level,
        skin: client.skin,
        x: spawn.x,
        y: 0,
        z: spawn.z,
        yaw: spawn.yaw,
        pitch: 0,
        hp: 100,
        alive: true,
        kills: 0,
        deaths: 0,
        score: 0,
        crouch: false,
        respawnAt: 0,
        lastShotAt: 0,
        respawnTimer: null,
        client: client
      };

      room.players.set(player.id, player);
      client.roomId = mapId;
      client.player = player;

      sendJoined(client);
      broadcastRoom(room, { t: 'player_join', player: publicPlayer(player) }, player.id);
      broadcastPresence();
    }

    function handleLeave(client) {
      if (!client.roomId) return;
      removeFromRoom(client);
      broadcastPresence();
    }

    function clearRespawn(p) {
      if (p.respawnTimer) {
        clearTimeout(p.respawnTimer);
        p.respawnTimer = null;
      }
      p.respawnAt = 0;
    }

    function removeFromRoom(client) {
      const mapId = client.roomId;
      if (!mapId) return;
      const room = rooms[mapId];
      const p = client.player;
      if (p) {
        clearRespawn(p);
        room.players.delete(p.id);
      }
      client.roomId = null;
      client.player = null;
      broadcastRoom(room, { t: 'player_leave', id: client.id });
      if (room.players.size === 0) {
        if (room.roundTimer) {
          clearTimeout(room.roundTimer);
          room.roundTimer = null;
        }
        room.roundActive = true;
      }
    }

    function pickSpawnFor(room, excludeId) {
      const taken = [];
      for (const q of room.players.values()) {
        if (excludeId && q.id === excludeId) continue;
        if (!q.alive) continue;
        taken.push({ x: q.x, z: q.z });
      }
      return pickSpawn(room.map, taken);
    }

    function doRespawn(p) {
      const client = p.client;
      if (!client || client.player !== p || !client.roomId) return;
      const room = rooms[client.roomId];
      if (!room || room.players.get(p.id) !== p || p.alive) return;
      const spawn = pickSpawnFor(room, p.id);
      p.x = spawn.x;
      p.z = spawn.z;
      p.y = 0;
      p.yaw = spawn.yaw;
      p.pitch = 0;
      p.hp = 100;
      p.alive = true;
      p.crouch = false;
      p.respawnAt = 0;
      send(client.ws, { t: 'respawn', x: round3(p.x), y: 0, z: round3(p.z), yaw: Math.round(p.yaw * 10000) / 10000, hp: p.hp });
      broadcastRoom(room, {
        t: 'player_respawn',
        id: p.id,
        x: round3(p.x),
        y: 0,
        z: round3(p.z),
        yaw: Math.round(p.yaw * 10000) / 10000,
        hp: p.hp
      });
    }

    function scheduleRespawn(p) {
      if (p.respawnTimer) clearTimeout(p.respawnTimer);
      p.respawnTimer = setTimeout(() => {
        p.respawnTimer = null;
        try {
          doRespawn(p);
        } catch (_) { /* не роняем сервер из-за таймера */ }
      }, RESPAWN_DELAY_MS);
    }

    // ------------------------------------------------------------- раунд

    function endRound(room, winner) {
      if (!room.roundActive) return;
      room.roundActive = false;
      broadcastRoom(room, {
        t: 'round_over',
        winnerId: winner.id,
        winnerName: winner.name,
        scores: scoresList(room)
      });
      if (room.roundTimer) clearTimeout(room.roundTimer);
      room.roundTimer = setTimeout(() => {
        room.roundTimer = null;
        try {
          resetRound(room);
        } catch (_) { /* ignore */ }
      }, ROUND_RESET_MS);
    }

    function resetRound(room) {
      if (room.players.size === 0) {
        room.roundActive = true;
        return;
      }
      const taken = [];
      for (const p of room.players.values()) {
        clearRespawn(p);
        p.kills = 0;
        p.deaths = 0;
        p.score = 0;
        p.hp = 100;
        p.alive = true;
        p.crouch = false;
        p.pitch = 0;
        p.y = 0;
        const spawn = pickSpawn(room.map, taken);
        taken.push({ x: spawn.x, z: spawn.z });
        p.x = spawn.x;
        p.z = spawn.z;
        p.yaw = spawn.yaw;
      }
      room.roundActive = true;
      for (const p of room.players.values()) {
        send(p.client.ws, {
          t: 'respawn',
          x: round3(p.x),
          y: 0,
          z: round3(p.z),
          yaw: Math.round(p.yaw * 10000) / 10000,
          hp: p.hp,
          round: true
        });
      }
      broadcastRoom(room, { t: 'round_start', target: ROUND_TARGET, players: roomList(room) });
    }

    // ------------------------------------------------------------- input

    function handleInput(client, msg) {
      const p = client.player;
      if (!p || !client.roomId) return;
      const room = rooms[client.roomId];
      if (!room) return;

      if (num(msg.yaw)) p.yaw = msg.yaw;
      if (num(msg.pitch)) p.pitch = clamp(msg.pitch, -MAX_PITCH, MAX_PITCH);
      if (msg.crouch !== undefined) p.crouch = msg.crouch === true || msg.crouch === 1;

      if (!p.alive) return;
      if (!num(msg.x) || !num(msg.z)) return;

      const map = room.map;
      const ty = num(msg.y) ? clamp(msg.y, 0, MAX_Y) : p.y;

      let dx = msg.x - p.x;
      let dy = ty - p.y;
      let dz = msg.z - p.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > MAX_STEP) {
        const k = MAX_STEP / dist;
        dx *= k;
        dy *= k;
        dz *= k;
      }

      const pos = { x: p.x + dx, z: p.z + dz };
      resolveMove(map.boxes, pos, PLAYER_RADIUS);
      const lim = Math.max(0, map.size - 1.4 - PLAYER_RADIUS);
      pos.x = clamp(pos.x, -lim, lim);
      pos.z = clamp(pos.z, -lim, lim);

      p.x = pos.x;
      p.z = pos.z;
      p.y = clamp(p.y + dy, 0, MAX_Y);
    }

    // ------------------------------------------------------------- shoot

    function resolveDir(rawDir, p) {
      if (Array.isArray(rawDir) && rawDir.length >= 3 && num(rawDir[0]) && num(rawDir[1]) && num(rawDir[2])) {
        const len = Math.hypot(rawDir[0], rawDir[1], rawDir[2]);
        if (len > 1e-4 && Number.isFinite(len)) {
          return [rawDir[0] / len, rawDir[1] / len, rawDir[2] / len];
        }
      }
      const cp = Math.cos(p.pitch);
      return [Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp];
    }

    function handleShoot(client, msg) {
      const p = client.player;
      if (!p || !client.roomId) return;
      const room = rooms[client.roomId];
      if (!room || !room.roundActive || !p.alive) return;

      const now = Date.now();
      if (now - p.lastShotAt < SHOOT_COOLDOWN_MS) return;
      p.lastShotAt = now;

      const map = room.map;
      const dir = resolveDir(msg.dir, p);
      const eye = [p.x, p.crouch ? EYE_CROUCH : EYE_STAND, p.z];
      const wallT = rayWorld(map, eye, dir, SHOT_RANGE);

      let bestT = wallT;
      let target = null;
      let head = false;

      for (const q of room.players.values()) {
        if (q.id === p.id || !q.alive) continue;
        const tHead = raySphere(eye, dir, [q.x, HEAD_Y, q.z], HEAD_R);
        const tBody = rayAABB(
          eye,
          dir,
          [q.x - BODY_HALF, BODY_BOTTOM, q.z - BODY_HALF],
          [q.x + BODY_HALF, BODY_TOP, q.z + BODY_HALF]
        );
        let tHit = null;
        let isHead = false;
        if (tHead != null && tHead > 0.001) {
          tHit = tHead;
          isHead = true;
        }
        if (tBody != null && tBody > 0.001 && (tHit == null || tBody < tHit - 0.02)) {
          tHit = tBody;
          isHead = false;
        }
        if (tHit != null && tHit < bestT) {
          bestT = tHit;
          target = q;
          head = isHead;
        }
      }

      const to = [
        round3(eye[0] + dir[0] * bestT),
        round3(eye[1] + dir[1] * bestT),
        round3(eye[2] + dir[2] * bestT)
      ];
      const hitId = target ? target.id : null;

      broadcastRoom(room, {
        t: 'shot',
        id: p.id,
        shooterId: p.id,
        from: [round3(eye[0]), round3(eye[1]), round3(eye[2])],
        to: to,
        hit: hitId,
        head: target ? !!head : false,
        wall: bestT === wallT
      });

      if (!target) return;

      const dmg = head ? DMG_HEAD : DMG_BODY;
      target.hp = Math.max(0, target.hp - dmg);
      const killed = target.hp <= 0;

      send(client.ws, {
        t: 'you_hit',
        targetId: target.id,
        dmg: dmg,
        head: !!head,
        killed: killed,
        hpLeft: target.hp
      });

      let ddx = target.x - p.x;
      let ddz = target.z - p.z;
      const dl = Math.hypot(ddx, ddz);
      if (dl > 1e-6) {
        ddx /= dl;
        ddz /= dl;
      } else {
        ddx = dir[0];
        ddz = dir[2];
      }
      send(target.client.ws, {
        t: 'damaged',
        by: p.id,
        byName: p.name,
        dmg: dmg,
        hp: target.hp,
        dir: [Math.round(ddx * 1000) / 1000, 0, Math.round(ddz * 1000) / 1000]
      });

      if (!killed) return;

      target.alive = false;
      target.deaths += 1;
      target.hp = 0;
      target.crouch = false;
      p.kills += 1;
      p.score += head ? SCORE_HEAD : SCORE_KILL;
      target.respawnAt = now + RESPAWN_DELAY_MS;

      broadcastRoom(room, {
        t: 'player_died',
        killerId: p.id,
        killerName: p.name,
        victimId: target.id,
        victimName: target.name,
        head: !!head,
        weapon: 'S3-AK'
      });
      broadcastRoom(room, { t: 'scores', scores: scoresList(room) });

      scheduleRespawn(target);

      if (p.kills >= ROUND_TARGET && room.roundActive) endRound(room, p);
    }

    // ------------------------------------------------------------- chat

    function handleChat(client, msg) {
      if (!client.hello) return;
      const text = sanitizeText(msg.text, MAX_CHAT_LEN, '');
      if (!text) return;
      const payload = {
        t: 'chat',
        from: client.id,
        name: client.name,
        clan: client.clan,
        text: text,
        scope: client.roomId ? 'room' : 'lobby'
      };
      if (client.roomId) {
        const room = rooms[client.roomId];
        if (room) broadcastRoom(room, payload);
      } else {
        for (const c of clients.values()) {
          if (c.hello) send(c.ws, payload);
        }
      }
    }

    // ------------------------------------------------------------- диспетчер

    function handleMessage(client, msg) {
      if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;
      const t = msg.t;
      if (typeof t !== 'string') return;
      switch (t) {
        case 'hello':
          handleHello(client, msg);
          break;
        case 'join':
          handleJoin(client, msg);
          break;
        case 'leave':
          handleLeave(client);
          break;
        case 'input':
          handleInput(client, msg);
          break;
        case 'shoot':
          handleShoot(client, msg);
          break;
        case 'chat':
          handleChat(client, msg);
          break;
        case 'ping':
          send(client.ws, { t: 'pong', ts: msg.ts === undefined ? null : msg.ts });
          break;
        default:
          break;
      }
    }

    function handleDisconnect(client) {
      clients.delete(client.ws);
      try {
        removeFromRoom(client);
      } catch (_) { /* ignore */ }
      if (client.hello) broadcastPresence();
      if (client.id) usedIds.delete(client.id);
      client.hello = false;
    }

    // ------------------------------------------------------------- HTTP

    function sendText(res, status, text, extra) {
      const body = Buffer.from(String(text), 'utf8');
      const headers = Object.assign({
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      }, extra || {});
      try {
        res.writeHead(status, headers);
        res.end(body);
      } catch (_) { /* ignore */ }
    }

    function handleHealth(req, res, method) {
      const cors = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '600'
      };
      if (method === 'OPTIONS') {
        try {
          res.writeHead(204, cors);
          res.end();
        } catch (_) { /* ignore */ }
        return;
      }
      if (method !== 'GET' && method !== 'HEAD') {
        sendText(res, 405, 'Method Not Allowed', Object.assign({ Allow: 'GET, HEAD, OPTIONS' }, cors));
        return;
      }
      const body = JSON.stringify({ ok: true, online: onlineCount(), rooms: roomsCounts() });
      const buf = Buffer.from(body, 'utf8');
      const headers = Object.assign({
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': buf.length,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      }, cors);
      try {
        res.writeHead(200, headers);
        res.end(method === 'HEAD' ? undefined : buf);
      } catch (_) { /* ignore */ }
    }

    function serveStatic(req, res, pathname, method) {
      if (method !== 'GET' && method !== 'HEAD') {
        sendText(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
        return;
      }
      let decoded;
      try {
        decoded = decodeURIComponent(pathname);
      } catch (_) {
        sendText(res, 400, 'Bad Request');
        return;
      }
      if (decoded.indexOf('\0') >= 0) {
        sendText(res, 400, 'Bad Request');
        return;
      }
      let rel = decoded.replace(/\\/g, '/');
      if (rel === '' || rel === '/') rel = '/index.html';
      const parts = rel.split('/');
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (part === '..' || part === '.') {
          sendText(res, 403, 'Forbidden');
          return;
        }
      }
      let target = path.resolve(SRC_DIR, '.' + rel);
      if (target !== SRC_DIR && target.indexOf(SRC_DIR + path.sep) !== 0) {
        sendText(res, 403, 'Forbidden');
        return;
      }

      fs.stat(target, (err, st) => {
        try {
          if (!err && st.isDirectory()) {
            target = path.join(target, 'index.html');
            if (target.indexOf(SRC_DIR + path.sep) !== 0) {
              sendText(res, 403, 'Forbidden');
              return;
            }
            return fs.stat(target, (err2, st2) => sendFile(res, target, err2, st2, method));
          }
          sendFile(res, target, err, st, method);
        } catch (_) {
          try { res.destroy(); } catch (__) { /* ignore */ }
        }
      });
    }

    function sendFile(res, file, err, st, method) {
      if (err || !st || !st.isFile()) {
        sendText(res, 404, 'Not Found');
        return;
      }
      const ext = path.extname(file).toLowerCase();
      const type = MIME[ext] || 'application/octet-stream';
      const headers = {
        'Content-Type': type,
        'Content-Length': st.size,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff'
      };
      if (method === 'HEAD') {
        try {
          res.writeHead(200, headers);
          res.end();
        } catch (_) { /* ignore */ }
        return;
      }
      const stream = fs.createReadStream(file);
      stream.on('open', () => {
        try {
          res.writeHead(200, headers);
        } catch (_) { /* ignore */ }
      });
      stream.on('error', () => {
        try {
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          }
          res.end();
        } catch (_) { /* ignore */ }
      });
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    }

    // Сырой путь запроса без нормализации URL (чтобы «/../» не сворачивался до проверки)
    function rawPathname(rawUrl) {
      const u = String(rawUrl == null ? '/' : rawUrl);
      if (u.charAt(0) === '/') {
        let p = u;
        const q = p.indexOf('?');
        if (q >= 0) p = p.slice(0, q);
        const h = p.indexOf('#');
        if (h >= 0) p = p.slice(0, h);
        return p;
      }
      try {
        return new URL(u).pathname;
      } catch (_) {
        return null;
      }
    }

    function handleHttp(req, res) {
      try {
        const method = String(req.method || 'GET').toUpperCase();
        const pathname = rawPathname(req.url);
        if (pathname == null) {
          sendText(res, 400, 'Bad Request');
          return;
        }
        if (pathname === '/health' || pathname === '/api/status') {
          handleHealth(req, res, method);
          return;
        }
        serveStatic(req, res, pathname, method);
      } catch (_) {
        try {
          if (!res.headersSent) sendText(res, 500, 'Internal Server Error');
          else res.end();
        } catch (__) { /* ignore */ }
      }
    }

    // ------------------------------------------------------------- WS

    const server = http.createServer(handleHttp);
    const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MSG_BYTES, perMessageDeflate: false });

    server.on('upgrade', (req, socket, head) => {
      try {
        socket.on('error', noop);
        let pathname = '';
        try {
          pathname = new URL(req.url || '/', 'http://localhost').pathname;
        } catch (_) {
          pathname = '';
        }
        if (pathname !== '/ws') {
          socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
          socket.destroy();
          return;
        }
        wss.handleUpgrade(req, socket, head, (ws) => {
          try {
            wss.emit('connection', ws, req);
          } catch (_) {
            try { ws.terminate(); } catch (__) { /* ignore */ }
          }
        });
      } catch (_) {
        try { socket.destroy(); } catch (__) { /* ignore */ }
      }
    });

    server.on('clientError', (err, socket) => {
      try {
        if (socket && socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
        else if (socket) socket.destroy();
      } catch (_) { /* ignore */ }
    });

    wss.on('connection', (ws) => {
      ws.isAlive = true;
      const client = {
        ws: ws,
        id: null,
        hello: false,
        name: DEFAULT_NAME,
        clan: '',
        level: 1,
        skin: DEFAULT_SKIN,
        roomId: null,
        player: null
      };
      clients.set(ws, client);

      ws.on('pong', () => {
        ws.isAlive = true;
      });
      ws.on('error', noop);
      ws.on('close', () => {
        try {
          handleDisconnect(client);
        } catch (_) { /* ignore */ }
      });
      ws.on('message', (data, isBinary) => {
        try {
          ws.isAlive = true;
          if (isBinary || data == null) return;
          let text;
          if (typeof data === 'string') text = data;
          else text = Buffer.isBuffer(data) ? data.toString('utf8') : Buffer.from(data).toString('utf8');
          if (Buffer.byteLength(text, 'utf8') > MAX_MSG_BYTES) return;
          let msg;
          try {
            msg = JSON.parse(text);
          } catch (_) {
            return;
          }
          handleMessage(client, msg);
        } catch (_) {
          /* любое некорректное сообщение не должно ронять сервер */
        }
      });
    });

    wss.on('error', noop);

    // ------------------------------------------------------------- старт

    function cleanupAll() {
      if (pingTimer) clearInterval(pingTimer);
      if (snapshotTimer) clearInterval(snapshotTimer);
      pingTimer = null;
      snapshotTimer = null;
      for (const id of MAP_IDS) {
        const room = rooms[id];
        if (room.roundTimer) clearTimeout(room.roundTimer);
        room.roundTimer = null;
        for (const p of room.players.values()) clearRespawn(p);
        room.players.clear();
      }
    }

    function close() {
      if (closePromise) return closePromise;
      closed = true;
      cleanupAll();
      for (const ws of wss.clients) {
        try { ws.terminate(); } catch (_) { /* ignore */ }
      }
      for (const c of clients.values()) {
        c.roomId = null;
        c.player = null;
        c.hello = false;
      }
      clients.clear();
      usedIds.clear();
      closePromise = new Promise((resolveClose) => {
        let pending = 2;
        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          resolveClose();
        };
        const tick = () => {
          pending -= 1;
          if (pending <= 0) done();
        };
        try {
          wss.close(tick);
        } catch (_) {
          pending -= 1;
        }
        try {
          server.close(tick);
        } catch (_) {
          pending -= 1;
        }
        if (typeof server.closeAllConnections === 'function') {
          try { server.closeAllConnections(); } catch (_) { /* ignore */ }
        }
        if (pending <= 0) done();
        const guard = setTimeout(done, 500);
        if (guard.unref) guard.unref();
      });
      return closePromise;
    }

    function onListenError(err) {
      cleanupAll();
      reject(err);
    }

    server.once('error', onListenError);

    server.listen(port, host, () => {
      server.removeListener('error', onListenError);
      server.on('error', noop);

      let actualPort = port;
      try {
        const addr = server.address();
        if (addr && typeof addr === 'object') actualPort = addr.port;
      } catch (_) { /* ignore */ }

      pingTimer = setInterval(() => {
        for (const ws of wss.clients) {
          if (ws.isAlive === false) {
            try { ws.terminate(); } catch (_) { /* ignore */ }
            continue;
          }
          ws.isAlive = false;
          try { ws.ping(); } catch (_) { /* ignore */ }
        }
      }, PING_INTERVAL_MS);
      if (pingTimer.unref) pingTimer.unref();

      snapshotTimer = setInterval(() => {
        try {
          const ts = Date.now();
          for (const id of MAP_IDS) {
            const room = rooms[id];
            if (room.players.size === 0) continue;
            broadcastRoom(room, { t: 'snapshot', ts: ts, players: roomList(room) });
          }
        } catch (_) { /* ignore */ }
      }, SNAPSHOT_INTERVAL_MS);
      if (snapshotTimer.unref) snapshotTimer.unref();

      const shownHost = host === '0.0.0.0' || host === '::' || host === '127.0.0.1' ? 'localhost' : host;

      resolve({
        server: server,
        wss: wss,
        port: actualPort,
        host: host,
        url: 'http://' + shownHost + ':' + actualPort,
        startedAt: startedAt,
        rooms: rooms,
        close: close
      });
    });
  });
}

const createServer = startServer;

module.exports = { startServer, createServer };

if (require.main === module) {
  startServer()
    .then((inst) => {
      console.log('STAND SHUTER 3 server: http://localhost:' + inst.port);
      let stopping = false;
      const stop = () => {
        if (stopping) return;
        stopping = true;
        Promise.resolve(inst.close()).then(() => process.exit(0), () => process.exit(0));
        const t = setTimeout(() => process.exit(0), 1000);
        if (t.unref) t.unref();
      };
      process.on('SIGINT', stop);
      process.on('SIGTERM', stop);
    })
    .catch((err) => {
      console.error('STAND SHUTER 3 server failed to start:', err && err.message ? err.message : err);
      process.exit(1);
    });
}
