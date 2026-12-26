/** Mouse, pen and touch. A pointer exists only while it is pressed. */
export function listenTouch(hub) {
  const id = (e) => `touch${e.pointerId}`;
  addEventListener('pointerdown', (e) => { if (e.button) return; hub.set({ id: id(e), x: e.clientX, y: e.clientY, down: true, source: e.pointerType === 'mouse' ? 'mouse' : 'touch' }); });
  addEventListener('pointermove', (e) => { if (hub.get(id(e))) hub.set({ id: id(e), x: e.clientX, y: e.clientY, down: true, source: e.pointerType === 'mouse' ? 'mouse' : 'touch' }); });
  addEventListener('pointerup', (e) => hub.remove(id(e)));
  addEventListener('pointercancel', (e) => hub.remove(id(e), true));
  addEventListener('blur', () => { hub.clear('touch'); hub.clear('mouse'); });
}
