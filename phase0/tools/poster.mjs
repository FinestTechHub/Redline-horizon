import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(process.argv[2]);
await page.waitForSelector('#loading.hidden', { state: 'attached', timeout: 150000 });
await page.addStyleTag({ content: '#topbar,#hud,#lapbar,#touch,#countdown{display:none!important}' });
await page.waitForTimeout(1500);
await page.screenshot({ path: 'public/poster.jpg', type: 'jpeg', quality: 84 });
await browser.close();
