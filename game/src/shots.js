// Farlight Survey — the screenshot scenes behind ?shot=cover|scan|far|title. Each one
// plays the real rules forward from a fresh world for a fixed stretch, steered by a
// simple autopilot (turn toward the nearest unscanned body, thrust when lined up, hold
// still to scan, mine a rock when one drifts close), so the frame is what a real game
// looks like a few minutes in, and the same seed always gives the same frame.

import { MINE, SCAN, STEP } from './config.js';
import { createWorld, stepWorld, planetPosition, stationPosition } from './world.js';

const TAU = Math.PI * 2;
const SAMPLE = STEP;

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest body worth flying to: an unscanned planet or anomaly, or the station when fuel runs low. */
function pickTarget(state) {
  const ship = state.ship;
  if (ship.fuel < 30) return { kind: 'station', index: 0 };
  let best = null;
  let bestDistance = Infinity;
  for (let i = 0; i < state.planets.length; i += 1) {
    if (state.planets[i].surveyed) continue;
    const pos = planetPosition(state.planets[i], state.time);
    const d = distance(ship.x, ship.y, pos.x, pos.y);
    if (d < bestDistance) { bestDistance = d; best = { kind: 'planet', index: i, pos }; }
  }
  for (let i = 0; i < state.anomalies.length; i += 1) {
    if (state.anomalies[i].surveyed) continue;
    const a = state.anomalies[i];
    const d = distance(ship.x, ship.y, a.x, a.y);
    if (d < bestDistance) { bestDistance = d; best = { kind: 'anomaly', index: i, pos: { x: a.x, y: a.y } }; }
  }
  return best;
}

/** One autopilot step: steer, thrust, scan and mine toward the chosen target. */
function autopilotStep(state) {
  const ship = state.ship;
  const target = pickTarget(state);
  const input = { thrust: false, turn: 0, brake: false, scan: false, mine: false, autopilot: false };
  if (!target) return input;
  const pos = target.kind === 'station' ? stationPosition(state.time) : target.pos;
  const range = target.kind === 'station' ? 100 : SCAN.range;
  const dist = distance(ship.x, ship.y, pos.x, pos.y);
  const want = Math.atan2(pos.y - ship.y, pos.x - ship.x);
  const diff = wrapAngle(want - ship.angle);
  const speed = Math.hypot(ship.vx, ship.vy);

  if (state.scanTarget) {
    // Hold position while the scan channel fills.
    input.scan = true;
    input.brake = speed > 40;
    return input;
  }
  if (dist < range + 20 && target.kind !== 'station') {
    input.scan = true;
    input.brake = speed > 30;
    return input;
  }
  input.turn = Math.abs(diff) < 0.12 ? 0 : (diff > 0 ? 1 : -1);
  if (Math.abs(diff) < 0.55 && dist > range + 40) input.thrust = true;
  if (dist < range + 120 && speed > 160) input.brake = true;
  // Mine a rock we drift past while en route.
  if (!input.thrust) {
    for (const rock of state.asteroids) {
      if (rock.ore > 0 && distance(ship.x, ship.y, rock.x, rock.y) < MINE.range + rock.radius) {
        input.mine = true;
        break;
      }
    }
  }
  return input;
}

/** Run the autopilot for `seconds` of game time (or until `stopWhen` says stop). */
function runAutopilot(state, seconds, stopWhen) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (state.over) break;
    stepWorld(state, autopilotStep(state), SAMPLE);
    if (stopWhen && stopWhen(state)) break;
  }
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * cover: mid-game, a few discoveries logged, ship near a planet.
 * scan:  mid-scan of the ringed giant Iri, channel half full.
 * far:   late game, most targets surveyed, ship out past the belt.
 * title: fresh world, title screen.
 */
export function stageShot(name, seed = 1) {
  const state = createWorld(seed);
  if (name === 'title') return { state, screen: 'title' };

  if (name === 'scan') {
    runAutopilot(state, 240, (s) => s.surveyedCount >= 3);
    // Now fly to Iri (index 5) and hold the scan channel half full.
    for (let i = 0; i < 4000; i += 1) {
      if (state.over) break;
      const ship = state.ship;
      if (ship.fuel < 25 && !state.scanTarget) {
        // Top up at the station first, or the ship would drift short of Iri.
        stepWorld(state, autopilotStep(state), SAMPLE);
        continue;
      }
      const iri = planetPosition(state.planets[5], state.time);
      const dist = distance(ship.x, ship.y, iri.x, iri.y);
      const input = { thrust: false, turn: 0, brake: false, scan: false, mine: false, autopilot: false };
      if (state.scanTarget) {
        input.scan = true;
        input.brake = Math.hypot(ship.vx, ship.vy) > 30;
        stepWorld(state, input, SAMPLE);
        if (state.scanProgress >= 0.55) break;
        continue;
      }
      if (dist < SCAN.range + state.planets[5].radius) {
        input.scan = true;
        stepWorld(state, input, SAMPLE);
        continue;
      }
      const want = Math.atan2(iri.y - ship.y, iri.x - ship.x);
      const diff = wrapAngle(want - ship.angle);
      input.turn = Math.abs(diff) < 0.12 ? 0 : (diff > 0 ? 1 : -1);
      if (Math.abs(diff) < 0.55) input.thrust = true;
      if (dist < 260 && Math.hypot(ship.vx, ship.vy) > 150) input.brake = true;
      stepWorld(state, input, SAMPLE);
    }
    return { state, screen: 'play' };
  }

  if (name === 'far') {
    runAutopilot(state, 420, (s) => s.surveyedCount >= 6);
    return { state, screen: 'play' };
  }

  // cover: a solid mid-game frame.
  runAutopilot(state, 150, (s) => s.surveyedCount >= 3);
  return { state, screen: 'play' };
}
