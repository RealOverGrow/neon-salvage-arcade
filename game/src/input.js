// Keyboard and mouse, read fresh every frame. Arrows or A/D steer, Space or
// click fires, P pauses, M mutes, Enter or R starts and restarts. The mouse
// steers by position: the ship chases the pointer's x when it moves.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseX = null;
  let mouseDown = false;
  let mouseMoved = false;

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(codeOf(event));
    keys.add(codeOf(event));
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(codeOf(event));
  });
  window.addEventListener('blur', () => {
    keys.clear();
    mouseDown = false;
  });

  // Pointer x in field coordinates: undo the renderer's letterbox first.
  function fieldX(clientX) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / 960, rect.height / 720);
    const ox = (rect.width - 960 * scale) / 2;
    return (clientX - rect.left - ox) / scale;
  }

  canvas.addEventListener('pointermove', (event) => {
    mouseX = fieldX(event.clientX);
    mouseMoved = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    mouseDown = true;
    mouseX = fieldX(event.clientX);
    mouseMoved = true;
  });
  window.addEventListener('pointerup', () => {
    mouseDown = false;
  });

  return {
    // -1, 0 or 1 this frame; the mouse steers by chasing the pointer instead.
    steer(playerX, playerWidth) {
      let dir = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) dir -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) dir += 1;
      if (dir !== 0) {
        mouseMoved = false;
        return dir;
      }
      if (mouseMoved && mouseX !== null) {
        const centre = playerX + playerWidth / 2;
        if (mouseX > centre + 6) return 1;
        if (mouseX < centre - 6) return -1;
      }
      return 0;
    },
    firing() {
      return keys.has('Space') || mouseDown;
    },
    // One-shot actions, consumed when read.
    takeAction(name) {
      const wanted = {
        [ACTION_CONFIRM]: ['Enter', 'Space'],
        [ACTION_PAUSE]: ['KeyP', 'Escape'],
        [ACTION_RESTART]: ['KeyR'],
        [ACTION_MUTE]: ['KeyM'],
      }[name] ?? [];
      for (const code of wanted) {
        if (pressed.has(code)) {
          pressed.delete(code);
          return true;
        }
      }
      return false;
    },
    // A click also confirms, so the title screen works with the mouse alone.
    takeClick() {
      if (mouseDown) {
        mouseDown = false;
        return true;
      }
      return false;
    },
    clearPressed() {
      pressed.clear();
    },
    // The pointer's x in field coordinates, or null before it ever moves.
    pointerX() {
      return mouseX;
    },
  };
}
