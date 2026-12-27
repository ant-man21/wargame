# wargame

A war game for your phone. You command 500 to 1,000 soldiers with your fingers, against more of them. Feudal Japan for now, drawn like a woodblock print.

Lord Karasu was your father's best general. In one night he killed your father and took Hoshino Castle. Your father's friends in the valley give you an army, and you fight your way back.

**A run is five battles and then the castle.** You start with one of four armies:
- **Hammer and anvil:** 300 spears hold them, the rest hits them from behind.
- **Sword rush:** many samurai, who attack before the enemy is ready.
- **Arrows, then swords:** yumi samurai shoot first, then draw their swords.
- **The moving wall:** naginatas in heavy armour, who keep their line even while they walk.

The castle starts far off and gets closer with every win. The road splits on the way, and you choose where to fight and what for: attack a village, a stockade or a mountain pass, defend a hill, two bridges, a shrine or your own fort, live through an ambush, or hunt down their general. The maps are made up fresh each time. The men you lose stay lost, though the wounded come back in a few days.

**Karasu learns how you win.** Win with arrows and his men start carrying shields. Win with cavalry and they pick up spears. A scene at the castle shows you when he does, and the only way around it is to fight differently for a while. He has 2,400 men in the valley: whoever you kill is gone, and whoever gets away is waiting for you at the castle. You can rest a day to let your wounded recover or the rain pass, but he uses the day too.

**Ambush them on the way.** When his army has to march to a battle, you can send 50 men to hide in the trees beside the road the evening before. Let the spears go by, hit his archers, and escape before the cavalry comes. Whoever falls there is missing from the battle.

In **rain** guns are slow, arrows fall short and nothing burns. In **fog** you only see what's near your own men.

Things happen on the road: a burning village, a captured captain, a white fox. You decide what to do, and some of it comes back later. The night before the castle, Karasu himself sends you a letter. Then you make camp. Three visitors come with an offer, such as farmers with spears, gun traders or a doctor, and you can accept one. You also decide how your men are split: 300 spears can be one big block, three units, or anything between, up to nine units in all.

You can also play **one battle** on any of the maps, at 500 or 1,000 men, even or outnumbered.

![Choosing your way up the valley, a story on the road, camp, and the battle from above](docs/battle.jpg)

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
