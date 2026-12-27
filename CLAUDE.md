# CLAUDE.md

Phone war game. Vite + TypeScript, no runtime dependencies, all art drawn in code, one self-contained `dist/index.html`. Same conventions as the owner's other games (`beachvball`, `footballgame`, `fishmon`); `src/looks/px.ts` was copied from `beachvball`. The owner tests on a phone and tunes by feel.

## What the owner asked for
- **More Total War than Bannerlord or TABS**: units in formation that you command with your fingers. Simplified for a phone, but the player has real control. Mobile first.
- Roguelike, insurmountable odds. A run: field battles, capturing forts, defending counter-strikes. Between battles things happen: weapons, more arrows, resources, captains, generals, skills, reinforcements, repositioning, setbacks. A separate mode: hold a hill or fort for as long as you can.
- v0 is one working battle. v0.1 is about five battles, then a siege.
- Setting: leaning Shogun 2 (guns, spears, bows, swords, cavalry). It feels like Japan, could be medieval, and leans to fantasy to explore.
- **Pick the look before building the game.** They stopped work on the battle to do this first.

## Status
The art test is done and the owner hasn't picked a look yet. Don't build further on one before they do. `main.ts` is the art test; the game will replace it.

The battle rules (`sim.ts`, `captain.ts`, `orders.ts`) are a first draft that only moves the soldiers in the art test. They're **not balanced**: in `npm run odds` every scripted player loses every battle, and fights end in under a minute. `orders.ts` has the planned controls (draw a line and the chosen units form up along it, or drag a unit to a place), but nothing uses them yet.

## Files (src/)
| File | Role |
|---|---|
| `sim.ts` | The battle, no DOM: every man, formations, blows, shots, nerve. Stepped by `step(dt)`. |
| `units.ts`, `armies.ts`, `land.ts` | Numbers for each kind of soldier; who turns up; hills, stream, woods and props. |
| `captain.ts`, `orders.ts` | The computer's general; turning a finger's line into places for units. |
| `stage.ts` | The self-playing battle behind the art test (hardier men, so it lasts). |
| `looks/gl.ts` | WebGL2 renderer for woodblock, miniature and yokai. A look is a `Style`: colours, `ink`, `night`. |
| `looks/models.ts` | Figures and scenery built from simple round shapes. `PART` numbers say what the shader moves. |
| `looks/pixel.ts` | The pixel look: Canvas 2D, whole-pixel scaling, sprites drawn in code. |
| `looks/fx.ts` | Smoke, dust, sparks, petals, shared by all looks. |
| `icons.ts` | Unit pictures, smooth and in pixels. |

## Key ideas
- x is left to right, y away from you, in metres. Side 0 is you, in the south. In WebGL that's `(x, height, -y)`.
- Men are drawn 1.5 times life size so a phone can show them.
- `streamY` and `roadX` exist twice, in `land.ts` and as shader code in `GLSL_LAND`. Change both.
- Zooming in lowers the camera until you see the horizon. Men close to the eye aren't drawn, or they'd hide the fight.
- The woodblock outline is a second, slightly bigger, inside-out copy of each figure. Its smoke is drawn twice, all ink first, then all white, so puffs merge into one cloud.
- Imports end in `.ts` so Node can run the scripts directly.

## Checks
`npm run build && npm run test:smoke`: the last line must be `SMOKE OK`. Look at screenshots for anything visual (`SHOTS=dir`), upright and sideways. The container has no graphics card, so it can't tell you how fast a look runs on a phone: ask the owner.
