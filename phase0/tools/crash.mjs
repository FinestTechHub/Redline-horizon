// Crash rule check: gas held, steer hard right until the rider leaves the road at speed.
// Expects a crash, a penalty, and a respawn 20 to 50 m back on the road.
import { chromium } from 'playwright';
const [,, url = 'http://127.0.0.1:4173/?play'] = process.argv;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 600 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push('PE ' + String(e)));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CE ' + m.text()); });
await page.goto(url);
await page.waitForSelector('#loading.hidden', { state: 'attached', timeout: 300000 });
await page.waitForFunction(() => __phase0.state().phase === 'go', null, { timeout: 420000, polling: 500 });
await page.keyboard.down('KeyW');
await page.keyboard.down('KeyD');
const t0 = Date.now();
await page.waitForFunction(() => __phase0.state().crashed === true, null, { timeout: 600000, polling: 500 }).catch(() => {});
const crashed = await page.evaluate(() => __phase0.state());
console.log('after crash wait', JSON.stringify(crashed), 'wall', ((Date.now() - t0) / 1000).toFixed(0), 's');
const before = await page.evaluate(() => __phase0.race());
console.log('race at crash', JSON.stringify(before));
await page.keyboard.up('KeyD');
await page.keyboard.up('KeyW');
await page.waitForFunction(() => __phase0.state().crashed === false, null, { timeout: 300000, polling: 500 }).catch(() => {});
console.log('after respawn', JSON.stringify(await page.evaluate(() => __phase0.race())));
await page.screenshot({ path: 'reports/r5_crash.png', timeout: 240000 });
console.log('errors', errs.slice(0, 8));
await browser.close();
