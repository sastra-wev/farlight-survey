// Farlight Survey — every tuning number, colour and world definition in one place.
// The star system is a fixed 2200 x 1500 world; the renderer follows the ship with a
// camera, so no rule below depends on the screen size. The canvas itself is 1280 x 720.

export const WORLD = { width: 2200, height: 1500 };
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One sol lasts this many seconds of play; the survey window is SOL_LIMIT sols. */
export const SOL_SECONDS = 75;
export const SOL_LIMIT = 12;

export const SHIP = {
  radius: 14,
  turnRate: 3.4, // radians per second
  thrust: 260, // px per second squared
  drag: 0.12, // gentle space drag per second, keeps top speed sane
  maxSpeed: 340,
  fuelMax: 100,
  fuelBurn: 2.4, // fuel per second of thrust
  hullMax: 100,
};

export const SCAN = {
  range: 150, // must be this close to a body to scan it
  seconds: 1.4, // channel time for a full scan
  dataPlanet: 12, // data a planet scan yields
  dataAnomaly: 20, // data an anomaly scan yields
};

export const MINE = {
  range: 70, // must be this close to an asteroid to mine it
  orePerRock: 8,
};

export const STATION = {
  orbitRadius: 170,
  dockRange: 100,
  refuelPerSecond: 45,
  creditPerData: 5,
};

/** The star at the middle of the system. */
export const STAR = { x: 1100, y: 750, radius: 72 };

/** Planets, in order out from the star. angle is the starting angle on the orbit. */
export const PLANETS = [
  { name: 'Thale', kind: 'ocean world', radius: 26, orbit: 230, speed: 0.055, angle: 0.6, color: '#3f8fd2', deep: '#1d4e89', detail: 'seas', data: 12 },
  { name: 'Vark', kind: 'volcanic world', radius: 22, orbit: 350, speed: 0.042, angle: 2.4, color: '#c65a2e', deep: '#7a2f14', detail: 'lava', data: 12 },
  { name: 'Mire', kind: 'swamp world', radius: 24, orbit: 490, speed: 0.033, angle: 4.2, color: '#6da34a', deep: '#33501f', detail: 'marsh', data: 12 },
  { name: 'Keth', kind: 'ice world', radius: 28, orbit: 650, speed: 0.026, angle: 1.1, color: '#bfe3ea', deep: '#6d9aa8', detail: 'frost', data: 12 },
  { name: 'Solm', kind: 'desert world', radius: 30, orbit: 810, speed: 0.021, angle: 5.3, color: '#d9a45b', deep: '#8a5f28', detail: 'dunes', data: 12 },
  { name: 'Iri', kind: 'ringed giant', radius: 52, orbit: 960, speed: 0.016, angle: 3.5, color: '#c9a0d8', deep: '#7a5a94', detail: 'bands', data: 12 },
];

/** Fixed survey anomalies: derelict, comet and a stray signal. The comet drifts. */
export const ANOMALIES = [
  { name: 'Kestrel Wreck', kind: 'derelict freighter', x: 320, y: 300, radius: 20, data: 20 },
  { name: 'Comet Asha', kind: 'ice comet', x: 1850, y: 420, radius: 18, data: 20, driftX: -14, driftY: 9 },
  { name: 'Signal 7-Alpha', kind: 'unknown signal', x: 1920, y: 1180, radius: 20, data: 20 },
];

export const ASTEROID_BELT = { orbit: 565, width: 90, count: 26 };

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(10, 16, 30, 0.82)',
  panelBorder: '#2c4a6e',
  text: '#e8f1f8',
  muted: '#8fa8bf',
  accent: '#ffd166',
  fuel: '#4fc3f7',
  fuelLow: '#ff6b5e',
  ore: '#f2c94c',
  data: '#7ee0a3',
  credit: '#ffd166',
  ship: '#e8f1f8',
  flame: '#ffb347',
  scanRing: '#7ee0a3',
  target: '#ffd166',
  starCore: '#fff3c4',
  starGlow: '#ff9d00',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_MONO = '"Cascadia Mono", "SF Mono", Consolas, monospace';
