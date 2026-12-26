import test from 'node:test'; import assert from 'node:assert/strict';
import { ATOMS, MOLECULES, IONS, IONIC, REACTIONS, FORMATION, ATOM_TRAY, CATION_TRAY, ANION_TRAY } from '../site/js/chem/data.js';
import * as R from '../site/js/chem/rules.js';
test('formula parser', () => { assert.deepEqual(R.countAtoms('Ca(OH)2'), { Ca: 1, O: 2, H: 2 }); assert.deepEqual(R.countAtoms('NH4Cl'), { N: 1, H: 4, Cl: 1 }); assert.throws(() => R.countAtoms('x')); });
test('molecules: formula, valence and shape', () => { for (const m of MOLECULES) {
  const c = {}; m.atoms.forEach((a) => (c[a] = (c[a] ?? 0) + 1)); assert.deepEqual(c, R.countAtoms(m.formula), m.id); assert.equal(m.pos.length, m.atoms.length);
  m.atoms.forEach((a, i) => { const v = m.bonds.filter((b) => b[0] === i || b[1] === i).reduce((s, b) => s + b[2], 0); assert.equal(v, ATOMS[a].valence, `${m.id} ${a}`); });
  for (const [i, j] of m.bonds) { const d = Math.hypot(...m.pos[i].map((x, k) => x - m.pos[j][k])); assert.ok(d > 1.85 && d < 2.15, `${m.id} bond ${d}`); } } });
const ang = (id) => { const p = MOLECULES.find((m) => m.id === id).pos, u = p[1], v = p[2]; return Math.acos(Math.max(-1, u.reduce((s, x, k) => s + x * v[k], 0) / Math.hypot(...u) / Math.hypot(...v))) * 180 / Math.PI; };
test('bond angles', () => { assert.ok(Math.abs(ang('H2O') - 104.5) < .1); assert.ok(Math.abs(ang('CO2') - 180) < .1); assert.ok(Math.abs(ang('NH3') - 107) < .3, String(ang('NH3'))); assert.ok(Math.abs(ang('CH4') - 109.5) < .5, String(ang('CH4'))); });
test('ionic compounds are neutral and the formula matches the ions', () => { for (const c of IONIC) {
  assert.equal(c.a * IONS[c.cation].z + c.b * IONS[c.anion].z, 0, c.id); const n = {};
  for (const [f, k] of [[IONS[c.cation].formula, c.a], [IONS[c.anion].formula, c.b]]) for (const [e, q] of Object.entries(R.countAtoms(f))) n[e] = (n[e] ?? 0) + q * k;
  assert.deepEqual(n, R.countAtoms(c.formula), c.id); } });
test('every reaction and formation is balanced and reduced', () => { for (const e of [...REACTIONS.filter((r) => !r.none).map((r) => r.eq), ...Object.values(FORMATION)]) { const p = R.parseEquation(e); assert.ok(R.isBalanced(p), e); assert.ok(R.isReduced(p), e); } });
test('displacement follows the activity series', () => { for (const r of REACTIONS.filter((x) => x.displace)) assert.equal(R.displaces(...r.displace), !r.none, r.id); });
test('every reaction species is known', () => { for (const r of REACTIONS) { const s = R.reactionSides(r); for (const x of [...s.left, ...s.right]) assert.ok(R.species(x.f).name); } });
test('every compound can be built one piece at a time', () => {
  for (const m of MOLECULES) { let c = { atoms: [m.atoms[0]], bonds: [] }; for (let k = 1; k < m.atoms.length; k++) { const one = { atoms: [m.atoms[k]], bonds: [] }; assert.ok(R.canJoin(c, 0, one, 0)); c = R.join(c, 0, one, 0); if (k < m.atoms.length - 1) assert.ok(R.nextSteps(c).some((s) => s.mol === m)); } assert.equal(R.identify(c).mol, m); }
  for (const c of IONIC) { const all = [...Array(c.a).fill(c.cation), ...Array(c.b).fill(c.anion)]; for (let k = 1; k < all.length; k++) { assert.ok(R.canPile(all.slice(0, k), [all[k]]), c.id); assert.equal(R.identifyIonic(all.slice(0, k)), null); } assert.equal(R.identifyIonic(all), c); assert.equal(R.pileCharge(all), 0); } });
test('refusals', () => { const a = (x) => ({ atoms: [x], bonds: [] }); assert.equal(R.canJoin(a('N'), 0, a('Cl'), 0), false); assert.equal(R.canPile(['Na'], ['K']), false); assert.equal(R.canPile(['Na', 'Cl'], ['Cl']), false); assert.match(R.whyNot('ion', 'Na', 'K'), /بيتنافروا/); });
test('trays are useful', () => { for (const a of ATOM_TRAY) assert.ok(MOLECULES.some((m) => m.atoms.includes(a))); for (const x of [...CATION_TRAY, ...ANION_TRAY]) assert.ok(IONIC.some((c) => c.cation === x || c.anion === x)); });
