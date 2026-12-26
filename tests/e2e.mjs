// Drives the page with simulated pointers. PLAYWRIGHT=/path/to/playwright/index.mjs OUT=/folder node tests/e2e.mjs [phone|desk]
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join } from 'node:path'; import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright'), OUT = process.env.OUT ?? 'test-results', root = new URL('../site', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const srv = http.createServer(async (q, r) => { const p = new URL(q.url, 'http://x').pathname; if (!p.startsWith('/chem-hands/')) { r.writeHead(404).end(); return; } try { const f = p.slice(11) === '/' ? '/index.html' : p.slice(11); const b = await readFile(join(root, f)); r.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); } }).listen(0);
await new Promise((k) => srv.on('listening', k)); const URL0 = process.env.URL ?? `http://localhost:${srv.address().port}/chem-hands/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const sizes = { phone: [390, 844], small: [360, 640], desk: [1280, 800], live: [390, 844], livedesk: [1280, 720] };
const run = async (name) => {
  const [w, h] = sizes[name], page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: !name.includes('desk') }), bad = [];
  page.on('console', (m) => m.type() === 'error' && bad.push(m.text())); page.on('pageerror', (e) => bad.push(String(e))); page.on('requestfailed', (r) => bad.push(`failed ${r.url()}`)); page.on('request', (r) => !r.url().startsWith(new URL(URL0).origin) && !/^(blob|data):/.test(r.url()) && bad.push(`off-origin ${r.url()}`));
  await page.goto(`${URL0}?test`); await page.waitForFunction(() => window.__lab); const shot = (n) => page.screenshot({ path: `${OUT}/${name}-${n}.png` }); await shot('0-start');
  await page.click('[data-act=touch]'); const live = name.startsWith('live'), out = live ? 60 : -60; if (live) await page.evaluate(() => { document.body.classList.add('live'); document.getElementById('cam').style.background = '#6d7a80'; dispatchEvent(new Event('resize')); });
  const st = () => page.evaluate(() => __lab.state()), ptr = (...a) => page.evaluate((x) => __lab.pointer(...x), a), wait = (ms) => page.waitForTimeout(ms);
  const until = async (f, why) => { for (let i = 0; i < 60; i++) { const s = await st(); if (f(s)) return s; await wait(100); } throw new Error(`${name}: ${why} ${JSON.stringify(await st())}`); };
  const glide = async (id, a, b, n = 8) => { for (let i = 1; i <= n; i++) { await ptr(id, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, true); await wait(25); } };
  const take = async (key, to, keep = false, id = 'hand0') => { await page.evaluate((k) => document.querySelector(`[data-pull="${k}"]`).scrollIntoView({ inline: 'center', block: 'nearest' }), key); const a = await page.evaluate((k) => __lab.trayPos(k), key); await ptr(id, ...a, false); await ptr(id, ...a, true); await wait(40); await glide(id, a, [a[0], a[1] + out], 3); await glide(id, [a[0], a[1] + out], to); if (!keep) { await ptr(id, ...to, false); await wait(80); } };
  const part = (s, key) => s.clusters.flatMap((c) => c.parts).find((p) => p.key === key), card = () => page.textContent('#card');
  let s = await st(); const cx = (s.bounds.l + s.bounds.r) / 2, cy = s.bounds.t + (s.bounds.b - s.bounds.t) * 0.62;

  await take('O', [cx, cy]); await take('H', [cx + 62, cy + 10], true); await wait(250); await shot('1-preview'); await ptr('hand0', cx + 62, cy + 10, false);
  s = await until((q) => q.clusters.length === 1 && q.clusters[0].parts.length === 2, 'O-H bond'); assert.match(await card(), /ناقص 1 H/); assert.match(await card(), /الماء/); await wait(500); await shot('2-incomplete');
  s = await st(); const o = part(s, 'O'); await take('H', [o.x + (part(s, 'H').x > o.x ? -62 : 62), o.y + 15]);
  s = await until((q) => q.clusters[0].done === 'H2O' && q.clusters.length === 1, 'water'); await wait(350); await shot('3-water'); assert.match(await card(), /معادلة التكوين/); await wait(600);
  s = await st(); const O = part(s, 'O'), H = part(s, 'H'), dx = H.x - O.x, dy = H.y - O.y; await ptr('hand0', O.x, O.y, true); await ptr('hand1', H.x, H.y, true); await glide('hand1', [H.x, H.y], [H.x + dx * 0.55, H.y + dy * 0.55]); await wait(200); await shot('4-stretch'); assert.ok((await st()).clusters[0].stretch > 0.3);
  await glide('hand1', [H.x + dx * 0.55, H.y + dy * 0.55], [H.x + dx * 1.6, H.y + dy * 1.6]); await until((q) => q.clusters.length === 2, 'break'); await ptr('hand0', O.x, O.y, false); await ptr('hand1', H.x + dx * 1.6, H.y + dy * 1.6, false); await wait(700); assert.equal((await st()).clusters.length, 2, 'no instant re-bond');
  if (!name.includes('desk')) { const n = (await st()).clusters.length; await page.tap('[data-pull=C]'); await wait(200); assert.equal((await st()).clusters.length, n + 1, 'tap drops an atom'); }

  await page.click('[data-id=ions]'); await take('Na', [cx - 20, cy]); await take('K', [cx + 40, cy], true); await wait(300); assert.match(await page.textContent('#toast'), /بيتنافروا/); await shot('5-refuse'); await ptr('hand0', cx + 40, cy, false); await page.click('#clear');
  await take('Ca', [cx, cy]); await take('OH', [cx + 75, cy]); await until((q) => q.clusters[0].parts.length === 2, 'CaOH'); await wait(400); await shot('6-charge'); s = await st(); const ca = part(s, 'Ca'); await take('OH', [ca.x + (part(s, 'OH').x > ca.x ? -70 : 70), ca.y]); await until((q) => q.clusters[0].done === 'Ca(OH)2', 'Ca(OH)2'); await wait(700); await shot('7-caoh2'); assert.match(await card(), /\+2 −1 −1 = 0/);
  await page.click('#clear'); await take('Na', [cx, cy]); await take('Cl', [cx + 60, cy]); await until((q) => q.clusters[0].done === 'NaCl', 'NaCl'); await wait(350); await shot('8-nacl');

  await page.click('[data-id=reactions]'); const react = async (id, a, b, tag) => { await page.evaluate((x) => __lab.open(x), id); await wait(600); if (tag) await shot(`${tag}a`); s = await st(); const c = s.clusters.find((q) => (q.f ?? 'flame') === a), d = s.clusters.find((q) => q.f === b); const pt = (q) => [q.parts[0].x, q.parts[0].y]; await ptr('hand0', ...pt(c), true); await glide('hand0', pt(c), pt(d), 12); await until((q) => q.reaction === 'done', id); await wait(200); if (tag) await shot(`${tag}b`); const e = pt(d); await ptr('hand0', ...e, false); await wait(1300); if (tag) await shot(`${tag}c`); };
  await react('mgcuso4', 'Mg', 'CuSO4', '9-mgcuso4'); assert.match(await card(), /إحلال بسيط/); await react('cuhcl', 'Cu', 'HCl', '10-none'); assert.match(await card(), /مفيش تفاعل/); await react('cuco3', 'flame', 'CuCO3', '11-heat'); await react('ch4', 'CH4', 'O2', '12-ch4'); await react('mgo', 'Mg', 'O2', '13-mgo');
  await page.click('[data-act=balance]'); await shot('14-balance'); for (const [side, i] of [['left', 0], ['right', 0]]) await page.click(`[data-act=coef][data-side=${side}][data-i="${i}"][data-d="1"]`); assert.match(await card(), /موزونة، برافو/); await shot('15-balanced');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#card, #bar, #dock')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; })), 'overflow');
  assert.deepEqual(bad, []); await page.close(); return `${name} ok`;
};
const res = await Promise.allSettled((process.argv[2] ? [process.argv[2]] : Object.keys(sizes)).map(run)); await browser.close(); srv.close();
for (const r of res) console.log(r.value ?? `FAIL ${r.reason.stack.split('\n').slice(0, 5).join('\n')}`); process.exit(res.some((r) => r.reason) ? 1 : 0);
