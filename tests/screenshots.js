/* Генерация скриншотов для README: node tests/screenshots.js  (результат в docs/) */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const URL = 'file://' + path.join(__dirname, '..', 'index.html');
const OUT = path.join(__dirname, '..', 'docs');

async function shot(browser, name, hash, opts) {
  const ctx = await browser.newContext({
    viewport: opts.viewport,
    colorScheme: opts.theme || 'light',
    deviceScaleFactor: 1
  });
  const page = await ctx.newPage();
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.goto(URL + hash);
  await page.waitForSelector('#app > *');
  if (opts.before) await opts.before(page);
  await page.waitForTimeout(1700); // дать отработать анимации появления
  await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: !!opts.full });
  await ctx.close();
  console.log('saved docs/' + name + '.png');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const desktop = { width: 1280, height: 800 };
  await shot(browser, 'home-light', '', { viewport: desktop });
  await shot(browser, 'home-dark', '', { viewport: desktop, theme: 'dark' });
  await shot(browser, 'catalog', '#catalog', { viewport: desktop });
  await shot(browser, 'product', '#product-ethiopia-yirgacheffe', { viewport: desktop });
  await shot(browser, 'subscription', '#subscription', { viewport: desktop });
  await shot(browser, 'mobile', '', { viewport: { width: 390, height: 844 } });
  await browser.close();
})();
