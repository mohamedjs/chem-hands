/** One stream of pointers for hands, touch, mouse and tests. */
export class PointerHub {
  constructor() { this.map = new Map(); this.on = { down() {}, up() {} }; }
  /** @param {{id:string,x:number,y:number,down:boolean,source:string}} p */
  set(p) {
    const old = this.map.get(p.id), was = !!old?.down, cur = Object.assign(old ?? {}, p);
    this.map.set(p.id, cur);
    if (cur.down && !was) this.on.down(cur);
    if (!cur.down && was) this.on.up(cur);
  }
  /** `cancelled` means the browser took the gesture over (a scroll), so it was not a real release. */
  remove(id, cancelled = false) { const p = this.map.get(id); if (!p) return; if (p.down) { p.down = false; p.cancelled = cancelled; this.on.up(p); } this.map.delete(id); }
  clear(source) { for (const p of [...this.map.values()]) if (p.source === source) this.remove(p.id); }
  get(id) { return this.map.get(id); }
  all() { return [...this.map.values()]; }
}
