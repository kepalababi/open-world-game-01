# Emberfall Vale — The Lantern Road

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/kepalababi/open-world-game-01/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/kepalababi/open-world-game-01/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An original open-world game that plays offline in a desktop browser from its
own static files — no library, no network request, no build step. You are the
new Lanternkeeper of Emberfall Vale: the four lantern shrines that guard the
road have gone dark, and Elder Maren of Lanternford needs them lit again
before the wolves own the night.

## The world

One continuous vale, 4800 × 3600, crossed on foot or on horseback:

- **Five biomes** — Emberfall Meadow, Pinehollow Wood, the Amber Dunes,
  Frostspire Peaks and Mirror Lake, each with its own ground, trees, rocks
  and gatherables.
- **The Lantern Road** — a dirt loop with lantern posts linking every shrine,
  drawn on the minimap and as a gold dashed route on the full map (**M**),
  with named landmarks: Lanternford village, the Old Watchtower, the Sunken
  Ruin, Twin Falls and the Trapper's Camp.
- **A living village** — Elder Maren, Bram the smith, Sella the fisher, Wren
  the healer and Pip the stablehand, with houses, chimney smoke and glowing
  windows after dark.
- **Day, night and weather** — a full day-night cycle with dawn, dusk,
  fireflies and lantern glow, plus passing rain showers. Wolves get bolder
  and faster after dark.

## How to play

| Key | Action |
| --- | --- |
| Enter | Start / continue dialog |
| WASD or arrows | Walk the vale |
| Shift | Sprint (stamina) |
| E | Talk, gather, fish, open chests, light shrines |
| F | Mount / dismount your horse, Ember |
| Space | Swing at wolves |
| M | Full map with the Lantern Road route |
| H | Drink a potion |

**Main quest:** speak with Elder Maren, ride the road and light the four
shrines — Pinehollow, Amber Dunes, Frostspire and Mirror Lake — then return
to Lanternford for the Lanternkeeper ending and your score.

**Side quests:** 5 ember shards for Bram, 3 lake fish for Sella, 4 moonherbs
for Wren. Along the way you can chop wood, mine stone and ember ore, pick
herbs, fish the shore ripples, loot five landmark chests, and drive off wolf
packs for coins. Fall in the wilds and Wren drags you home — lit shrines
stay lit.

The HUD keeps health, stamina, coins, potions, the clock, your current biome,
the quest tracker with distance to the objective, your inventory and a
minimap on screen at all times, with an objective marker and edge arrow so
you never lose the road.

## Run it

Open `game/index.html` in desktop Chrome, or serve the folder:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

Screenshot poses used for the entry: `?shot=title`, `?shot=village`,
`?shot=map`, `?shot=shrine`.

## Layout

- `main.ts` — Node 22 entry program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via the vendored library.
- `vendor/makefun-game.ts` — the make.fun kit library, copied unchanged.
- `game/` — the playable game: `index.html`, `style.css`, and ES modules in
  `game/src/` (`logic.js` pure rules, `world.js` the map and its people,
  `render.js` the painterly canvas world, `ui.js` HUD/map/dialog/screens,
  `audio.js` a tiny WebAudio synth, `main.js` loop and interactions).
- `screenshots/` — four real renders of the running game at 1280 × 800.
- `test-logic.mjs` — headless checks for the rules and world data
  (`node test-logic.mjs`, 13 tests).

## License

MIT — see [LICENSE](LICENSE).
