# Tin Wren: design and contracts

An original run-and-jump platform game for the browser. You are a small wind-up tin bird in a clockmaker's house. The great clock has stopped: its wheels are scattered through the house and garden. At toy size you cross the workbench, the kitchen, the garden and the attic, bring the wheels back, climb into the clock, face the wooden Cuckoo who took them, and start time again.

**Look.** Close-up photography of real things. Scanned objects, real materials, soft window light, lens blur behind and in front, colours a little dull and natural. Never cartoon, never neon, no glow outlines, no plastic "3D render" look, no emoji, nothing that looks machine-made. If a thing would not pass as a photograph of a toy on a real bench, it is not finished.

**Originality.** Nothing recognisable from any existing game: no question blocks, floating bricks, pipes to enter, mushrooms, flagpoles, shells, moustaches, spinning gold coins, or copied level shapes, sounds or tunes. Real brands and logos are not shown (invented labels on Poly Haven scans are fine).

## Scale and axes
- 1 unit = 5 cm. +x right (the way you travel), +y up, +z towards the player. The play plane is z = 0.
- The wren is 1.4 units tall (7 cm). The view is about 13 units tall. The camera has a 28 degree lens and looks 8 degrees down.
- A model's origin is the bottom centre of its box unless a pivot is named.
- True sizes: a hammer is 6 units long, a tin of beans 3 tall, a suitcase 12 wide. Do not rescale things by more than about 15 percent.

## Folders (each worker writes only its own files)
| Path | What |
|---|---|
| `tools/lists/<group>.json` | recipe for `tools/pack.mjs build` |
| `src/data/props/<group>.json`, `src/data/props.js` | measured catalogue (made by the tool) |
| `public/a/p/*.glb` | scanned props |
| `public/a/c/*.glb` | characters and machines (made parts with pivots) + `src/data/cast/<name>.json` |
| `public/a/t/*.webp`, `src/data/surfaces.json` | tiling ground materials |
| `public/a/bg/*.webp`, `public/a/env/*.hdr` | blurred room panoramas, lighting |
| `public/a/k/*.webp`, `src/data/cards/<world>.json` | pre-blurred pictures of props for the background and the foreground |
| `public/a/s/*.m4a`, `public/a/m/*.m4a`, `src/data/sounds.json` | sounds, music |
| `tools/credits/<group>.md` | one line per source: name, author, link, licence, what was changed |
| `/tmp/tw/...` | raw downloads and scratch work (never inside the project) |

Tools: `node tools/get.mjs model|texture|hdri <id> [res]` (cached download), `node tools/pack.mjs list <id>`, `node tools/pack.mjs build tools/lists/<group>.json [ids]`, `node tools/look.mjs out.jpg <prop ids>` or `--file x.glb` (pictures; look at them with Read). Blender 4.5 as a Python module: `/tmp/tw/blend/v/bin/python -I script.py` (`import bpy`). Image work in Python: `/tmp/dc/venv/bin/python -I` (numpy, pillow, opencv).

## Weight
The whole game must feel light. Props: 600 to 3,500 triangles, one or two materials, colour picture 1024 for things over 5 units, 512 for smaller, normal and roughness at half that. Sets that share a picture go in one file with `parts`. Aim under 150 KB per prop file, under 3.5 MB per world. Characters under 6,000 triangles.

## Prop catalogue entry
`{ file, part?, rot:[deg], off:[x,y,z], size:[w,h,d], hit:"solid"|"top"|"none", solid:[[x0,y0,x1,y1],...], top:[[x,y],...], world:[...], note }`
- `solid`: blocks from all sides, stands on top. `top`: you can jump up through it and stand on its outline (for thin, round or irregular things). `none`: scenery only.
- Boxes and outline are in the prop's own space, bottom centre at 0,0. Fix the automatic ones by hand in the recipe (`"solid"`, `"top"`, `"hit"`) wherever the picture shows the outline missing the real shape by more than 0.15 units.
- `variants` turn the same file another way (standing, lying, tipped).

## Characters and machines (`public/a/c`)
Rigid parts, moved by code. Every moving part is its own node; the node's origin is its pivot; at rest every node has identity rotation and scale. Characters face +x. `src/data/cast/<name>.json` lists `{ size, parts:{name:{pivot:[x,y,z]}}, axes, notes, tris, kb }`.

| File | Parts | Size |
|---|---|---|
| `wren` | body, head, jaw, wing_l, wing_r, tail, leg_l, leg_r, foot_l, foot_r (child of its leg), key | 1.4 tall |
| `beetle` | body, shell_l, shell_r, leg_1..leg_6, key | 1.5 long, 0.9 tall |
| `frog` | body, leg_l, leg_r, key | 1.3 long |
| `spider` | body, leg_1..leg_8 | 1.1 wide body, 2 with legs |
| `moth` | body, wing_l, wing_r | 1.8 span |
| `sweeper` | body, brush_l, brush_r, lamp | 7 wide, 1.9 tall |
| `cuckoo` | body, head, beak_top, beak_low, wing_l, wing_r, tail; `arm` (one scissor lattice cell, separate) | 5 long |
| `rat` | skinned scan with clips `run`, `sniff`, `rear` | true size |
| `post` | base, key (the checkpoint: a winding stand) | 2.2 tall |
| `wheel_1`..`wheel_4` | wheel (goal: lost clock wheels, four designs) | 2.4 across |
| `jewel` | jewel (ruby watch bearing in a brass setting, under 250 triangles) | 0.45 |
| `feather` | feather (stamped tin feather, three hidden in each level) | 0.9 |
| `spare_key` | key (mends one dent) | 0.8 |
| `spring` | coil (stretches in y), cap | 1.2 tall, 1.4 wide |
| `screw` | screw, plate (peck it to turn it) | 1 across |
| `burner` | ring (glows, own material `hot`), pan | 3.6 across |
| `matchbox`, `sugar`, `clod` | whole + shard_1..shard_5 (break when struck) | about 1 |
| `biscuit` | biscuit (crumbles) | 1.5 wide |
| `ruler` | ruler (seesaws, bridges) | 6 x 0.12 x 0.8 |
| `marble` | marble | 0.9 |
| `gears` | gear_s 3, gear_m 6, gear_l 11 across, pinion 1.6, escape 5 | brass, 0.5 thick |
| `pendulum` | rod, bob | 14 long |
| `weight`, `chain`, `bell`, `striker` | clock insides | |
| `dial` | face (enamel, Roman numerals), hand_hour, hand_minute, rim | 20 across |

## Moves (fixed 120 steps a second)
Run 8.5 units/s. Jump 3.2 high, about 5.5 across; one flap in the air adds about 1.9 height; holding jump glides (falls 3 units/s for about 1.2 s): in all up to 12 across. Peck: a short lunge that knocks enemies away, turns screws and breaks boxes. Dive: down in the air, straight down beak first; breaks things, beats enemies, bounces. Landing on an enemy bounces you and stuns it. Three dents and the spring runs down; you wake at the last winding post. A fall costs one dent and puts you back on the last safe ground.

## Levels
The level map is a clock dial: twelve hours, twelve levels, then the clock itself.
| Hour | World | Name | Idea |
|---|---|---|---|
| I | Workbench | First Wind | learning to move among books, tins and tools |
| II | Workbench | Tool Street | mousetraps, tin beetles, screws that open the way |
| III | Workbench | The Long Drawer | climbing the tool chest, sliding drawers, marbles |
| IV | Kitchen | Breakfast | crumbling biscuits, jumping frogs, cups and cans |
| V | Kitchen | Hot Plates | stove rings that heat and cool, steam that lifts you |
| VI | Kitchen | The Sweeper | the robot cleaner chases you across the floor |
| VII | Garden | Wet Grass | drips, stones, moss, watering can |
| VIII | Garden | The Potting Table | pots, seesaws, planters, wind |
| IX | Garden | Moth Light | evening, a lantern, moths, long glides |
| X | Attic | Trunks | suitcases, crates, hanging spiders |
| XI | Attic | The Toy Shelf | chessmen, the ship, the radio, spring toys |
| XII | Attic | Shadow of the Rat | something large is up here too |
| | The Clock | The Great Clock | wheels, weights and the pendulum, then the Cuckoo |
