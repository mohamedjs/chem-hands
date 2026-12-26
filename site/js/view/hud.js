// Trays, cards, floating labels and messages. Everything that is text lives here.
import { ACTIVITY, ANION_TRAY, ATOM_TRAY, ATOMS, CATION_TRAY, IONS, REACTIONS } from '../chem/data.js';
import { chargeText, formationOf, formulaTokens, ionicMissing, nextSteps, parseEquation, pileCharge, reactionSides, species } from '../chem/rules.js';
import { arrowsOf, Balance, swatchOf } from '../lab/reactions.js';

const $ = (id) => document.getElementById(id);
const fx = (f) => formulaTokens(f).map((t) => (t.sub ? `<sub>${t.sub}</sub>` : t.t)).join('');
const wrap = (h) => `<span class="fx" dir="ltr">${h}</span>`;
export const formula = (f) => wrap(fx(f));
const ionHtml = (k) => `${fx(IONS[k].formula)}<sup>${chargeText(IONS[k].z)}</sup>`;
const term = (n, h) => `<span class="term">${n > 1 ? `<b>${n}</b>` : ''}${h}</span>`;
const equation = (l, r) => `<div class="eq" dir="ltr">${l.join('<i>+</i>')}<i>→</i>${r.join('<i>+</i>')}</div>`;
const eqOf = ({ left, right }, arrows = {}) => equation(left.map((x) => term(x.n, fx(x.f))), right.map((x) => term(x.n, fx(x.f) + (arrows[x.f] ?? ''))));
const zText = (z) => (z > 0 ? `+${z}` : z < 0 ? `−${-z}` : '0');
const DIATOMIC = ['H2', 'O2', 'N2', 'Cl2'];

/** Flat structural drawing with the right number of lines per bond. */
function structure(mol) {
  const c = [100, 62], d = 46, n = mol.atoms.length, at = n === 2 ? [[70, 62], [130, 62]] : [c, ...({ H2O: [[-0.8, 0.62], [0.8, 0.62]], CO2: [[-1.25, 0], [1.25, 0]], NH3: [[-1, 0], [1, 0], [0, 1]], CH4: [[0, -1], [1, 0], [0, 1], [-1, 0]] }[mol.id].map(([x, y]) => [c[0] + x * d, c[1] + y * d]))];
  const lines = mol.bonds.flatMap(([i, j, o]) => { const [a, b] = [at[i], at[j]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return Array.from({ length: o }, (_, k) => { const s = (k - (o - 1) / 2) * 7, p = [-u[1] * s, u[0] * s]; return `<line x1="${a[0] + u[0] * 15 + p[0]}" y1="${a[1] + u[1] * 15 + p[1]}" x2="${b[0] - u[0] * 15 + p[0]}" y2="${b[1] - u[1] * 15 + p[1]}"/>`; }); });
  return `<svg class="structure" viewBox="20 0 160 124" role="img" aria-label="التركيب البنائي">${lines.join('')}${mol.atoms.map((a, i) => `<text x="${at[i][0]}" y="${at[i][1] + 7}">${a}</text>`).join('')}</svg>`;
}
const strip = (pair) => `<div class="strip"><small>متسلسلة النشاط: الأنشط على الشمال</small><div dir="ltr">${ACTIVITY.map((a) => `<span class="${pair.includes(a) ? 'on' : ''}">${a}</span>`).join('')}</div></div>`;
const orb = (key, color, label) => `<button class="orb" data-pull="${key}" style="--c:${color}" aria-label="${label}">`;

export class Hud {
  constructor() { this.chips = []; this.cursors = new Map(); this.said = 0; }
  // ---- trays
  tray(mode, picked) {
    const ion = (k) => `${orb(k, ATOMS[k]?.color ?? '#D9D2C5', IONS[k].name)}<span class="ball ${ATOMS[k] ? '' : 'multi'}">${wrap(ionHtml(k))}</span><small>${IONS[k].name.replace(/^(أيون|مجموعة) (ال)?/, '')}</small></button>`;
    $('tray').className = mode;
    $('tray').innerHTML = mode === 'atoms' ? `<div class="row">${ATOM_TRAY.map((a) => `${orb(a, ATOMS[a].color, ATOMS[a].name)}<span class="ball ${a === 'H' ? 'light' : ''}">${a}</span><small>${ATOMS[a].name}</small></button>`).join('')}</div>`
      : mode === 'ions' ? `<div class="row"><em>موجبة</em>${CATION_TRAY.map(ion).join('')}</div><div class="row"><em>سالبة</em>${ANION_TRAY.map(ion).join('')}</div>`
      : `<div class="row">${REACTIONS.map((r) => `<button class="exp ${picked === r.id ? 'on' : ''}" data-act="react" data-id="${r.id}"><small>${r.type}</small><span class="eq" dir="ltr">${reactionSides(r).left.map((x) => `<span class="term">${fx(x.f)}</span>`).join('<i>+</i>')}</span></button>`).join('')}</div>`;
    document.querySelectorAll('[data-act=mode]').forEach((b) => b.setAttribute('aria-selected', b.dataset.id === mode));
    $('undo').hidden = mode === 'reactions';
  }

  // ---- card
  card(html) { const c = $('card'); c.hidden = !html; c.innerHTML = html ?? ''; c.scrollTop = 0; this.onresize?.(); }
  head(name, f, fact) { return `<header><div><h2>${name}</h2>${fact ? `<p class="fact">${fact}</p>` : ''}</div><strong>${formula(f)}</strong></header>`; }
  /** Card for whatever the pupil is building. */
  cluster(c) {
    if (!c || c.kind === 'tool' || c.kind === 'species') return this.card(null);
    const list = (rows) => `<ul class="need">${rows.slice(0, 3).map(([m, name, f]) => `<li><span>ناقص ${m}</span><span>${name} ${formula(f)}</span></li>`).join('')}</ul>`;
    if (c.kind === 'atom') {
      if (c.done) {
        const p = formationOf(c.done.id), pairs = p.left.some((x) => DIATOMIC.includes(x.f));
        return this.card(`${this.head(c.done.name, c.done.formula, c.done.fact)}<div class="two">${structure(c.done)}<div><small>معادلة التكوين</small>${eqOf(p)}${pairs ? '<p>في الطبيعة الغازات دي بتبقى جزيئات من ذرتين، عشان كده المعادلة شكلها كده.</p>' : '<p>كل خط في الرسم رابطة تساهمية: إلكترونين مشتركين.</p>'}</div></div>`);
      }
      const left = c.parts.length > 1 ? nextSteps({ atoms: c.parts.map((p) => p.key), bonds: c.bonds }) : []; if (!left.length) return this.card(null);
      return this.card(`<h2>لسه مكملش</h2>${list(left.map((s) => [Object.entries(s.missing).map(([a, n]) => `${n} ${wrap(a)}`).join(' و '), s.mol.name, s.mol.formula]))}`);
    }
    const ids = c.parts.map((p) => p.key), sum = pileCharge(ids);
    const scale = `<div class="scale ${sum === 0 ? 'ok' : ''}"><small>مجموع الشحنات</small><span dir="ltr">${ids.map((k) => `<b>${zText(IONS[k].z)}</b>`).join(' ')} = <b>${zText(sum)}</b></span></div>`;
    if (c.done) {
      const { cation: A, anion: B, a, b, formula: f, name, fact } = c.done, za = Math.abs(IONS[A].z), zb = Math.abs(IONS[B].z), v = (k, z) => `<bdi>${wrap(fx(IONS[k].formula))} تكافؤه ${z}</bdi>`;
      const how = za === zb ? 'التكافؤ متساوي، فواحد مع واحد.' : 'كل واحد بياخد رقم تكافؤ التاني تحته.';
      return this.card(`${this.head(name, f, fact)}${scale}${equation([term(a, ionHtml(A)), term(b, ionHtml(B))], [term(1, fx(f))])}<p>${v(A, za)}، ${v(B, zb)}. ${how}</p>`);
    }
    if (ids.length < 2) return this.card(null);
    return this.card(`<h2>لسه مش متعادل</h2>${scale}${list(ionicMissing(ids).map((m) => [Object.entries(m.missing).map(([k, n]) => `${n} ${wrap(ionHtml(k))}`).join(' و '), m.compound.name, m.compound.formula]))}`);
  }
  /** Before a reaction: what to do. After it: what happened, the equation and the balancing game. */
  reaction(r, state) {
    const names = reactionSides(r).left.map((x) => species(x.f).name), safety = r.safety ? `<p class="safety">${r.safety}</p>` : '', act = r.displace ? strip(r.displace) : '';
    if (state === 'ready') return this.card(`<h2>${r.type}</h2><p>${r.trigger === 'heat' ? `اسحب اللهب على ${names[0]}، أو شدّه بإيديك الاتنين.` : `امسك ${names[0]} وقرّبه من ${names[1]}.`}</p>${safety}`);
    if (r.none) return this.card(`<h2>مفيش تفاعل</h2><p>${r.see}</p>${act}<div class="btns"><button data-act="again">تاني</button></div>`);
    this.card(`<h2>${r.type}</h2><p>${r.see}</p>${eqOf(parseEquation(r.eq), arrowsOf(r))}${act}${safety}<div class="btns"><button class="main" data-act="balance">وازن المعادلة</button><button data-act="again">تاني</button></div>`);
  }
  startBalance(r) { this.game = new Balance(r.eq); this.balance(); }
  balance() {
    const g = this.game, s = g.status(), side = (k) => g[k].map((t, i) => `<span class="coef"><button data-act="coef" data-side="${k}" data-i="${i}" data-d="1" aria-label="زوّد">+</button><span class="term"><b>${t.n}</b>${fx(t.f)}</span><button data-act="coef" data-side="${k}" data-i="${i}" data-d="-1" aria-label="قلّل">−</button></span>`).join('<i>+</i>');
    this.card(`<h2>${s === 'done' ? 'موزونة، برافو' : s === 'reduce' ? 'موزونة، بس اختصرها' : 'وازن المعادلة'}</h2><div class="eq game ${s}" dir="ltr">${side('left')}<i>→</i>${side('right')}</div><div class="tally" dir="ltr">${g.table().map((t) => `<span class="${t.ok ? 'ok' : ''}"><b>${t.el}</b> ${t.l} : ${t.r}</span>`).join('')}</div><div class="btns"><button data-act="again">تاني</button></div>`);
  }

  // ---- over the stage
  labels(world, h) {
    let n = 0;
    for (const c of world.clusters) {
      if (c.kind === 'tool') continue; const p0 = c.parts[0]; let html = null;
      if (c.f) { const w = swatchOf(c.f); html = `${w ? `<i class="sw" style="background:${w}"></i>` : ''}${formula(c.f)} <span>${species(c.f).name}</span>`; }
      else if (c.done) html = `${formula(c.done.formula)} <span>${c.done.name}</span>`;
      else if (c.parts.length === 1 && world.held(c)) html = c.kind === 'atom' ? `${wrap(p0.key)} <span>${ATOMS[p0.key].name}</span>` : `${wrap(ionHtml(p0.key))} <span>${IONS[p0.key].name}</span>`;
      else if (c.parts.length > 1) html = c.kind === 'ion' ? `<span dir="ltr">${zText(pileCharge(c.parts.map((p) => p.key)))}</span>` : '<span>ناقص</span>';
      if (!html) continue;
      const e = (this.chips[n] ??= $('labels').appendChild(Object.assign(document.createElement('div'), { className: 'chip' }))); n++; if (e._h !== html) { e.innerHTML = html; e._h = html; e._w = e.offsetWidth; }
      const up = Math.min(...c.parts.map((p) => p.y - world.radius(p))), x = Math.max(e._w / 2 + 6, Math.min(innerWidth - e._w / 2 - 6, c.parts.reduce((s, p) => s + p.x, 0) / c.parts.length));
      e.hidden = false; e.style.transform = `translate(${x}px, ${Math.max(4, Math.min(h - 40, up - 36))}px) translateX(-50%)`;
    }
    for (; n < this.chips.length; n++) this.chips[n].hidden = true;
  }
  cursor(p) {
    let e = this.cursors.get(p.id); if (!e) { e = $('cursors').appendChild(Object.assign(document.createElement('div'), { className: 'cursor' })); this.cursors.set(p.id, e); }
    e.classList.toggle('down', p.down); e.style.transform = `translate(${p.x}px, ${p.y}px)`; e.seen = true;
  }
  sweepCursors() { for (const [id, e] of this.cursors) { if (!e.seen) { e.remove(); this.cursors.delete(id); } e.seen = false; } }
  toast(text, now = performance.now(), gap = 0) { if (now - this.said < gap) return; this.said = now; const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(this.timer); this.timer = setTimeout(() => { t.hidden = true; }, 2800); }
}
