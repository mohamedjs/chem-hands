// Pure hand maths. Landmarks are MediaPipe's normalised points; distances are measured in video pixels.
export const PINCH = { close: 0.30, open: 0.42, grace: 250 };
const dist = (a, b, w, h) => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h);

/** Thumb-to-index distance relative to the palm, so it does not depend on how far the hand is. */
export const pinchRatio = (lm, w, h) => dist(lm[4], lm[8], w, h) / Math.max(1e-6, dist(lm[0], lm[9], w, h));
/** Hysteresis: closing needs a tighter pinch than staying closed. */
export const isPinched = (was, ratio, cfg = PINCH) => (was ? ratio < cfg.open : ratio < cfg.close);

/** Maps a normalised video point to stage pixels through `object-fit: cover`, mirrored for the front camera. */
export function coverMap(p, vw, vh, sw, sh, mirror) {
  const s = Math.max(sw / vw, sh / vh);
  const x = p.x * vw * s - (vw * s - sw) / 2, y = p.y * vh * s - (vh * s - sh) / 2;
  return { x: mirror ? sw - x : x, y };
}

/** Steady when the hand is slow, no lag when it is fast. `size` is the stage's short side. */
export function smooth(prev, next, dt, size) {
  const v = Math.hypot(next.x - prev.x, next.y - prev.y) / size / Math.max(dt, 1e-3);
  const k = 1 - Math.exp(-dt * (9 + 70 * Math.min(1, v / 1.2)));
  return { x: prev.x + (next.x - prev.x) * k, y: prev.y + (next.y - prev.y) * k };
}

/** Keeps each hand's identity by position. `tracks` is mutated and returned. */
export function trackHands(tracks, seen, now, size, cfg = PINCH) {
  const free = [...seen];
  const pairs = tracks.flatMap((t) => seen.map((s) => ({ t, s, d: Math.hypot(t.raw.x - s.x, t.raw.y - s.y) }))).sort((a, b) => a.d - b.d);
  const used = new Set();
  for (const { t, s, d } of pairs) {
    if (used.has(t) || !free.includes(s) || d > size * 0.45) continue;
    used.add(t); free.splice(free.indexOf(s), 1);
    Object.assign(t, smooth(t, s, (now - t.at) / 1000, size), { raw: s, at: now, down: isPinched(t.down, s.ratio, cfg) });
  }
  for (let i = tracks.length - 1; i >= 0; i--) if (now - tracks[i].at > cfg.grace) tracks.splice(i, 1);
  for (const s of free) if (tracks.length < 2) {
    const id = ['hand0', 'hand1'].find((x) => !tracks.some((t) => t.id === x));
    tracks.push({ id, x: s.x, y: s.y, raw: s, at: now, down: isPinched(false, s.ratio, cfg) });
  }
  return tracks;
}
