// Bodies, clusters and the grab / bond / stretch / break rules. Screen pixels, y down. No DOM, no three.js.
import { ATOMS, IONS } from '../chem/data.js';
import { canJoin, canPile, countAtoms, embed, identify, identifyIonic, join, nextSteps, whyNot } from '../chem/rules.js';

export const BREAK_AT = 1.9, HOLD_MS = 350, MAX_FREE = 14;
/** How close two parts must be to offer a bond, in sums of their radii. A stick bond is longer than two touching ions. */
const NEAR = { atom: 2.05, ion: 1.6 };
const ionR = (key) => (Object.keys(countAtoms(IONS[key].formula)).length > 1 ? 1.45 : ATOMS[IONS[key].formula].r * 1.05);
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);

export class World {
  /** @param {{unit:number, bounds:{l:number,t:number,r:number,b:number}}} view */
  constructor(view) { this.view = view; this.clusters = []; this.grabs = new Map(); this.uid = 1; this.history = []; this.previews = []; this.apart = new Set(); this.on = {}; }
  emit(name, ...a) { this.on[name]?.(...a); }
  radius(part) { return part.r * this.view.unit; }

  /** kind: 'atom' (covalent) | 'ion' | 'species' (reactions, shape supplied) | 'tool' */
  part(kind, key) { return { id: this.uid++, key, kind, r: kind === 'ion' ? ionR(key) : kind === 'tool' ? 1.1 : ATOMS[key].r, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }; }
  add(kind, parts, bonds, x, y, extra = {}) {
    const c = { id: this.uid++, kind, parts, bonds, x, y, turn: 0, age: 0, still: 0, ...extra };
    this.layout(c); parts.forEach((p, i) => Object.assign(p, { x: x + c.off[i][0], y: y + c.off[i][1], z: c.off[i][2] }));
    this.clusters.push(c); return c;
  }
  spawn(kind, key, x, y) {
    const loose = this.clusters.filter((c) => c.parts.length === 1 && !this.held(c));
    if (this.clusters.length >= MAX_FREE && loose.length) this.drop(loose[0]);
    return this.add(kind, [this.part(kind, key)], [], x, y);
  }
  /** Recomputes every shape after the stage changed size. */
  resize(view) { this.view = view; this.clusters.forEach((c) => this.layout(c)); }
  drop(c) { this.clusters = this.clusters.filter((x) => x !== c); for (const [k, g] of this.grabs) if (g.c === c) this.grabs.delete(k); }
  clear() { this.save(); this.clusters = []; this.grabs.clear(); this.previews = []; }

  // ---- shape
  layout(c) {
    const u = this.view.unit * 1.5; c.done = null;
    if (c.shape) c.off = c.shape.map((p) => [p[0] * u, -p[1] * u, p[2] * u]);
    else if (c.kind === 'atom') {
      const cl = { atoms: c.parts.map((p) => p.key), bonds: c.bonds }, hit = identify(cl), mol = hit?.mol ?? (c.parts.length > 1 ? nextSteps(cl)[0]?.mol : null);
      const map = hit?.map ?? (mol ? embed(cl, mol) : null);
      c.off = c.parts.map((_, i) => (map ? mol.pos[map[i]].map((v, k) => v * u * (k === 1 ? -1 : 1)) : [0, 0, 0]));
      c.done = hit?.mol ?? null;
      c.orders = c.bonds.map(([a, b]) => (hit ? hit.mol.bonds.find(([i, j]) => (i === map[a] && j === map[b]) || (j === map[a] && i === map[b]))[2] : 1));
    } else if (c.kind === 'ion') {
      // ions sit in a row, opposite charges touching, the more numerous kind on the outside
      const plus = c.parts.map((p, i) => i).filter((i) => IONS[c.parts[i].key].z > 0), minus = c.parts.map((p, i) => i).filter((i) => IONS[c.parts[i].key].z < 0);
      const [A, B] = plus.length >= minus.length ? [plus, minus] : [minus, plus], row = [];
      A.forEach((a, k) => { row.push(a); if (B[k] !== undefined) row.push(B[k]); });
      c.bonds = row.slice(1).map((x, k) => [row[k], x]); c.off = []; let x = 0;
      row.forEach((i, k) => { if (k) x += (this.radius(c.parts[row[k - 1]]) + this.radius(c.parts[i])) * 0.98; c.off[i] = [x, row.length > 3 ? (k % 2 ? -1 : 1) * this.view.unit * 0.5 : 0, 0]; });
      c.done = identifyIonic(c.parts.map((p) => p.key));
    } else c.off = c.parts.map(() => [0, 0, 0]);
    const n = c.off.length, m = [0, 1, 2].map((k) => sum(c.off, (o) => o[k]) / n);
    c.off = c.off.map((o) => o.map((v, k) => v - m[k]));
  }
  /** Starts a new shape turned to match where the parts already are, so nothing jumps. */
  settle(c) {
    this.layout(c); const n = c.parts.length; c.x = sum(c.parts, (p) => p.x) / n; c.y = sum(c.parts, (p) => p.y) / n;
    let s = 0, d = 0; c.parts.forEach((p, i) => { const [a, b] = c.off[i], x = p.x - c.x, y = p.y - c.y; s += a * y - b * x; d += a * x + b * y; });
    c.turn = Math.atan2(s, d); c.age = 0; c.yaw = 0; c.goal = null;
  }
  target(c, i) { const [a, b, z] = c.off[i], s = Math.sin(c.turn), k = Math.cos(c.turn), q = (c.done && c.kind !== 'ion' ? Math.sin(c.age * 0.9) * 0.45 : 0) + (c.yaw ?? 0), X = a * Math.cos(q) + z * Math.sin(q); return [X * k - b * s, X * s + b * k, z * Math.cos(q) - a * Math.sin(q)]; }

  // ---- pointers
  held(c) { return [...this.grabs.values()].some((g) => g.c === c); }
  pick(x, y) {
    let best = null;
    for (const c of this.clusters) c.parts.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y) - this.radius(p); if (d < 28 && (!best || d < best.d)) best = { c, i, d }; });
    return best;
  }
  grab(id, x, y) { const h = this.pick(x, y); if (h) this.hold(id, h.c, h.i, x, y); return h; }
  hold(id, c, i, x, y) { c.goal = null; this.grabs.set(id, { c, i, x, y }); this.clusters.push(...this.clusters.splice(this.clusters.indexOf(c), 1)); }
  move(id, x, y) { const g = this.grabs.get(id); if (g) { g.x = x; g.y = y; } }
  release(id) {
    const g = this.grabs.get(id); if (!g) return; this.grabs.delete(id);
    if (!this.held(g.c) && !g.c.stretch) { const o = this.target(g.c, g.i); g.c.goal = [g.x - o[0], g.y - o[1]]; } // a quick flick still lands where the finger let go
    const p = this.previews.find((q) => q.ok && (q.A === g.c || q.B === g.c)); if (p) this.bond(p);
  }

  // ---- rules
  save() { this.history.push(this.clusters.filter((c) => c.kind !== 'tool').map((c) => ({ ...c, parts: c.parts.map((p) => ({ ...p })), bonds: c.bonds.map((b) => [...b]) }))); if (this.history.length > 20) this.history.shift(); }
  undo() { const h = this.history.pop(); if (!h) return false; this.grabs.clear(); this.previews = []; this.clusters = h; this.clusters.forEach((c) => this.settle(c)); return true; }
  allowed(A, i, B, j) {
    if (A.kind !== B.kind || A.done || B.done) return false;
    if (A.kind === 'ion') return canPile(A.parts.map((p) => p.key), B.parts.map((p) => p.key));
    return A.kind === 'atom' && canJoin(this.graph(A), i, this.graph(B), j);
  }
  graph(c) { return { atoms: c.parts.map((p) => p.key), bonds: c.bonds }; }
  bond({ A, B, i, j }) {
    if (!this.clusters.includes(A) || !this.clusters.includes(B)) return;
    this.save(); const n = A.parts.length, held = [...this.grabs].filter(([, g]) => g.c === B);
    if (A.kind === 'atom') A.bonds = join(this.graph(A), i, this.graph(B), j).bonds;
    A.parts = [...A.parts, ...B.parts]; this.clusters = this.clusters.filter((c) => c !== B);
    held.forEach(([, g]) => { g.c = A; g.i += n; });
    this.settle(A); this.previews = []; this.emit('join', A); if (A.done) this.emit('done', A);
  }
  path(c, a, b) {
    const from = new Map([[a, null]]), q = [a];
    while (q.length) { const x = q.shift(); c.bonds.forEach((e, k) => { const y = e[0] === x ? e[1] : e[1] === x ? e[0] : -1; if (y >= 0 && !from.has(y)) { from.set(y, [x, k]); q.push(y); } }); }
    const out = []; for (let x = b; from.get(x); x = from.get(x)[0]) out.unshift(from.get(x)[1]); return out;
  }
  side(c, start, cut) { const s = new Set([start]), q = [start]; while (q.length) { const x = q.pop(); c.bonds.forEach(([a, b], k) => { if (k === cut) return; const y = a === x ? b : b === x ? a : -1; if (y >= 0 && !s.has(y)) { s.add(y); q.push(y); } }); } return s; }
  split(c, cut, a) {
    this.save(); const S = this.side(c, a, cut), idx = c.parts.map((_, i) => i), L = idx.filter((i) => S.has(i)), R = idx.filter((i) => !S.has(i));
    const cutOut = (keep) => ({ parts: keep.map((i) => c.parts[i]), bonds: c.bonds.filter((e, k) => k !== cut && keep.includes(e[0])).map((e) => e.map((x) => keep.indexOf(x))) });
    const N = { ...c, id: this.uid++, ...cutOut(R) }; Object.assign(c, cutOut(L));
    for (const g of this.grabs.values()) if (g.c === c) { if (S.has(g.i)) g.i = L.indexOf(g.i); else { g.c = N; g.i = R.indexOf(g.i); } }
    this.clusters.push(N); this.settle(c); this.settle(N); this.apart.add([c.id, N.id].sort().join()); this.emit('break', c, N);
  }

  // ---- time
  step(dt, now) {
    dt = Math.min(dt, 0.04); const { l, t, r, b } = this.view.bounds;
    for (const c of [...this.clusters]) {
      c.age += dt; c.stretch = null; const G = [...this.grabs.values()].filter((g) => g.c === c), g = G[0], h = G.find((x) => x.i !== g?.i);
      if (g && h) {
        const way = this.path(c, g.i, h.i), rest = Math.hypot(...[0, 1, 2].map((k) => c.off[g.i][k] - c.off[h.i][k])) || 1, len = Math.hypot(g.x - h.x, g.y - h.y);
        const s = len / rest, cut = way[0];
        if (cut !== undefined) {
          c.stretch = { bond: cut, amount: Math.max(0, Math.min(1, (s - 1) / (BREAK_AT - 1))) };
          if (s > BREAK_AT) { if (c.kind !== 'species') { this.split(c, cut, g.i); continue; } this.emit('tear', c); if (!this.clusters.includes(c)) continue; }
          const S = this.side(c, g.i, cut), a0 = Math.atan2(h.y - g.y, h.x - g.x), o = [c.off[h.i][0] - c.off[g.i][0], c.off[h.i][1] - c.off[g.i][1]];
          c.turn = a0 - Math.atan2(o[1], o[0]); const T = c.parts.map((_, i) => this.target(c, i));
          c.parts.forEach((p, i) => { const q = S.has(i) ? g : h, w = T[q.i]; this.pull(p, q.x + T[i][0] - w[0], q.y + T[i][1] - w[1], T[i][2], dt, 1.6); });
          c.x = sum(c.parts, (p) => p.x) / c.parts.length; c.y = sum(c.parts, (p) => p.y) / c.parts.length; continue;
        }
      }
      if (g) { const o = this.target(c, g.i), k = 1 - Math.exp(-dt * 22); c.x += (g.x - o[0] - c.x) * k; c.y += (g.y - o[1] - c.y) * k; c.turn += Math.max(-0.05, Math.min(0.05, (g.x - (g.px ?? g.x)) * 0.0012)); g.px = g.x; }
      else if (c.goal) { const k = 1 - Math.exp(-dt * 18), [x, y] = c.goal; c.x += (x - c.x) * k; c.y += (y - c.y) * k; if (Math.hypot(x - c.x, y - c.y) < 1) c.goal = null; }
      else if (c.drift) { c.x += c.drift[0] * dt; c.y += c.drift[1] * dt; }
      c.turn = Math.atan2(Math.sin(c.turn), Math.cos(c.turn)) * Math.exp(-dt * 2.2);
      if (!g) { // stay on the stage
        const ex = Math.max(...c.parts.map((p, i) => Math.abs(c.off[i][0]) + this.radius(p))), ey = Math.max(...c.parts.map((p, i) => Math.abs(c.off[i][1]) + this.radius(p) * (c.kind === 'ion' ? 1.45 : 1)));
        const tx = l + ex > r - ex ? (l + r) / 2 : Math.max(l + ex, Math.min(r - ex, c.x)), ty = t + ey > b - ey ? (t + b) / 2 : Math.max(t + ey, Math.min(b - ey, c.y)), k = 1 - Math.exp(-dt * 6);
        c.x += (tx - c.x) * k; c.y += (ty - c.y) * k;
      }
      c.parts.forEach((p, i) => { const o = this.target(c, i); this.pull(p, c.x + o[0], c.y + o[1], o[2], dt, g?.i === i ? 2 : c.flow && c.age < 1.6 ? 0.1 : 1); });
    }
    this.meet(dt, now);
  }
  pull(p, x, y, z, dt, k) { const w = 17 * Math.sqrt(k), f = Math.exp(-w * dt); for (const [a, v, to] of [['x', 'vx', x], ['y', 'vy', y], ['z', 'vz', z]]) { const d = p[a] - to, q = (p[v] + w * d) * dt; p[v] = (p[v] - w * q) * f; p[a] = to + (d + q) * f; } }
  meet(dt, now) {
    const was = this.previews; this.previews = [];
    for (let m = 0; m < this.clusters.length; m++) for (let n = m + 1; n < this.clusters.length; n++) {
      const A = this.clusters[m], B = this.clusters[n]; let best = null, bad = null;
      A.parts.forEach((p, i) => B.parts.forEach((q, j) => {
        const gap = Math.hypot(p.x - q.x, p.y - q.y) / (this.radius(p) + this.radius(q)); if (!bad || gap < bad.gap) bad = { gap, i, j };
        if (gap < (NEAR[A.kind] ?? 0) && (!best || gap < best.gap) && this.allowed(A, i, B, j)) best = { gap, i, j };
      }));
      const key = [A.id, B.id].sort().join(), near = best ?? bad;
      if (near.gap > (NEAR[A.kind] ?? 0) + 0.1) this.apart.delete(key);
      const touching = this.held(A) || this.held(B);
      if (best && !this.apart.has(key)) {
        const old = was.find((o) => o.A === A && o.B === B), still = touching && [...this.grabs.values()].every((g) => Math.hypot(g.x - (g.sx ?? g.x), g.y - (g.sy ?? g.y)) < 5);
        const o = { A, B, ...best, ok: true, wait: old ? (still || !touching ? old.wait + dt * 1000 : 0) : 0 }; this.previews.push(o);
        if (o.wait > HOLD_MS && now !== undefined) { this.bond(o); return; }
      } else if (near.gap < 1.12) {
        const p = A.parts[near.i], q = B.parts[near.j], a = Math.atan2(q.y - p.y, q.x - p.x) || 0.01, f = (1.12 - near.gap) * this.view.unit * 9 * dt + 0.4;
        if (!this.held(A)) { A.x -= Math.cos(a) * f; A.y -= Math.sin(a) * f; } if (!this.held(B)) { B.x += Math.cos(a) * f; B.y += Math.sin(a) * f; }
        if (touching && !best && A.kind === B.kind && ['atom', 'ion'].includes(A.kind) && !A.done && !B.done) this.emit('refuse', whyNot(A.kind, p.key, q.key));
        if (touching && A.kind !== 'atom') this.emit('touch', A, B);
      }
    }
    for (const g of this.grabs.values()) { g.sx = g.x; g.sy = g.y; }
  }
}
