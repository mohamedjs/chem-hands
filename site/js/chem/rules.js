// Pure chemistry rules. No DOM, no three.js.
import { ATOMS, MOLECULES, IONS, IONIC, EXTRA, REACTIONS, ACTIVITY, FORMATION } from './data.js';

/** 'Ca(OH)2' -> { Ca: 1, O: 2, H: 2 } */
export function countAtoms(formula) {
  const read = (i) => {
    const out = {};
    while (i < formula.length && formula[i] !== ')') {
      let part;
      if (formula[i] === '(') { [part, i] = read(i + 1); i++; }
      else { const m = /^[A-Z][a-z]?/.exec(formula.slice(i)); if (!m) throw new Error(`Bad formula: ${formula}`); part = { [m[0]]: 1 }; i += m[0].length; }
      const d = /^\d+/.exec(formula.slice(i)); const n = d ? +d[0] : 1; if (d) i += d[0].length;
      for (const [el, k] of Object.entries(part)) out[el] = (out[el] ?? 0) + k * n;
    }
    return [out, i];
  };
  return read(0)[0];
}

/** Tokens for rendering: [{ t: 'Ca' }, { t: '(' }, ..., { sub: '2' }] */
export const formulaTokens = (f) => f.match(/\d+|[^\d]+/g).map((x) => (/^\d/.test(x) ? { sub: x } : { t: x }));
/** 2 -> '2+', -1 -> '−' */
export const chargeText = (z) => (z === 0 ? '' : `${Math.abs(z) > 1 ? Math.abs(z) : ''}${z > 0 ? '+' : '−'}`);

/** '2 H2 + O2 -> 2 H2O' -> { left: [{ n, f }], right: [...] } */
export function parseEquation(eq) {
  const side = (s) => s.split(' + ').map((x) => { const m = /^(?:(\d+) )?(\S+)$/.exec(x.trim()); return { n: +(m[1] ?? 1), f: m[2] }; });
  const [l, r] = eq.split(' -> '); return { left: side(l), right: side(r) };
}
export function sideCount(side) {
  const out = {};
  for (const { n, f } of side) for (const [el, k] of Object.entries(countAtoms(f))) out[el] = (out[el] ?? 0) + n * k;
  return out;
}
const same = (a, b) => { const k = new Set([...Object.keys(a), ...Object.keys(b)]); return [...k].every((x) => a[x] === b[x]); };
export const isBalanced = ({ left, right }) => same(sideCount(left), sideCount(right));
/** Balanced AND in the smallest whole numbers (2:4:2 is balanced but not reduced). */
export const isReduced = ({ left, right }) => [...left, ...right].map((x) => x.n).reduce((a, b) => { while (b) [a, b] = [b, a % b]; return a; }) === 1;

// ---- covalent building. A cluster is { atoms: ['O','H'], bonds: [[0,1]] }.
const has = (bonds, a, b) => bonds.some(([i, j]) => (i === a && j === b) || (i === b && j === a));
/** Finds a mapping of cluster atoms onto a molecule's atoms that keeps every cluster bond, or null. */
export function embed(cluster, mol) {
  if (cluster.atoms.length > mol.atoms.length) return null;
  const map = [];
  const go = (i) => {
    if (i === cluster.atoms.length) return true;
    for (let k = 0; k < mol.atoms.length; k++) {
      if (map.includes(k) || mol.atoms[k] !== cluster.atoms[i]) continue;
      if (!cluster.bonds.every(([a, b]) => { const o = a === i ? b : b === i ? a : -1; return o < 0 || o >= i || has(mol.bonds, k, map[o]); })) continue;
      map.push(k); if (go(i + 1)) return true; map.pop();
    }
    return false;
  };
  return go(0) ? map : null;
}
/** Joins two clusters by a bond between atom i of A and atom j of B. */
export function join(A, i, B, j) {
  const n = A.atoms.length;
  return { atoms: [...A.atoms, ...B.atoms], bonds: [...A.bonds, ...B.bonds.map(([a, b]) => [a + n, b + n]), [i, j + n]] };
}
export const canJoin = (A, i, B, j) => { const c = join(A, i, B, j); return MOLECULES.some((m) => embed(c, m)); };
/** The finished molecule and the atom mapping, or null while something is missing. */
export function identify(cluster) {
  for (const mol of MOLECULES) if (mol.atoms.length === cluster.atoms.length) { const map = embed(cluster, mol); if (map && cluster.bonds.length === mol.bonds.length) return { mol, map }; }
  return null;
}
/** Every molecule this cluster can still become, with what it needs: [{ mol, missing: { H: 1 } }] */
export function nextSteps(cluster) {
  return MOLECULES.filter((m) => m.atoms.length > cluster.atoms.length && embed(cluster, m)).map((mol) => {
    const missing = {}; for (const a of mol.atoms) missing[a] = (missing[a] ?? 0) + 1; for (const a of cluster.atoms) missing[a]--;
    for (const k of Object.keys(missing)) if (!missing[k]) delete missing[k];
    return { mol, missing };
  });
}
export const formationOf = (id) => (FORMATION[id] ? parseEquation(FORMATION[id]) : null);

// ---- ionic building. A pile is a list of ion ids: ['Ca','OH','OH'].
const tally = (ids) => ids.reduce((o, x) => ((o[x] = (o[x] ?? 0) + 1), o), {});
export const pileCharge = (ids) => ids.reduce((s, x) => s + IONS[x].z, 0);
export function ionicOptions(ids) { const t = tally(ids); return IONIC.filter((c) => Object.keys(t).every((k) => (k === c.cation && t[k] <= c.a) || (k === c.anion && t[k] <= c.b))); }
export const canPile = (a, b) => ionicOptions([...a, ...b]).length > 0;
export function identifyIonic(ids) { const t = tally(ids); return IONIC.find((c) => t[c.cation] === c.a && t[c.anion] === c.b && ids.length === c.a + c.b) ?? null; }
export function ionicMissing(ids) {
  const t = tally(ids);
  return ionicOptions(ids).map((c) => { const m = {}; const a = c.a - (t[c.cation] ?? 0), b = c.b - (t[c.anion] ?? 0); if (a) m[c.cation] = a; if (b) m[c.anion] = b; return { compound: c, missing: m }; });
}

/** Same-charge and other refusals get a reason the pupil can read. */
export function whyNot(kind, a, b) {
  if (kind === 'ion') {
    if (IONS[a].z * IONS[b].z > 0) return 'شحنتين زي بعض بيتنافروا. جرّب موجب مع سالب.';
    return 'المركب ده مش في المعمل.';
  }
  return 'الذرتين دول مش هيكمّلوا مركب من اللي في المعمل.';
}
/** True when metal a sits above b in the activity series. */
export const displaces = (a, b) => ACTIVITY.indexOf(a) < ACTIVITY.indexOf(b);
export const reactionSides = (r) => (r.none ? { left: r.left.map((f) => ({ n: 1, f })), right: [] } : parseEquation(r.eq));
/** What a formula is made of, for drawing: molecule | ionic | metal, always with an Arabic name. */
export function species(f) {
  const mol = MOLECULES.find((m) => m.formula === f); if (mol) return { kind: 'molecule', mol, name: mol.name };
  const c = IONIC.find((x) => x.formula === f); if (c) return { kind: 'ionic', cation: c.cation, a: c.a, anion: c.anion, b: c.b, name: c.name };
  const e = EXTRA[f]; if (!e) throw new Error(`Unknown species ${f}`);
  if (e.metal) return { kind: 'metal', element: f, name: e.name };
  const t = countAtoms(f); return { kind: 'ionic', cation: e.cation, a: t[e.cation], anion: e.anion, b: t[e.anion], name: e.name };
}
