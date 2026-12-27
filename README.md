# wargame

A war game for your phone. You command 500 to 1,000 soldiers with your fingers, against more of them. Feudal Japan for now, drawn like a woodblock print.

**A run is five battles and then the castle.** It starts far off on the skyline and gets closer with every win. The maps are made up fresh each time: a meadow, two bridges, a hill, a forest ambush, a village, a night raid, a snowy pass. The men you lose stay lost, though most of the wounded come back.

Between battles you make camp. Three people come to the fire with an offer, such as farmers with spears, traders with guns or a healer, and you can take one. You also decide how your men are split: 300 spears can be one big block, three units, or anything between, up to nine units in all.

You can also play **one battle** on any of the maps, at 500 or 1,000 men, even or outnumbered.

![Camp, orders from above, watching from the field, and the castle](docs/battle.jpg)

## How to play
- **Orders** is the view from above. It all works with one finger. Tap a unit, or slide along the cards for several, then **draw a line**: they form up on it. Spears, samurai and guns take the front, horses the ends, archers stand behind.
- **Tap a unit, then tap** the ground to send it there, or an enemy to attack. Or **pull its flag** along the way it should go, and end on an enemy to attack.
- An order lets go of the men. **Undo** takes it back, **Deselect** lets go without an order, and sliding back down to the buttons cancels a line.
- Spears that stand still make a wall by themselves when the enemy comes. Every other kind of unit has one skill, on the button above the cards.
- Time slows while somebody is picked, and more while you draw. You can give orders while paused.
- **Watch** takes you down to the fighting. Tap one of your units, or Orders, to go back up.
- With nobody picked, one finger moves the map and a double tap zooms. Two fingers do both at any time.

On claude.ai the page notes the taps and orders of each battle in its own private store, so they can be used to tune the game. Nothing is saved anywhere else.

## Run it
```sh
npm install
npm run dev            # to play
npm run build          # makes dist/index.html, the whole game in one file
npm run test:smoke     # plays the build on emulated phones
npm run odds           # how far scripted players get
```
On a computer: space pauses, `a` picks everyone, `v` switches views, Escape lets go. `?look=pixel` opens the parked pixel version.
