import { coverMap, pinchRatio, trackHands, PINCH } from './pinch.js';
const BASE = new URL('../../vendor/mediapipe/', import.meta.url).href;

/** Camera + MediaPipe hands, on the device only. Nothing is recorded or sent. */
export class Hands {
  constructor(video, hub, size) { Object.assign(this, { video, hub, size, tracks: [], facing: 'user', running: false, delegate: 'GPU', stats: { frames: 0, hands: 0, ms: 0 } }); this.cfg = { ...PINCH }; }

  async load(delegate = this.delegate) {
    const { FilesetResolver, HandLandmarker } = await import(`${BASE}vision_bundle.mjs`);
    this.files ??= await FilesetResolver.forVisionTasks(`${BASE}wasm`);
    this.model = await HandLandmarker.createFromOptions(this.files, {
      baseOptions: { modelAssetPath: `${BASE}hand_landmarker.task`, delegate }, runningMode: 'VIDEO', numHands: 2,
      minHandDetectionConfidence: 0.55, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    this.delegate = delegate;
  }

  async start(facing = this.facing) {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'Unsupported' });
    this.stop(); this.facing = facing;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } });
    this.stream = stream; this.video.srcObject = stream;
    const real = stream.getVideoTracks()[0].getSettings().facingMode;
    this.mirror = (real ?? facing) !== 'environment';
    this.video.classList.toggle('mirror', this.mirror);
    try {
      await this.video.play();
      if (!this.model) await this.load().catch(() => this.load('CPU'));
    } catch (e) { this.stop(); throw e; }
    if (this.stream !== stream) return;
    this.running = true; this.last = -1;
  }

  stop() {
    this.running = false; this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; this.video.srcObject = null;
    this.tracks.length = 0; this.hub.clear('hand');
  }

  /** Call once per render frame; it only detects when the camera has a new picture. */
  tick(now) {
    const v = this.video;
    if (!this.running || v.readyState < 2) return;
    if (v.currentTime !== this.last) {
      this.last = v.currentTime; const t0 = performance.now(); let res;
      try { res = this.model.detectForVideo(v, now); } catch (e) {
        if (this.delegate === 'CPU') throw e;
        this.running = false; this.model.close?.();
        this.load('CPU').then(() => { this.running = !!this.stream; }).catch(() => this.onfail?.()); return;
      }
      const { w, h } = this.size(), W = v.videoWidth, H = v.videoHeight;
      const seen = res.landmarks.map((lm) => ({ ...coverMap({ x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 }, W, H, w, h, this.mirror), ratio: pinchRatio(lm, W, H) }));
      trackHands(this.tracks, seen, now, Math.min(w, h), this.cfg);
      this.stats = { frames: this.stats.frames + 1, hands: seen.length, ms: performance.now() - t0, ratios: seen.map((s) => +s.ratio.toFixed(2)) };
    } else trackHands(this.tracks, [], now, 1, this.cfg);
    for (const p of this.hub.all()) if (p.source === 'hand' && !this.tracks.some((t) => t.id === p.id)) this.hub.remove(p.id);
    for (const t of this.tracks) this.hub.set({ id: t.id, x: t.x, y: t.y, down: t.down, source: 'hand' });
  }
}
