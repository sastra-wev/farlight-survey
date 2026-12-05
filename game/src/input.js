// Farlight Survey — keyboard and mouse input. One object, read fresh every frame by
// the game loop: held keys, a click to pick a navigation target, and pause/restart.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    thrust: false,
    turn: 0,
    brake: false,
    scan: false,
    mine: false,
    autopilot: false,
    pausePressed: false,
    restartPressed: false,
    startPressed: false,
    clickX: null,
    clickY: null,
  };

  const down = (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    keys.add(event.key.toLowerCase());
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') input.pausePressed = true;
    if (event.key === 'r' || event.key === 'R') input.restartPressed = true;
    if (event.key === 'Enter') input.startPressed = true;
  };
  const up = (event) => keys.delete(event.key.toLowerCase());

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.clickY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });

  /** Refresh the held-key state. Call once per frame, before stepWorld. */
  input.poll = () => {
    input.thrust = keys.has('w') || keys.has('arrowup');
    input.brake = keys.has('s') || keys.has('arrowdown');
    const left = keys.has('a') || keys.has('arrowleft');
    const right = keys.has('d') || keys.has('arrowright');
    input.turn = (right ? 1 : 0) - (left ? 1 : 0);
    input.scan = keys.has('e');
    input.mine = keys.has(' ');
    input.autopilot = input.navTarget !== undefined && input.navTarget !== null;
  };

  /** The navigation target the player clicked (set by main.js after hit-testing). */
  input.navTarget = null;

  /** Clear one-shot presses after the loop has read them. */
  input.consumePresses = () => {
    input.pausePressed = false;
    input.restartPressed = false;
    input.startPressed = false;
    input.clickX = null;
    input.clickY = null;
  };
  return input;
}
