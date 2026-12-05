# Farlight Survey

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sastra-wev/farlight-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sastra-wev/farlight-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

You are the survey pilot of the Farlight Expedition, charting the Helios Prime
system before the 12-sol survey window closes.

Pilot a survey ship with real inertia and thrust, scan all 6 planets and 3
anomalies, mine ore from the asteroid belt, and dock at Farlight Station to
refuel and sell your survey data. Fuel and time make every route a decision —
fly too far, too fast, and you will be drifting when the window closes.

## How to play

- **W** thrust · **A / D** steer · **S** brake
- **E** (hold) scan a planet or anomaly in range
- **SPACE** (hold) mine an asteroid in range
- **Click** any planet, anomaly or the station to autopilot there
- **P** pause · **R** restart

## Run it

Serve `game/` with any static server and open `index.html` — no build step, no
network requests, everything is drawn and synthesised in code.

Hand it in the make.fun way:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/config.js` — tuning, palette, planets, anomalies
- `game/src/random.js` — seeded random for a repeatable system
- `game/src/world.js` — simulation: ship, scanning, mining, docking, log, win/lose
- `game/src/input.js` — keyboard + mouse
- `game/src/render.js` — canvas drawing: system, ship, HUD, log, minimap, screens
- `game/src/audio.js` — WebAudio bleeps, synthesised in code
- `game/src/shots.js` — screenshot scenes (real sim, autopilot)
- `game/src/main.js` — game loop and screens
