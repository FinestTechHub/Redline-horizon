import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto('http://127.0.0.1:4173/?play');
await page.waitForSelector('#loading.hidden', { state: 'attached', timeout: 170000 });
await page.waitForTimeout(1500);
const r = await page.evaluate(async () => {
  let frames = 0; const t0 = performance.now();
  await new Promise((res) => { const f = () => { frames++; if (performance.now() - t0 < 8000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  return (frames / ((performance.now() - t0) / 1000)).toFixed(2);
});
console.log(process.argv[2], 'rAF fps', r);
await browser.close();
