import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errs = []; page.on('pageerror', e => errs.push(String(e)));
await page.goto(process.argv[2]);
await page.waitForSelector('#loading.hidden', { state: 'attached', timeout: 120000 });
await page.waitForFunction(() => window.__phase0.riderLoaded, null, { timeout: 120000 });
await page.keyboard.down('KeyW');
for (let i = 0; i < 70; i++) {
  await page.waitForTimeout(2000);
  const b = await page.evaluate(() => window.__phase0.body()); console.log(i + 1, JSON.stringify(b)); if (b.surface === 'grass' && b.offTrack > 12) { await page.waitForTimeout(1500); await page.screenshot({ path: 'reports/r2_offroad.png' }); break; }
}
await page.keyboard.up('KeyW');
await page.screenshot({ path: 'reports/r2_offroad.png' });
console.log('errors', errs);
await browser.close();
