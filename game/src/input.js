// Keyboard and mouse, read once per frame: held keys steer, pressed keys act
// once. The game never reads the DOM for input anywhere else.

export const ACTION_THRUST = 'thrust';
export const ACTION_BRAKE = 'brake';
export const ACTION_LEFT = 'left';
export const ACTION_RIGHT = 'right';
export const ACTION_SCAN = 'scan';
export const ACTION_PAUSE = 'pause';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_RESTART = 'restart';

const KEY_BINDINGS = {
  KeyW: ACTION_THRUST,
  ArrowUp: ACTION_THRUST,
  KeyS: ACTION_BRAKE,
  ArrowDown: ACTION_BRAKE,
  KeyA: ACTION_LEFT,
  ArrowLeft: ACTION_LEFT,
  KeyD: ACTION_RIGHT,
  ArrowRight: ACTION_RIGHT,
  KeyE: ACTION_SCAN,
  Space: ACTION_SCAN,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  Enter: ACTION_CONFIRM,
  KeyR: ACTION_RESTART,
};

/** Wires the canvas and window; returns the frame's input snapshot. */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickedAt: null };

  function onKeyDown(event) {
    const action = KEY_BINDINGS[event.code];
    if (!action) return;
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!event.repeat) pressed.add(action);
    held.add(action);
  }
  function onKeyUp(event) {
    const action = KEY_BINDINGS[event.code];
    if (action) held.delete(action);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
    mouse.clickedAt = { x: mouse.x, y: mouse.y };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** True while the key is down (steering, thrust). */
    held(action) {
      return held.has(action);
    },
    /** True once, on the frame the key went down (scan, pause, confirm). */
    pressed(action) {
      return pressed.has(action);
    },
    /** The mouse position in canvas pixels, and this frame's click, if any. */
    mouse,
    /** Called at the end of each frame: pressed keys and clicks are spent. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
      mouse.clickedAt = null;
    },
  };
}
