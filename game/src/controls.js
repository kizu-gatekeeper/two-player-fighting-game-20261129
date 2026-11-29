// Keyboard for two players on one keyboard, plus the one-shot actions
// (confirm, pause, mute, cpu toggle). Held keys give a move direction and a
// guard; presses are queued as flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_CPU = 8;

const P1_KEYS = {
  left: new Set(['KeyA']),
  right: new Set(['KeyD']),
  jump: new Set(['KeyW']),
  block: new Set(['KeyS']),
  punch: new Set(['KeyF']),
  kick: new Set(['KeyG']),
  special: new Set(['KeyH']),
};

const P2_KEYS = {
  left: new Set(['ArrowLeft']),
  right: new Set(['ArrowRight']),
  jump: new Set(['ArrowUp']),
  block: new Set(['ArrowDown']),
  punch: new Set(['Comma']),
  kick: new Set(['Period']),
  special: new Set(['Slash']),
};

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const CPU = new Set(['KeyC']);

function blankPad() {
  return { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
}

function blankHeld() {
  return { left: false, right: false, block: false };
}

export function createControls() {
  const held = [blankHeld(), blankHeld()];
  const pressed = [blankPad(), blankPad()];
  let actions = 0;

  function padIndex(code) {
    for (const [key, set] of Object.entries(P1_KEYS)) {
      if (set.has(code)) return { pad: 0, key };
    }
    for (const [key, set] of Object.entries(P2_KEYS)) {
      if (set.has(code)) return { pad: 1, key };
    }
    return null;
  }

  window.addEventListener('keydown', (event) => {
    const hit = padIndex(event.code);
    if (hit !== null) {
      if (hit.key === 'left' || hit.key === 'right' || hit.key === 'block') {
        held[hit.pad][hit.key] = true;
      } else if (!event.repeat) {
        pressed[hit.pad][hit.key] = true;
      }
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (CPU.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CPU;
    }
  });

  window.addEventListener('keyup', (event) => {
    const hit = padIndex(event.code);
    if (hit !== null && (hit.key === 'left' || hit.key === 'right' || hit.key === 'block')) {
      held[hit.pad][hit.key] = false;
    }
  });

  window.addEventListener('blur', () => {
    held[0] = blankHeld();
    held[1] = blankHeld();
  });

  return {
    /** The two pads' inputs for this step; pressed keys are consumed. */
    takePads() {
      const pads = [0, 1].map((index) => ({
        move: (held[index].right ? 1 : 0) - (held[index].left ? 1 : 0),
        jump: pressed[index].jump,
        block: held[index].block,
        punch: pressed[index].punch,
        kick: pressed[index].kick,
        special: pressed[index].special,
      }));
      pressed[0] = blankPad();
      pressed[1] = blankPad();
      return pads;
    },
    /** The one-shot actions since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
