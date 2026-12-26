// The reactions tab: puts out the reactants, waits for heat or contact, then moves the same atoms into the products.
import { EXTRA, REACTIONS, SWATCH } from '../chem/data.js';
import { isBalanced, isReduced, parseEquation, reactionSides, sideCount } from '../chem/rules.js';
import { substanceShape } from './shapes.js';

const GAS = ['H2', 'O2', 'CO2', 'N2', 'Cl2', 'CH4'], SCALE = 0.86;
export const swatchOf = (f) => SWATCH[f] ?? EXTRA[f]?.swatch ?? null;
/** Products that leave as gas get an up arrow, unless a gas was already on the left. */
export const arrowsOf = (r) => { const s = reactionSides(r), gasLeft = s.left.some((x) => GAS.includes(x.f)); return Object.fromEntries(s.right.map(({ f }) => [f, r.precipitate === f ? '↓' : !gasLeft && GAS.includes(f) ? '↑' : ''])); };

export class ReactionLab {
  constructor(world) { this.world = world; this.on = {}; this.now = null; }
  /** Puts the reactants of one reaction on the stage. */
  open(id) {
    this.now = REACTIONS.find((r) => r.id === id); this.state = 'ready'; this.world.clear(); this.world.history = [];
    this.put(reactionSides(this.now).left);
    if (this.now.trigger === 'heat') { const { l, r, b } = this.world.view.bounds; this.world.add('tool', [this.world.part('tool', 'flame')], [], (l + r) / 2, b - this.world.view.unit * 1.6); }
  }
  spots(terms) {
    const { l, t, r, b } = this.world.view.bounds, cols = terms.length;
    return terms.flatMap(({ n, f }, k) => Array.from({ length: n }, (_, i) => ({ f, x: l + ((k + 0.5) / cols) * (r - l), y: t + ((i + 0.75) / (n + 0.5)) * (b - t) * (this.now.trigger === 'heat' ? 0.75 : 1) })));
  }
  cluster({ f, x, y }, parts) {
    const s = substanceShape(f), make = (a) => { const p = this.world.part('species', a); p.r *= SCALE; return p; };
    return this.world.add('species', parts ?? s.atoms.map(make), s.bonds, x, y, { f, orders: s.orders, shape: s.pos.map((p) => p.map((v) => v * SCALE)) });
  }
  put(terms) { this.spots(terms).forEach((s) => this.cluster(s)); }

  touch(A, B) {
    if (this.state !== 'ready') return;
    const heat = this.now.trigger === 'heat', kinds = [A.kind, B.kind];
    if (heat ? kinds.includes('tool') && kinds.includes('species') : A.f !== B.f && !kinds.includes('tool')) this.run((A.x + B.x) / 2, (A.y + B.y) / 2);
  }
  tear() { if (this.state === 'ready' && this.now.trigger === 'heat') { const c = this.world.clusters.find((q) => q.f); this.run(c.x, c.y); } }

  run(x, y) {
    const w = this.world, r = this.now;
    this.state = 'done';
    if (r.none) { this.on.none?.(r); return; }
    const pool = w.clusters.filter((c) => c.kind === 'species').flatMap((c) => c.parts); w.clusters = []; w.grabs.clear();
    for (const s of this.spots(parseEquation(r.eq).right)) {
      const parts = substanceShape(s.f).atoms.map((a) => {
        const best = pool.filter((p) => p.key === a).sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0];
        pool.splice(pool.indexOf(best), 1); return best;
      });
      const from = parts.map((p) => [p.x, p.y, p.z]), c = this.cluster(s, parts);
      parts.forEach((p, i) => { [p.x, p.y, p.z] = from[i]; });
      const gas = GAS.includes(s.f) || (s.f === 'H2O' && r.trigger === 'heat');
      Object.assign(c, { flow: true, drift: gas ? [0, -26] : r.precipitate === s.f || (s.f === 'Cu' && r.displace) ? [0, 40] : null });
    }
    this.left = pool.length; this.on.run?.(r, x, y);
  }
}

/** The coefficients game. Every coefficient starts at 1. */
export class Balance {
  constructor(eq) { const p = parseEquation(eq); this.left = p.left.map(({ f }) => ({ n: 1, f })); this.right = p.right.map(({ f }) => ({ n: 1, f })); }
  change(side, i, d) { const t = this[side][i]; t.n = Math.max(1, Math.min(9, t.n + d)); }
  table() { const l = sideCount(this.left), r = sideCount(this.right); return Object.keys(l).map((el) => ({ el, l: l[el], r: r[el], ok: l[el] === r[el] })); }
  status() { return !isBalanced(this) ? 'open' : isReduced(this) ? 'done' : 'reduce'; }
}
