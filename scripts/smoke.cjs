// Plays the built page (dist/) on an emulated phone with real touches. Prints SMOKE OK as its last line.
//   npm run build && npm run test:smoke          SHOTS=dir saves screenshots          npm run test:smoke -- upright   just one
const { chromium, devices } = require('playwright');
const path = require('path');
const fails = [], errors = [], shots = process.env.SHOTS, only = process.argv[2];
const check = (ok, what, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${extra}`); if (!ok) fails.push(what); };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const run = async (name, viewport, query = '') => {
    if (only && only !== name) return;
    const { defaultBrowserType, ...phone } = devices['iPhone 13'];
    const ctx = await browser.newContext({ ...phone, viewport, deviceScaleFactor: 1 }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), W = viewport.width, H = viewport.height;
    page.setDefaultTimeout(40000);
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`)); page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
    // stands in for the store on claude.ai
    await page.addInitScript(() => { window.__saved = {}; window.claude = { use: async () => ({ doc: (p) => ({ set: async (d) => { window.__saved[p] = d; } }) }) }; });
    await page.goto('file://' + path.resolve(__dirname, '../dist/index.html') + query);
    await page.waitForFunction(() => window.__game?.frames > 1);
    const say = (ok, what, extra) => check(ok, `${name}: ${what}`, extra), get = (f, a) => page.evaluate(f, a);
    const touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const frames = async (n = 2) => { const f = await get(() => window.__game.frames); await page.waitForFunction((q) => window.__game.frames >= q, f + n + 4); };
    const drag = async (a, b, bend = 0, let_go = true) => { await touch('touchStart', a); for (let i = 1; i <= 8; i++) { const k = i / 8; await touch('touchMove', [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - bend * 4 * k * (1 - k)]); } if (let_go) { await touch('touchEnd'); await frames(1); } };
    const shot = async (what) => { if (shots) await page.screenshot({ path: `${shots}/${name}-${what}.png` }); };
    const flag = (i) => get((q) => window.__game.flag(window.__game.sim.units[q]), i), unit = (i) => get((q) => { const u = window.__game.sim.units[q]; return { x: u.cx, y: u.cy, tx: u.tx, ty: u.ty, order: u.order, foe: u.foe?.id ?? u.then?.id ?? null, on: u.on, cols: u.cols, men: u.men.length, path: u.path.length }; }, i);
    const picked = () => get(() => window.__game.hud.picked.size), card = async (i) => { const b = await page.locator('.card').nth(i).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const still = () => page.waitForFunction(() => { const c = window.__game.cam, k = `${c.x.toFixed(1)}${c.y.toFixed(1)}${c.span.toFixed(1)}${c.tilt.toFixed(2)}`, same = window.__was === k; window.__was = k; return same; }, null, { polling: 250 });

    // ---- menu
    const fits = () => get(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('button, .card, #hint')].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').every((e) => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1); }));
    say(await fits(), 'the menu fits'); await shot('menu');
    if (!shots) await get(() => window.__game.light()); // without a graphics card every picture takes most of a second
    if (name === 'thousand') { await page.tap('#size [data-k="2"]'); await page.tap('#fair [data-fair="0"]'); }
    await page.tap('#play'); await still();
    const men = await get(() => window.__game.sim.count(0)); say(men === (name === 'thousand' ? 1000 : 500), 'the army turns up', `(${men} men)`);
    const png = await page.screenshot(), kinds = await get(async (b) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let k = 0; k < d.length; k += 404) s.add((d[k] >> 4) * 256 + (d[k + 1] >> 4) * 16 + (d[k + 2] >> 4)); return s.size; }, png.toString('base64'));
    say(kinds > 40, 'the field is drawn', `(${kinds} colours)`); say(await fits(), 'the buttons fit');
    if (name === 'pixel') { await page.tap('#acts .go'); await get(() => window.__game.skip(25)); await frames(4); await shot('fight'); return ctx.close(); } // parked: only has to keep working
    // ---- setting out: slide over the cards, draw a line
    await drag(await card(0), await card(2)); say((await picked()) === 3, 'sliding over three cards picks three units');
    const y = (await get(() => window.__game.look.project(0, -24, 0)))[1], was = await unit(1);
    await drag([W * 0.2, y], [W * 0.8, y], 0, false); await frames(); say(await get(() => window.__game.plan?.kind === 'line' && window.__game.plan.spots.length === 3), 'a line shows where they will stand'); await shot('line');
    await touch('touchEnd'); await frames(1); const now = await unit(1); say(now.ty > was.ty + 2 && now.order === 'move' && now.ty <= -20, 'they form up on the line', `(${was.ty.toFixed(0)} to ${now.ty.toFixed(0)})`);
    say((await picked()) === 0, 'an order lets go of the men');
    await page.tap('#acts .undo'); await frames(1); const undone = await unit(1); say(Math.abs(undone.ty - was.ty) < 0.5 && Math.abs(undone.tx - was.tx) < 0.5, 'Undo sends them back');
    await page.touchscreen.tap(...(await card(1))); say((await picked()) === 1, 'a card picks'); await page.tap('#acts .drop'); say((await picked()) === 0, 'Deselect lets go');
    for (const i of [1, 2]) await page.touchscreen.tap(...(await flag(i))); const two = await picked(); await page.touchscreen.tap(...(await flag(1))); say(two === 2 && (await picked()) === 1, 'taps on the field add up, and a second tap drops one'); await page.tap('#acts .drop');
    // ---- the fight
    const cam = () => get(() => ({ ...window.__game.cam })), orders = () => get(() => window.__game.sim.units.filter((u) => u.side === 0).map((u) => u.order).join());
    await page.tap('#acts .go'); await frames(); say(await get(() => window.__game.mode === 'fight' && !window.__game.sim.deploy), 'the battle begins');
    const inMen = await get(() => { const g = window.__game, u = g.sim.units[0], f = g.flag(u); for (const m of u.men) { const q = g.look.project(m.x, m.y, 0); if (Math.hypot(q[0] - f[0], q[1] - f[1]) > 27 && g.sim.units.every((v) => { const h = g.flag(v); return !h || Math.hypot(q[0] - h[0], q[1] - h[1]) > 26; })) return [q[0], q[1]]; } return null; });
    if (inMen) { const o = await orders(), a = await cam(); await drag(inMen, [inMen[0] - 30, inMen[1] + 30]); const b = await cam(); say((await orders()) === o && Math.abs(b.x - a.x) > 1, 'dragging from your men moves the map, not the men'); await get((c) => Object.assign(window.__game.cam, c), a); await frames(); }
    const mine = await get(() => window.__game.sim.units.filter((u) => u.side === 0).length); let f = await flag(5); await touch('touchStart', f); await touch('touchMove', [f[0] + 12, f[1] - 14]); await touch('touchMove', [f[0] + 24, f[1] - 40]); await frames(12); say(await get(() => window.__game.rate < 0.5), 'time slows while you draw'); await touch('touchEnd'); await frames(1);
    say((await unit(5)).order === 'move', 'pulling a flag sends that unit there');
    f = await flag(2); const before = await unit(2), foot = await page.locator('#cards').boundingBox(); await drag(f, [f[0] - 20, foot.y + 20]); say((await unit(2)).order === before.order, 'sliding back down cancels');
    f = await flag(1); const enemy = () => get(() => { const g = window.__game, u = g.sim.units.find((q) => q.side === 1 && g.flag(q)); return [u.id, ...g.flag(u)]; }); let foe = await enemy();
    await drag(f, [foe[1], foe[2]], 0, false); await shot('attack'); await touch('touchEnd'); await frames(1); const five = await unit(1); say(five.foe !== null && five.foe >= mine, 'pulling it onto an enemy attacks them', `(${five.foe})`);
    await page.touchscreen.tap(...(await flag(4))); await frames(9); say((await picked()) === 1 && (await get(() => window.__game.rate < 0.6)), 'a tap picks one unit, and time slows while you think'); foe = await enemy(); await page.touchscreen.tap(foe[1], foe[2]); await frames(1); say((await unit(4)).foe >= mine && (await picked()) === 0, 'then a tap on an enemy attacks'); await page.tap('#acts .undo'); await frames(1); say((await unit(4)).foe === null, 'and Undo calls it off');
    await page.touchscreen.tap(...(await card(0))); say((await page.locator('#acts .act').count()) === 0, 'spears need no button for their wall'); await page.tap('#acts .drop');
    await page.touchscreen.tap(...(await card(2))); await page.tap('#acts .act'); say((await unit(2)).on > 0 && (await picked()) === 0, 'a skill button works');
    await page.touchscreen.tap(...(await card(0))); const find = () => get(([w, h]) => { // open ground: nobody's men, no flag, no button
      const g = window.__game, us = g.sim.units.filter((u) => u.men.length); for (let b = h * 0.3; b < h - 100; b += 12) for (let a = 90; a < w - 90; a += 24) { const p = g.look.pick(a, b); if (Math.abs(p.x) < 50 && us.every((u) => { const f = g.flag(u); return !f || Math.hypot(f[0] - a, f[1] - b) > 34; }) && us.every((u) => u.men.every((m) => Math.hypot(m.x - p.x, m.y - p.y) > 7))) return [p.x, p.y, a, b]; } return null; }, [W, H]); let [gx, gy, ox, oy] = await find(); await page.touchscreen.tap(ox, oy); await frames(1); const sent = await unit(0); say(sent.order === 'move' && Math.hypot(sent.tx - gx, sent.ty - gy) < 2 && (await picked()) === 0, 'a tap on the ground sends them there', `(${sent.tx.toFixed(0)}, ${sent.ty.toFixed(0)})`); await page.tap('#acts .undo'); await page.touchscreen.tap(ox, oy); await frames(1); say((await unit(0)).order !== 'move' || Math.hypot((await unit(0)).tx - gx, (await unit(0)).ty - gy) > 5, 'with nobody picked it does nothing');
    // ---- camera
    const near = await get(([x, y]) => window.__game.sim.units.map((u) => [u.id, window.__game.flag(u)]).filter(([, f]) => f && Math.hypot(f[0] - x, f[1] - y) < 34).map(([i]) => i).join(), [ox, oy]); [gx, gy, ox, oy] = await find(); // the spears may be standing on the first spot by now
    const a = await cam(); await drag([ox, oy], [ox + 40, oy + 40]); const b = await cam(); say(b.x < a.x - 2 && b.y > a.y + 2, 'one finger on open ground moves the picture', near && `(flags on the old spot: ${near})`);
    await touch('touchStart', [W / 2 - 30, oy], [W / 2 + 30, oy]); await touch('touchMove', [W / 2 - 70, oy], [W / 2 + 70, oy]); await touch('touchEnd'); await frames(1); const c = await cam(); say(c.span < b.span * 0.7, 'two fingers zoom', `(${b.span.toFixed(0)} to ${c.span.toFixed(0)} m)`);
    // ---- the two views
    await get(() => window.__game.skip(24)); await page.tap('#acts .eye'); await page.waitForFunction(() => window.__game.cam.tilt < 0.1); say(await page.locator('#cards').isHidden(), 'watching clears the buttons away'); if (shots) await page.waitForTimeout(3000); await shot('watch');
    await page.tap('#orders'); await page.waitForFunction(() => window.__game.cam.tilt > 0.95 || window.__game.id === 'pixel'); say(await page.locator('#cards').isVisible(), 'and back to orders'); await still(); await shot('fight');
    await page.tap('#pause'); await frames(4); const t = await get(() => window.__game.sim.time); await frames(3); say((await get(() => window.__game.sim.time)) === t && (await fits()), 'pause stops the clock'); await page.tap('#resume');
    // ---- the end
    await get(() => { for (let i = 0; i < 60 && window.__game.sim.winner === null; i++) window.__game.skip(5); }); await page.waitForFunction(() => window.__game.mode === 'over'); await get(() => window.__game.skip(3.2)); await page.locator('#end').waitFor(); say(await fits(), 'it ends, and says how it went', `(${(await page.textContent('#end h2')).trim()})`); await shot('end');
    const saved = await get(() => Object.entries(window.__saved)); say(saved.length === 1 && /^battles\/[\w-]+$/.test(saved[0][0]) && ['won', 'lost'].includes(saved[0][1].result) && /line from .*spear/.test(saved[0][1].log) && /undo/.test(saved[0][1].log) && / = \d+\/\d+ /.test(saved[0][1].log), 'the battle is saved for Claude', `(${saved[0]?.[1].log.length} letters)`); if (shots) require('fs').writeFileSync(`${shots}/${name}.log`, saved[0][1].log);
    await page.tap('#again'); await frames(); say((await get(() => window.__game.mode)) === 'deploy', 'and you can fight again');
    await ctx.close();
  };
  await Promise.all([run('upright', { width: 390, height: 664 }), run('sideways', { width: 844, height: 390 }), run('small', { width: 320, height: 568 }), run('thousand', { width: 430, height: 780 }), run('pixel', { width: 390, height: 664 }, '?look=pixel')].map((p) => p.catch((e) => { check(false, String(e.message).split('\n')[0]); })));
  check(!errors.length, 'no errors', errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails.length ? `SMOKE FAILED: ${fails.join(', ')}` : 'SMOKE OK');
  process.exit(fails.length ? 1 : 0);
})();
