#!/usr/bin/env node
/** 查询 dada.you 站点访问统计（直接读远端 Cloudflare D1，不暴露公开统计接口） */
import { execFileSync } from 'node:child_process';

const site = process.argv[2] === 'game' ? 'game' : 'lab';
const days = Math.max(1, Math.min(90, parseInt(process.argv[3] || '7', 10) || 7));
const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
const since = new Date(Date.now() + 8 * 3600_000 - (days - 1) * 86400_000).toISOString().slice(0, 10);

function query(sql) {
  const out = execFileSync('npx', ['--yes', 'wrangler', 'd1', 'execute', 'dada-leaderboard', '--remote', '--json', '--command', sql], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const parsed = JSON.parse(out);
  return (parsed[0] && parsed[0].results) || [];
}

const summary = query(`
  SELECT
    COUNT(*) AS total_pv,
    COUNT(DISTINCT visitor_hash) AS total_uv,
    SUM(CASE WHEN day = '${today}' THEN 1 ELSE 0 END) AS today_pv,
    COUNT(DISTINCT CASE WHEN day = '${today}' THEN visitor_hash END) AS today_uv
  FROM pageviews WHERE site = '${site}';
`)[0] || { total_pv: 0, total_uv: 0, today_pv: 0, today_uv: 0 };

const byDay = query(`
  SELECT day, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
  FROM pageviews WHERE site = '${site}' AND day >= '${since}'
  GROUP BY day ORDER BY day DESC;
`);

const byPath = query(`
  SELECT path, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
  FROM pageviews WHERE site = '${site}' AND day >= '${since}'
  GROUP BY path ORDER BY pv DESC LIMIT 15;
`);

const byRef = query(`
  SELECT COALESCE(NULLIF(referrer, ''), '(直接访问)') AS source, COUNT(*) AS pv, COUNT(DISTINCT visitor_hash) AS uv
  FROM pageviews WHERE site = '${site}' AND day >= '${since}'
  GROUP BY source ORDER BY pv DESC LIMIT 10;
`);

console.log(JSON.stringify({ site, today, windowDays: days, summary, byDay, byPath, byRef }, null, 2));
