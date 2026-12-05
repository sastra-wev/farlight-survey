// Farlight Survey — the game loop: wires input, world and renderer together, owns the
// title / play / over screens, click-to-fly targeting, pause and restart, and the
// ?shot= scenes used for screenshots (a staged world, frozen, so the frame is exact).

import { STEP, VIEW } from './config.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { sfx, unlockAudio } from './audio.js';
import {
  EVENT_DOCKED, EVENT_HIT, EVENT_LOSE, EVENT_MINED, EVENT_SCAN_DONE, EVENT_WIN,
  bodyScreenPosition, createWorld, logDiscovery, planetPosition, stationPosition,
  stepWorld,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');

const input = createInput(canvas);
let state = createWorld(seed);
let screen = 'title';
let paused = false;
let frozen = false; // a staged ?shot= frame: drawn, never stepped

/** Keep the 16:9 canvas fitted to the window without stretching it. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function startGame() {
  state = createWorld(seed);
  screen = 'play';
  paused = false;
  logDiscovery(state, 'Launched from Farlight Station — the Helios Prime survey begins.');
  logDiscovery(state, 'Mission: scan 6 planets and 3 anomalies before Sol 12 ends.');
  sfx.scanDone();
}

function endGame() {
  screen = 'over';
  if (state.won) sfx.win();
  else sfx.lose();
}

if (shotName) {
  const staged = stageShot(shotName, seed);
  state = staged.state;
  screen = staged.screen;
  frozen = true;
  if (screen === 'play' && state.log.length === 0) {
    logDiscovery(state, 'Launched from Farlight Station — the Helios Prime survey begins.');
  }
}

/** Turn a click on the canvas into a navigation target, or clear the target. */
function pickTargetAt(clickX, clickY) {
  // Convert the click from canvas pixels to world pixels via the camera.
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW.width / rect.width;
  const scaleY = VIEW.height / rect.height;
  const px = clickX * scaleX;
  const py = clickY * scaleY;
  // The renderer centres the camera on the ship; recompute it the same way.
  const camX = Math.max(0, Math.min(2200 - VIEW.width, state.ship.x - VIEW.width / 2));
  const camY = Math.max(0, Math.min(1500 - VIEW.height, state.ship.y - VIEW.height / 2));
  const wx = px + camX;
  const wy = py + camY;
  const within = (x, y, r) => Math.hypot(wx - x, wy - y) < r + 26;
  const station = stationPosition(state.time);
  if (within(station.x, station.y, 20)) return { kind: 'station', index: 0 };
  for (let i = 0; i < state.planets.length; i += 1) {
    const pos = planetPosition(state.planets[i], state.time);
    if (within(pos.x, pos.y, state.planets[i].radius)) return { kind: 'planet', index: i };
  }
  for (let i = 0; i < state.anomalies.length; i += 1) {
    const a = state.anomalies[i];
    if (within(a.x, a.y, a.radius)) return { kind: 'anomaly', index: i };
  }
  return null;
}

function handleEvents(events) {
  if (events & EVENT_SCAN_DONE) sfx.scanDone();
  if (events & EVENT_MINED) sfx.mined();
  if (events & EVENT_DOCKED) sfx.docked();
  if (events & EVENT_HIT) sfx.hit();
  if (events & EVENT_WIN) endGame();
  if (events & EVENT_LOSE) endGame();
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;

  if (input.startPressed && screen === 'title') startGame();
  if (input.restartPressed && (screen === 'over' || screen === 'play')) {
    state = createWorld(seed);
    screen = 'play';
    paused = false;
    logDiscovery(state, 'Launched from Farlight Station — the Helios Prime survey begins.');
  }
  if (input.pausePressed && screen === 'play') paused = !paused;
  if (input.clickX !== null && screen === 'play' && !paused) {
    const picked = pickTargetAt(input.clickX, input.clickY);
    state.navTarget = picked;
    input.navTarget = picked;
    unlockAudio();
  }
  input.consumePresses();

  if (!frozen && screen === 'play' && !paused) {
    input.poll();
    accumulator += elapsed;
    while (accumulator >= STEP) {
      const events = stepWorld(state, input, STEP);
      handleEvents(events);
      accumulator -= STEP;
      if (state.over) break;
    }
  }
  if (screen === 'play' && state.over) screen = 'over';
  render(ctx, state, screen, paused);
}

window.addEventListener('keydown', unlockAudio);
window.addEventListener('mousedown', unlockAudio);
requestAnimationFrame(frame);

// Handle for the screenshot harness and for debugging: the live state, read-only.
window.__farlight = {
  get state() { return state; },
  get screen() { return screen; },
  get frozen() { return frozen; },
};
