import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
await page.goto(process.argv[2]);
await page.waitForSelector('#loading.hidden', { state: 'attached', timeout: 150000 });
const T = Number(process.argv[3] || 100);
const stats = {};
const t0 = Date.now();
while ((Date.now() - t0) / 1000 < T) {
  await page.waitForTimeout(1500);
  const race = await page.evaluate(() => __phase0.race());
  for (const r of race) {
    const s = stats[r.name] ||= { maxTotal: 0, offSamples: 0, samples: 0, maxOff: 0, surfaces: {}, v: [] };
    s.samples++;
    s.maxTotal = Math.max(s.maxTotal, r.total);
    s.maxOff = Math.max(s.maxOff, r.offTrack);
    s.surfaces[r.surface] = (s.surfaces[r.surface] || 0) + 1;
    if (r.surface !== 'road' && r.surface !== 'kerb') s.offSamples++;
    s.v.push(r.v);
  }
}
for (const [name, s] of Object.entries(stats)) {
  console.log(name, 'distance', s.maxTotal.toFixed(0), 'off-road samples', s.offSamples, '/', s.samples, 'max offTrack', s.maxOff.toFixed(1), 'surfaces', JSON.stringify(s.surfaces), 'v max', Math.max(...s.v).toFixed(1), 'v min', Math.min(...s.v).toFixed(1));
}
console.log('errors', errs.slice(0, 5));
await browser.close();
