// 3D layouts for ions and for whole substances in the reactions tab. Units match MOLECULES.pos (1 = 1.5 radius units).
import { ATOMS, IONS } from '../chem/data.js';
import { species } from '../chem/rules.js';

const K = 1.5, near = (a, b, f = 0.78) => ((ATOMS[a].r + ATOMS[b].r) * f) / K;
const ring = (n, d, start = 90) => Array.from({ length: n }, (_, i) => { const a = (start + (i * 360) / n) * Math.PI / 180; return [Math.cos(a) * d, Math.sin(a) * d, 0]; });
const tetra = (d) => [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].map((v) => v.map((x) => (x / Math.sqrt(3)) * d));
const around = (c, o, pos) => ({ atoms: [c, ...pos.map(() => o)], pos: [[0, 0, 0], ...pos] });

/** The atoms inside one ion. A monatomic ion is a single atom at the origin. */
export function ionShape(key) {
  const el = { Hg: 'Hg', Zn: 'Zn' }[key] ?? IONS[key].formula;
  if (ATOMS[el]) return { atoms: [el], pos: [[0, 0, 0]] };
  if (key === 'OH') { const d = near('O', 'H'); return { atoms: ['O', 'H'], pos: [[-d * 0.3, 0, 0], [d * 0.7, 0, 0]] }; }
  if (key === 'NH4') return around('N', 'H', tetra(near('N', 'H')));
  if (key === 'SO4') return around('S', 'O', tetra(near('S', 'O')));
  return around(key === 'NO3' ? 'N' : 'C', 'O', ring(3, near('C', 'O')));
}
const reach = (s) => Math.max(...s.atoms.map((a, i) => Math.hypot(...s.pos[i]) + ATOMS[a].r / K));

/** Everything needed to draw one particle of a formula: { atoms, pos, bonds, orders }. Order 0 = held by charge, no stick. */
export function substanceShape(f) {
  const s = species(f);
  if (s.kind === 'metal') return { atoms: [s.element], pos: [[0, 0, 0]], bonds: [], orders: [] };
  if (s.kind === 'molecule') return { atoms: s.mol.atoms, pos: s.mol.pos.map((p) => p.map((x) => x * 0.86)), bonds: s.mol.bonds.map((b) => b.slice(0, 2)), orders: s.mol.bonds.map((b) => b[2]) };
  const plus = Array(s.a).fill(s.cation), minus = Array(s.b).fill(s.anion), [A, B] = plus.length >= minus.length ? [plus, minus] : [minus, plus];
  const row = A.flatMap((a, i) => (B[i] ? [a, B[i]] : [a])), out = { atoms: [], pos: [], bonds: [], orders: [] }; let x = 0, last = null;
  for (const key of row) {
    const shape = ionShape(key), r = reach(shape), first = out.atoms.length; if (last) x += (last.r + r) * 0.94;
    shape.atoms.forEach((a, i) => { out.atoms.push(a); out.pos.push([shape.pos[i][0] + x, shape.pos[i][1], shape.pos[i][2]]); if (i) { out.bonds.push([first, first + i]); out.orders.push(0); } });
    if (last) { out.bonds.push([last.first, first]); out.orders.push(0); }
    last = { r, first };
  }
  return out;
}
