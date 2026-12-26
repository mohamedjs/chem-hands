import { AdditiveBlending, CanvasTexture, NormalBlending, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';

const draw = (fn) => { const c = document.createElement('canvas'); c.width = c.height = 64; fn(c.getContext('2d')); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; };
const dot = (g, a, b) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, a); r.addColorStop(1, b); g.fillStyle = r; g.fillRect(0, 0, 64, 64); };
const TEX = {
  soft: () => draw((g) => dot(g, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)')),
  ring: () => draw((g) => { g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.stroke(); }),
  drop: () => draw((g) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(32, 4); g.bezierCurveTo(44, 24, 52, 32, 52, 42); g.arc(32, 42, 20, 0, Math.PI); g.bezierCurveTo(12, 32, 20, 24, 32, 4); g.fill(); }),
  bubble: () => draw((g) => { g.fillStyle = 'rgba(255,255,255,.25)'; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 27, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(23, 22, 5, 0, 7); g.fill(); }),
};
const rnd = (a, b) => a + Math.random() * (b - a);

/** Short particle bursts, all under 1.2 seconds. Coordinates are stage pixels, y down. */
export class Effects {
  constructor(scene, toY) { Object.assign(this, { scene, toY, live: [], tex: {}, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }); }
  add(kind, color, x, y, o) {
    const m = new SpriteMaterial({ map: (this.tex[kind] ??= TEX[kind]()), color, transparent: true, depthTest: false, blending: o.glow ? AdditiveBlending : NormalBlending });
    const s = new Sprite(m); s.renderOrder = 20; this.scene.add(s); this.live.push({ s, x, y, vx: 0, vy: 0, g: 0, life: 0.9, t: -(o.wait ?? 0), size: 10, grow: 0, alpha: 1, ...o });
  }
  burst(name, x, y, u) {
    if (this.calm && name !== 'electron') return;
    const many = (n, f) => { for (let i = 0; i < n; i++) f(i, (i / n) * Math.PI * 2); };
    if (name === 'snap') this.add('ring', '#4E8FD0', x, y, { size: u, grow: u * 7, life: 0.4 });
    if (name === 'break') many(8, (i, a) => this.add('soft', '#E2572B', x, y, { vx: Math.cos(a) * u * 6, vy: Math.sin(a) * u * 6, size: u * 0.5, life: 0.4 }));
    if (name === 'water') { many(3, (i) => this.add('ring', '#6FC3F2', x, y, { size: u, grow: u * 9, life: 0.9, wait: i * 0.13 })); many(16, (i, a) => this.add('drop', '#58B4EE', x, y, { vx: Math.cos(a) * u * rnd(4, 9), vy: Math.sin(a) * u * 5 - u * 7, g: u * 26, size: u * rnd(0.4, 0.8), life: 1.1 })); }
    if (name === 'bubbles') many(16, () => this.add('bubble', '#ffffff', x + rnd(-2, 2) * u, y + rnd(-1, 1) * u, { vy: -u * rnd(4, 9), vx: rnd(-1, 1) * u, size: u * rnd(0.4, 1), life: 1.1, wait: rnd(0, 0.3) }));
    if (name === 'flash') { this.add('soft', '#ffffff', x, y, { size: u * 5, grow: u * 34, life: 0.7, glow: true }); many(14, (i, a) => this.add('soft', '#fff6d8', x, y, { vx: Math.cos(a) * u * 13, vy: Math.sin(a) * u * 13, size: u * 0.5, life: 0.7, glow: true })); }
    if (name === 'fire' || name === 'blue') many(22, (i) => this.add('soft', (name === 'blue' ? ['#3F8CFF', '#8CC4FF', '#2F62E0'] : ['#FF9A2E', '#FFCF4A', '#E2572B'])[i % 3], x + rnd(-1.6, 1.6) * u, y + u, { vy: -u * rnd(5, 11), size: u * rnd(1, 2.2), grow: -u * 1.2, life: rnd(0.5, 1), wait: rnd(0, 0.25) }));
    if (name === 'grains') many(26, () => this.add('soft', '#ffffff', x + rnd(-3, 3) * u, y + rnd(-1, 1) * u, { vy: u * rnd(3, 8), size: u * rnd(0.25, 0.5), life: 1.15, wait: rnd(0, 0.3) }));
  }
  /** Outer electrons crossing from the metal to the non-metal. */
  electron(from, to, n, u) { for (let i = 0; i < n; i++) this.add('soft', '#FFD84D', from.x, from.y, { to, from, arc: u * (1.6 + i * 0.9), size: u * 0.8, life: 0.95, wait: i * 0.16, alpha: 1.6 }); }
  step(dt) {
    this.live = this.live.filter((p) => {
      p.t += dt; const k = p.t / p.life; p.s.visible = k >= 0;
      if (k >= 1) { this.scene.remove(p.s); p.s.material.dispose(); return false; } if (k < 0) return true;
      if (p.to) { p.x = p.from.x + (p.to.x - p.from.x) * k; p.y = p.from.y + (p.to.y - p.from.y) * k - Math.sin(k * Math.PI) * p.arc; } else { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      const s = Math.max(0.1, p.size + p.grow * k); p.s.scale.set(s, s, 1); p.s.position.set(p.x, this.toY(p.y), 60); p.s.material.opacity = Math.min(1, (1 - k) * p.alpha); return true;
    });
  }
}
