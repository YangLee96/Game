// 《鹈鹕狂飙》联机服务器（Cloudflare Workers + Durable Objects）
//
//   GET /match                    → { room, track, startAt, now }    随机匹配：把你放进正在凑人的房间
//   WS  /room/<id>?name=花名&...   → 房间内实时转发                   最多 8 人，空位由房主的电脑鹈鹕补齐
//
// 服务器只做两件事：凑房间、转发消息。每个玩家的鹈鹕由自己的浏览器计算，
// 电脑对手由房主（房间里号码最小的玩家）计算；被扇中时由挨打的一方结算。
import { DurableObject } from 'cloudflare:workers';

const ALLOWED_ORIGINS = new Set([
  'https://game.dada.you',
  'https://game.dada-leaderboard.workers.dev',
  'http://localhost:8765', 'http://127.0.0.1:8765',
  'http://localhost:8790', 'http://127.0.0.1:8790'
]);
const MAX_PLAYERS = 8;
const GATHER_MS = 12000;      // 每个房间最多等 12 秒凑人
const TRACKS = 5;

function cors(origin) {
  const h = { 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' };
  if (ALLOWED_ORIGINS.has(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}
const json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: 'pelican-rumble' }, 200, cors(origin));
    if (!ALLOWED_ORIGINS.has(origin)) return json({ ok: false, error: '来源不被允许' }, 403, cors(origin));
    if (url.pathname === '/match') {
      const lobby = env.LOBBY.get(env.LOBBY.idFromName('main'));
      const res = await lobby.fetch('https://lobby/match');
      return json(await res.json(), 200, cors(origin));
    }
    const m = url.pathname.match(/^\/room\/([a-z0-9]{8})$/);
    if (m && request.headers.get('Upgrade') === 'websocket') {
      const room = env.ROOM.get(env.ROOM.idFromName(m[1]));
      return room.fetch(request);
    }
    return json({ ok: false, error: 'not found' }, 404, cors(origin));
  }
};

// 匹配：全局只有一个「正在凑人」的房间；离开赛不到 6.5 秒或满员就换新房间
export class Lobby extends DurableObject {
  async fetch() {
    const now = Date.now();
    let cur = await this.ctx.storage.get('cur');
    if (!cur || now > cur.startAt - 6500 || cur.count >= MAX_PLAYERS) {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
      cur = { room: id, startAt: now + GATHER_MS, track: Math.floor(Math.random() * TRACKS), count: 0 };
    }
    cur.count++;
    await this.ctx.storage.put('cur', cur);
    return json({ room: cur.room, track: cur.track, startAt: cur.startAt, now });
  }
}

const INVISIBLE = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u2028-\\u202f\\u2060-\\u206f\\ufeff<>"\'&]', 'g');
const cleanName = (raw) => Array.from(String(raw || '').normalize('NFKC').replace(INVISIBLE, '').trim()).slice(0, 10).join('') || '路过的鹈鹕';

export class Room extends DurableObject {
  open() {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === 1 && ws.deserializeAttachment());
  }
  roster(except) {
    return this.open().filter((ws) => ws !== except).map((ws) => ws.deserializeAttachment()).sort((a, b) => a.slot - b.slot);
  }
  async broadcastRoster(except) {
    const meta = await this.ctx.storage.get('meta');
    if (!meta) return;
    const players = this.roster(except);
    const msg = JSON.stringify({ t: 'roster', players, host: players.length ? players[0].slot : -1, startAt: meta.startAt, track: meta.track, now: Date.now() });
    for (const ws of this.open()) if (ws !== except) { try { ws.send(msg); } catch (_e) {} }
  }
  async fetch(request) {
    const url = new URL(request.url);
    let meta = await this.ctx.storage.get('meta');
    if (!meta) {
      const startAt = Number(url.searchParams.get('startAt')), track = Number(url.searchParams.get('track'));
      if (!Number.isFinite(startAt) || Math.abs(startAt - Date.now()) > 60000 || !(track >= 0 && track < TRACKS)) return new Response('bad room', { status: 400 });
      meta = { startAt, track };
      await this.ctx.storage.put('meta', meta);
      await this.ctx.storage.setAlarm(Date.now() + 20 * 60 * 1000);
    }
    // 开赛前 5 秒停止进人（客户端在开赛前 4 秒按名单建赛，名单必须已经定下来）
    if (Date.now() > meta.startAt - 5000) return new Response('race already started', { status: 409 });
    const used = new Set(this.roster().map((p) => p.slot));
    let slot = -1;
    for (let i = 0; i < MAX_PLAYERS; i++) if (!used.has(i)) { slot = i; break; }
    if (slot < 0) return new Response('room full', { status: 409 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ slot, name: cleanName(url.searchParams.get('name')) });
    server.send(JSON.stringify({ t: 'welcome', slot, now: Date.now() }));
    await this.broadcastRoster();
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 6000) return;
    if (msg === 'p') { ws.send(JSON.stringify({ t: 'pong', now: Date.now() })); return; }
    if (msg[0] !== '{') return;
    const me = ws.deserializeAttachment();
    if (!me) return;
    // 原样转发给房间里其他人，并标上发送者的号码
    const out = '{"f":' + me.slot + ',' + msg.slice(1);
    for (const o of this.open()) if (o !== ws) { try { o.send(out); } catch (_e) {} }
  }
  async webSocketClose(ws) {
    try { ws.close(); } catch (_e) {}
    await this.broadcastRoster(ws);
  }
  async webSocketError(ws) {
    await this.broadcastRoster(ws);
  }
  async alarm() {
    for (const ws of this.ctx.getWebSockets()) { try { ws.close(1000, 'room expired'); } catch (_e) {} }
    await this.ctx.storage.deleteAll();
  }
}
