# Making a level

A level is one file, `src/levels/lNN.js`. It is a short recipe written with the helpers in `src/levels/kit.js` (read that file first, then `src/sim/things.js` for what each machine does and its options, then DESIGN.md).

```js
import { level } from './kit.js'
export default level({ id: 'l01', name: 'First Wind', world: 'bench', mat: 'bench', front: 'bench_edge', x1: 180, par: 75 }, b => {
  b.spawn(0); b.ground(-12, 30); const tin = b.prop('rusted_can', 9); b.on(tin, 'book_a_flat', 0.4); b.row(3, 8, 1); b.goal(170, 0, 1)
})
```
Meta: `id, name, world` (bench, kitchen, garden, attic, clock: decides models, room, music), optional `light` (another room picture and light, such as `night`), `mat` and `front` (surface names from `src/data/surfaces.json`), `x0, x1` (ends of the level), `fall` (height at which you are lost, default -7), `par` (seconds for the time medal), `dim` (0 to 1, darker), `view` (units of height shown, default 13), `music`.

## Numbers to build with (1 unit = 5 cm, the wren is 1.25 high and 0.84 wide)
| | |
|---|---|
| step climbed without jumping | 0.3 |
| tap jump | 1.6 high, 3.5 across |
| full jump | 3.1 high, 5.7 across |
| jump and flap | 5.0 high, 8.7 across |
| jump, flap, then glide to the end of the spring | 5.0 high, 12.4 across to the same level |
| comfortable for a first-time player | up to 2.6 high, gaps of 3 to 4.5; use the flap from level I's middle on; full glides only from the garden on |
| coil spring | 25 power: about 6.3 high, plus a flap |
| run | 8.5 units a second |
| headroom needed | 1.4 |

## What makes a level good here
- One idea, taught safely, then twisted, then tested, then a small surprise before the end. The table in DESIGN.md names the idea. Five or six distinct places, each recognisable by the big things in it, not a repeated pattern.
- 170 to 260 units long, 60 to 110 seconds for a good player who does not stop. Vary height: go up onto things, inside things, under things, down again. Give the eye a landmark (a big scanned thing) every 25 units or so.
- Real things in believable places: things stand on something, lean on something or hang from something. Books are stacked, tools lie where someone put them down. Nothing floats unless it hangs from a string, sticks out of a drawer, or is pushed by a machine. Never rows of identical blocks.
- 45 to 80 jewels. They show the way, draw jump arcs, and reward detours. Never a jewel that costs a certain dent. Small prizes in boxes (`b.box(skin, x, y, n)`).
- Three feathers per level, each a small secret: behind and above, under an overhang, at the end of a risky glide. All reachable, none by luck. Give the feather `way` points if the prover needs help: `const f = b.feather(x, y); f.way = [[x1, y1]]`.
- Winding posts (`b.post(x, y)`) every 45 to 60 units, on firm flat ground, never in reach of an enemy, just before hard parts. First-time players will fail; make trying again quick.
- A spare key (`b.sparekey`) once or twice, before the hardest part.
- Enemies have room and rhythm. Do not place one where you land blind. Nothing kills from off the screen: about 11 units are visible ahead.
- Paper notes (`b.note(x, y, 'Peck {peck} to turn a screw')`) only where something new is taught; at most five words or so on a line; use {move} {jump} {peck} {dive}. y is the middle of the note; keep it clear of the path, about 4 to 5 units up.
- Depth: put scenery props behind the path (`b.dress(id, x, y, z)` with z from -4 to -9, turned a little with `ry`), blurred cards further back (`b.card(id, x)`: ids and layers are in `src/data/cards/<world>.json`; use `far` every 12 to 20 units, `mid` between them, and two to five `fore` cards per level that slide past in front without hiding where you must look: never over a jump, an enemy or a landing). Scatter small things with `b.strew(kind, x0, x1, y, density)`: shavings, dust, crumbs, pebbles, screws, sugar, filings.
- `b.zone(x0, x1, { view: 16, up: 1.5, dark: .6 })` for wide views, tall climbs and dim places.
- Props are solid only as their boxes and outlines in `src/data/props.js` say (`hit`, `solid`, `top`, `size`, `note`). `flip: true` turns a thing round (left and right change places); `ry` turns it a little for looks only (keep under 12 degrees for boxes); `s` between .85 and 1.15.

## Learned from the first pictures
- The floor's front edge fills the bottom sixth of the picture, the bird stands about a quarter up. The room behind is always a soft photograph, so sharp real things between the bird and the room are what give the picture its richness: every screenful wants two to four of them (`b.dress` at z -4 to -9) plus the things she climbs, and a far card. An empty stretch of bench looks poor.
- Catalogue entries already know how deep to stand (`z`) when you use `b.prop`/`b.on`. Give `z` only for scenery (`b.dress`).
- `flip: true` turns a thing half round: lettered things may show their back. Notes in the catalogue say "do not flip" where it matters.
- Things on a string: `b.pendulum(x, y, { id, len })` hangs any catalogue prop from a wire; `skin: 'weight'` is a clock weight; `ride: true` gives a level board to stand on.
- `b.crumble(id, x, y, { s })`: 'biscuit' (s 1.4 to 1.9) in the kitchen, thin things elsewhere (note_cards, old plates, bark).
- Drawers: `b.prop('cabinet_shell_side', x, 0, { z: -15.9 })` with `b.mover('cabinet_drawer_side', { path: [[x + .5, y + 2.64], [x + 14, y + 2.64]], z: -4.85, speed, wait })` and the upper one at y + 11.24. Tops to stand on: 8.75 and 17.35 above the shell's foot.
- Clock wheels that mesh: `b.train({ x, y, size: 'l', turn: .03 }, { size: 'm', at: 35 }, { size: 's', at: -20 })` puts each next wheel so that the teeth meet and turns it the right way; `tick: 1` on the first makes the whole train jump once a second. Tip radii l 5.52, m 3.04, s 1.52, p .80. `ghost: true, z: -6` for wheels that are only seen. Lone wheels: `b.gear(x, y, r, { turn })`. Never let a wheel cut through a floor: hang it in a gap or behind.
- The sweeper is 7 wide and reaches 3.5 in front of its middle, the rat 2.3 in front and 6 behind. They speed up when you get far ahead and ease off when they are close.
- Boxes that break: skins matchbox, sugar, clod (only these three).
- Water needs a gap in the floor about 1.2 to 2.5 deep with the water a little below the floor: `b.water(x0, x1, y)` with x0, x1 just inside the two edges; falling in costs a fall.
- Budget for one level: at most 45 different props, 130 draws and 130,000 triangles in any picture (`shoot.mjs` prints them). Heavy ones are marked in the catalogue (`tris`, `kb`): dead_trunk, ship, fern_big, treasure_chest once each at most.

## Proof
1. `node tools/prove.mjs lNN` must say "finished". It plays by the real rules. If it does not finish: give better `b.route([x, y], ...)` points (feet positions, in order, one every 10 to 20 units, on the platforms you mean to be used, one where a screw must be pecked), or the level is too hard. It explores fast, so nothing it says takes a player's skill into account: you must judge fairness by the table above.
2. `node tools/prove.mjs lNN --feathers` must reach all three.
3. `node tools/plan.mjs lNN /tmp/tw/<you>/plan.jpg` draws the level from the side with the run in it. Look at it (Read): are there overlaps, things floating, dead ends, places to get stuck for ever (a pit you cannot leave must be below `fall`), ways to skip the whole level along the top?
4. `node tools/shoot.mjs lNN /tmp/tw/<you>/run.jpg 12` photographs the solved run in the real game (dev server on port 5205); `--at 38:3,52:0` puts the wren at places; `--one` keeps one full-size picture. Look hard: does it look like a photograph of a real place? Is the path clear at a glance? Is anything hidden by a fore card, sunk into the floor, or hanging in the air?

## Rules worth knowing
- Any edge up to 0.3 high is climbed without a jump, on blocks and on outlines alike, so a ramp whose low end lies that low is simply walked up.
- A dive is final until it lands or bounces.
- The first peck of a flight holds her up and carries her on; more pecks in the same flight only hit. So a gap can't be stretched with peck after peck.
- Her beak bites when it hits a screw: the lunge stops there, so she can turn a screw three times from one place, also from a small tin.
- Hot rings burn whoever runs over them. Give a waiting place in front of each hot stretch.
- A moving box that presses her against a wall costs a dent and sends her to the last firm ground.
- A chase starts again after a respawn, even if it had already ended. Spare keys come back too.
- The pause menu can take her back to the last winding post, so no ledge traps her for good. Still, do not build one.
- Lanterns and candles at night light what stands round them, with no work in the level. For any other flame: `b.lamp(x, y, z, strong)`.
- Plants in the garden sway and lean with `b.wind`.

## When a level or a rule has changed
- Prove it again with `--feathers`. A search that ran out of time (few tries, busy computer) is not a failed level: give it `--secs 300 --nodes 900000`. Levels VIII, X and XI need the most tries.
- The clock is too long for the prover. `node tools/clock/climb.mjs` plays the way up, `node tools/clock/fight.mjs` plays the fight with quick and clumsy players.
- `node tools/pars.mjs` collects the times for the medals (`npm run build` does it by itself).
- The attic levels are over the triangle budget in places (up to 180,000), but under 100 draws.
