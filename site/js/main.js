import { PointerHub } from './input/pointers.js';
import { listenTouch } from './input/touch.js';
import { Hands } from './input/hands.js';
import { World } from './lab/world.js';
import { ReactionLab } from './lab/reactions.js';
import { View } from './view/scene.js';
import { Hud } from './view/hud.js';
import { IONS } from './chem/data.js';
import { countAtoms } from './chem/rules.js';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
const hub = new PointerHub(), hud = new Hud(), view = new View($('gl'));
const world = new World({ unit: 26, bounds: { l: 0, t: 0, r: 1, b: 1 } }), lab = new ReactionLab(world);
const hands = new Hands($('cam'), hub, () => ({ w: innerWidth, h: innerHeight }));
if (+q.get('pinch')) { hands.cfg.close = +q.get('pinch'); hands.cfg.open = hands.cfg.close * 1.4; }
let mode = 'atoms', shown = null;
const pending = new Map(), spins = new Map();

// ---- stage size
/** With the camera on, the tray sits at the top: reaching down would push the wrist out of the picture and lose the hand. */
function measure() {
  const w = innerWidth, h = innerHeight, live = document.body.classList.contains('live'), wide = w >= 820, dock = $('dock').getBoundingClientRect(), box = $('card').hidden ? null : $('card').getBoundingClientRect(), over = box && !wide;
  const top = (live ? dock.bottom : over ? box.bottom : $('bar').getBoundingClientRect().bottom) + 34, bottom = (live ? (over ? box.top : h) : dock.top) - 12;
  $('toast').style.top = live ? `${dock.bottom + 14}px` : ''; $('toast').style.bottom = live ? '' : `${h - dock.top + 16}px`;
  view.resize(w, h);
  world.resize({ unit: Math.max(20, Math.min(46, Math.min(w * 0.08, h * 0.056))) * (mode === 'reactions' ? 0.82 : 1), bounds: { l: (wide && box ? box.right : 0) + 10, t: top, r: w - 10, b: bottom } });
}
hud.onresize = measure; addEventListener('resize', measure);

function setMode(m) { mode = m; world.clear(); world.history = []; lab.now = null; shown = null; hud.tray(m); hud.card(null); $('tip').hidden = false; $('tip').textContent = m === 'reactions' ? 'اختار تجربة من الشريط' : m === 'ions' ? 'اسحب أيون موجب وأيون سالب' : 'اقرص على ذرة واسحبها'; measure(); }
function open(id) { $('tip').hidden = true; hud.tray('reactions', id); lab.open(id); hud.reaction(lab.now, 'ready'); lab.open(id); $('tray').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
function show(c) { shown = c; hud.cluster(c); }

// ---- what the world tells us
const mid = (c) => [c.parts.reduce((s, p) => s + p.x, 0) / c.parts.length, c.parts.reduce((s, p) => s + p.y, 0) / c.parts.length];
world.on.join = (c) => { view.effects.burst('snap', ...mid(c), world.view.unit); if (!c.done) show(c); };
world.on.done = (c) => {
  show(c); const u = world.view.unit;
  if (c.done.id === 'H2O') view.effects.burst('water', ...mid(c), u);
  if (c.kind === 'ion' && [c.done.cation, c.done.anion].every((k) => Object.keys(countAtoms(IONS[k].formula)).length === 1)) {
    const plus = c.parts.filter((p) => IONS[p.key].z > 0), minus = c.parts.filter((p) => IONS[p.key].z < 0), gives = plus.flatMap((p) => Array(IONS[p.key].z).fill(p)); let k = 0;
    for (const m of minus) for (let i = 0; i < -IONS[m.key].z; i++) view.effects.electron(gives[k++], m, 1, u * (1 + i * 0.4));
  }
};
world.on.break = (a, b) => { view.effects.burst('break', ...mid(a), world.view.unit); show([a, b].sort((x, y) => y.parts.length - x.parts.length)[0]); };
world.on.refuse = (why) => hud.toast(why, performance.now(), 3000);
world.on.touch = (a, b) => lab.touch(a, b);
world.on.tear = () => lab.tear();
lab.on.run = (r, x, y) => {
  hud.reaction(r, 'done'); const fire = r.type === 'احتراق', u = world.view.unit;
  if (r.id === 'mgo') view.effects.burst('flash', x, y, u); else if (fire || r.trigger === 'heat') view.effects.burst(r.id === 'ch4' ? 'blue' : 'fire', x, y, u);
  if (r.precipitate) view.effects.burst('grains', x, y, u);
  if (!fire && /[HC]O?2( |$)/.test(r.eq.split('->')[1])) view.effects.burst('bubbles', x, y, u);
};
lab.on.none = (r) => hud.reaction(r, 'done');

// ---- actions
const acts = {
  mode: (d) => setMode(d.id), react: (d) => open(d.id), again: () => open(lab.now.id), balance: () => hud.startBalance(lab.now),
  coef: (d) => { hud.game.change(d.side, +d.i, +d.d); hud.balance(); },
  undo: () => { if (world.undo()) show(world.clusters.findLast((c) => c.parts.length > 1)); }, clear: () => (lab.now ? open(lab.now.id) : (world.clear(), show(null))),
  camera: () => camera('user'), flip: () => camera(hands.facing === 'user' ? 'environment' : 'user'), touch: () => enter(false), home: () => { hands.stop(); document.body.classList.remove('live', 'lab'); $('start').hidden = false; },
};
addEventListener('click', (e) => { const b = e.target.closest?.('[data-act]'); if (b) acts[b.dataset.act](b.dataset); });
addEventListener('keydown', (e) => { const b = document.activeElement?.closest?.('[data-pull]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); drop(b.dataset.pull); } });

function enter(live) { $('start').hidden = true; document.body.classList.add('lab'); document.body.classList.toggle('live', live); setMode(mode); }
const PROBLEMS = {
  NotAllowedError: 'المتصفح مانع الكاميرا. اسمح بيها من علامة القفل جنب العنوان وجرّب تاني.', NotFoundError: 'مش لاقيين كاميرا على الجهاز ده.', NotReadableError: 'الكاميرا شغالة في برنامج تاني. اقفله وجرّب تاني.',
  Unsupported: 'المتصفح ده مش بيفتح الكاميرا.',
};
const inApp = /Instagram|FBAN|FBAV|TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent);
async function camera(facing) {
  const b = $('open'), was = b.textContent; b.disabled = true; b.textContent = 'بنجهّز الكاميرا…'; $('problem').hidden = true;
  try { await hands.start(facing); enter(true); } catch (e) {
    hands.stop(); document.body.classList.remove('live', 'lab'); $('start').hidden = false; $('problem').hidden = false;
    $('problem').textContent = `${PROBLEMS[e.name] ?? 'الكاميرا مفتحتش. جرّب تاني.'} ${inApp ? 'افتح الصفحة في Chrome أو Safari. ' : ''}وتقدر تكمّل باللمس.`;
  } finally { b.disabled = false; b.textContent = was; }
}
hands.onfail = () => { enter(false); hud.toast('تتبع الإيد وقف. كمّل باللمس.'); };

// ---- pointers: tray, buttons, then the world
const kind = () => (mode === 'ions' ? 'ion' : 'atom');
function pull(key, x, y) { $('tip').hidden = true; return world.spawn(kind(), key, x, y); }
function drop(key) { const { l, t, r, b } = world.view.bounds, n = world.clusters.length; pull(key, (l + r) / 2 + ((n % 3) - 1) * world.view.unit * 4.2, t + (b - t) * (0.35 + 0.3 * (n % 2))); }
/** Hands are less exact than fingers on glass, so they catch the closest floating item. */
function nearest(p, reach = 50) {
  let best = null, d = reach;
  for (const e of document.querySelectorAll('#tray .ball')) { const r = e.getBoundingClientRect(), k = Math.hypot(r.x + r.width / 2 - p.x, r.y + r.height / 2 - p.y); if (k < d) { d = k; best = e.closest('[data-pull]'); } }
  return best ?? document.elementFromPoint(p.x, p.y)?.closest('.exp') ?? null;
}
hub.on.down = (p) => {
  if (p.source === 'hand' && !world.pick(p.x, p.y)) { const orb = nearest(p); if (orb?.dataset.pull) { world.hold(p.id, pull(orb.dataset.pull, p.x, p.y), 0, p.x, p.y); return; } }
  const el = document.elementFromPoint(p.x, p.y), hand = p.source === 'hand', item = el?.closest('[data-pull]'), tray = el?.closest('#tray');
  if (item || (hand && tray)) { pending.set(p.id, { key: item?.dataset.pull, el, x: p.x, y: p.y, last: p.x, moved: 0 }); return; }
  if (el?.closest('.ui')) { if (hand) el.closest('button, a')?.click(); return; }
  if (!world.grab(p.id, p.x, p.y)) spins.set(p.id, p.x);
};
hub.on.up = (p) => {
  const w = pending.get(p.id); pending.delete(p.id); spins.delete(p.id);
  if (w) { if (p.cancelled || w.moved > 12) return; if (w.key) drop(w.key); else w.el.closest('button')?.click(); return; }
  const g = world.grabs.get(p.id), over = document.elementFromPoint(p.x, p.y)?.closest('#clear'); world.move(p.id, p.x, p.y); world.release(p.id);
  if (g && over && g.c.kind !== 'species' && g.c.kind !== 'tool') { world.save(); world.drop(g.c); if (shown === g.c) show(null); }
};
function drive() {
  const near = hub.all().filter((p) => p.source === 'hand' && !p.down).map((p) => nearest(p));
  document.querySelectorAll('#tray .near').forEach((e) => near.includes(e) || e.classList.remove('near')); near.forEach((e) => e?.classList.add('near'));
  for (const p of hub.all()) {
    if (p.source === 'hand') hud.cursor(p);
    const w = pending.get(p.id);
    if (w) {
      const dx = p.x - w.last; w.last = p.x; w.moved = Math.max(w.moved, Math.hypot(p.x - w.x, p.y - w.y));
      if (w.key && Math.abs(p.y - w.y) > 16 && Math.abs(p.y - w.y) > Math.abs(p.x - w.x) * 0.6) { pending.delete(p.id); world.hold(p.id, pull(w.key, p.x, p.y), 0, p.x, p.y); } else if (p.source !== 'touch') w.el.closest('.row')?.scrollBy(-dx, 0);
      continue;
    }
    if (spins.has(p.id)) { const c = [...world.grabs.values()][0]?.c ?? world.clusters.findLast((x) => x.done); if (c) c.yaw = (c.yaw ?? 0) + (p.x - spins.get(p.id)) * 0.012; spins.set(p.id, p.x); }
    world.move(p.id, p.x, p.y);
  }
  hud.sweepCursors();
}

let last = 0;
function frame(now) {
  const dt = Math.min(0.12, (now - last) / 1000); last = now; requestAnimationFrame(frame);
  try { hands.tick(now); } catch { hands.stop(); hands.onfail(); }
  if (!document.body.classList.contains('lab')) return;
  drive(); const n = Math.ceil(dt / 0.02); for (let i = 0; i < n; i++) world.step(dt / n, now);
  if (shown && !world.clusters.includes(shown)) show(null);
  view.render(world, dt, now / 1000); hud.labels(world, innerHeight);
}
listenTouch(hub); if (inApp) { $('problem').hidden = false; $('problem').textContent = 'لو الكاميرا مفتحتش هنا، افتح الصفحة في Chrome أو Safari.'; }
await document.fonts.load('800 40px Ink', 'HO').catch(() => {});
measure(); requestAnimationFrame(frame);

if (q.has('test')) window.__lab = {
  hands, pointer: (id, x, y, down, source = 'hand') => hub.set({ id, x, y, down, source }), lift: (id) => hub.remove(id), setMode, open,
  trayPos: (key) => { const r = document.querySelector(`[data-pull="${key}"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; },
  state: () => ({ mode, reaction: lab.state, bounds: world.view.bounds, clusters: world.clusters.map((c) => ({ id: c.id, kind: c.kind, f: c.f, done: c.done?.id ?? null, stretch: c.stretch?.amount ?? 0, parts: c.parts.map((p) => ({ key: p.key, x: p.x, y: p.y })) })) }),
};
