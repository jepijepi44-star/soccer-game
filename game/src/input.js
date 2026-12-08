// input.js — keyboard (and click-to-start) for Senja Derby.
// Tracks held keys and one-shot edges for shoot / pass.

export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    shoot: false, // edge: true for one step after the key goes down
    pass: false, // edge: true for one step after the key goes down
    autoHome: false,
    autoAway: false,
    _keys: new Set(),
  };
}

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
};

export function attachInput(input, onAction) {
  // onAction(action) fires for: 'start' | 'restart' | 'pause' | 'mute'
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    input._keys.add(e.code);
    const mapped = KEYMAP[e.code];
    if (mapped) input[mapped] = true;
    if (e.code === 'Space') input.shoot = true;
    if (e.code === 'KeyX' || e.code === 'KeyK') input.pass = true;
    if (e.code === 'Enter' || e.code === 'Space') onAction('start');
    if (e.code === 'KeyR') onAction('restart');
    if (e.code === 'KeyP' || e.code === 'Escape') onAction('pause');
    if (e.code === 'KeyM') onAction('mute');
  });
  window.addEventListener('keyup', (e) => {
    input._keys.delete(e.code);
    const mapped = KEYMAP[e.code];
    if (mapped) input[mapped] = false;
  });
  window.addEventListener('blur', () => {
    input._keys.clear();
    input.up = input.down = input.left = input.right = input.sprint = false;
  });
}

export function clearEdges(input) {
  input.shoot = false;
  input.pass = false;
}
