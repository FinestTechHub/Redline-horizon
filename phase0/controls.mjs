import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(String(e)));
await page.goto('http://localhost:4173/');
await page.waitForSelector('#loading.hidden', { state: 'attached', timeout: 120000 });
const speed = () => page.evaluate(() => document.getElementById('speed').textContent);
console.log('start', await speed());
const gas = await page.$('#touch button.gas');
const box = await gas.boundingBox();
console.log('gas button visible at', JSON.stringify(box));
await page.touchscreen.tap(box.x + box.width/2, box.y + box.height/2); // quick tap
await page.evaluate(() => {}); 
// Hold: dispatch pointer events like a touch hold
await page.evaluate(() => {
  const b = document.querySelector('#touch button.gas');
  b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
});
await page.waitForTimeout(5000);
console.log('after holding GAS 5s', await speed(), 'fps', await page.evaluate(() => window.__phase0.fps));
await page.evaluate(() => {
  const b = document.querySelector('#touch button.gas');
  b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
});
await page.screenshot({ path: 'reports/mobile_controls.png' });
console.log('errors', errs);
await browser.close();
