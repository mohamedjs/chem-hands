import { ACESFilmicToneMapping, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera, PMREMGenerator, Quaternion, Scene, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, Vector3, WebGLRenderer } from 'three';
import { RoomEnvironment } from '../../vendor/three/RoomEnvironment.js';
import { ATOMS, IONS } from '../chem/data.js';
import { chargeText, formulaTokens } from '../chem/rules.js';
import { ionShape } from '../lab/shapes.js';
import { Effects } from './effects.js';

const FOV = 24, UP = new Vector3(0, 1, 0), BLUE = new Color('#4E8FD0'), ORANGE = new Color('#F0692B');
const dark = (hex) => { const c = new Color(hex).convertLinearToSRGB(); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.58; };

/** Draws the world over the camera. One stage pixel is one unit at z = 0. */
export class View {
  constructor(canvas) {
    this.gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.gl.toneMapping = ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.15; this.gl.setClearColor(0, 0);
    this.scene = new Scene(); this.camera = new PerspectiveCamera(FOV, 1, 10, 9000);
    const pm = new PMREMGenerator(this.gl), room = new RoomEnvironment(); this.scene.environment = pm.fromScene(room, 0.03).texture; this.scene.environmentIntensity = 0.75; pm.dispose();
    const key = new DirectionalLight('#fff', 1.7); key.position.set(-0.5, 0.9, 1); this.scene.add(key);
    this.ball = new SphereGeometry(1, 48, 32); this.rod = new CylinderGeometry(1, 1, 1, 20); this.torus = new TorusGeometry(1, 0.045, 10, 56);
    this.parts = new Map(); this.rods = []; this.dashes = []; this.rings = []; this.mats = {}; this.labels = {};
    this.effects = new Effects(this.scene, (y) => this.h - y);
  }
  resize(w, h) {
    this.w = w; this.h = h; this.gl.setPixelRatio(Math.min(devicePixelRatio, 2)); this.gl.setSize(w, h, false);
    const d = h / 2 / Math.tan((FOV * Math.PI) / 360); Object.assign(this.camera, { aspect: w / h, near: d * 0.3, far: d * 2 }); this.camera.position.set(w / 2, h / 2, d); this.camera.updateProjectionMatrix();
  }
  mat(el) { return (this.mats[el] ??= new MeshPhysicalMaterial({ color: ATOMS[el].color, roughness: 0.38, metalness: 0.02, clearcoat: 0.7, clearcoatRoughness: 0.22 })); }
  tex(id, make) { return (this.labels[id] ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 160; make(c.getContext('2d')); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; })()); }

  /** 'Na' with an optional charge, centred, in ink or white depending on the ball. */
  text(formula, z, ink) {
    return this.tex(`${formula}|${z}|${ink}`, (g) => {
      const runs = [...formulaTokens(formula).map((t) => (t.sub ? [t.sub, 0.6, 20] : [t.t, 1, 0])), ...(z ? [[chargeText(z), 0.66, -34]] : [])];
      const size = Math.min(92, 165 / Math.max(1.6, runs.reduce((s, r) => s + r[0].length * r[1] * 0.72, 0))), font = (k) => `800 ${size * k}px Ink, Inter, Arial, sans-serif`;
      let W = 0; for (const [t, k] of runs) { g.font = font(k); W += g.measureText(t).width; }
      let x = 80 - W / 2; g.fillStyle = ink; g.textBaseline = 'middle'; for (const [t, k, dy] of runs) { g.font = font(k); const y = 84 + (dy * size) / 92; if (ink === '#fff') { g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = 'rgba(26,23,20,.62)'; g.strokeText(t, x, y); } g.fillText(t, x, y); x += g.measureText(t).width; }
    });
  }
  sprite(map, order = 2) { const s = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); s.renderOrder = order; return s; }
  shadow() { const s = this.sprite(this.tex('shadow', (g) => { const r = g.createRadialGradient(80, 80, 20, 80, 80, 78); r.addColorStop(0, 'rgba(20,14,8,.42)'); r.addColorStop(1, 'rgba(20,14,8,0)'); g.fillStyle = r; g.fillRect(0, 0, 160, 160); }), -2); s.position.set(0.12, -0.3, -1.1); s.scale.setScalar(2.9); return s; }

  /** Built at radius 1, scaled to the part's radius every frame. */
  build(p) {
    const g = new Group(); if (p.kind !== 'ion' || ATOMS[IONS[p.key].formula]) g.add(this.shadow());
    if (p.kind === 'tool') { g.add(this.flame()); return g; }
    const atom = (el, at, r) => { const m = new Mesh(this.ball, this.mat(el)); m.position.set(...at); m.scale.setScalar(r); g.add(m); };
    const label = (f, z, ink, at, s) => { const l = this.sprite(this.text(f, z, ink)); l.position.set(...at); l.scale.setScalar(s); g.add(l); };
    if (p.kind !== 'ion' || ATOMS[IONS[p.key].formula]) { atom(p.key, [0, 0, 0], 1); label(p.key, p.kind === 'ion' ? IONS[p.key].z : 0, dark(ATOMS[p.key].color) ? '#1A1714' : '#fff', [0, 0, 1.02], 1.5); return g; }
    const s = ionShape(p.key), R = Math.max(...s.atoms.map((a, i) => Math.hypot(...s.pos[i]) * 1.5 + ATOMS[a].r)), k = 0.9 / R, inner = new Group(); g.add(inner); inner.name = 'spin';
    s.atoms.forEach((a, i) => { const m = new Mesh(this.ball, this.mat(a)); m.position.set(...s.pos[i].map((v) => v * 1.5 * k)); m.scale.setScalar(ATOMS[a].r * k); inner.add(m); });
    const shell = new Mesh(this.ball, (this.mats.shell ??= new MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, roughness: 0.08, clearcoat: 1, depthWrite: false }))); shell.renderOrder = 3; g.add(shell);
    const tag = this.sprite(this.tex(`tag${p.key}`, (c) => { c.fillStyle = '#FFFDF8'; c.strokeStyle = '#1A1714'; c.lineWidth = 5; c.beginPath(); c.roundRect(5, 40, 150, 80, 22); c.fill(); c.stroke(); }), 4), txt = this.sprite(this.text(IONS[p.key].formula, IONS[p.key].z, '#1A1714'), 5);
    tag.position.set(0, -0.86, 1.05); tag.scale.setScalar(1.25); txt.position.set(0, -0.86, 1.06); txt.scale.setScalar(0.92); g.add(tag, txt); return g;
  }
  flame() {
    const s = this.sprite(this.tex('flame', (g) => { for (const [c, k] of [['#E2572B', 1], ['#FF9A2E', 0.72], ['#FFE07A', 0.42]]) { g.fillStyle = c; g.beginPath(); g.moveTo(80, 152 - 146 * k); g.bezierCurveTo(80 + 20 * k, 152 - 100 * k, 80 + 62 * k, 152 - 78 * k, 80 + 50 * k, 152 - 34 * k); g.bezierCurveTo(80 + 40 * k, 154, 80 - 40 * k, 154, 80 - 50 * k, 152 - 34 * k); g.bezierCurveTo(80 - 58 * k, 152 - 74 * k, 80 - 14 * k, 152 - 88 * k, 80, 152 - 146 * k); g.fill(); } }));
    s.scale.setScalar(2.7); s.name = 'flame'; return s;
  }
  pool(list, i, make) { return (list[i] ??= (() => { const m = make(); this.scene.add(m); return m; })()); }
  stick(n, a, b, r, color, shift) {
    const m = this.pool(this.rods, n, () => new Mesh(this.rod, new MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1 }))), d = new Vector3().subVectors(b, a), len = d.length() || 1; d.divideScalar(len);
    const side = new Vector3().crossVectors(d, new Vector3(0, 0, 1)); if (side.lengthSq() < 0.01) side.set(1, 0, 0); side.normalize().multiplyScalar(shift);
    m.visible = true; m.position.copy(a).add(b).multiplyScalar(0.5).add(side); m.quaternion.copy(new Quaternion().setFromUnitVectors(UP, d)); m.scale.set(r, len, r); m.material.color.copy(color);
  }

  /** @param {import('../lab/world.js').World} world */
  render(world, dt, time) {
    const u = world.view.unit, seen = new Set(), at = (p) => new Vector3(p.x, this.h - p.y, p.z); let rods = 0, rings = 0, dash = 0;
    for (const c of world.clusters) {
      for (const p of c.parts) {
        let g = this.parts.get(p.id); if (!g) { g = this.build(p); g.pop = 0; this.parts.set(p.id, g); this.scene.add(g); }
        seen.add(p.id); g.pop = Math.min(1, g.pop + dt * 5); const e = 1 - (1 - g.pop) ** 3; g.position.set(p.x, this.h - p.y, p.z); g.scale.setScalar(Math.max(0.01, world.radius(p) * e));
        for (const ch of g.children) { if (ch.name === 'spin') ch.rotation.y = Math.sin(time * 0.7 + p.id) * 0.5; if (ch.name === 'flame') ch.scale.set(2.7 + Math.sin(time * 13) * 0.08, 2.7 + Math.sin(time * 9) * 0.18, 1); }
      }
      if (c.kind !== 'ion') c.bonds.forEach(([a, b], k) => {
        const n = c.orders?.[k] ?? 1, t = c.stretch?.bond === k ? c.stretch.amount : 0, col = BLUE.clone().lerp(ORANGE, Math.min(1, t * 1.6)), r = u * (n > 1 ? 0.13 : 0.2) * (1 - t * 0.55);
        for (let q = 0; q < n; q++) this.stick(rods++, at(c.parts[a]), at(c.parts[b]), r, col, (q - (n - 1) / 2) * u * 0.4);
      });
    }
    for (const { c, i } of world.grabs.values()) { const p = c.parts[i]; if (!p) continue; const m = this.pool(this.rings, rings++, () => new Mesh(this.torus, new MeshBasicMaterial({ color: '#3DDC74', toneMapped: false }))); m.visible = true; m.position.copy(at(p)); m.scale.setScalar(world.radius(p) * 1.18); }
    for (const v of world.previews) {
      const p = v.A.parts[v.i], q = v.B.parts[v.j], a = at(p), b = at(q), d = new Vector3().subVectors(b, a).normalize(); a.addScaledVector(d, world.radius(p)); b.addScaledVector(d, -world.radius(q));
      const n = Math.max(2, Math.floor(a.distanceTo(b) / (u * 0.45)));
      for (let k = 0; k < n; k++) { const m = this.pool(this.dashes, dash++, () => new Mesh(this.ball, new MeshBasicMaterial({ color: '#4E8FD0', toneMapped: false }))); m.visible = true; m.position.lerpVectors(a, b, (k + 0.5) / n); m.scale.setScalar(u * 0.12); }
    }
    for (const [l, n] of [[this.rods, rods], [this.rings, rings], [this.dashes, dash]]) for (let i = n; i < l.length; i++) l[i].visible = false;
    for (const [id, g] of this.parts) if (!seen.has(id)) { this.scene.remove(g); g.traverse((o) => { if (o.isSprite) o.material.dispose(); }); this.parts.delete(id); }
    this.effects.step(dt); this.gl.render(this.scene, this.camera);
  }
}
