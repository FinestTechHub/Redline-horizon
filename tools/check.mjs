import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errs = [];
page.on('pageerror', e => errs.push('PE ' + String(e)));
page.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text()); });
await page.goto(process.argv[2]);
await page.waitForSelector('#loading.hidden', { state: 'attached', timeout: 150000 });
for (let i = 0; i < 4; i++) {
  await page.waitForTimeout(4000);
  const st = await page.evaluate(() => ({ fps: __phase0.fps, calls: __phase0.drawCalls, tris: __phase0.triangles, racers: __phase0.racers, race: __phase0.race() }));
  console.log(i, JSON.stringify(st));
}
console.log('errors', errs.slice(0, 8));
await browser.close();
