// СТАНДШУТЕР 3 — автоматический тест сервера (node server.test.mjs)
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const WebSocket = require('ws');
const { startServer, createServer } = require('./server.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let okCount = 0;
function ok(text) {
  okCount += 1;
  console.log('OK  ' + text);
}

const hardTimer = setTimeout(() => {
  console.error('FAIL общий таймаут теста (120 c)');
  process.exit(1);
}, 120000);

// ------------------------------------------------------------------ клиент

class TestClient {
  constructor(url, label) {
    this.url = url;
    this.label = label;
    this.ws = null;
    this.inbox = [];
    this.waiters = [];
    this.closed = false;
    this.id = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.url);
      this.ws = ws;
      const onErr = (e) => reject(new Error(`[${this.label}] ошибка подключения: ${e && e.message}`));
      ws.once('error', onErr);
      ws.once('open', () => {
        ws.removeListener('error', onErr);
        ws.on('error', () => {});
        resolve(this);
      });
      ws.on('message', (data) => {
        let m;
        try {
          m = JSON.parse(data.toString());
        } catch (_) {
          return;
        }
        this.inbox.push(m);
        this._trim();
        this._flush();
      });
      ws.on('close', () => {
        this.closed = true;
        this._flush();
      });
    });
  }

  _trim() {
    while (this.inbox.length > 400) {
      const i = this.inbox.findIndex((m) => m.t === 'snapshot');
      this.inbox.splice(i >= 0 ? i : 0, 1);
    }
  }

  _summary() {
    return '[' + this.inbox.slice(-14).map((m) => m.t).join(',') + ']';
  }

  _flush() {
    for (let i = 0; i < this.waiters.length; ) {
      const w = this.waiters[i];
      const idx = this.inbox.findIndex(w.pred);
      if (idx >= 0) {
        const m = this.inbox.splice(idx, 1)[0];
        clearTimeout(w.timer);
        this.waiters.splice(i, 1);
        w.resolve(m);
      } else if (this.closed) {
        clearTimeout(w.timer);
        this.waiters.splice(i, 1);
        w.reject(new Error(`[${this.label}] сокет закрыт, ожидание «${w.desc}»; в очереди: ${this._summary()}`));
      } else {
        i += 1;
      }
    }
  }

  send(obj) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      throw new Error(`[${this.label}] сокет не открыт`);
    }
    this.ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
  }

  waitFor(pred, desc, timeoutMs = 4000) {
    const idx = this.inbox.findIndex(pred);
    if (idx >= 0) return Promise.resolve(this.inbox.splice(idx, 1)[0]);
    if (this.closed) {
      return Promise.reject(new Error(`[${this.label}] сокет уже закрыт, ожидание «${desc}»; в очереди: ${this._summary()}`));
    }
    return new Promise((resolve, reject) => {
      const w = { pred, desc, resolve, reject, timer: null };
      w.timer = setTimeout(() => {
        const k = this.waiters.indexOf(w);
        if (k >= 0) this.waiters.splice(k, 1);
        reject(new Error(`[${this.label}] таймаут ожидания «${desc}»; в очереди: ${this._summary()}`));
      }, timeoutMs);
      this.waiters.push(w);
    });
  }

  drain(type) {
    this.inbox = this.inbox.filter((m) => m.t !== type);
  }

  close() {
    return new Promise((resolve) => {
      if (!this.ws || this.ws.readyState === WebSocket.CLOSED) return resolve();
      let done = false;
      const fin = () => {
        if (!done) {
          done = true;
          resolve();
        }
      };
      this.ws.once('close', fin);
      try {
        this.ws.close();
      } catch (_) {
        fin();
      }
      setTimeout(fin, 600);
    });
  }
}

// ------------------------------------------------------------- HTTP-утилиты

function httpGetJson(url) {
  return fetch(url).then(async (res) => ({
    status: res.status,
    headers: res.headers,
    text: await res.text()
  }));
}

function rawGet(port, rawPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: rawPath, method: 'GET' }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.end();
  });
}

// ------------------------------------------------------------ движение

async function placeExact(client, x, z, yaw) {
  client.drain('snapshot');
  client.send({ t: 'input', x, y: 0, z, yaw, pitch: 0, crouch: false });
  const snap = await client.waitFor(
    (m) => m.t === 'snapshot' && m.players.some((p) => p.id === client.id && Math.abs(p.x - x) < 0.04 && Math.abs(p.z - z) < 0.04 && Math.abs(p.y) < 1e-6),
    `snapshot на позиции (${x}, ${z})`,
    3000
  );
  return snap;
}

async function walk(client, waypoints, yaw, label) {
  client.drain('snapshot');
  let idx = 0;
  let last = null;
  let still = 0;
  for (let i = 0; i < 600 && idx < waypoints.length; i++) {
    const snap = await client.waitFor((m) => m.t === 'snapshot', `snapshot (шаг ${label})`, 3000);
    const me = snap.players.find((p) => p.id === client.id);
    if (!me) continue;
    if (last && Math.hypot(me.x - last.x, me.z - last.z) < 0.004) {
      still += 1;
      if (still > 25) {
        throw new Error(`[${client.label}] шаг ${label}: застрял в (${me.x}, ${me.z}) на пути к ${JSON.stringify(waypoints[idx])}`);
      }
    } else {
      still = 0;
    }
    last = { x: me.x, z: me.z };
    const wp = waypoints[idx];
    const dx = wp.x - me.x;
    const dz = wp.z - me.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.06) {
      idx += 1;
      still = 0;
      continue;
    }
    const k = Math.min(1, 1.7 / d);
    client.send({
      t: 'input',
      x: Number((me.x + dx * k).toFixed(3)),
      y: 0,
      z: Number((me.z + dz * k).toFixed(3)),
      yaw,
      pitch: 0,
      crouch: false
    });
  }
  if (idx < waypoints.length) {
    throw new Error(`[${client.label}] шаг ${label}: не дошёл до всех точек (осталось ${waypoints.length - idx})`);
  }
}

async function waitHealth(base, pred, desc, timeoutMs = 2000) {
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 < timeoutMs) {
    const r = await httpGetJson(base + '/health');
    last = JSON.parse(r.text);
    if (pred(last)) return last;
    await sleep(40);
  }
  throw new Error(`health: не дождались «${desc}», последний ответ: ${JSON.stringify(last)}`);
}

// ------------------------------------------------------------------- тест

async function main() {
  assert.equal(typeof startServer, 'function', 'startServer экспортируется');
  assert.equal(typeof createServer, 'function', 'createServer экспортируется');

  const inst = await startServer({ port: 0, host: '127.0.0.1' });
  const port = inst.port;
  const base = `http://127.0.0.1:${port}`;
  const wsUrl = `ws://127.0.0.1:${port}/ws`;
  try {
    assert.ok(Number.isInteger(port) && port > 0, 'порт 0 заменён на фактический');
    assert.equal(inst.url, `http://localhost:${port}`);
    assert.ok(inst.server && inst.wss && typeof inst.close === 'function');
    ok(`сервер запущен, startServer({port:0}) → фактический порт ${port}`);

    // ---------------------------------------------------------- HTTP
    let r = await httpGetJson(base + '/health');
    assert.equal(r.status, 200);
    let h = JSON.parse(r.text);
    assert.deepEqual(h, { ok: true, online: 0, rooms: { core: 0, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0, sandstone4: 0, dust: 0 } });
    assert.equal(r.headers.get('access-control-allow-origin'), '*');
    assert.match(r.headers.get('content-type'), /application\/json/);
    r = await httpGetJson(base + '/api/status');
    assert.equal(r.status, 200);
    assert.deepEqual(JSON.parse(r.text), { ok: true, online: 0, rooms: { core: 0, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0, sandstone4: 0, dust: 0 } });
    r = await httpGetJson(base + '/health');
    ok('/health и /api/status → {ok:true, online:0, rooms:{core:0,port:0,dunes:0}}, CORS *');

    const index = await fetch(base + '/');
    assert.equal(index.status, 200);
    assert.match(index.headers.get('content-type'), /text\/html/);
    const indexText = await index.text();
    assert.ok(indexText.length > 200 && /<html/i.test(indexText), 'index.html отдаётся');
    const mapsJs = await fetch(base + '/shared/maps.js');
    assert.equal(mapsJs.status, 200);
    assert.match(mapsJs.headers.get('content-type'), /javascript/);
    assert.match(await mapsJs.text(), /buildMap/);
    const css = await fetch(base + '/style.css');
    assert.equal(css.status, 200);
    assert.match(css.headers.get('content-type'), /text\/css/);
    ok('статика: / → index.html (text/html), /shared/maps.js (js), /style.css (css)');

    assert.equal(await rawGet(port, '/../package.json'), 403);
    assert.equal(await rawGet(port, '/%2e%2e/package.json'), 403);
    assert.equal(await rawGet(port, '/shared/../../package.json'), 403);
    assert.equal(await rawGet(port, '/../server.js'), 403);
    assert.equal(await rawGet(port, '/nope.html'), 404);
    assert.equal(await rawGet(port, '/shared/'), 404);
    ok('защита от path traversal: /.. и /%2e%2e → 403, отсутствующие файлы → 404');

    // неверный путь WebSocket закрывается
    const badWs = new WebSocket(`ws://127.0.0.1:${port}/not-ws`);
    const badResult = await new Promise((resolve) => {
      badWs.on('open', () => resolve('open'));
      badWs.on('error', () => resolve('error'));
      badWs.on('unexpected-response', (_req, res) => resolve('http ' + res.statusCode));
      setTimeout(() => resolve('timeout'), 2000);
    });
    assert.notEqual(badResult, 'open', 'WS на чужом пути не должен открываться');
    try { badWs.terminate(); } catch (_) {}
    ok(`WebSocket на пути /not-ws отклонён (${badResult})`);

    // ---------------------------------------------------- hello / presence
    const A = await new TestClient(wsUrl, 'A').connect();
    const B = await new TestClient(wsUrl, 'B').connect();

    // мусор до hello не должен ломать соединение
    A.send('not json');
    A.send('{"t":');
    A.send('[]');
    A.send('null');
    A.send({ t: 'unknown_type', foo: 1 });
    A.send({ t: 'shoot', dir: [0, 0, -1] });
    A.send({ t: 'input', x: 'a', z: null });
    A.send({ t: 'chat', text: 123 });
    A.send({ t: 'ping', ts: 424242 });
    const pong0 = await A.waitFor((m) => m.t === 'pong', 'pong до hello');
    assert.equal(pong0.ts, 424242);
    h = await waitHealth(base, (x) => x.online === 0, 'online 0 после мусора');
    ok('мусорные сообщения и ping до hello обработаны, соединение живо, online=0');

    A.send({ t: 'hello', name: 'Альфа', clan: 'ab', level: 7, skin: 'neon', map: 'core' });
    const wA = await A.waitFor((m) => m.t === 'welcome', 'welcome A');
    assert.equal(typeof wA.id, 'string');
    assert.ok(wA.id.length >= 4 && wA.id.length <= 8);
    assert.equal(wA.name, 'Альфа');
    assert.equal(wA.online, 1);
    assert.deepEqual(wA.rooms, { core: 0, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0, sandstone4: 0, dust: 0 });
    assert.equal(wA.players.length, 1);
    assert.deepEqual(wA.players[0], { id: wA.id, name: 'Альфа', clan: 'AB', level: 7, status: 'lobby', map: null, skin: 'neon' });
    const pA0 = await A.waitFor((m) => m.t === 'presence', 'presence A #1');
    assert.equal(pA0.online, 1);
    assert.equal(pA0.players.length, 1);
    assert.equal(pA0.players[0].status, 'lobby');
    assert.equal(pA0.players[0].map, null);
    A.id = wA.id;
    ok(`hello A → welcome {id:"${wA.id}", name:"Альфа", online:1, players:[1], clan:"AB", level:7, skin:"neon"} + presence`);

    B.send({ t: 'hello', name: '  <Бета>  ', clan: 'b2', level: 3, skin: 'gold', map: 'core' });
    const wB = await B.waitFor((m) => m.t === 'welcome', 'welcome B');
    assert.equal(wB.name, 'Бета');
    assert.equal(wB.online, 2);
    assert.equal(wB.players.length, 2);
    assert.deepEqual(wB.players.map((p) => p.name).sort(), ['Альфа', 'Бета']);
    assert.ok(wB.players.every((p) => p.status === 'lobby' && p.map === null));
    const pA1 = await A.waitFor((m) => m.t === 'presence' && m.online === 2, 'presence A #2');
    assert.equal(pA1.players.length, 2);
    assert.ok(pA1.players.some((p) => p.id === wB.id && p.clan === 'B2' && p.level === 3 && p.skin === 'gold'));
    await B.waitFor((m) => m.t === 'presence' && m.online === 2, 'presence B #1');
    B.id = wB.id;
    h = await waitHealth(base, (x) => x.online === 2, 'online 2');
    assert.deepEqual(h.rooms, { core: 0, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0, sandstone4: 0, dust: 0 });
    ok('hello B (санитизация имени «<Бета>» → «Бета») → welcome online:2, presence с players:[2] у обоих');

    // ---------------------------------------------------- join core
    A.drain('presence');
    A.send({ t: 'join', map: 'core' });
    const jA = await A.waitFor((m) => m.t === 'joined', 'joined A');
    assert.equal(jA.map, 'core');
    assert.equal(jA.target, 20);
    assert.equal(jA.maxPlayers, 12);
    assert.equal(jA.you.id, A.id);
    assert.equal(jA.you.hp, 100);
    assert.equal(jA.you.alive, true);
    assert.equal(jA.you.kills, 0);
    assert.equal(jA.you.deaths, 0);
    assert.equal(jA.you.score, 0);
    assert.equal(jA.you.x, 0);
    assert.equal(jA.you.z, 19);
    assert.equal(jA.players.length, 1);
    assert.equal(jA.players[0].id, A.id);
    const pJoinA = await A.waitFor((m) => m.t === 'presence' && m.rooms.core === 1, 'presence после join A');
    assert.equal(pJoinA.online, 2);
    assert.equal(pJoinA.players.find((p) => p.id === A.id).status, 'playing');
    assert.equal(pJoinA.players.find((p) => p.id === A.id).map, 'core');
    assert.equal(pJoinA.players.find((p) => p.id === B.id).status, 'lobby');
    ok('A join core → joined (you на спавне (0,19), hp:100, target:20, maxPlayers:12) + presence core:1, A «playing»');

    A.drain('presence');
    B.drain('presence');
    B.send({ t: 'join', map: 'core' });
    const jB = await B.waitFor((m) => m.t === 'joined', 'joined B');
    assert.equal(jB.map, 'core');
    assert.equal(jB.you.id, B.id);
    assert.equal(jB.players.length, 2);
    assert.equal(jB.you.x, 11);
    assert.equal(jB.you.z, -19);
    const pj = await A.waitFor((m) => m.t === 'player_join', 'player_join у A');
    assert.equal(pj.player.id, B.id);
    assert.equal(pj.player.name, 'Бета');
    assert.equal(pj.player.skin, 'gold');
    assert.equal(pj.player.hp, 100);
    assert.equal(pj.player.alive, true);
    const pJoinB = await A.waitFor((m) => m.t === 'presence' && m.rooms.core === 2, 'presence после join B');
    assert.equal(pJoinB.players.filter((p) => p.status === 'playing' && p.map === 'core').length, 2);
    await B.waitFor((m) => m.t === 'presence' && m.rooms.core === 2, 'presence после join B у B');
    h = await waitHealth(base, (x) => x.rooms.core === 2, 'rooms.core 2');
    assert.equal(h.online, 2);
    ok('B join core → joined (players:2, спавн (11,-19)); A получил player_join и presence core:2; health rooms.core=2');

    // ---------------------------------------------------- движение
    // ограничение прыжка: за один пакет не больше 1.8 м (B на (11,-19) просит (30,-19))
    B.drain('snapshot');
    B.send({ t: 'input', x: 30, y: 0, z: -19, yaw: 0.5, pitch: 0.25, crouch: true });
    const sJump = await B.waitFor(
      (m) => m.t === 'snapshot' && m.players.some((p) => p.id === B.id && p.x > 11.5),
      'snapshot после ограниченного прыжка B',
      2500
    );
    const bj = sJump.players.find((p) => p.id === B.id);
    assert.ok(Math.abs(bj.x - 12.8) < 0.05, `шаг ограничен 1.8 м (x=${bj.x})`);
    assert.ok(Math.abs(bj.z + 19) < 0.05, `z=${bj.z}`);
    assert.equal(bj.crouch, true);
    assert.ok(Math.abs(bj.yaw - 0.5) < 1e-3);
    assert.ok(Math.abs(bj.pitch - 0.25) < 1e-3);
    assert.ok(sJump.players.some((p) => p.id === A.id), 'snapshot содержит и A, и B');
    ok(`input: прыжок (30,-19) из (11,-19) ограничен 1.8 м → x=${bj.x}; yaw/pitch/crouch обновлены; snapshot содержит обоих`);

    // A остаётся на (0,19) с yaw=0
    await placeExact(A, 0, 19, 0);

    // B идёт обходным путём к (0,12): (12.8,-19) → (11,-19) → (11,-14.5) → (4,-14.5) → (4,-6) → (6,-6) → (6,12) → (0,12)
    const route = [
      { x: 11, z: -19 },
      { x: 11, z: -14.5 },
      { x: 4, z: -14.5 },
      { x: 4, z: -6 },
      { x: 6, z: -6 },
      { x: 6, z: 12 },
      { x: 0, z: 12 }
    ];
    await walk(B, route, 0, 'B');
    const snapFinal = await placeExact(B, 0, 12, 0);
    const pA2 = snapFinal.players.find((p) => p.id === A.id);
    const pB2 = snapFinal.players.find((p) => p.id === B.id);
    assert.equal(snapFinal.players.length, 2);
    assert.ok(Math.abs(pA2.x) < 0.04 && Math.abs(pA2.z - 19) < 0.04);
    assert.ok(Math.abs(pB2.x) < 0.04 && Math.abs(pB2.z - 12) < 0.04);
    assert.equal(pA2.crouch, false);
    assert.equal(pB2.hp, 100);
    assert.equal(pB2.alive, true);
    assert.ok(typeof snapFinal.ts === 'number' && Math.abs(Date.now() - snapFinal.ts) < 2000);
    ok(`B прошёл маршрут до (0,12); snapshot: A (${pA2.x}, ${pA2.z}), B (${pB2.x}, ${pB2.z}), ts актуален`);

    // ---------------------------------------------------- выстрел в голову
    A.drain('shot');
    A.drain('you_hit');
    B.drain('damaged');
    A.drain('player_died');
    B.drain('player_died');
    A.drain('scores');
    B.drain('scores');

    const tShoot = Date.now();
    A.send({ t: 'shoot', dir: [0, 0, -1] });

    const shotA = await A.waitFor((m) => m.t === 'shot' && m.hit === B.id, 'shot у A', 2500);
    assert.equal(shotA.id, A.id);
    assert.equal(shotA.shooterId, A.id);
    assert.equal(shotA.hit, B.id);
    assert.equal(shotA.head, true);
    assert.equal(shotA.wall, false);
    assert.deepEqual(shotA.from, [0, 1.62, 19]);
    assert.ok(Math.abs(shotA.to[0]) < 0.03 && Math.abs(shotA.to[1] - 1.62) < 0.03, `to=${JSON.stringify(shotA.to)}`);
    // голова B — сфера радиусом 0.27 в (0, 1.68, 12): луч входит в неё на z ≈ 12.26
    assert.ok(shotA.to[2] > 12.0 && shotA.to[2] < 12.4, `to.z=${shotA.to[2]}`);
    const shotB = await B.waitFor((m) => m.t === 'shot' && m.shooterId === A.id, 'трейсер у B', 2500);
    assert.equal(shotB.hit, B.id);

    const hitMsg = await A.waitFor((m) => m.t === 'you_hit', 'you_hit у A');
    assert.deepEqual(hitMsg, { t: 'you_hit', targetId: B.id, dmg: 100, head: true, killed: true, hpLeft: 0 });

    const dmgMsg = await B.waitFor((m) => m.t === 'damaged', 'damaged у B');
    assert.equal(dmgMsg.by, A.id);
    assert.equal(dmgMsg.byName, 'Альфа');
    assert.equal(dmgMsg.dmg, 100);
    assert.equal(dmgMsg.hp, 0);
    assert.equal(dmgMsg.dir.length, 3);
    // направление от атакующего (0,19) к цели (0,12) — это -z
    assert.ok(Math.abs(dmgMsg.dir[0]) < 0.01 && dmgMsg.dir[2] < -0.99, `dir=${JSON.stringify(dmgMsg.dir)}`);

    for (const c of [A, B]) {
      const died = await c.waitFor((m) => m.t === 'player_died', `player_died у ${c.label}`);
      assert.equal(died.killerId, A.id);
      assert.equal(died.killerName, 'Альфа');
      assert.equal(died.victimId, B.id);
      assert.equal(died.victimName, 'Бета');
      assert.equal(died.head, true);
      assert.equal(died.weapon, 'S3-AK');
      const sc = await c.waitFor((m) => m.t === 'scores', `scores у ${c.label}`);
      const sa = sc.scores.find((s) => s.id === A.id);
      const sb = sc.scores.find((s) => s.id === B.id);
      assert.deepEqual(sa, { id: A.id, kills: 1, deaths: 0, score: 150 });
      assert.deepEqual(sb, { id: B.id, kills: 0, deaths: 1, score: 0 });
    }
    ok(`выстрел A [0,0,-1] с (0,19): shot (hit=B, head:true, wall:false, to=${JSON.stringify(shotA.to)}); you_hit {dmg:100, head:true, killed:true, hpLeft:0}`);

    // мёртвый не может стрелять / двигаться
    A.drain('you_hit');
    B.drain('snapshot');
    B.send({ t: 'shoot', dir: [0, 1, 0] });
    B.send({ t: 'input', x: 0, y: 0, z: 12.5, yaw: 0, pitch: 0, crouch: false });
    const snapDead = await B.waitFor((m) => m.t === 'snapshot', 'snapshot мёртвого B', 2000);
    const bDead = snapDead.players.find((p) => p.id === B.id);
    assert.equal(bDead.alive, false);
    assert.equal(bDead.hp, 0);
    assert.ok(Math.abs(bDead.z - 12) < 0.04, 'мёртвый B не двигается');
    ok('player_died (head:true, weapon:"S3-AK") + scores {A: kills:1 score:150; B: deaths:1}; мёртвый B не двигается и не стреляет');

    // ---------------------------------------------------- респавн ~3.5 c
    const respB = await B.waitFor((m) => m.t === 'respawn', 'respawn у B', 5000);
    const elapsed = Date.now() - tShoot;
    assert.ok(elapsed >= 3200 && elapsed <= 4600, `респавн через ${elapsed} мс (ожидалось ~3500)`);
    assert.equal(respB.hp, 100);
    assert.equal(respB.y, 0);
    assert.equal(respB.x, 11);
    assert.equal(respB.z, -19);
    assert.equal(typeof respB.yaw, 'number');
    const prespawnA = await A.waitFor((m) => m.t === 'player_respawn', 'player_respawn у A', 2000);
    assert.equal(prespawnA.id, B.id);
    assert.equal(prespawnA.hp, 100);
    assert.equal(prespawnA.x, 11);
    assert.equal(prespawnA.z, -19);
    const prespawnB = await B.waitFor((m) => m.t === 'player_respawn', 'player_respawn у B', 2000);
    assert.equal(prespawnB.id, B.id);
    A.drain('snapshot'); // отбрасываем снапшоты, снятые до респавна
    const snapRes = await A.waitFor(
      (m) => m.t === 'snapshot' && m.players.some((p) => p.id === B.id && p.alive === true && p.hp === 100 && Math.abs(p.x - 11) < 0.06 && Math.abs(p.z + 19) < 0.06),
      'snapshot после респавна B',
      2000
    );
    const bRes = snapRes.players.find((p) => p.id === B.id);
    assert.ok(Math.abs(bRes.z + 19) < 0.04 && Math.abs(bRes.x - 11) < 0.04, `B на (${bRes.x}, ${bRes.z})`);
    assert.equal(bRes.deaths, 1);
    assert.equal(bRes.kills, 0);
    assert.equal(bRes.score, 0);
    const aRes = snapRes.players.find((p) => p.id === A.id);
    assert.equal(aRes.kills, 1);
    assert.equal(aRes.score, 150);
    ok(`авто-респавн через ${elapsed} мс: respawn B → (11,0,-19), hp:100, yaw:${respB.yaw.toFixed(3)}; player_respawn у обоих; snapshot: B жив, счёт A 1/0/150`);

    // ---------------------------------------------------- чат
    A.drain('chat');
    B.drain('chat');
    A.send({ t: 'chat', text: '  привет,   <b>мир</b>!  ' });
    for (const c of [A, B]) {
      const ch = await c.waitFor((m) => m.t === 'chat', `chat у ${c.label}`);
      assert.equal(ch.from, A.id);
      assert.equal(ch.name, 'Альфа');
      assert.equal(ch.clan, 'AB');
      assert.equal(ch.scope, 'room');
      assert.equal(ch.text, 'привет, bмир/b!');
    }
    B.drain('chat');
    A.drain('chat');
    B.send({ t: 'chat', text: 'я'.repeat(200) });
    const chLong = await A.waitFor((m) => m.t === 'chat' && m.from === B.id, 'chat длинный');
    assert.equal(Array.from(chLong.text).length, 160);
    assert.equal(chLong.scope, 'room');
    ok('chat в комнате: санитизация «  привет,   <b>мир</b>!  » → «привет, bмир/b!», scope:"room", длинный текст обрезан до 160');

    // ---------------------------------------------------- выход в лобби
    A.drain('presence');
    B.drain('presence');
    A.send({ t: 'leave' });
    const plA = await B.waitFor((m) => m.t === 'player_leave', 'player_leave у B');
    assert.equal(plA.id, A.id);
    const prA = await A.waitFor((m) => m.t === 'presence' && m.rooms.core === 1, 'presence после leave A');
    assert.equal(prA.online, 2);
    assert.deepEqual(prA.rooms, { core: 1, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0, sandstone4: 0, dust: 0 });
    assert.equal(prA.players.find((p) => p.id === A.id).status, 'lobby');
    assert.equal(prA.players.find((p) => p.id === A.id).map, null);
    assert.equal(prA.players.find((p) => p.id === B.id).status, 'playing');
    assert.equal(prA.players.find((p) => p.id === B.id).map, 'core');
    await B.waitFor((m) => m.t === 'presence' && m.rooms.core === 1, 'presence после leave A у B');
    ok('A leave → player_leave у B, presence core:1 (A lobby, B playing core)');

    // чат в лобби видит и B (он в комнате) — нет: scope lobby получают все hello-клиенты
    A.drain('chat');
    B.drain('chat');
    A.send({ t: 'chat', text: 'всем привет' });
    const chL = await B.waitFor((m) => m.t === 'chat' && m.from === A.id, 'лобби-чат у B');
    assert.equal(chL.scope, 'lobby');
    assert.equal(chL.text, 'всем привет');
    await A.waitFor((m) => m.t === 'chat' && m.scope === 'lobby', 'лобби-чат у A');
    ok('chat вне комнаты → scope:"lobby" доходит до всех hello-клиентов');

    A.drain('presence');
    B.drain('presence');
    B.send({ t: 'leave' });
    for (const c of [A, B]) {
      const pr = await c.waitFor((m) => m.t === 'presence' && m.rooms.core === 0, `presence core:0 у ${c.label}`);
      assert.equal(pr.online, 2);
      assert.ok(pr.players.every((p) => p.status === 'lobby' && p.map === null));
    }
    ok('B leave → presence: rooms всё по 0, оба в lobby');

    // ---------------------------------------------------- отключение
    B.drain('presence');
    await A.close();
    const prAfterA = await B.waitFor((m) => m.t === 'presence' && m.online === 1, 'presence online:1 после закрытия A', 3000);
    assert.equal(prAfterA.players.length, 1);
    assert.equal(prAfterA.players[0].id, B.id);
    h = await waitHealth(base, (x) => x.online === 1, 'health online 1');
    assert.deepEqual(h.rooms, { core: 0, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0, sandstone4: 0, dust: 0 });
    await B.close();
    h = await waitHealth(base, (x) => x.online === 0, 'health online 0 после закрытия B');
    assert.deepEqual(h, { ok: true, online: 0, rooms: { core: 0, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0, sandstone4: 0, dust: 0 } });
    ok('закрытие A → presence online:1 у B; закрытие B → /health online:0');

    // ---------------------------------------------------- лимит комнаты 12
    const crowd = [];
    for (let i = 0; i < 12; i++) {
      const c = new TestClient(wsUrl, 'P' + i);
      await c.connect();
      crowd.push(c);
      if (i === 0) {
        // join без hello — сервер должен сам зарегистрировать
        c.send({ t: 'join', map: 'port', name: 'Боец' + i, clan: 'p' + i, level: 5, skin: 'neon' });
        const w = await c.waitFor((m) => m.t === 'welcome', 'welcome при авто-регистрации');
        assert.equal(w.name, 'Боец0');
        assert.equal(w.players.length, 1);
      } else {
        c.send({ t: 'hello', name: 'Боец' + i, clan: 'p' + i, level: 5, skin: 'neon', map: 'port' });
        await c.waitFor((m) => m.t === 'welcome', 'welcome P' + i);
        c.send({ t: 'join', map: 'port' });
      }
      const j = await c.waitFor((m) => m.t === 'joined', 'joined P' + i);
      c.id = j.you.id;
      assert.equal(j.map, 'port');
      assert.equal(j.maxPlayers, 12);
      assert.equal(j.players.length, i + 1);
      assert.equal(j.players[j.players.length - 1].id, c.id);
    }
    const ids = new Set(crowd.map((c) => c.id));
    assert.equal(ids.size, 12, 'у всех 12 игроков уникальные id');
    h = await waitHealth(base, (x) => x.rooms.port === 12, 'rooms.port 12');
    assert.equal(h.online, 12);
    ok('12 клиентов вошли в port (первый — через join без hello, авто-регистрация), у всех уникальные id, health rooms.port=12');

    const C13 = await new TestClient(wsUrl, 'P13').connect();
    C13.send({ t: 'join', map: 'port', name: 'Лишний', clan: 'x', level: 9, skin: 'ash' });
    const err13 = await C13.waitFor((m) => m.t === 'error', 'error room_full у 13-го');
    assert.equal(err13.code, 'room_full');
    await sleep(120);
    assert.equal(C13.inbox.filter((m) => m.t === 'joined').length, 0, '13-й не должен получить joined');
    h = await waitHealth(base, (x) => x.rooms.port === 12, 'rooms.port всё ещё 12');
    ok('13-й клиент в port → {t:"error", code:"room_full"}, в комнате по-прежнему 12');

    C13.send({ t: 'join', map: 'lava' });
    const j13 = await C13.waitFor((m) => m.t === 'joined', 'joined с неизвестной картой → core');
    assert.equal(j13.map, 'core');
    assert.equal(j13.players.length, 1);
    C13.send({ t: 'leave' });
    await C13.waitFor((m) => m.t === 'presence' && m.rooms.core === 0, 'presence после leave 13-го');
    ok('join с неизвестной картой "lava" → карта "core"');

    // превышение размера сообщения (> 8 КБ) закрывает соединение
    const big = await new TestClient(wsUrl, 'BIG').connect();
    let bigCloseCode = null;
    big.ws.on('close', (code) => { bigCloseCode = code; });
    big.ws.send(JSON.stringify({ t: 'hello', name: 'x'.repeat(9000) }));
    const tBig = Date.now();
    while (bigCloseCode === null && Date.now() - tBig < 2000) await sleep(30);
    assert.ok(bigCloseCode !== null, 'соединение с сообщением > 8 КБ закрыто');
    ok(`сообщение > 8 КБ закрывает соединение (код ${bigCloseCode})`);

    for (const c of crowd) await c.close();
    await C13.close();
    try { big.ws.terminate(); } catch (_) {}
    h = await waitHealth(base, (x) => x.online === 0 && x.rooms.port === 0, 'health снова пуст после массового выхода', 3000);
    assert.deepEqual(h, { ok: true, online: 0, rooms: { core: 0, port: 0, dunes: 0, sakura: 0, sandstone: 0, mirage: 0, bazar: 0, depot: 0, fortress: 0, sandstone4: 0, dust: 0 } });
    ok('после закрытия 12 клиентов → health {ok:true, online:0, rooms все 0}');

    // ---------------------------------------------------- остановка сервера
    await inst.close();
    let alive = false;
    try {
      await fetch(base + '/health');
      alive = true;
    } catch (_) {
      alive = false;
    }
    assert.equal(alive, false, 'после close() сервер не отвечает');
    ok('inst.close() остановил сервер, порт освобождён');

    clearTimeout(hardTimer);
    console.log(`\nВСЕ ТЕСТЫ ПРОЙДЕНЫ: ${okCount} проверок OK`);
  } finally {
    try {
      await inst.close();
    } catch (_) {}
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    clearTimeout(hardTimer);
    console.error('FAIL ' + (err && err.stack ? err.stack : err));
    process.exit(1);
  }
);
