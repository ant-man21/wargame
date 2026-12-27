# wargame

A war game for your phone. You command 500 to 1,000 soldiers with your fingers, against more of them. Feudal Japan for now, drawn like a woodblock print.

**This version is one test battle, Hold the hill.** They come in two waves and there are more of them; you have the high ground.

![Orders from above, and watching from the field](docs/battle.jpg)

## How to play
- **Orders** is the view from above. Tap units, or slide along the cards, then **draw a line**: they form up on it. Spears, samurai and guns take the front, horses the ends, archers and the general stand behind.
- **Pull a flag** along the way that unit should go. End on an enemy to attack.
- Each kind of unit has one skill, on the button above the cards.
- Time slows while you draw, and you can give orders while paused.
- **Watch** takes you down to the fighting. Tap one of your units, or Orders, to go back up.
- Two fingers move and zoom.

## Run it
```sh
npm install
npm run dev            # to play
npm run build          # makes dist/index.html, the whole game in one file
npm run test:smoke     # plays the build on emulated phones
npm run odds           # how often scripted players win
```
On a computer: space pauses, `a` picks everyone, `v` switches views, Escape lets go. `?look=pixel` opens the parked pixel version.
