// 发布构建（Cloudflare Workers 静态资源，见根目录 wrangler.jsonc）：把游戏站复制到 dist/，并把所有 JS（外链 .js 与 HTML 内联 <script>）混淆 + 域名锁定。
// 源码只留在仓库里，线上只放混淆后的 dist/。每次部署前 wrangler 会自动运行这个构建
import { readFile, writeFile, mkdir, rm, cp, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import JavaScriptObfuscator from 'javascript-obfuscator';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'dist');

// 只发布这些；README、document.md、leaderboard-api、build 等都不上线
const PUBLISH = ['index.html', 'byte-fighter', 'cosmic-shanhai', 'pelican-rumble', 'assets', '_headers', 'robots.txt'];

// 只允许在这些域名运行，其他域名打开会跳回正版
// game.dada-leaderboard.workers.dev 是你账号自己的 workers.dev 子域，别人抢注不了
const ALLOWED_DOMAINS = ['game.dada.you', 'game.dada-leaderboard.workers.dev', 'localhost', '127.0.0.1'];
const HOME = 'https://game.dada.you/';

// 游戏每帧都在跑，选“中等”强度：难读，但不明显拖慢帧率
const OBF = {
  compact: true,
  target: 'browser',
  renameGlobals: false,            // 内联脚本之间、onclick 属性要靠全局名互相调用
  identifierNamesGenerator: 'hexadecimal',
  stringArray: true,
  stringArrayEncoding: ['base64'],
  stringArrayThreshold: 0.75,
  stringArrayRotate: true,
  stringArrayShuffle: true,
  splitStrings: false,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.1,
  deadCodeInjection: false,
  selfDefending: false,
  transformObjectKeys: false,
  numbersToExpressions: false,
  unicodeEscapeSequence: false,
  domainLock: ALLOWED_DOMAINS,
  domainLockRedirectUrl: HOME,
  sourceMap: false
};

const obfuscate = (code) => JavaScriptObfuscator.obfuscate(code, OBF).getObfuscatedCode();

async function* walk(dir) {
  for (const name of await readdir(dir)) {
    const p = path.join(dir, name);
    if ((await stat(p)).isDirectory()) yield* walk(p); else yield p;
  }
}

const SCRIPT_RE = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;

function processHtml(html) {
  return html
    .replace(/<!--(?!\s*\[if)[\s\S]*?-->/g, '')       // 去掉 HTML 注释
    .replace(SCRIPT_RE, (all, attrs = '', body) => {
      if (/\bsrc\s*=/.test(attrs) || !body.trim()) return all;
      if (/type\s*=\s*["']?(application\/(ld\+)?json|text\/template)/i.test(attrs)) return all;
      return `<script${attrs}>${obfuscate(body).replace(/<\/script/gi, '<\\/script')}</script>`;
    });
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
for (const item of PUBLISH) {
  try { await cp(path.join(ROOT, item), path.join(OUT, item), { recursive: true }); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
}

let n = 0;
for await (const file of walk(OUT)) {
  if (file.endsWith('.js')) {
    await writeFile(file, obfuscate(await readFile(file, 'utf8')));
  } else if (file.endsWith('.html')) {
    await writeFile(file, processHtml(await readFile(file, 'utf8')));
  } else continue;
  n++;
  console.log('protected', path.relative(OUT, file));
}
console.log(`done: ${n} files -> dist/`);
