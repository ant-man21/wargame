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

## Status
v0: one battle you can play ("Hold the hill"), at 500 or 1,000 men. Waiting for the owner to try the controls on their phone. Next is v0.1: about five battles, then a siege, with something happening in between.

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
- In orders a finger that starts on a flag pulls that unit; anywhere else it draws a line if units are picked, and moves the picture if not. In watch a finger only moves the camera, and until it does, `lead` finds the fighting.
- Enemies outside the picture keep a flag pinned to its edge, so they can still be attacked.
- From above a man is his hat, so hats carry the clan's colour. The dead fade into the paper. High ground is paler with contour lines.
- Men are drawn 1.5 times life size so a phone can show them. Far away they use a simpler mesh.
- The battle steps 30 times a second and drawing glides between steps, which is what keeps slow motion smooth.
- A bigger army is bigger units, not more of them: nine is what a thumb can command.
- `streamY` and `roadX` exist twice, in `land.ts` and as shader code in `GLSL_LAND`. Change both.
- The woodblock outline is a second, slightly bigger, inside-out copy of each figure. Its smoke is drawn twice, all ink first, then all white, so puffs merge into one cloud.
- If a phone drops under 45 pictures a second, `main.ts` softens the picture, then drops shadows and detail. The pause box shows the speed.
- Imports end in `.ts` so Node can run the scripts directly.

## Checks
- `npm run build && npm run test:smoke`: the last line must be `SMOKE OK`. `npm run test:smoke -- upright` runs one shape. `SHOTS=dir` saves screenshots; it's much slower. Look at both views, upright and sideways, for anything visual.
- `npm run odds` after touching the battle. Doing nothing or charging everybody should always lose; the scripted `plan` should win about two in three at 500 men (12 of 18 when last run) and about half at 1,000 (5 of 12). Three battles tell you almost nothing: run a dozen. Split it to go faster: `node scripts/odds.ts 6 plan 1 0`, `node scripts/odds.ts 6 plan 1 6` side by side.
- The container has no graphics card, so it can't tell you how fast this runs on a phone: ask the owner for the number in the pause box.
