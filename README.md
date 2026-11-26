# Nusa Sky Run

Pilot the original Cendrawasih-7 propeller plane through eight glowing gates over a volcanic archipelago at dawn. Manage your throttle, fuel and airframe, skim the lagoons, and return to Nusa Coast for a gentle runway landing. Every island, aircraft part and sound is generated locally; there is no build step or network dependency.

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/RINO1975/makefun-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/RINO1975/makefun-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

## Run

Use Node 22.18 or later: `node serve.ts`, then open http://localhost:8080 in desktop Chrome. All runtime files live under `game/`; any static HTTP server can serve that folder. ES modules need HTTP rather than a `file:` URL.

## Controls

| Input | Action |
| --- | --- |
| Enter or click | Start |
| W / Up, S / Down | Climb, descend |
| A / Left, D / Right | Bank left, right; banking turns the aircraft |
| Shift / Control | Increase / decrease throttle |
| Mouse movement | Gentle pitch and roll assistance |
| C | Near / far chase camera |
| P | Pause / resume |
| M | Mute / unmute |
| R | Restart the sortie |

Fly through the numbered gates in order and in their approach direction. Each gate awards 100 points and 5 fuel. A successful landing awards 500 points plus three points per second remaining from a four-minute target; remaining fuel earns ten points per percent. Cross the threshold with level wings, aligned with the strip, under 162 km/h and descending slower than 3.5 m/s. On the final approach, reduce throttle with Control toward 15–25%, aim for 125–145 km/h, descend toward the near threshold and ease the nose up just before the wheels touch. Reduce power to idle on the runway. A stall drops the nose; an empty tank still allows a glide. Moving focus away automatically pauses a live flight. Keyboard controls need no mouse input. A hard touchdown can damage the plane or cause a bounce. Damage at 100 ends the flight.

## Verify

Run `node verify.mjs` for renderer-free scene, flight, instrument, keyboard, capture-framing and local-reference checks. It uses only Node and the vendored three.js module. These checks cannot establish WebGL appearance, shader compilation, audio playback or real browser handling.

## Capture and hand-in

`shots.json` lists four deterministic capture URLs; `?shot=title` also shows the parked aircraft. Poses freeze the live world and mission state until R starts a normal sortie. The fixed world seed is identical on every load. `screenshots/` holds four real 1280 × 720 browser renders of this game's own code (each under 256 KiB, unedited): 1-cover.jpg, 2-rings.jpg, 3-landing.jpg and 4-vista.jpg. Run `MAKEFUN_OUTPUT_DIR=out node main.ts` to package; the official dossier library embeds the screenshots and writes `out/dossier.json`.

This game, its art, names and synthesised WebAudio sounds are original, with three.js 0.160.0 vendored under `game/vendor/`. MIT licensed. No other library is used.
