import test from 'node:test'; import assert from 'node:assert/strict';
import { coverMap, isPinched, pinchRatio, trackHands } from '../site/js/input/pinch.js';
const S = (x, y, ratio = 1) => ({ x, y, ratio });
test('pinch has hysteresis', () => { assert.equal(isPinched(false, .35), false); assert.equal(isPinched(true, .35), true); assert.equal(isPinched(false, .2), true); assert.equal(isPinched(true, .5), false); });
test('ratio uses real pixels, not the stretched unit square', () => { const lm = Array.from({ length: 21 }, () => ({ x: 0, y: 0 })); lm[9] = { x: 0, y: .5 }; lm[8] = { x: .1, y: 0 }; assert.ok(Math.abs(pinchRatio(lm, 1600, 800) - .4) < 1e-9); });
test('cover mapping, plain and mirrored', () => { assert.deepEqual(coverMap(S(.5, .5), 1280, 720, 400, 800, true), { x: 200, y: 400 }); const a = coverMap(S(.6, .2), 1280, 720, 400, 800, false), b = coverMap(S(.6, .2), 1280, 720, 400, 800, true); assert.ok(a.x > 200 && Math.abs(a.x + b.x - 400) < 1e-9 && a.y === b.y); });
test('hands keep their identity when the model swaps the order', () => { const t = trackHands([], [S(100, 100, .1), S(500, 100)], 0, 800); const id = t.find((q) => q.x === 100).id; trackHands(t, [S(505, 100), S(105, 100, .1)], 33, 800); const h = t.find((q) => q.id === id); assert.ok(h.x < 110 && h.down); });
test('a short tracking loss keeps the grip, a long one lets go', () => { const t = trackHands([], [S(10, 10, .1)], 0, 800); trackHands(t, [], 200, 800); assert.equal(t.length, 1); assert.ok(t[0].down); trackHands(t, [], 300, 800); assert.equal(t.length, 0); });
