const KC = { W: 87, A: 65, S: 83, D: 68, E: 69, F: 70, R: 82, G: 71, B: 66, X: 88, Q: 81, C: 67, I: 73, P: 80, V: 86, L: 76, M: 77, N: 78, TAB: 9, SHIFT: 16, ESC: 27, UP: 38, DOWN: 40, LEFT: 37, RIGHT: 39, SPACE: 32, Z: 90,
  ONE: 49, TWO: 50, THREE: 51, FOUR: 52, FIVE: 53, SIX: 54, SEVEN: 55, EIGHT: 56, NINE: 57, ZERO: 48, ENTER: 13 };
const KEYS = { ONE: '1', TWO: '2', THREE: '3', FOUR: '4', FIVE: '5', SIX: '6', SEVEN: '7', EIGHT: '8', NINE: '9', ZERO: '0', ESC: 'Escape', ENTER: 'Enter', SPACE: ' ', UP: 'ArrowUp', DOWN: 'ArrowDown', LEFT: 'ArrowLeft', RIGHT: 'ArrowRight', SHIFT: 'Shift', TAB: 'Tab' };
const mk = (type, k) => { const e = new KeyboardEvent(type, { key: KEYS[k] ?? k.toLowerCase(), bubbles: true, cancelable: true }); Object.defineProperty(e, 'keyCode', { get: () => KC[k] }); Object.defineProperty(e, 'which', { get: () => KC[k] }); return e; };
const held = new Set();
window.__k = {
  down(k) { if (!held.has(k)) { held.add(k); window.dispatchEvent(mk('keydown', k)); } },
  up(k) { if (held.has(k)) { held.delete(k); window.dispatchEvent(mk('keyup', k)); } },
  tapNow(k) { window.dispatchEvent(mk('keydown', k)); setTimeout(() => window.dispatchEvent(mk('keyup', k)), 0); },
  all() { [...held].forEach((k) => this.up(k)); },
};
// 每帧：先执行 plan[f]（若有），再推进 1/30 s
window.__plan = {};
window.__frame = async (f) => { const p = window.__plan[f]; if (p) await p(); await run(33.34); };
S().game.loop.sleep();
'ok';
