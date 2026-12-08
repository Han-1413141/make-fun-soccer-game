// Pocket Derby — input.js
// Keyboard and mouse state. The game loop reads this, never the DOM events
// directly, so a held key and a fresh press are different things.

export function createInput(canvas) {
  const input = {
    // Codes currently held down (KeyboardEvent.code values).
    down: new Set(),
    // Codes pressed since the last frame was consumed.
    pressed: new Set(),
    // The latest mouse click in canvas pixels, or null once consumed.
    click: null,
    // Current mouse position in canvas pixels (for the pass cursor).
    mouse: { x: 0, y: 0 },
  };

  function toCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.down.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.down.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.down.clear();
    input.pressed.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    input.mouse = toCanvas(event.clientX, event.clientY);
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouse = toCanvas(event.clientX, event.clientY);
    input.click = { x: input.mouse.x, y: input.mouse.y };
  });

  return input;
}

// True while the key is held, for movement and sprinting.
export function keyDown(input, ...codes) {
  return codes.some((code) => input.down.has(code));
}

// True once, on the frame the key went down. Cleared by endFrame().
export function keyPressed(input, ...codes) {
  return codes.some((code) => input.pressed.has(code));
}

// The movement direction from WASD / arrow keys, as a unit vector or null.
export function moveDirection(input) {
  let x = 0;
  let y = 0;
  if (keyDown(input, 'KeyA', 'ArrowLeft')) x -= 1;
  if (keyDown(input, 'KeyD', 'ArrowRight')) x += 1;
  if (keyDown(input, 'KeyW', 'ArrowUp')) y -= 1;
  if (keyDown(input, 'KeyS', 'ArrowDown')) y += 1;
  if (x === 0 && y === 0) return null;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

// Take the pending click, if any, and clear it.
export function takeClick(input) {
  const click = input.click;
  input.click = null;
  return click;
}

// Call once per frame, after the game has read the input.
export function endFrame(input) {
  input.pressed.clear();
}
