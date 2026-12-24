// dada.you 轻量后端 API（全网排行榜 + 站点访问统计）
//   GET  /scores?game=byte-fighter&limit=20            → { ok, total, rows: [...] }
//   GET  /scores?game=cosmic-shanhai&stage=0&limit=10  （星海山海按星域分榜，stage 0-4）
//   POST /scores  { game, stage, name, anon, score, time, grade, hell, retries } → { ok, id, rank, total }
//   POST /hit     { site, path, ref }                  → 204（静默访问计数，统计通过 D1 查询）

const GAMES = {
  'byte-fighter': {
    anonName: '匿名打工人',
    maxScore: 2_000_000,
    minTime: 90,          // 10 层不可能 90 秒内打完
    maxTime: 4 * 3600,
    maxRate: 1500,        // 每秒得分上限（正常通关约 300/秒）
    grades: ['F', 'I', 'M-', 'M', 'M+', 'E', 'E+', 'O'],
    stages: 1
  },
  'cosmic-shanhai': {
    anonName: '匿名守星人',
    maxScore: 300_000,
    minTime: 45,          // 一个星域 5 波，45 秒内不可能守完
    maxTime: 4 * 3600,
    maxRate: 500,         // 正常约 60/秒，2 倍速再翻倍
    grades: ['★', '★★', '★★★'],
    stages: 5
  }
};

const ALLOWED_ORIGINS = new Set([
  'https://lab.dada.you',
  'https://game.dada.you',
  'https://game.dada-leaderboard.workers.dev',
  'http://localhost:8765',
  'http://127.0.0.1:8765'
]);

const HIT_SITES = new Set(['lab', 'game']);
const BOT_UA_RE = /bot|spider|crawler|headless|lighthouse|pagespeed|curl|wget|python|httpie|scrapy|slurp|facebookexternalhit|bytespider|googlebot|bingbot|yandex|baiduspider|duckduckbot|semrush|ahrefs|mj12bot|petalbot/i;

const BLOCKED_WORDS = [
  'fuck', 'shit', 'bitch', 'cunt', 'nigger', 'nmsl', 'cnm', 'wdnmd',
  '傻逼', '傻b', '煞笔', '沙比', '操你', '草泥马', '你妈', '尼玛', '妈的', '狗日', '贱人', '去死',
  '管理员', '官方', 'admin'
];

const RATE = { windowSec: 30, perWindow: 1, perDay: 30 };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    try {
      if (url.pathname === '/scores' && request.method === 'GET') return await listScores(url, env, cors);
      if (url.pathname === '/scores' && request.method === 'POST') {
        // 必须带允许的 Origin：不带 Origin 的脚本/curl 直接提交一律拒绝
        if (!ALLOWED_ORIGINS.has(origin)) return json({ ok: false, error: '来源不被允许' }, 403, cors);
        return await submitScore(request, env, cors);
      }
      if (url.pathname === '/hit' && request.method === 'POST') {
        if (!ALLOWED_ORIGINS.has(origin)) return new Response(null, { status: 403, headers: cors });
        return await recordHit(request, env, origin, cors);
      }
      if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: 'dada-leaderboard' }, 200, cors);
      return json({ ok: false, error: 'not found' }, 404, cors);
    } catch (err) {
      console.error(err);
      return json({ ok: false, error: '服务器开小差了，稍后再试' }, 500, cors);
    }
  }
};

async function listScores(url, env, cors) {
  const game = url.searchParams.get('game') || '';
  if (!GAMES[game]) return json({ ok: false, error: '未知游戏' }, 400, cors);
  const limit = clampInt(url.searchParams.get('limit'), 1, 50, 20);
  const stage = clampInt(url.searchParams.get('stage'), 0, GAMES[game].stages - 1, 0);
  const { results } = await env.DB.prepare(
    `SELECT id, name, anon, score, time, grade, hell, retries, stage, created_at
       FROM scores WHERE game = ?1 AND stage = ?3
      ORDER BY score DESC, time ASC, id ASC LIMIT ?2`
  ).bind(game, limit, stage).all();
  const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE game = ?1 AND stage = ?2').bind(game, stage).first('n');
  const rows = results.map(r => ({ ...r, anon: !!r.anon, hell: !!r.hell }));
  return json({ ok: true, total, rows }, 200, { ...cors, 'Cache-Control': 'public, max-age=15' });
}

async function submitScore(request, env, cors) {
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: '数据格式错误' }, 400, cors); }

  const rule = GAMES[body && body.game];
  if (!rule) return json({ ok: false, error: '未知游戏' }, 400, cors);

  const score = Number(body.score), time = Number(body.time), retries = Number(body.retries || 0);
  if (!Number.isInteger(score) || score < 0 || score > rule.maxScore) return json({ ok: false, error: '分数不合理' }, 400, cors);
  if (!Number.isInteger(time) || time < rule.minTime || time > rule.maxTime) return json({ ok: false, error: '用时不合理' }, 400, cors);
  if (score / time > rule.maxRate) return json({ ok: false, error: '得分速度不合理' }, 400, cors);
  if (!Number.isInteger(retries) || retries < 0 || retries > 999) return json({ ok: false, error: '数据不合理' }, 400, cors);
  const grade = String(body.grade || '');
  if (!rule.grades.includes(grade)) return json({ ok: false, error: '评级不合理' }, 400, cors);
  const stage = Number(body.stage || 0);
  if (!Number.isInteger(stage) || stage < 0 || stage >= rule.stages) return json({ ok: false, error: '星域不合理' }, 400, cors);

  const anon = body.anon === true;
  let name = rule.anonName;
  if (!anon) {
    name = cleanName(body.name);
    if (!name) return json({ ok: false, error: '花名不能为空' }, 400, cors);
    if (isBlocked(name)) return json({ ok: false, error: '花名含不当用语，换一个吧' }, 400, cors);
  }

  const now = Math.floor(Date.now() / 1000);
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const ipHash = await sha256(`${env.IP_SALT || 'dada-arcade'}:${ip}`);
  const recent = await env.DB.prepare(
    `SELECT SUM(created_at > ?2) AS win, COUNT(*) AS day FROM scores WHERE ip_hash = ?1 AND created_at > ?3`
  ).bind(ipHash, now - RATE.windowSec, now - 86400).first();
  if ((recent.win || 0) >= RATE.perWindow) return json({ ok: false, error: '提交太频繁，30 秒后再试' }, 429, cors);
  if ((recent.day || 0) >= RATE.perDay) return json({ ok: false, error: '今天提交次数已达上限' }, 429, cors);

  const res = await env.DB.prepare(
    `INSERT INTO scores (game, name, anon, score, time, grade, hell, retries, ip_hash, created_at, stage)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`
  ).bind(body.game, name, anon ? 1 : 0, score, time, grade, body.hell === true ? 1 : 0, retries, ipHash, now, stage).run();
  const id = res.meta.last_row_id;

  const rank = await env.DB.prepare(
    `SELECT COUNT(*) + 1 AS r FROM scores
      WHERE game = ?1 AND stage = ?5 AND (score > ?2 OR (score = ?2 AND time < ?3) OR (score = ?2 AND time = ?3 AND id < ?4))`
  ).bind(body.game, score, time, id, stage).first('r');
  const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE game = ?1 AND stage = ?2').bind(body.game, stage).first('n');

  return json({ ok: true, id, rank, total, name }, 201, cors);
}

async function recordHit(request, env, origin, cors) {
  const ua = request.headers.get('User-Agent') || '';
  if (!ua || BOT_UA_RE.test(ua)) return new Response(null, { status: 204, headers: cors });

  let body;
  try {
    const raw = (await request.text()).slice(0, 512);
    body = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400, headers: cors });
  }

  const fallbackSite = origin.includes('lab.dada.you') ? 'lab' : 'game';
  const site = HIT_SITES.has(body && body.site) ? body.site : fallbackSite;
  const path = normalizePath(body && body.path);
  if (!path) return new Response(null, { status: 400, headers: cors });
  const ref = normalizeRef(body && body.ref);

  const now = Math.floor(Date.now() / 1000);
  const day = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const visitorHash = (await sha256(`${env.IP_SALT || 'dada-arcade'}:${day}:${ip}:${ua.slice(0, 80)}`)).slice(0, 24);

  const recent = await env.DB.prepare(
    `SELECT SUM(path = ?2 AND created_at > ?3) AS dup, COUNT(*) AS day_cnt
       FROM pageviews WHERE visitor_hash = ?1 AND day = ?4`
  ).bind(visitorHash, path, now - 10, day).first();
  if ((recent && recent.dup) > 0 || (recent && recent.day_cnt) >= 200) {
    return new Response(null, { status: 204, headers: cors });
  }

  const country = String((request.cf && request.cf.country) || '').slice(0, 8);
  await env.DB.prepare(
    `INSERT INTO pageviews (site, path, day, visitor_hash, referrer, country, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
  ).bind(site, path, day, visitorHash, ref, country, now).run();

  return new Response(null, { status: 204, headers: cors });
}

function normalizePath(raw) {
  let p = String(raw || '').split(/[?#]/)[0].trim();
  if (!p.startsWith('/')) return '';
  p = p.replace(/\/index\.html$/i, '/').replace(/\/{2,}/g, '/');
  return p.slice(0, 120);
}

function normalizeRef(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const host = new URL(s).hostname.toLowerCase();
    if (!host || host === 'dada.you' || host.endsWith('.dada.you')) return '';
    return host.slice(0, 80);
  } catch {
    return '';
  }
}

const INVISIBLE_RE = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u200b-\\u200f\\u2028-\\u202f\\u2060-\\u206f\\ufeff<>]', 'g');

function cleanName(raw) {
  const s = String(raw || '')
    .normalize('NFKC')
    .replace(INVISIBLE_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(s).slice(0, 12).join('');
}

function isBlocked(name) {
  const flat = name.toLowerCase().replace(/[\s._\-*·]/g, '');
  return BLOCKED_WORDS.some(w => flat.includes(w));
}

function corsHeaders(origin) {
  const h = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
  if (ALLOWED_ORIGINS.has(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers }
  });
}

function clampInt(v, min, max, dflt) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : dflt;
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}
