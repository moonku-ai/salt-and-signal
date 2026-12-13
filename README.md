# Salt & Signal — Lanterns of the Drowned Coast

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game in vanilla HTML/CSS/JS — no libraries, no network, no build step.
The Rustfleet is drowning the coast road, lantern by lantern. Lead five tide-wardens
(Warden, Lantern Keeper, Tide Caller, Gull Archer, Crab Knight) across three flooded
battlefields against Captain Verdigris and her crew.

## How it plays

- **Initiative turn order** — every unit acts on its own speed, shown in the turn-order bar.
- **Move + act** each turn: blue tiles are reachable (terrain costs movement), red outlines are attackable foes.
- **Combat forecast** — hover any enemy to preview damage, hit chance, cover and counterattack before committing.
- **Terrain that changes the plan** — shallows slow you, reefs guard (+1 DEF, 20% cover), kelp hides (30% cover),
  high rock extends range and accuracy, lantern shrines heal and can be lit to win map II.
- **Class abilities** paid with energy: Shield Wall taunt, Kindle heal, Riptide shove, Pinning Shot root,
  Crab Knight counter-stance — and the Rustfleet answers with hooks, scatter fire, static coils and broadsides.
- **Campaign** — three maps with objectives (rout, light both shrines, sink the captain), level-ups between battles,
  win/lose screens, retry, synthesized WebAudio SFX and sea-shanty arpeggio.
- **Controls** — mouse, or keyboard: arrows/WASD cursor, Enter confirm, A attack, Q ability, Space end turn.

## Run it

Serve `game/` with any static server and open `index.html`, e.g. `python3 -m http.server --directory game`.
Screenshot staging states: `?shot=cover`, `?shot=shrine`, `?shot=boss`, `?shot=kindle`.

## Layout

- `game/index.html` — page shell and HUD panels
- `game/src/config.js` — terrain table and unit classes
- `game/src/maps.js` — the three-battle campaign
- `game/src/state.js` — game state, initiative queue, Dijkstra movement ranges
- `game/src/combat.js` — forecast, attacks, counterattacks, abilities
- `game/src/ai.js` — Rustfleet target/position/ability AI
- `game/src/render.js` — canvas board, overlays, unit silhouettes
- `game/src/audio.js` — WebAudio-synthesised sound
- `game/src/main.js` — turn flow, input, HUD, overlays
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`, writes `dossier.json`

MIT licensed. Built for the make.fun turn-based tactics bounty.
