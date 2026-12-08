# Pocket Derby

A five-a-side top-down soccer game that runs entirely from static files: the Amber Foxes take on the Teal Herons in two 60-second halves under the lights, with passing, pressing, charged shots that lift off the grass, sprint stamina, diving goalkeepers, a celebrating crowd and confetti when the ball crosses the line. Everything — the pitch, the kits, the crowd and the whistle, kick and cheer sounds — is drawn and synthesised in code; the game loads no network resources at all.

## Controls

- **Move** — WASD or arrow keys. You control the Fox nearest the ball (gold ring, stamina bar underneath).
- **Sprint** — hold Shift. Sprinting drains stamina; ease off to recover it.
- **Pass** — tap Space to find the best-placed teammate in your direction, or click anywhere on the pitch to pass toward that spot.
- **Shoot** — hold Space to charge a shot (watch the power meter), release to strike. A harder shot flies faster and rises higher.
- **Pause** — P. **Restart after full time** — R. **Kick off** — Enter.

## Play locally

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step and no internet connection needed.

[![Pocket Derby](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Pocket Derby rank](https://make.fun/badge/best-soccer-game-20261207-1600/Han-1413141/make-fun-soccer-game/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Pocket Derby reward](https://make.fun/badge/best-soccer-game-20261207-1600/Han-1413141/make-fun-soccer-game/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
