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
- They chose their own army: one massive unit of spears, two of swords, two of archers, one of cavalry (`first` in `run.ts`). No guns and no general. With it they won their first battle, by holding the line with the one big block, and said the controls are fine.
- Then they asked for v0.1: before a battle you make your units yourself (300 spears as three units, or one, or one with 50 on the flanks). The castle starts far away and comes closer after each win. Every map is different, made up fresh. Battles that aren't alike, and easy to add more. Camp art. The decisions can stay simple for now.
- They liked the battle maps and the units, but not the first camp, which was made of the battle's 3D figures: "Need better art". So camp is painted, not built. The castle must stand on its hill, not hang over the edge.

- After one battle of v0.1 (won, with the spear wall holding and the rest manoeuvring): "getting better", but battles are simple. **The depth should grow between battles**: kinds of battle (attack, defend), more art, more decisions, cut scenes, menus that fit in. And other strategies must be viable: an aggressive sword rush, yumi samurai who shoot and then draw swords, a moving wall of armoured naginatas, hammer and anvil. That's `ARMIES`.
- They looked at the first map of the road (places as little pictures, joined by a branching tree) and said it "is giving AI", "objects layered on top of each other like a PowerPoint". So: **no diagrams and no icons on a background.** A picture is one place, with everything standing in the same ground, light and haze. The road is now a view up the valley (`vista.ts`).
- **Asked for next: a skirmish before the big battle.** A scouting report, then two minutes with about 50 light men picking off a marching army of up to 1,000. Light men are best but cavalry can ride them down, heavy men get run down. What you kill is missing from the big battle, and what you lose is lost.
- After winning a whole run of v0.2 on the first try, with yumi samurai: "it feels more like a game", but "it lacks deep gameplay". The review of that run found an enemy who stood still and got shot, an army that only ever grew, and choices that cost nothing. They agreed: **"There is no counter play. The battle is fine. I brought a better strategy (outside of them not charging out) but there needs to be an adaptive element."** That's Lord Karasu (v0.3): he comes out from under arrows, learns how you win and arms his men against it, and has one army for the whole run.
- After v0.4: "Gameplay is still solid. Biggest issue I see is the text and story sounds so stupid. It doesn't make a lot of sense." The old words were dry jokes and riddles ("Somebody will remember this"), with no story under them. All of it was rewritten in v0.5: see "The story, and how to write it".
- "You can also order them as priorities and deliver in phases": they throw in ideas, and don't expect them all at once.

## Status
v0.5: one story and plain words everywhere. v0.3: an enemy who adapts (see "The rival"), one enemy army for the whole run, wounded who need days, days that cost something, rain and fog. Before that, v0.2: four armies to set out with, a road that splits, eleven kinds of battle before the castle, stories with choices. v0.4: the skirmish. Later: short cut scenes that move, holding a hill or fort for as long as you can, other campaigns.

## Files (src/)
| File | Role |
|---|---|
| `sim.ts` | The battle, no DOM: every man, formations, blows, shots, nerve. Stepped by `step(STEP)`. `PACE` sets how long fights last. |
| `units.ts` | Numbers for each role: spear, guard (naginata), sword, bow, ranger (yumi samurai), gun, horse, general, giant. No names in here. |
| `campaign.ts` | What a campaign is: names, looks, words. `JAPAN` is the only one. |
| `run.ts` | A run: the four armies to start with, the road (`lay`), the army and what you do to it (split, join, share out), the offers, what a win brings (`PRIZES`), where units stand at first. `MIGHT` and `GRADE` are how many wait at each step and how good they are. |
| `battles.ts` | The battles: who's there, where, when they turn up, what wins it (`rout`, `hold` out for a time, `take` a place, `keep` a place, `head`: bring down their general). `weight` is the one number to tune each by. |
| `places.ts`, `land.ts` | A recipe for each kind of map, and what a map is: hills, stream, road, gaps, wall, season. `NEARER` is how close the castle is at each step. |
| `stories.ts` | What happens on the road: a few lines, two or three choices, and what comes of each. Marks are what somebody remembers later. |
| `camp.ts` | The camp's buttons and sheets (offers, your army, the four armies), the card on the road and the card in a scene. |
| `captain.ts` | The computer's general. Gives the same orders you can. Units with a `post` guard it until you come close or enough of them have fallen. |
| `raid.ts` | The skirmish: his army as a column on the march (`column`), and how it answers when you strike (`Column`, in place of `Captain`). |
| `orders.ts` | Turns a drawn line into a place for each unit, by role. |
| `touch.ts` | Fingers into tap, draw and move. |
| `overlay.ts` | Flags, the line under your finger, outlines of where units will stand. |
| `record.ts` | Notes on how each battle was played, saved to the page's private store on claude.ai. |
| `hud.ts`, `index.html` | Cards, skills and menus. |
| `main.ts` | The loop, both cameras, what a finger means in each view, start and end. |
| `looks/look.ts` | How a man holds himself at any moment (`pose`), shared by all looks. |
| `looks/gl.ts` | WebGL2 renderer. A look is a `Style`: colours, `ink`, `night`. `yokai` and `diorama` still work (`?look=yokai`). |
| `looks/models.ts` | Figures and scenery from simple round shapes. `PART` numbers say what the shader moves; `Cast` is who wears the armour. |
| `looks/scene.ts` | The painted camp, also behind the menu: one still canvas, and one on top for the fire, people and whatever drifts. `MOODS` has one evening for each step. |
| `looks/vista.ts` | The view up the valley where the road splits. `PLACES` is what each battle looks like from there. |
| `looks/stage.ts` | The painted scenes: one set for each story, `start`, `won` and `lost`. `Kit` is what they're painted with. |
| `looks/paper.ts` | Paper, boards and seals for the menus, drawn with the brush and stretched round each button (`border-image`). Only the print look wears them. |
| `looks/people.ts`, `looks/brush.ts` | Everybody and everything in camp (`GUESTS` has one visitor for each offer), and the brush that draws them: flat colour, a line that swells and thins, patterns cut in. |
| `looks/pixel.ts` | The parked pixel look (`?look=pixel`). |
| `looks/fx.ts` | Smoke, dust, sparks, sword strokes, petals. |

## The rival
- `learn` in `run.ts` keeps the share of your kills made with arrows and shot, riders, spears and long blades (`wall`), and swords (`mind`, the last battle counting a little more than half). `knows` turns that into what he's sure of: two tricks at most. `braced` arms his men against them, and `Captain` gets the same list and fights differently: `shot` shields and riders, `horse` spears for swords and an escort for his archers, `wall` guns, and foot that hangs back and goes round, `blade` naginatas who stand and wait. Each answer opens another door (shields burn and don't cover the side, guns hate riders, men who stand still are easy to shoot): keep it that way when you add one.
- He says so: a scene when he finds out (`rival.<trick>` in `stage.ts`, words in `campaign.ts`), and a line on every card on the road. Fighting differently for a battle or two makes him forget.
- `pelted` in `captain.ts`: units at their post who lose men to arrows with nobody near come out together at your archers. If that doesn't stop it, those holding a place fall back into it, and in the end everybody comes.
- `run.host` is every man he has. The dead stay dead, those who got away are back, and six tenths of what's left stands at the castle (`garrison`). Every day you give him brings 60 more (`RAISE`): resting, a slow road, some stories.
- Of your fallen, 45% get up at once, 40% are wounded (`run.hurt`) and come back over the next days, faster if you rest.
- Weather (`land.sky`): rain slows guns, shortens bows and puts out fire arrows. Fog hides whoever is more than 41 m from all your units (`Unit.seen`: don't draw, name or point at those who aren't) and nobody shoots further than 36 m.

## The skirmish
- The evening before a battle he has to march to (`march` in `battles.ts`: what the scouts say), a button on the road card sends 50 men to wait beside the road, once for each battle. Two units of 25, two minutes, `Fall back` instead of `Halt`.
- The column **is** the army of the battle: `theirs` makes the list, each unit walks by with a `tag`, and `raided` takes the fallen off the same unit (`run.raid.cut`) and off `run.host`. A third of those who run never turn up. Your fallen are lost, none are wounded.
- Your men are `quiet`: nobody shoots until they're told whom to hit, so you can let the spears go by and wait for his archers. A shut eye on a flag means nobody has seen them.
- On the march they're `bare` (every blow counts double, no wall of spears), stand stunned for a few seconds, then go for you: swords chase, archers shoot but not far at men in the trees, spears close up, and the riders arrive 21 seconds after the first shot.
- Good play brings down 25 to 70 of about 430 for 4 to 15 men. In whole runs it's a help, not a trick that wins them.

## The story, and how to write it
- **The story:** Lord Karasu was your father's best general and your teacher. In one night he killed your father and took Hoshino Castle. Your father's friends in the valley give you an army, and you fight your way up the valley to take it back. Karasu learns how you win because he knows you. The night before the castle he always sends a letter (`letter`). What you did on the way comes back: Captain Sakuma (`prisoner`, then `return`), the villagers, and a last page that names them (`epilogue`).
- Every text has to fit that story and stand on its own. Say who somebody is and what they want. Use names, not "he", "they" or "somebody" when it isn't clear who that is.
- Plain, serious, short sentences. No jokes, no riddles, no understatement, no half sentences that have to be worked out. The mood comes from what happens.
- A choice says what it costs and brings in its small letters, with numbers (`hint`), and must be true: if you change what it does, change the words. The result says what happened because of your choice. `MARKS` says what a choice will be good for later.
- The words must match the painted scene (`SETS` in `stage.ts`).
- About 40 words for a story, 40 letters for a hint: three choices have to fit on 390 by 664 and sideways on 667 by 375 without scrolling.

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
- `streamY` and `roadX` exist twice, in `land.ts` and as shader code in `GLSL_LAND`. Change both. The shader gets each map's numbers as uniforms.
- **To add a battle**: a recipe in `places.ts`, an entry in `BATTLES`, and what it looks like from the road in `PLACES` in `vista.ts`. The run, the list and the tests pick it up. **To add an offer**: an entry in `OFFERS` and a visitor of the same name in `GUESTS`. **To add a story**: an entry in `STORIES` and a set of the same name in `SETS`. `due` ones come before all others.
- Pictures of a landscape are painted from the back to the front from one sorted list (`Valley.put`), sizes come from `size(y)`, haze goes in between, and washes of colour fade out at the bottom so nothing has an edge where it meets the ground. That's what makes it one place.
- Walls belong to `land.holder`, who walks through his own shut gate. Everybody else has to break it.
- Naginatas keep their wall up while they walk, but not while pushing past somebody (`free`). Yumi samurai stop shooting and charge when their skill is on.
- The castle on the skyline stands on a hill that's part of the ground (added in `place`), so nothing can hang in the air. The camp's castle is a separate drawing, `keep` in `scene.ts`.
- The same seed always makes the same map. Losing a battle in a run lets you fight it again, with the same army on the same map.
- The run is kept in the browser (`wargame.run`), so closing the page doesn't lose it. `mend` brings one from an older version up to date.
- A finger that lands outside `button, summary, claude-share, .sheet, #sheet, .card2` never becomes a click (`touch.ts`), which is what stops iPhones zooming. Add anything new that you press or scroll to that list.
- The woodblock outline is a second, slightly bigger, inside-out copy of each figure. Its smoke is drawn twice, all ink first, then all white, so puffs merge into one cloud.
- If a phone drops under 45 pictures a second, `steady` in `main.ts` tries a plain picture for two seconds. If that's no faster the phone is holding it back (the owner's sits at 30), so the picture stays sharp. If it is, the picture gets softer a step at a time, and goes back to sharp for good if a step doesn't help. The pause box shows the speed.
- A new order in the middle of a fight makes a unit push past whoever is in the way for three seconds (`free`). Don't give that to riders all the time: the computer's cavalry then wins the battle by itself.
- Spears told to stay make a wall by themselves when an enemy comes within 24 m, so they have no skill button. Attacking or moving drops it. The owner's recorded battles were lost mostly by sending the spears down the hill.
- The sky is drawn after everything solid, so from above it costs nothing. Phones are held back by filling the picture (the owner's: 26 to 49 pictures a second, only 6 ms of it our code).
- Men who run and recover walk back to where you can see them (`BACK` in `sim.ts`).
- Imports end in `.ts` so Node can run the scripts directly.

## Checks
- `npm run build && npm run test:smoke`: the last line must be `SMOKE OK`. `npm run test:smoke -- upright` runs one shape; `run` and `runwide` play a whole run instead of one battle. `SHOTS=dir` saves screenshots; it's much slower. Look at both views, upright and sideways, for anything visual.
- `npm run odds` after touching the battle. `node scripts/odds.ts run 6 one 0` plays six runs, `node scripts/odds.ts village 6 one 0 3` one battle six times as the fourth of a run, `all` every battle. `one` is a careful player with one finger (hold, then an order every five seconds), `stand` plays the way the owner does now, `owner` the way they did at first. `whole` never splits the spears. A last word chooses the army (`anvil`, `rush`, `rain`, `wall`), after the step for single battles (-1 for the usual one): `run 7 way 0 rush`, `shrine,hill 4 way 0 -1 rain`. `way` plays each army the way it wants to be played, except the anvil, which does better with `stand`. `raid 7 one 0 2 rain` plays the evening before the third battle with everybody that army could send, and `RAID=1` in front of `run` goes out before every battle. Three battles tell you almost nothing: run a dozen, one army to a processor. `kite` stands off and shoots, the way the owner won their run. `ARMY="spear186 ranger114+127"`, `KNOWS="shot1"`, `SKY=rain` and `FOES=700` set up a single battle. Last measured over six runs each, without fighting a lost battle again: rain (`kite`) 4.3 battles a run with the castle in 2 of 6, rush 5.0 and 0 of 6, wall 3.8 and 0 of 6, anvil (`stand`) about the same as rain, 1 of 5. These players never change their ways, so by the castle he knows them: that's meant to be hard. The owner's castle army shooting from outside the wall used to keep 739 of 804 men, now 400, and 340 if he knows about it.
- To see how the owner's battles went: `db_list` or `db_query` on the artifact "Hold the hill: test battle" (slug `a287a3df-82d2-4ced-9baf-ad357608ae94`), collection `battles`. Each log line starts with seconds since the field came up, then seconds of battle. Lines with `=` show every unit every 5 seconds as `name:men, order's first letter (! is running), enemy's number, * fighting, @where, ~nerve`. Save the list with `as_file` and run `node scripts/notes.ts <file>` for a summary: which map and army, what they took, orders, misses, idle units, who ran. **Updating the artifact reloads the page and ends a battle being played**: list the newest battle first, and wait if it's `unfinished` and was saved in the last few minutes. Bump `VERSION` in `record.ts` when the rules or controls change.
- The container has no graphics card, so it can't tell you how fast this runs on a phone: ask the owner for the number in the pause box.
