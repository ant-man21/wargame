# CLAUDE.md

Phone war game. Vite + TypeScript, no runtime dependencies, all art drawn in code, one self-contained `dist/index.html`. Same conventions as the owner's other games (`beachvball`, `footballgame`, `fishmon`); `src/looks/px.ts` was copied from `beachvball`. The owner tests on a phone and tunes by feel.

## What the owner asked for
- **More Total War than Bannerlord or TABS**: units in formation that you command with your fingers. Simplified for a phone, but the player has real control. Mobile first.
- Roguelike, insurmountable odds. A run: field battles, capturing forts, defending counter-strikes. Between battles things happen: weapons, more arrows, resources, captains, generals, skills, reinforcements, repositioning, setbacks. A separate mode: hold a hill or fort for as long as you can.
- v0 is one working battle. v0.1 is about five battles, then a siege.
- Setting: leaning Shogun 2 (guns, spears, bows, swords, cavalry). It feels like Japan, could be medieval, and leans to fantasy to explore.
- **The look is woodblock**, and it should be a style the game owns. Pixel was a close second; it's parked for later, maybe for another game: keep it working, don't build on it.
- **Two views**: from above for orders, down on the field for watching in between. The whole game must be playable from above, so that view has to stay sharp and easy to read.
- 500 men in command, 1,000 at the peak.
- Japan for now, but keep it loose enough to unlock other campaigns later, with other places and styles.
- They like Fishmon's fishing screens (painted, seen from the side, like a point-and-click adventure). A candidate for what happens between battles.
- They worry about screen space: keep buttons few and the field clear.
- **They play with one finger.** Everything has to work that way; two fingers are only a shortcut. In the first version they lost badly at 500 men, did better at 1,000, and upset their own orders by accident. They asked for a way to deselect, an even fight, and for their play to be recorded so the game can be tuned from it. In their first recorded battle they tapped a unit and then the ground, expecting it to go there, so that's a move now. They start by tapping several units on the field, so taps add up; a second tap drops one.
- After two even fights at 500 men with nine units (both lost, the second one close) they said that's about the most they can control, and wondered if that's limiting. So nine units is the limit: an army gets stronger by better or bigger units and reserves, not by more to command.
- They chose their own army: one massive unit of spears, two of swords, two of archers, one of cavalry (`YOURS`). No guns and no general. The enemy still has the first army (`MATCH`), and `NINE` keeps it for comparing.

## Status
v0: one battle you can play ("Hold the hill"), at 500 or 1,000 men, even or outnumbered. The controls were reworked after the owner's first go; waiting for their next battles. Next is v0.1: about five battles, then a siege, with something happening in between.

## Files (src/)
| File | Role |
|---|---|
| `sim.ts` | The battle, no DOM: every man, formations, blows, shots, nerve. Stepped by `step(STEP)`. `PACE` sets how long fights last. |
| `units.ts` | Numbers for each role: spear, sword, bow, gun, horse, general, giant. No names in here. |
| `campaign.ts` | What a campaign is: names, armies, looks, words. `JAPAN` is the only one. |
| `armies.ts`, `land.ts` | Who turns up and how good they are; hills, stream, woods and props. |
| `captain.ts` | The computer's general. Gives the same orders you can. |
| `orders.ts` | Turns a drawn line into a place for each unit, by role. |
| `touch.ts` | Fingers into tap, draw and move. |
| `overlay.ts` | Flags, the line under your finger, outlines of where units will stand. |
| `record.ts` | Notes on how each battle was played, saved to the page's private store on claude.ai. |
| `hud.ts`, `index.html` | Cards, skills and menus. |
| `main.ts` | The loop, both cameras, what a finger means in each view, start and end. |
| `looks/look.ts` | How a man holds himself at any moment (`pose`), shared by all looks. |
| `looks/gl.ts` | WebGL2 renderer. A look is a `Style`: colours, `ink`, `night`. `yokai` and `diorama` still work (`?look=yokai`). |
| `looks/models.ts` | Figures and scenery from simple round shapes. `PART` numbers say what the shader moves; `Cast` is who wears the armour. |
| `looks/pixel.ts` | The parked pixel look (`?look=pixel`). |
| `looks/fx.ts` | Smoke, dust, sparks, sword strokes, petals. |

## Key ideas
- x is left to right, y away from you, in metres. Side 0 is you, in the south. In WebGL that's `(x, height, -y)`.
- `Cam.tilt` is 0 behind your army and 1 straight above. Orders is 1, watching is 0.
- Giving an order lets go of the men, so the next touch can't upset it. Undo takes back the last few, for 12 seconds each. Time runs at a third while anybody is picked and slower still while a finger draws.
- In orders a finger that starts on a flag pulls that unit; anywhere else it draws a line if units are picked, and moves the picture if not. Dragging from the men themselves moves the picture: it used to order them about by accident. A drag under 8 m counts as a tap, and sliding back down to the buttons cancels. In watch a finger only moves the camera, and until it does, `lead` finds the fighting.
- Enemies outside the picture keep a flag pinned to its edge, so they can still be attacked.
- From above a man is his hat, so hats carry the clan's colour. The dead fade into the paper. High ground is paler with contour lines.
- Men are drawn 1.5 times life size so a phone can show them. Far away they use a simpler mesh.
- The battle steps 30 times a second and drawing glides between steps, which is what keeps slow motion smooth.
- A bigger army is bigger units, not more of them: nine is what a thumb can command.
- `streamY` and `roadX` exist twice, in `land.ts` and as shader code in `GLSL_LAND`. Change both.
- The woodblock outline is a second, slightly bigger, inside-out copy of each figure. Its smoke is drawn twice, all ink first, then all white, so puffs merge into one cloud.
- If a phone drops under 45 pictures a second, `steady` in `main.ts` tries a plain picture for two seconds. If that's no faster the phone is holding it back (the owner's sits at 30), so the picture stays sharp. If it is, the picture gets softer a step at a time. The pause box shows the speed.
- A new order in the middle of a fight makes a unit push past whoever is in the way for three seconds (`free`). Don't give that to riders all the time: the computer's cavalry then wins the battle by itself.
- Spears told to stay make a wall by themselves when an enemy comes within 24 m, so they have no skill button. Attacking or moving drops it. The owner's recorded battles were lost mostly by sending the spears down the hill.
- The sky is drawn after everything solid, so from above it costs nothing. Phones are held back by filling the picture (the owner's: 26 to 49 pictures a second, only 6 ms of it our code).
- Men who run and recover walk back to where you can see them (`BACK` in `sim.ts`).
- Imports end in `.ts` so Node can run the scripts directly.

## Checks
- `npm run build && npm run test:smoke`: the last line must be `SMOKE OK`. `npm run test:smoke -- upright` runs one shape. `SHOTS=dir` saves screenshots; it's much slower. Look at both views, upright and sideways, for anything visual.
- `npm run odds` after touching the battle (add `even` for the fair fight, `nine` for the first army). Outnumbered at 500 with the owner's army: doing nothing or charging everybody always loses, `plan` won 3 of 6, `one` 3 of 6. Even: `owner` fights the way the owner did in their recorded battles (whoever is near an enemy attacks it) and won 2 of 19, or 0 of 20 with the first army; the same with the spears left standing won 7 of 19; `one` (hold, then one order every five seconds sending swords and horses at whoever is fighting your men) won all 11; doing nothing won 3 of 11, which is a bit much. Three battles tell you almost nothing: run a dozen. Split it to go faster: `node scripts/odds.ts 6 plan 1 0`, `node scripts/odds.ts 6 plan 1 6` side by side.
- To see how the owner's battles went: `db_list` or `db_query` on the artifact "Hold the hill: test battle" (slug `a287a3df-82d2-4ced-9baf-ad357608ae94`), collection `battles`. Each log line starts with seconds since the field came up, then seconds of battle. Lines with `=` show every unit every 5 seconds as `name:men, order's first letter (! is running), enemy's number, * fighting, @where, ~nerve`. Save the list with `as_file` and run `node scripts/notes.ts <file>` for a summary: orders, misses, idle units, who ran. **Updating the artifact reloads the page and ends a battle being played**: list the newest battle first, and wait if it's `unfinished` and was saved in the last few minutes. Bump `VERSION` in `record.ts` when the rules or controls change.
- The container has no graphics card, so it can't tell you how fast this runs on a phone: ask the owner for the number in the pause box.
