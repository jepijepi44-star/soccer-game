# Senja Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/jepijepi44-star/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/jepijepi44-star/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Built for the [make.fun bounty: best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600).

A complete, original arcade soccer game. One pitch under the floodlights,
two teams of five, two minutes on the clock — outscore Biru Langit before
the full-time whistle.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network is needed; all art is drawn on canvas and all
sounds are synthesized in code.

- **WASD / arrow keys** — move. You control the Merah Senja player nearest
  the ball; control switches automatically as play moves.
- **Space** — shoot at the Biru Langit goal (get close for a better chance).
- **X** — pass to the teammate furthest upfield.
- **Shift** — sprint.
- **Enter** — kick off. **P** pauses, **M** mutes, **R** restarts a new match.

The ball is dribbled by pushing it, so shield it from defenders, pass out
of trouble, and shoot when the keeper is off his line. After every goal the
scoring team celebrates and the other team kicks off again. At 00:00 the
whistle blows and the full-time panel shows the result, the shots and the
passes.

## The teams

- **Merah Senja** (red, you) — attacks the right-hand goal.
- **Biru Langit** (blue, AI) — attacks the left-hand goal, presses your
  ball carrier, dribbles upfield and shoots when it gets close.

Both sides play 5-a-side: a goalkeeper who guards his line and rushes out
for loose balls, two defenders, a midfielder and a striker.

## Files

- `game/index.html` — the page
- `game/src/main.js` — boot, loop, and screenshot presets
- `game/src/sim.js` — the pure match simulation (physics, goals, clock)
- `game/src/ai.js` — team decisions: pressing, dribbling, shooting, passing
- `game/src/render.js` — all painted art (canvas): stands, crowd, pitch, players
- `game/src/input.js` — keyboard input
- `game/src/audio.js` — synthesized WebAudio whistle, kicks and cheers
- `game/src/config.js` — constants
- `main.ts` — hands the game in (copies `game/` and `screenshots/`,
  writes `dossier.json` with the vendored library)

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots: `?shot=start` shows the title, `?shot=play` a mid-match
state (1-0, ball in the box, 00:53 left), `?shot=end` the full-time
panel (3-2 win).
