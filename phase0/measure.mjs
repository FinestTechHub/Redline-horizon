import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:4173/?auto';
const seconds = Number(process.argv[3] || 20);
const shotPrefix = process.argv[4] || 'reports/run';

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

const transfers = [];
page.on('response', async (res) => {
  try {
    const body = await res.body();
    transfers.push({ url: new URL(res.url()).pathname, bytes: body.length, status: res.status() });
  } catch { /* ignore opaque */ }
});
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const t0 = Date.now();
await page.goto(url, { waitUntil: 'load' });
await page.waitForSelector('#loading.hidden', { state: 'attached', timeout: 120000 });
await page.waitForFunction(() => window.__phase0.envLoaded, null, { timeout: 120000 });
const readyAt = Date.now() - t0;

await page.waitForTimeout(3000);
await page.screenshot({ path: `${shotPrefix}-start.png` });

const samples = [];
const end = Date.now() + seconds * 1000;
while (Date.now() < end) {
  await page.waitForTimeout(1000);
  samples.push(await page.evaluate(() => ({
    fps: window.__phase0.fps,
    drawCalls: window.__phase0.drawCalls,
    triangles: window.__phase0.triangles,
    textures: window.__phase0.textures,
    geometries: window.__phase0.geometries,
    frameMs: window.__phase0.frameMs.slice(-120),
  })));
}
await page.screenshot({ path: `${shotPrefix}-end.png` });

const allFrames = samples.flatMap((s) => s.frameMs).sort((a, b) => a - b);
const pct = (p) => allFrames[Math.min(allFrames.length - 1, Math.floor(allFrames.length * p))]?.toFixed(1);
const last = samples[samples.length - 1];
const totalBytes = transfers.reduce((a, t) => a + t.bytes, 0);
const report = {
  url,
  readyAfterMs: readyAt,
  bootToReadyMs: await page.evaluate(() => window.__phase0.bootToReadyMs),
  loadMs: await page.evaluate(() => window.__phase0.loadMs),
  fpsAvg: +(samples.reduce((a, s) => a + s.fps, 0) / samples.length).toFixed(1),
  fpsMin: Math.min(...samples.map((s) => s.fps)),
  frameMsP50: pct(0.5),
  frameMsP95: pct(0.95),
  frameMsP99: pct(0.99),
  drawCalls: last.drawCalls,
  triangles: last.triangles,
  textures: last.textures,
  geometries: last.geometries,
  transferredKB: Math.round(totalBytes / 1024),
  transfers: transfers.map((t) => `${t.url} ${Math.round(t.bytes / 1024)}KB`),
  errors: errors.slice(0, 10),
  axis: await page.evaluate(() => window.__phase0.axisDetected),
};
console.log(JSON.stringify(report, null, 2));
await browser.close();
