# Floodlight Cup — 7v7 Arcade Soccer

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/sensuals/floodlight-cup-soccer-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/sensuals/floodlight-cup-soccer-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 7v7 arcade soccer game that plays offline in a desktop browser
from plain static files. You are the red team, attacking right, in a cup run
of quarterfinal, semifinal and a floodlit final.

## How it plays

- Shape the move instead of chasing the ball: passes travel to a runner's
  feet, the through-ball bends into space ahead of a sprinting teammate
  (hold U and watch the arc), and a held shot rises over the keeper or
  over the bar (hold K, release to shoot). Completed passes string into a
  move chain drawn on the pitch: three passes load the shot by 15%, four
  by 20%, five by 25%, and the strike flies truer off a shaped move.
- Pressing, stamina and three named formations (2-2-2, 3-1-2, 2-3-1,
  switch with T) reward building an attack. A live press readout reports
  the pressure on the carrier and the space behind the defensive line in
  metres, the defensive line is drawn on the pitch, and a formation switch
  slides the side to its new shape behind ghost markers that show where
  each player is heading. The goalkeeper cuts the angle,
  dives at the ball's future position, catches soft shots and parries hard
  ones wide.
- Corners, throw-ins, goal kicks and free kicks from slide-tackle fouls
  restart play. The clock runs to 90:00 and a drawn cup tie goes to a
  penalty shootout, five kicks each with sudden death. The full-time
  report lists the scorers, match statistics, top player ratings, a shot
  map and a touch heatmap, and a cup win advances you to the next round.
  A tactical radar tracks both shapes live, goals keep their shot trail
  on screen as a replay, and the floodlit final is rain-slick: ground
  passes skid on and first touches spill further. Three difficulties:
  Rookie, Pro, Legend.

Controls: WASD or arrow keys move, Shift sprints, the mouse aims, J or a
click passes, U plays the through-ball, K charges a shot, L tackles (hold
for a slide), Q switches player, T changes formation, P pauses, R restarts.

## Run it

```
node serve.ts
```

then open http://localhost:8080. The hand-in program is `main.ts` (Node 22,
standard library only): it copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the vendored make.fun library.

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/` — the playable game: `index.html` plus one ES module per job
  under `game/src/` (pitch, teams, ball, physics, AI, match flow, input,
  HUD, rendering, sound, screenshot scenes).
- `screenshots/` — four real renders of the game: the semifinal attack,
  the goal, the floodlit corner, and full time.
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged.

An entry for the make.fun bounty
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600).
MIT licensed.
