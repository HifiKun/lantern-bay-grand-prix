# Lantern Bay Grand Prix

![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/HifiKun/lantern-bay-grand-prix/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/HifiKun/lantern-bay-grand-prix/reward.svg)

An original sunset kart racer built for [make.fun](https://make.fun): eight karts
race three laps of a lantern-lit coastal circuit — Festival Straight, the Lantern
S-bends, the Harbor Climb, the Moon Gate sweeper and the Market hairpins — rendered
with a pseudo-3D segment road in plain canvas. No libraries, no image or audio
files, no network requests: every kart, lantern, palm and noodle stall is drawn in
code, and every sound is synthesized with WebAudio.

## Race systems

- **Grid start** with countdown lights against seven named rivals (Mira, Juno,
  Sable, Pico, Wren, Otto, Lux) whose AI changes lanes, avoids traps and
  rubber-bands to keep the pack honest but beatable.
- **Item boxes** grant an Ember Chili boost, a Tide Bubble shield that bumps
  rivals and eats one trap, or a Moon Peel you drop behind you; trailing karts
  draw stronger items.
- **Drift charging**: hold Shift while steering, release for a mini-boost.
- **Boost pads** and **lantern tokens** (every five tokens triggers a boost).
- Off-road verges slow you down, kart bumps cost speed, and the HUD tracks
  position, lap, race time, standings, item, speed, drift charge and a live
  minimap. The finish shows a podium, full classification, best lap and tokens.

## Controls

| Input | Action |
| --- | --- |
| ← → or A / D | Steer |
| ↑ or W | Accelerate (gentle auto-accelerate also runs) |
| ↓ or S | Brake |
| Space | Use item |
| Shift + steer | Drift, release for boost |
| P / R / M | Pause / restart / mute |
| Mouse | Click to start, hold left/right side to steer, click centre for item |

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static file server. The entry program
`main.ts` copies `game/` and `screenshots/` to the output directory and writes
the judge's `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game staged with `?shot=start|play|end`
(see `shots.json`). MIT licensed.
