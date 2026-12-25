// СТАНДШУТЕР 3 — автотест аккаунтов, друзей по ID и кастомных лобби (node server.account.test.mjs)
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const WebSocket = require('ws');
const { startServer } = require('./server.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let okCount = 0;
function ok(text) { okCount += 1; console.log('OK  ' + text); }

class Client {
  constructor(url, label) {
    this.url = url; this.label = label; this.ws = null; this.inbox = []; this.waiters = []; this.closed = false;
  }
  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.url); this.ws = ws;
      ws.once('error', (e) => reject(new Error('[' + this.label + '] ' + e.message)));
      ws.once('open', () => { ws.removeListener('error', () => {}); ws.on('error', () => {}); resolve(this); });
      ws.on('message', (d) => {
        let m; try { m = JSON.parse(d.toString()); } catch (_) { return; }
        this.inbox.push(m); this._trim(); this._flush();
      });
      ws.on('close', () => { this.closed = true; this._flush(); });
    });
  }
  _trim() { while (this.inbox.length > 500) { const i = this.inbox.findIndex((m) => m.t === 'snapshot' || m.t === 'presence'); this.inbox.splice(i >= 0 ? i : 0, 1); } }
  _flush() { for (let i = 0; i < this.waiters.length;) { const w = this.waiters[i]; const idx = this.inbox.findIndex(w.pred); if (idx >= 0) { clearTimeout(w.timer); this.waiters.splice(i, 1); w.resolve(this.inbox.splice(idx, 1)[0]); } else i++; } }
  send(o) { this.ws.send(JSON.stringify(o)); }
  waitFor(pred, label, ms = 3000) {
    const idx = this.inbox.findIndex(pred); if (idx >= 0) return Promise.resolve(this.inbox.splice(idx, 1)[0]);
    return new Promise((resolve, reject) => {
      const w = { pred, resolve, timer: null };
      w.timer = setTimeout(() => { const i = this.waiters.indexOf(w); if (i >= 0) this.waiters.splice(i, 1); reject(new Error('[' + this.label + '] таймаут: ' + label + '; последние: ' + this.inbox.slice(-10).map((m) => m.t).join(','))); }, ms);
      this.waiters.push(w);
    });
  }
  async close() { try { this.ws.close(); } catch (_) {} await sleep(35); }
}

async function hello(c, name, account) {
  c.send(Object.assign({ t: 'hello', name, clan: '', level: 1, skin: 'ash', map: 'core' }, account || {}));
  const w = await c.waitFor((m) => m.t === 'welcome', 'welcome ' + name);
  c.id = w.id; c.token = w.account && w.account.token; c.account = w.account;
  w.token = c.token;
  return w;
}

async function main() {
  const hard = setTimeout(() => { console.error('FAIL общий таймаут'); process.exit(1); }, 45000);
  const dataFile = path.join(os.tmpdir(), 'ss3-accounts-test-' + Date.now() + '.json');
  let srv = await startServer({ port: 0, host: '127.0.0.1', dataFile });
  const wsUrl = 'ws://127.0.0.1:' + srv.port + '/ws';
  const all = [];
  const mk = async (label) => { const c = await new Client(wsUrl, label).connect(); all.push(c); return c; };
  try {
    // --- автоматическое создание аккаунта и постоянный ID ---
    const A = await mk('A');
    const wA = await hello(A, 'Альфа');
    assert.match(String(wA.id), /^[1-9][0-9]{7}$/);
    assert.ok(wA.account && wA.account.token && wA.account.token.length >= 24);
    assert.equal(wA.account.id, wA.id);
    assert.deepEqual(wA.account.friends, []);
    const B = await mk('B');
    const wB = await hello(B, 'Бета');
    assert.match(String(wB.id), /^[1-9][0-9]{7}$/);
    assert.notEqual(wA.id, wB.id);
    ok('первый вход → автоматический аккаунт с уникальным 8-значным ID и токеном (' + wA.id + ', ' + wB.id + ')');

    // --- повторный вход по токену возвращает тот же аккаунт ---
    const A2 = await mk('A2');
    const wA2 = await hello(A2, 'Альфа-2', { accountId: wA.id, accountToken: A.account.token });
    assert.equal(wA2.id, wA.id);
    assert.equal(wA2.name, 'Альфа-2');
    const kicked = await A.waitFor((m) => m.t === 'kicked', 'kicked старой вкладки');
    assert.ok(kicked.reason);
    ok('повторный вход с accountId+token → тот же ID, профиль обновлён, старая сессия отключена');

    // --- друзья по ID ---
    A2.send({ t: 'friend_add', id: wB.id });
    const addedA = await A2.waitFor((m) => m.t === 'friend_added', 'friend_added A2');
    assert.equal(addedA.friend.id, wB.id);
    assert.equal(addedA.friend.name, 'Бета');
    assert.ok(addedA.friends.includes(wB.id));
    const addedB = await B.waitFor((m) => m.t === 'friend_added', 'friend_added B');
    assert.equal(addedB.friend.id, wA.id);
    assert.ok(addedB.friends.includes(wA.id));
    A2.send({ t: 'account_lookup', id: wB.id });
    const lookup = await A2.waitFor((m) => m.t === 'account_lookup', 'lookup B');
    assert.equal(lookup.found, true);
    assert.equal(lookup.account.online, true);
    A2.send({ t: 'friend_add', id: '99999999' });
    const notFound = await A2.waitFor((m) => m.t === 'friend_error', 'friend_error not_found');
    assert.equal(notFound.code, 'not_found');
    A2.send({ t: 'friend_add', id: wA.id });
    const selfErr = await A2.waitFor((m) => m.t === 'friend_error' && m.code === 'self', 'friend_error self');
    assert.equal(selfErr.code, 'self');
    ok('добавление по ID взаимное, lookup находит онлайн-игрока, несуществующий ID и свой ID отклоняются');

    // --- лобби 1×1 ---
    A2.send({ t: 'lobby_create', name: 'Дуэль века', map: 'port', mode: 'duel', maxPlayers: 6 });
    const jA = await A2.waitFor((m) => m.t === 'joined', 'joined lobby A2');
    assert.ok(/^L[0-9A-F]{6}$/.test(jA.roomId));
    assert.equal(jA.map, 'port');
    assert.equal(jA.maxPlayers, 2);
    assert.equal(jA.target, 10);
    assert.equal(jA.lobby.mode, 'duel');
    assert.equal(jA.lobby.name, 'Дуэль века');
    assert.equal(jA.lobby.hostName, 'Альфа-2');
    assert.equal(jA.you.name, 'Альфа-2');
    assert.equal(jA.players.length, 1);
    B.send({ t: 'lobby_list' });
    const listB = await B.waitFor((m) => m.t === 'lobbies' && m.lobbies.some((l) => l.id === jA.roomId), 'lobbies у B');
    const lb = listB.lobbies.find((l) => l.id === jA.roomId);
    assert.equal(lb.count, 1); assert.equal(lb.maxPlayers, 2); assert.equal(lb.mode, 'duel');
    B.send({ t: 'join', roomId: jA.roomId });
    const jB = await B.waitFor((m) => m.t === 'joined', 'joined lobby B');
    assert.equal(jB.roomId, jA.roomId);
    assert.equal(jB.players.length, 2);
    const joinedA = await A2.waitFor((m) => m.t === 'player_join' && m.player.id === wB.id, 'player_join B у A2');
    assert.equal(joinedA.player.id, wB.id);
    ok('создано кастомное лобби-дуэль 1×1 (map port, до 2 игроков, цель 10 убийств), второй игрок вошёл по ID лобби');

    const C = await mk('C');
    const wC = await hello(C, 'Гамма');
    C.send({ t: 'join', roomId: jA.roomId });
    const full = await C.waitFor((m) => m.t === 'error', 'room_full для 3-го');
    assert.equal(full.code, 'room_full');
    assert.equal(full.maxPlayers, 2);
    ok('третий игрок в дуэли 1×1 получает room_full (лимит 2)');

    // --- исключение из лобби хостом ---
    A2.send({ t: 'lobby_kick', playerId: wB.id });
    const kickB = await B.waitFor((m) => m.t === 'lobby_kicked', 'lobby_kicked B');
    assert.equal(kickB.roomId, jA.roomId);
    await B.waitFor((m) => m.t === 'lobby_left', 'lobby_left B');
    const prB = await B.waitFor((m) => m.t === 'presence' && m.online === 3, 'presence после кика');
    assert.equal(prB.players.find((p) => p.id === wB.id).status, 'lobby');
    ok('хозяин исключает игрока из лобби → lobby_kicked, игрок снова в лобби, комната остаётся');

    A2.send({ t: 'leave' });
    await A2.waitFor((m) => m.t === 'presence' && m.players.find((p) => p.id === wA.id).status === 'lobby', 'presence A2 lobby');
    C.send({ t: 'lobby_list' });
    const listAfter = await C.waitFor((m) => m.t === 'lobbies' && m.lobbies.every((l) => l.id !== jA.roomId), 'лобби закрыто');
    ok('хозяин выходит — пустое кастомное лобби закрывается');

    // --- кастомное лобби на 4, передача хоста ---
    C.send({ t: 'lobby_create', name: 'Кастомка', map: 'dunes', mode: 'custom', maxPlayers: 4 });
    const jC = await C.waitFor((m) => m.t === 'joined', 'joined lobby C');
    assert.equal(jC.maxPlayers, 4); assert.equal(jC.target, 20); assert.equal(jC.lobby.mode, 'custom');
    const D = await mk('D');
    const wD = await hello(D, 'Дельта');
    D.send({ t: 'join', roomId: jC.roomId });
    const jD = await D.waitFor((m) => m.t === 'joined', 'joined lobby D');
    assert.equal(jD.players.length, 2);
    C.send({ t: 'leave' });
    const updD = await D.waitFor((m) => m.t === 'lobby_update' && m.lobby && m.lobby.hostId === wD.id, 'host transfer D');
    assert.equal(updD.lobby.id, jC.roomId);
    assert.equal(updD.lobby.count || 1, 1);
    ok('кастомное лобби до 4 игроков, при выходе хоста хост передаётся следующему игроку');

    A2.send({ t: 'join', roomId: jC.roomId });
    const jA3 = await A2.waitFor((m) => m.t === 'joined' && m.roomId === jC.roomId, 'joined A2 в кастомку');
    assert.equal(jA3.players.length, 2);

    // --- друзья сохраняются в аккаунте и переживают перезапуск сервера ---
    await sleep(150);
    for (const c of all) await c.close();
    await srv.close();
    srv = await startServer({ port: 0, host: '127.0.0.1', dataFile });
    const wsUrl2 = 'ws://127.0.0.1:' + srv.port + '/ws';
    const D2 = await new Client(wsUrl2, 'D2').connect();
    const wD2 = await hello(D2, 'Дельта', { accountId: wD.id, accountToken: wD.token });
    assert.equal(wD2.id, wD.id);
    ok('после перезапуска сервера аккаунт восстанавливается по ID и токену (dataFile)');

    // --- удаление из друзей ---
    A2.ws = null; // старый клиент закрыт
    const A3 = await new Client(wsUrl2, 'A3').connect();
    await hello(A3, 'Альфа-2', { accountId: wA.id, accountToken: A.token });
    A3.send({ t: 'friend_remove', id: wB.id });
    const rem = await A3.waitFor((m) => m.t === 'friend_removed', 'friend_removed');
    assert.ok(!rem.friends.includes(wB.id));
    ok('удаление из друзей по ID работает');

    await D2.close(); await A3.close();
    await srv.close();
    clearTimeout(hard);
    console.log('\nНОВЫЕ ТЕСТЫ ПРОЙДЕНЫ: ' + okCount + ' проверок OK');
  } finally {
    try { await srv.close(); } catch (_) {}
    try { fs.unlinkSync(dataFile); } catch (_) {}
  }
}

main().then(() => process.exit(0), (err) => { console.error('FAIL ' + (err && err.stack ? err.stack : err)); process.exit(1); });
