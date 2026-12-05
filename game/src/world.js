// Farlight Survey — the world: the star system, the survey ship, the resources, the
// discovery log and the win/lose rules. Pure simulation, no drawing and no input here:
// step(state, input, dt) advances everything by dt seconds and returns event flags.

import {
  ANOMALIES, ASTEROID_BELT, MINE, PLANETS, SCAN, SHIP, SOL_LIMIT, SOL_SECONDS,
  STAR, STATION, WORLD,
} from './config.js';
import { createRandom, range } from './random.js';

export const EVENT_SCAN_DONE = 1;
export const EVENT_MINED = 2;
export const EVENT_DOCKED = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;
export const EVENT_HIT = 32;

const TAU = Math.PI * 2;

function planetPosition(planet, time) {
  const a = planet.angle + planet.speed * time;
  return {
    x: STAR.x + Math.cos(a) * planet.orbit,
    y: STAR.y + Math.sin(a) * planet.orbit,
  };
}

function stationPosition(time) {
  const a = 0.9 + 0.11 * time;
  return {
    x: STAR.x + Math.cos(a) * STATION.orbitRadius,
    y: STAR.y + Math.sin(a) * STATION.orbitRadius,
  };
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

/** Build a fresh world from a seed. The ship starts docked at Farlight Station. */
export function createWorld(seed = 1) {
  const random = createRandom(seed);
  const asteroids = [];
  for (let i = 0; i < ASTEROID_BELT.count; i += 1) {
    const a = random() * TAU;
    const r = ASTEROID_BELT.orbit + range(random, -ASTEROID_BELT.width / 2, ASTEROID_BELT.width / 2);
    asteroids.push({
      x: STAR.x + Math.cos(a) * r,
      y: STAR.y + Math.sin(a) * r,
      radius: range(random, 9, 18),
      ore: MINE.orePerRock,
      spin: range(random, -0.6, 0.6),
      angle: random() * TAU,
      wobble: range(random, 0, TAU),
    });
  }
  const stars = [];
  for (let i = 0; i < 260; i += 1) {
    stars.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      size: range(random, 0.6, 2.2),
      twinkle: range(random, 0, TAU),
      layer: random() < 0.5 ? 0.25 : 0.6,
    });
  }
  const station = stationPosition(0);
  return {
    seed,
    time: 0,
    sol: 1,
    solClock: 0,
    ship: {
      x: station.x + 40,
      y: station.y + 30,
      vx: 0,
      vy: 0,
      angle: -0.6,
      fuel: SHIP.fuelMax,
      hull: SHIP.hullMax,
      ore: 0,
      data: 0,
      credits: 0,
      thrusting: false,
    },
    planets: PLANETS.map((p) => ({ ...p, surveyed: false })),
    anomalies: ANOMALIES.map((a) => ({ ...a, surveyed: false })),
    asteroids,
    stars,
    particles: [],
    log: [],
    scanTarget: null, // { kind: 'planet'|'anomaly', index } while a scan is running
    scanProgress: 0,
    toast: null, // { text, until } — the discovery banner, shown briefly after a scan
    navTarget: null, // { kind, index } set by clicking a body on the map
    docked: true,
    lastHitAt: -10, // seconds: asteroid bumps only hurt once per cooldown
    surveyedCount: 0,
    surveyTotal: PLANETS.length + ANOMALIES.length,
    score: 0,
    over: false,
    won: false,
    message: '',
  };
}

export function logDiscovery(state, text) {
  state.log.push({ sol: state.sol, text });
  if (state.log.length > 40) state.log.shift();
}

export function surveyedTotal(state) {
  return state.planets.filter((p) => p.surveyed).length
    + state.anomalies.filter((a) => a.surveyed).length;
}

function bodyPosition(state, kind, index) {
  if (kind === 'planet') return planetPosition(state.planets[index], state.time);
  if (kind === 'station') return stationPosition(state.time);
  const a = state.anomalies[index];
  return { x: a.x, y: a.y };
}

function spawnParticles(state, x, y, count, color, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * TAU;
    const v = speed * (0.4 + Math.random() * 0.8);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.6, maxLife: 1.1, color, size: 1.5 + Math.random() * 2.5,
    });
  }
  if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
}

function finishScan(state) {
  const target = state.scanTarget;
  if (!target) return 0;
  let events = EVENT_SCAN_DONE;
  if (target.kind === 'planet') {
    const planet = state.planets[target.index];
    planet.surveyed = true;
    state.ship.data += planet.data;
    const pos = planetPosition(planet, state.time);
    spawnParticles(state, pos.x, pos.y, 26, '#7ee0a3', 120);
    logDiscovery(state, `Scanned ${planet.name} — ${planet.kind}. Data +${planet.data}.`);
  } else {
    const anomaly = state.anomalies[target.index];
    anomaly.surveyed = true;
    state.ship.data += anomaly.data;
    spawnParticles(state, anomaly.x, anomaly.y, 30, '#ffd166', 140);
    logDiscovery(state, `Scanned ${anomaly.name} — ${anomaly.kind}. Data +${anomaly.data}.`);
  }
  state.scanTarget = null;
  state.scanProgress = 0;
  state.surveyedCount = surveyedTotal(state);
  const foundName = target.kind === 'planet'
    ? state.planets[target.index].name
    : state.anomalies[target.index].name;
  state.toast = { text: `DISCOVERY — ${foundName} surveyed!`, until: state.time + 3 };
  state.score = state.ship.credits + state.ship.data * 2 + state.surveyedCount * 50 + state.ship.ore;
  if (state.surveyedCount >= state.surveyTotal && !state.over) {
    state.over = true;
    state.won = true;
    state.message = 'SURVEY COMPLETE';
    logDiscovery(state, `All ${state.surveyTotal} targets surveyed. The Farlight chart is complete!`);
    events |= EVENT_WIN;
  }
  return events;
}

/**
 * Advance the world by dt seconds. `input` is { thrust, turn, brake, scan, mine,
 * autopilot } from input.js. Returns event flags for sounds and screens.
 */
export function stepWorld(state, input, dt) {
  if (state.over) return 0;
  let events = 0;
  state.time += dt;
  state.solClock += dt;
  if (state.solClock >= SOL_SECONDS) {
    state.solClock -= SOL_SECONDS;
    state.sol += 1;
    if (state.sol > SOL_LIMIT) {
      state.over = true;
      state.won = false;
      state.message = 'SURVEY WINDOW CLOSED';
      logDiscovery(state, `Sol ${SOL_LIMIT} ended with ${state.surveyedCount}/${state.surveyTotal} targets surveyed.`);
      return EVENT_LOSE;
    }
    logDiscovery(state, `Sol ${state.sol} begins — ${state.surveyTotal - state.surveyedCount} targets left to survey.`);
  }

  const ship = state.ship;
  const station = stationPosition(state.time);
  const dockDistance = distance(ship.x, ship.y, station.x, station.y);

  // Docking: near the station the ship refuels, its hull is patched, and its data is
  // sold for credits.
  if (dockDistance < STATION.dockRange) {
    if (!state.docked) {
      state.docked = true;
      events |= EVENT_DOCKED;
      logDiscovery(state, 'Docked at Farlight Station — refuelling.');
    }
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + STATION.refuelPerSecond * dt);
    if (ship.hull < SHIP.hullMax) {
      ship.hull = Math.min(SHIP.hullMax, ship.hull + 12 * dt);
      if (ship.hull >= SHIP.hullMax) logDiscovery(state, 'Hull repairs complete at Farlight Station.');
    }
    if (ship.data > 0) {
      const sold = ship.data;
      ship.credits += sold * STATION.creditPerData;
      ship.data = 0;
      logDiscovery(state, `Sold ${sold} survey data at the station. Credits +${sold * STATION.creditPerData}.`);
      state.score = ship.credits + ship.data * 2 + state.surveyedCount * 50 + ship.ore;
    }
  } else if (dockDistance > STATION.dockRange + 30) {
    state.docked = false;
  }

  // Steering and thrust. The autopilot (mouse click) steers toward navTarget.
  let turn = input.turn;
  let thrust = input.thrust;
  if (input.autopilot && state.navTarget) {
    const target = bodyPosition(state, state.navTarget.kind, state.navTarget.index);
    const want = Math.atan2(target.y - ship.y, target.x - ship.x);
    const diff = wrapAngle(want - ship.angle);
    turn = Math.abs(diff) < 0.15 ? 0 : (diff > 0 ? 1 : -1);
    const dist = distance(ship.x, ship.y, target.x, target.y);
    const range = state.navTarget.kind === 'station' ? STATION.dockRange : SCAN.range;
    thrust = Math.abs(diff) < 0.6 && dist > range + 30;
    if (dist < range + 40) {
      thrust = false;
      if (state.navTarget.kind !== 'station') input.scan = true;
    }
  }

  ship.angle = wrapAngle(ship.angle + turn * SHIP.turnRate * dt);
  ship.thrusting = false;
  if (thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
    if (Math.random() < 0.6) {
      state.particles.push({
        x: ship.x - Math.cos(ship.angle) * 16,
        y: ship.y - Math.sin(ship.angle) * 16,
        vx: -Math.cos(ship.angle) * 90 + (Math.random() - 0.5) * 30,
        vy: -Math.sin(ship.angle) * 90 + (Math.random() - 0.5) * 30,
        life: 0.35, maxLife: 0.35, color: '#ffb347', size: 2,
      });
    }
  }
  if (input.brake) {
    ship.vx *= Math.max(0, 1 - 2.4 * dt);
    ship.vy *= Math.max(0, 1 - 2.4 * dt);
  }
  // Gentle drag and a speed cap, then integrate.
  ship.vx *= Math.max(0, 1 - SHIP.drag * dt);
  ship.vy *= Math.max(0, 1 - SHIP.drag * dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // Soft bounce off the edge of the charted system.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 40) { ship.x = WORLD.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 40) { ship.y = WORLD.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // The comet drifts across the system.
  const comet = state.anomalies[1];
  comet.x += comet.driftX * dt;
  comet.y += comet.driftY * dt;
  if (comet.x < 120 || comet.x > WORLD.width - 120) comet.driftX *= -1;
  if (comet.y < 120 || comet.y > WORLD.height - 120) comet.driftY *= -1;

  // Asteroids tumble; a bump costs hull and slows the ship. A short cooldown plus
  // pushing the ship clear of the rock keeps one bump from logging over and over.
  for (const rock of state.asteroids) {
    rock.angle += rock.spin * dt;
    rock.wobble += dt;
    if (rock.ore > 0 && distance(ship.x, ship.y, rock.x, rock.y) < shipRadius() + rock.radius) {
      const overlap = shipRadius() + rock.radius - distance(ship.x, ship.y, rock.x, rock.y);
      const pushX = (ship.x - rock.x) / (distance(ship.x, ship.y, rock.x, rock.y) || 1);
      const pushY = (ship.y - rock.y) / (distance(ship.x, ship.y, rock.x, rock.y) || 1);
      ship.x += pushX * (overlap + 2);
      ship.y += pushY * (overlap + 2);
      if (state.time - state.lastHitAt > 2.5) {
        state.lastHitAt = state.time;
        ship.hull = Math.max(0, ship.hull - 6);
        ship.vx *= 0.6;
        ship.vy *= 0.6;
        events |= EVENT_HIT;
        logDiscovery(state, 'Hull scrape on an asteroid — hull -6.');
        if (ship.hull <= 0) {
          state.over = true;
          state.won = false;
          state.message = 'SHIP LOST';
          return EVENT_LOSE;
        }
      }
      break;
    }
  }

  // Mining: hold Space near a rock to chip ore off it.
  if (input.mine) {
    for (const rock of state.asteroids) {
      if (rock.ore > 0 && distance(ship.x, ship.y, rock.x, rock.y) < MINE.range + rock.radius) {
        rock.ore -= 1;
        ship.ore += 1;
        state.score = ship.credits + ship.data * 2 + state.surveyedCount * 50 + ship.ore;
        events |= EVENT_MINED;
        if (rock.ore === 0) logDiscovery(state, 'Mined an asteroid dry. Ore +8 from that rock.');
        break;
      }
    }
  }

  // Scanning: hold E near an unsurveyed body; the scan channel fills, then completes.
  if (state.scanTarget) {
    const target = state.scanTarget;
    const pos = bodyPosition(state, target.kind, target.index);
    const body = target.kind === 'planet' ? state.planets[target.index] : state.anomalies[target.index];
    const radius = target.kind === 'planet' ? body.radius : body.radius;
    if (!body.surveyed && distance(ship.x, ship.y, pos.x, pos.y) < SCAN.range + radius) {
      state.scanProgress += dt / SCAN.seconds;
      if (state.scanProgress >= 1) events |= finishScan(state);
    } else {
      state.scanTarget = null;
      state.scanProgress = 0;
    }
  } else if (input.scan) {
    for (let i = 0; i < state.planets.length; i += 1) {
      const planet = state.planets[i];
      if (planet.surveyed) continue;
      const pos = planetPosition(planet, state.time);
      if (distance(ship.x, ship.y, pos.x, pos.y) < SCAN.range + planet.radius) {
        state.scanTarget = { kind: 'planet', index: i };
        state.scanProgress = 0;
        break;
      }
    }
    if (!state.scanTarget) {
      for (let i = 0; i < state.anomalies.length; i += 1) {
        const anomaly = state.anomalies[i];
        if (anomaly.surveyed) continue;
        if (distance(ship.x, ship.y, anomaly.x, anomaly.y) < SCAN.range + anomaly.radius) {
          state.scanTarget = { kind: 'anomaly', index: i };
          state.scanProgress = 0;
          break;
        }
      }
    }
  }

  // Particles age out.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  return events;
}

function shipRadius() {
  return SHIP.radius;
}

/** Where a body is right now, for the renderer and the click picker. */
export function bodyScreenPosition(state, kind, index) {
  return bodyPosition(state, kind, index);
}

export { planetPosition, stationPosition, wrapAngle };
