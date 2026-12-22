# Cart Blanche | code map

Plain JavaScript modules. No build step: what is in `public/` is what runs.

| Path | What it does |
|---|---|
| `server.mjs` | Serves `public/`, and passes messages between players in a room at `/ws` |
| `public/js/main.js` | Game loop, cameras, matches, scoring, online state |
| `public/js/courses/` | The 90 holes, one file per course. `baked.js` is written by `npm run bake`; never edit it |
| `public/js/sim/builder.js` | The words holes are written in: `f` lane, `l` / `r` bend, `gap`, `disc`, `water`, `stomp`, `mover` |
| `public/js/sim/physics.js` | Ball movement |
| `public/js/sim/nav.js`, `brain.js` | How computer players find a line, and how badly each level misses (`TIERS`) |
| `public/js/game/driver.js`, `terrain.js` | Driving the cart, and the ground it drives on |
| `public/js/game/net.js` | Online play, over the server or a Claude artifact's live room |
| `public/js/game/ui.js`, `input.js` | Screens, touch, mouse and keyboard |
| `public/js/gfx/` | Everything drawn. All models are made in code; there are no art files |
| `tools/solve.mjs` | Plays holes from the command line: `node tools/solve.mjs <course 0-4> <hole 1-18> <level 0-3> <tries>` |

## Rules

- `physics.js` must give the same result for the same hole, shot and clock on every device. Online shots are replayed, not sent frame by frame. No `Math.random` or `Date` in it.
- Moving obstacles read the shared clock only.
- After changing a hole: `npm run bake`, `npm test`, then look at it in the game.
- A new version changes the holes for everyone, so two friends must be on the same version.
- `window.CB` is the running game, for debugging. `CB.step(dt)` advances it, `CB.freeze = true` stops the normal loop, `CB.api` has the actions.
- Names and messages from other players are text, never HTML.
