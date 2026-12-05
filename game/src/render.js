// Farlight Survey — everything drawn: the star system, the ship, the HUD panels, the
// discovery log, the minimap and the title / end screens. One canvas, 1280 x 720
// logical pixels; the page scales it to the window. No images anywhere: every planet,
// star and ship is drawn from code.

import {
  ASTEROID_BELT, FONT, FONT_MONO, PALETTE, PLANETS, SOL_LIMIT, SOL_SECONDS,
  STAR, STATION, VIEW, WORLD,
} from './config.js';
import { planetPosition, stationPosition } from './world.js';

const TAU = Math.PI * 2;

/** Deterministic wobble for one planet's surface detail, from its index. */
function detailRand(planetIndex, i) {
  const s = Math.sin(planetIndex * 127.1 + i * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** The camera follows the ship, clamped so the view never leaves the charted system. */
export function cameraFor(state) {
  const ship = state.ship;
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, ship.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, ship.y - VIEW.height / 2));
  return { x, y };
}

function drawBackground(ctx, camera, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#070b1a');
  gradient.addColorStop(0.55, PALETTE.backdrop);
  gradient.addColorStop(1, '#0d0716');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Two soft nebulae, fixed in the world.
  for (const [nx, ny, nr, color] of [
    [420, 320, 420, 'rgba(64, 48, 140, 0.20)'],
    [1750, 1150, 480, 'rgba(20, 90, 110, 0.18)'],
    [1500, 260, 300, 'rgba(140, 50, 80, 0.12)'],
  ]) {
    const sx = nx - camera.x;
    const sy = ny - camera.y;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, nr);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - nr, sy - nr, nr * 2, nr * 2);
  }
}

function drawStars(ctx, state, camera) {
  for (const star of state.stars) {
    const sx = star.x - camera.x * star.layer;
    const sy = star.y - camera.y * star.layer;
    if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.twinkle);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#dfe9ff';
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, camera) {
  const sx = STAR.x - camera.x;
  const sy = STAR.y - camera.y;
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, STAR.radius * 3.4);
  glow.addColorStop(0, 'rgba(255, 190, 60, 0.55)');
  glow.addColorStop(0.45, 'rgba(255, 140, 20, 0.18)');
  glow.addColorStop(1, 'rgba(255, 140, 20, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - STAR.radius * 3.4, sy - STAR.radius * 3.4, STAR.radius * 6.8, STAR.radius * 6.8);
  const core = ctx.createRadialGradient(sx - 12, sy - 12, 4, sx, sy, STAR.radius);
  core.addColorStop(0, '#fffbe8');
  core.addColorStop(0.6, PALETTE.starCore);
  core.addColorStop(1, '#ff9d00');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sx, sy, STAR.radius, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HELIOS PRIME', sx, sy + STAR.radius + 18);
}

function drawOrbitRings(ctx, camera) {
  ctx.strokeStyle = 'rgba(140, 170, 210, 0.16)';
  ctx.lineWidth = 1;
  for (const planet of PLANETS) {
    ctx.beginPath();
    ctx.arc(STAR.x - camera.x, STAR.y - camera.y, planet.orbit, 0, TAU);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(242, 201, 76, 0.10)';
  ctx.beginPath();
  ctx.arc(STAR.x - camera.x, STAR.y - camera.y, ASTEROID_BELT.orbit, 0, TAU);
  ctx.stroke();
}

function drawPlanetSurface(ctx, planet, index, x, y, time) {
  const r = planet.radius;
  const base = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  base.addColorStop(0, planet.color);
  base.addColorStop(1, planet.deep);
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.clip();
  if (planet.detail === 'bands') {
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(40,20,60,0.25)';
      ctx.fillRect(x - r, y - r + (i * r * 2) / 5, r * 2, r * 0.32);
    }
    ctx.strokeStyle = 'rgba(230, 200, 255, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230, 200, 255, 0.35)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, 0, TAU);
    ctx.stroke();
  } else {
    for (let i = 0; i < 6; i += 1) {
      const a = detailRand(index, i) * TAU;
      const d = detailRand(index, i + 20) * r * 0.55;
      const px = x + Math.cos(a) * d;
      const py = y + Math.sin(a) * d;
      const pr = r * (0.16 + detailRand(index, i + 40) * 0.22);
      if (planet.detail === 'lava') {
        ctx.fillStyle = 'rgba(255, 220, 120, 0.85)';
        ctx.beginPath();
        ctx.arc(px, py, pr * 0.5, 0, TAU);
        ctx.fill();
      } else if (planet.detail === 'frost') {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = planet.detail === 'dunes' ? 'rgba(120, 80, 30, 0.35)' : 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, TAU);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  // Thin atmosphere rim.
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
}

function drawPlanets(ctx, state, camera) {
  for (let i = 0; i < state.planets.length; i += 1) {
    const planet = state.planets[i];
    const pos = planetPosition(planet, state.time);
    const x = pos.x - camera.x;
    const y = pos.y - camera.y;
    if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) continue;
    drawPlanetSurface(ctx, planet, i, x, y, state.time);
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = planet.surveyed ? PALETTE.data : PALETTE.text;
    ctx.fillText(planet.name.toUpperCase(), x, y - planet.radius - 8);
    ctx.font = `11px ${FONT_MONO}`;
    ctx.fillStyle = planet.surveyed ? PALETTE.data : PALETTE.muted;
    ctx.fillText(
      planet.surveyed ? '✓ SURVEYED' : `${planet.kind} — press E in range`,
      x, y + planet.radius + 16,
    );
  }
}

function drawStation(ctx, state, camera) {
  const pos = stationPosition(state.time);
  const x = pos.x - camera.x;
  const y = pos.y - camera.y;
  if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(x - 3, y - 3, 6, 6);
  ctx.fillRect(x - 22, y - 2, 10, 4);
  ctx.fillRect(x + 12, y - 2, 10, 4);
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('FARLIGHT STATION', x, y - 26);
  ctx.font = `11px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('dock here to refuel + sell data', x, y + 30);
}

function drawAnomalies(ctx, state, camera) {
  for (const anomaly of state.anomalies) {
    const x = anomaly.x - camera.x;
    const y = anomaly.y - camera.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) continue;
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 2.4);
    ctx.strokeStyle = `rgba(255, 209, 102, ${0.35 + pulse * 0.4})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, anomaly.radius + 6 + pulse * 5, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    if (anomaly.kind === 'derelict freighter') {
      ctx.fillRect(x - 14, y - 4, 28, 8);
      ctx.fillRect(x - 6, y - 10, 12, 20);
    } else if (anomaly.kind === 'ice comet') {
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(190, 230, 255, 0.7)';
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 6);
      ctx.lineTo(x - 42, y + 26);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x, y - 12);
      ctx.lineTo(x + 10, y + 8);
      ctx.lineTo(x - 10, y + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = anomaly.surveyed ? PALETTE.data : '#ffd166';
    ctx.fillText(anomaly.name.toUpperCase(), x, y - anomaly.radius - 14);
    ctx.font = `11px ${FONT_MONO}`;
    ctx.fillStyle = anomaly.surveyed ? PALETTE.data : PALETTE.muted;
    ctx.fillText(anomaly.surveyed ? '✓ SURVEYED' : anomaly.kind, x, y + anomaly.radius + 18);
  }
}

function drawAsteroids(ctx, state, camera) {
  for (const rock of state.asteroids) {
    const x = rock.x - camera.x;
    const y = rock.y - camera.y;
    if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = rock.ore > 0 ? '#8a7a5f' : '#4a4238';
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      const rr = rock.radius * (0.75 + 0.25 * Math.sin(i * 2.3 + rock.wobble));
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    if (rock.ore > 0) {
      ctx.fillStyle = PALETTE.ore;
      ctx.font = `10px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText('ORE', x, y + rock.radius + 11);
    }
  }
}

function drawShip(ctx, state, camera) {
  const ship = state.ship;
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 14 + Math.sin(state.time * 42) * 5;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flicker - 10, 0);
    flame.addColorStop(0, '#ffe08a');
    flame.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flicker - 8, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe9f5';
  ctx.strokeStyle = '#5a7ea6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.arc(4, 0, 3.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Soft glow so the ship reads at a glance.
  ctx.fillStyle = 'rgba(79, 195, 247, 0.12)';
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, TAU);
  ctx.fill();
}

function drawParticles(ctx, state, camera) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - camera.x - p.size / 2, p.y - camera.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawScanRing(ctx, state, camera) {
  if (!state.scanTarget) return;
  const target = state.scanTarget;
  let pos;
  let radius;
  if (target.kind === 'planet') {
    const planet = state.planets[target.index];
    pos = planetPosition(planet, state.time);
    radius = planet.radius;
  } else {
    const anomaly = state.anomalies[target.index];
    pos = { x: anomaly.x, y: anomaly.y };
    radius = anomaly.radius;
  }
  const x = pos.x - camera.x;
  const y = pos.y - camera.y;
  const ring = radius + 14 + Math.sin(state.time * 6) * 3;
  ctx.strokeStyle = PALETTE.scanRing;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, ring, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(126, 224, 163, 0.3)';
  ctx.beginPath();
  ctx.arc(x, y, ring, 0, TAU);
  ctx.stroke();
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.scanRing;
  ctx.fillText(`SCANNING… ${Math.floor(state.scanProgress * 100)}%`, x, y - ring - 10);
}

function drawNavLine(ctx, state, camera) {
  if (!state.navTarget) return;
  let pos;
  if (state.navTarget.kind === 'planet') pos = planetPosition(state.planets[state.navTarget.index], state.time);
  else if (state.navTarget.kind === 'station') pos = stationPosition(state.time);
  else pos = { x: state.anomalies[state.navTarget.index].x, y: state.anomalies[state.navTarget.index].y };
  const sx = state.ship.x - camera.x;
  const sy = state.ship.y - camera.y;
  const tx = pos.x - camera.x;
  const ty = pos.y - camera.y;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.target;
  ctx.beginPath();
  ctx.arc(tx, ty, 4, 0, TAU);
  ctx.fill();
}

/** The discovery banner, shown briefly under the HUD after a scan completes. */
function drawToast(ctx, state) {
  if (!state.toast || state.time >= state.toast.until) return;
  const text = state.toast.text;
  ctx.font = `700 15px ${FONT}`;
  const w = ctx.measureText(text).width + 36;
  const x = (VIEW.width - w) / 2;
  const y = 72;
  ctx.fillStyle = 'rgba(10, 26, 18, 0.92)';
  ctx.fillRect(x, y, w, 34);
  ctx.strokeStyle = PALETTE.data;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, 34);
  ctx.fillStyle = PALETTE.data;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, y + 22);
}

/** Top bar: title, sol clock, objective, fuel bar and resource figures. */
function drawHud(ctx, state) {
  const ship = state.ship;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.width, 58);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 58.5);
  ctx.lineTo(VIEW.width, 58.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('FARLIGHT SURVEY', 16, 25);
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.muted;
  const solsLeft = Math.max(0, SOL_LIMIT - state.sol + 1);
  const secondsLeft = Math.max(0, Math.ceil(SOL_SECONDS - state.solClock));
  ctx.fillText(`SOL ${state.sol}/${SOL_LIMIT}  ·  ${secondsLeft}s left this sol  ·  ${solsLeft} sol${solsLeft === 1 ? '' : 's'} left`, 16, 45);

  ctx.textAlign = 'center';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(`SURVEYED ${state.surveyedCount}/${state.surveyTotal}`, VIEW.width / 2, 25);
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('scan every planet + anomaly before the window closes', VIEW.width / 2, 45);

  // Fuel bar, hull and resources, right side. Short labels, so nothing runs off the edge.
  const barX = VIEW.width - 330;
  ctx.textAlign = 'left';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillStyle = ship.fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel;
  ctx.fillText(`FUEL ${Math.floor(ship.fuel)}`, barX, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(barX + 64, 12, 110, 12);
  ctx.fillStyle = ship.fuel < 25 ? PALETTE.fuelLow : PALETTE.fuel;
  ctx.fillRect(barX + 64, 12, 110 * (ship.fuel / 100), 12);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`HULL ${Math.floor(ship.hull)}%`, barX + 184, 22);
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.fillText(`ORE ${ship.ore}  ·  DATA ${ship.data}  ·  ${ship.credits} CR  ·  SCORE ${state.score}`, barX, 44);
}

/** Bottom-left discovery log: the last entries, newest at the bottom. */
function drawLog(ctx, state) {
  const x = 14;
  const y = VIEW.height - 158;
  const w = 400;
  const h = 144;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.textAlign = 'left';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText('▸ DISCOVERY LOG', x + 12, y + 20);
  ctx.font = `12px ${FONT_MONO}`;
  const entries = state.log.slice(-5);
  if (entries.length === 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('No discoveries yet — fly to a planet and hold E to scan.', x + 12, y + 46);
  }
  entries.forEach((entry, i) => {
    ctx.fillStyle = i === entries.length - 1 ? PALETTE.text : PALETTE.muted;
    const line = `SOL ${entry.sol}  ${entry.text}`;
    ctx.fillText(line.length > 58 ? line.slice(0, 57) + '…' : line, x + 12, y + 46 + i * 20);
  });
}

/** Bottom-right minimap of the whole system, with a hint line under it. */
function drawMinimap(ctx, state) {
  const w = 220;
  const h = 150;
  const x = VIEW.width - w - 14;
  const y = VIEW.height - h - 14;
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.textAlign = 'left';
  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('STAR CHART', x + 10, y + 16);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(x + STAR.x * sx, y + STAR.y * sy, 5, 0, TAU);
  ctx.fill();
  for (const planet of state.planets) {
    const pos = planetPosition(planet, state.time);
    ctx.fillStyle = planet.surveyed ? PALETTE.data : planet.color;
    ctx.beginPath();
    ctx.arc(x + pos.x * sx, y + pos.y * sy, planet.surveyed ? 4 : 3, 0, TAU);
    ctx.fill();
  }
  for (const anomaly of state.anomalies) {
    ctx.fillStyle = anomaly.surveyed ? PALETTE.data : '#ffd166';
    ctx.fillRect(x + anomaly.x * sx - 2, y + anomaly.y * sy - 2, 4, 4);
  }
  const station = stationPosition(state.time);
  ctx.strokeStyle = '#9fd8ff';
  ctx.strokeRect(x + station.x * sx - 3, y + station.y * sy - 3, 6, 6);
  // The ship, always visible on the chart.
  const shipX = x + state.ship.x * sx;
  const shipY = y + state.ship.y * sy;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 4, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 7, 0, TAU);
  ctx.stroke();
  // View rectangle.
  const camera = cameraFor(state);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x + camera.x * sx, y + camera.y * sy, VIEW.width * sx, VIEW.height * sy);
  ctx.font = `11px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  ctx.fillText('W thrust · A/D steer · S brake · E scan · SPACE mine · click a body to fly there · P pause', VIEW.width / 2, VIEW.height - 10);
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(title, VIEW.width / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `16px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW.width / 2, 262 + i * 28);
  });
}

function drawTitle(ctx, state) {
  drawOverlay(ctx, 'FARLIGHT SURVEY', [
    'You are the survey pilot of the Farlight Expedition, charting the Helios Prime system.',
    'Scan all 6 planets and 3 anomalies before the 12-sol window closes.',
    'Thrust with W, steer with A / D, brake with S. Hold E near a body to scan it.',
    'Hold SPACE near an asteroid to mine ore. Dock at Farlight Station to refuel and sell data.',
    'Click any planet or anomaly on the chart to autopilot there.',
    '',
    '— Press ENTER to launch —',
  ], PALETTE.accent);
}

function drawEnd(ctx, state) {
  const ship = state.ship;
  const lines = state.won
    ? [
        `Every world and wonder of Helios Prime is on the chart. Final score ${state.score}.`,
        `Surveyed ${state.surveyedCount}/${state.surveyTotal}  ·  Ore ${ship.ore}  ·  Credits ${ship.credits}`,
        '',
        '— Press R to survey again —',
      ]
    : [
        `${state.message}. Final score ${state.score}.`,
        `Surveyed ${state.surveyedCount}/${state.surveyTotal}  ·  Ore ${ship.ore}  ·  Credits ${ship.credits}`,
        '',
        '— Press R to try again —',
      ];
  drawOverlay(ctx, state.won ? 'SURVEY COMPLETE' : state.message, lines, state.won ? PALETTE.data : PALETTE.fuelLow);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3, 6, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 24);
}

/** Draw one frame. `screen` is 'title', 'play' or 'over'; `paused` adds the pause veil. */
export function render(ctx, state, screen, paused) {
  const camera = cameraFor(state);
  drawBackground(ctx, camera, state.time);
  drawStars(ctx, state, camera);
  drawOrbitRings(ctx, camera);
  drawStar(ctx, camera);
  drawAsteroids(ctx, state, camera);
  drawStation(ctx, state, camera);
  drawPlanets(ctx, state, camera);
  drawAnomalies(ctx, state, camera);
  drawNavLine(ctx, state, camera);
  drawParticles(ctx, state, camera);
  drawShip(ctx, state, camera);
  drawScanRing(ctx, state, camera);
  if (screen !== 'title') {
    drawHud(ctx, state);
    drawToast(ctx, state);
    drawLog(ctx, state);
    drawMinimap(ctx, state);
  }
  if (screen === 'title') drawTitle(ctx, state);
  if (screen === 'over') drawEnd(ctx, state);
  if (paused && screen === 'play') drawPaused(ctx);
}
