// Opens the built page (dist/) on an emulated phone and uses it with real touches. Prints SMOKE OK as its last line.
//   npm run build && npm run test:smoke          SHOTS=dir saves screenshots
const { chromium, devices } = require('playwright');
const path = require('path');
const fails = [], errors = [], shots = process.env.SHOTS;
const check = (ok, what, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${extra}`); if (!ok) fails.push(what); };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const run = async (name, viewport) => {
    const { defaultBrowserType, ...phone } = devices['iPhone 13'];
    const ctx = await browser.newContext({ ...phone, viewport, deviceScaleFactor: 1 }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`)); page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
    await page.goto('file://' + path.resolve(__dirname, '../dist/index.html'));
    await page.waitForFunction(() => window.__art);
    const cam = () => page.evaluate(() => ({ ...window.__art.cam })), touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const frames = async (n) => { const f = await page.evaluate(() => window.__art.frames); await page.waitForFunction((q) => window.__art.frames >= q, f + n, { timeout: 40000 }); };
    for (const id of ['print', 'diorama', 'pixel', 'yokai']) {
      await page.tap(`#looks [data-id=${id}]`); await frames(3);
      // a look that draws nothing is one flat colour
      const png = await page.screenshot({ timeout: 40000, ...(shots ? { path: `${shots}/${name}-${id}.png` } : {}) });
      const kinds = await page.evaluate(async (b) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, Math.floor(i.height * 0.35), i.width, Math.floor(i.height * 0.3)).data, s = new Set(); for (let k = 0; k < d.length; k += 4) s.add(((d[k] >> 4) << 8) | ((d[k + 1] >> 4) << 4) | (d[k + 2] >> 4)); return s.size; }, png.toString('base64'));
      check((await page.evaluate(() => window.__art.id)) === id && kinds > 40, `${name}: ${id} draws a battle`, `(${kinds} colours)`);
      check(await page.locator('#sorry').isHidden(), `${name}: ${id} starts`);
    }
    const x = viewport.width / 2, y = viewport.height * 0.45, a = await cam();
    await touch('touchStart', [x, y]); await touch('touchMove', [x + 50, y + 30]); await touch('touchEnd');
    const b = await cam(); check(b.x < a.x - 2 && b.y > a.y + 2, `${name}: a finger moves the camera`);
    await touch('touchStart', [x - 30, y], [x + 30, y]); await touch('touchMove', [x - 80, y], [x + 80, y]); await touch('touchEnd');
    const c = await cam(); check(c.span < b.span * 0.6, `${name}: two fingers zoom`, `${b.span.toFixed(0)} to ${c.span.toFixed(0)}`);
    await page.tap('#zoom'); check((await page.textContent('#zoom')) === 'Up close', `${name}: the button zooms back out`);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth); check(wide, `${name}: nothing sticks out sideways`);
    await ctx.close();
  };
  await Promise.all([run('upright', { width: 390, height: 760 }), run('sideways', { width: 844, height: 390 }), run('small', { width: 320, height: 568 })]);
  check(!errors.length, 'no errors', errors.slice(0, 3).join(' | '));
  await browser.close();
  console.log(fails.length ? `SMOKE FAILED: ${fails.join(', ')}` : 'SMOKE OK');
  process.exit(fails.length ? 1 : 0);
})();
