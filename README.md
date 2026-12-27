# wargame

A phone war game in the spirit of Total War: Shogun 2. You lead a small army against impossible odds with your fingers, in runs like a roguelike. Played in the browser.

**Right now this is an art test, not a game.** One battle plays itself in four looks, so we can pick a vibe: woodblock print, miniature 3D, pixel art, and yokai night. Tap a name to switch, drag and pinch to look around.

## Plan
1. **Pick a look.** You are here.
2. **v0:** one battle you control.
3. **v0.1:** a run of about five battles, then a siege. Between them: men, arrows, captains, skills, setbacks.
4. Later: capturing forts, counter-attacks, and an endless mode where you hold a hill or a fort.

## Develop
```sh
npm install
npm run dev          # http://localhost:5173, also on your LAN for a phone
npm run build        # type-check, then one self-contained file: dist/index.html
npm run test:smoke   # opens dist/ on emulated phones with real touches (needs Playwright)
npm run odds         # plays the battle rules without drawing and says who wins
```
`.github/workflows/deploy.yml` puts every push to `main` on GitHub Pages, once Pages is switched on for this repository.
