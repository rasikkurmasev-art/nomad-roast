/* E2E-сценарии Nomad Roast (Playwright, без тестового фреймворка): node tests/e2e.js */
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.join(__dirname, '..', 'index.html');
let passed = 0, failed = 0;

function check(name, cond, extra) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' (got: ' + extra + ')' : '')); }
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const text = (sel) => page.textContent(sel).then((s) => (s || '').trim());
  const go = async (hash) => { await page.goto(URL + hash); await page.waitForSelector('#app > *'); };
  const drawerIsOpen = () => document.querySelector('#drawer').classList.contains('is-open');
  const drawerOpen = () => page.waitForFunction(drawerIsOpen);
  const closeDrawer = async () => {
    await drawerOpen();
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('#drawer').classList.contains('is-open'));
  };

  console.log('Home / cart');
  await go('');
  check('hero title present', (await text('h1')).length > 10);
  await page.click('.grid .pcard:first-child [data-act=add]');
  check('cart badge = 1', (await text('#count')) === '1');
  await drawerOpen();
  check('drawer opens after add', true);
  check('drawer has dialog semantics', (await page.getAttribute('#drawer', 'role')) === 'dialog');
  check('focus moves into drawer', await page.evaluate(() => document.querySelector('#drawer').contains(document.activeElement)));
  for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
  check('focus stays trapped in drawer', await page.evaluate(() => document.querySelector('#drawer').contains(document.activeElement)));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#drawer').classList.contains('is-open'));
  check('drawer closes on Esc', true);
  check('closed drawer is inert', await page.$eval('#drawer', (e) => e.inert === true));
  check('cart button label has count', /1/.test(await page.getAttribute('.header__tools [data-act=cart-open]', 'aria-label')));

  console.log('Quiz');
  await page.click('[data-act=quiz-pick][data-v=filter]');
  await page.click('[data-act=quiz-pick][data-v=acid]');
  await page.click('[data-act=quiz-pick][data-v=yes]');
  check('quiz recommends Yirgacheffe', (await text('.quiz__result h3')) === 'Ethiopia Yirgacheffe');

  console.log('Catalog');
  await go('#catalog');
  check('14 products', /14/.test(await text('#found')), await text('#found'));
  await page.check('[data-group=region][value=ethiopia]');
  await page.waitForFunction(() => /\b2\b/.test(document.querySelector('#found').textContent));
  check('region filter = 2', true);
  await page.check('[data-group=format][value=b1000]');
  await page.waitForFunction(() => /\b1\b/.test(document.querySelector('#found').textContent));
  check('region + 1 kg filter = 1', true);
  await page.click('[data-act=filter-reset]');
  await page.selectOption('#sort', 'priceDesc');
  await page.waitForSelector('#grid .pcard');
  check('sort by price desc', (await text('#grid .pcard:first-child h3')).length > 0);

  console.log('Product page');
  await go('#product-ethiopia-yirgacheffe');
  check('price 250 g', (await text('#pp-price')).replace(/\s/g, '') === '5900₸', await text('#pp-price'));
  await page.click('[data-act=pp-weight][data-w="1000"]');
  check('price 1000 g', (await text('#pp-price')).replace(/\s/g, '') === '21200₸', await text('#pp-price'));
  await page.click('[data-act=pp-mode][data-sub="1"]');
  check('price 1000 g subscription -15%', (await text('#pp-price')).replace(/\s/g, '') === '18020₸', await text('#pp-price'));
  await page.selectOption('#pp-grind', 'french');
  await page.click('[data-act=pp-add]');
  await closeDrawer();

  console.log('Subscription builder + checkout');
  await go('#subscription');
  await page.click('[data-act=sb-pick][data-v="2"]'); await page.click('[data-act=sb-next]');
  await page.click('[data-act=sb-pick][data-v=fruit]'); await page.click('[data-act=sb-next]');
  await page.click('[data-act=sb-pick][data-v=biweekly]'); await page.click('[data-act=sb-next]');
  check('monthly price 39 100', (await text('.builder__sum .price--xl')).replace(/\s/g, '') === '39100₸', await text('.builder__sum .price--xl'));
  await page.click('[data-act=sb-add]');
  await page.waitForFunction(() => location.hash === '#checkout');
  check('redirect to checkout', true);
  await page.click('form[data-form=checkout] button[type=submit]');
  check('validation error shown', (await text('#ck-err')).length > 0);
  await page.fill('#ck-promo', 'NOMAD10'); await page.click('[data-act=promo-apply]');
  check('promo accepted', /10/.test(await text('#promo-msg')), await text('#promo-msg'));
  await page.fill('#ck-name', 'Test'); await page.fill('#ck-phone', '+7 701 123 45 67'); await page.fill('#ck-email', 'a@b.kz');
  await page.fill('#ck-addr', 'Алматы, Абая 1');
  await page.fill('#ck-card', '4111 1111 1111 1111'); await page.fill('#ck-exp', '09/29'); await page.fill('#ck-cvc', '123');
  await page.click('form[data-form=checkout] button[type=submit]');
  await page.waitForSelector('.success');
  check('order placed', true);

  console.log('Account');
  await go('#account');
  check('3 orders (2 seed + 1 new)', (await page.$$('.order')).length === 3);
  await page.click('[data-act=sub-toggle]');
  check('subscription paused', (await text('.status')).length > 0 && (await page.$$('.status--pause')).length === 1);
  await page.click('[data-act=repeat]');
  check('reorder adds to cart', Number(await text('#count')) >= 1);
  await closeDrawer();

  console.log('Search and languages');
  await page.click('[data-act=search-open]'); await page.fill('#q', 'черника');
  check('search finds items', (await page.$$('#q-res li a')).length >= 1);
  await page.keyboard.press('Escape');
  const h1ru = await text('h1');
  await page.click('.lang--head [data-lang=kk]'); const h1kk = await text('h1');
  await page.click('.lang--head [data-lang=en]'); const h1en = await text('h1');
  check('h1 differs across languages', h1ru !== h1kk && h1kk !== h1en && h1ru !== h1en, [h1ru, h1kk, h1en].join(' | '));

  console.log('Theme, legal pages, a11y, meta');
  await go('');
  const themeBefore = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.click('[data-act=theme]');
  const themeAfter = await page.evaluate(() => document.documentElement.dataset.theme);
  check('theme toggles', themeBefore !== themeAfter && ['light', 'dark'].includes(themeAfter), themeBefore + ' -> ' + themeAfter);
  await page.waitForTimeout(250); // localStorage в Chromium фиксируется асинхронно
  await page.reload();
  await page.waitForSelector('#app > *');
  check('theme persists after reload', (await page.evaluate(() => document.documentElement.dataset.theme)) === themeAfter);
  await page.click('[data-act=theme]');
  await go('#offer');
  check('offer page renders', (await text('h1')).length > 3 && (await page.$$('.container--narrow p')).length >= 3);
  await go('#privacy');
  check('privacy page renders', (await text('h1')).length > 3);
  check('footer links to #offer and #privacy', (await page.$$('#ftr a[href="#offer"], #ftr a[href="#privacy"]')).length === 2);
  await go('#catalog');
  check('aria-current on active nav', (await page.getAttribute('.nav a.is-active', 'aria-current')) === 'page');
  const d1 = await page.getAttribute('meta[name=description]', 'content');
  await go('#subscription');
  const d2 = await page.getAttribute('meta[name=description]', 'content');
  check('meta description changes per route', d1 !== d2 && d1.length > 20 && d2.length > 20);
  await go('#catalog');
  await page.waitForSelector('#grid .pcard');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(900);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(900);
  const hidden = await page.$$eval('.reveal:not(.is-visible)', (e) => e.length);
  check('all reveal blocks become visible after scrolling', hidden === 0, hidden);
  await page.click('[data-act=search-open]');
  check('focus in search input', await page.evaluate(() => document.activeElement.id === 'q'));
  await page.keyboard.press('Escape');
  check('focus returns after closing search', await page.evaluate(() => !!document.activeElement.closest('.header__tools')));

  console.log('Reduced motion');
  const calmCtx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const calm = await calmCtx.newPage();
  await calm.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await calm.goto(URL);
  await calm.waitForSelector('#app > *');
  check('no reveal hiding with reduced motion', (await calm.$$eval('.reveal', (e) => e.length)) === 0);
  await calm.click('.grid .pcard:first-child [data-act=add]');
  await calm.waitForFunction(drawerIsOpen, null, { timeout: 300 });
  check('drawer opens immediately with reduced motion', true);
  await calmCtx.close();

  console.log('Mobile 360px: no horizontal scroll');
  const mob = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await mob.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  for (const h of ['', '#catalog', '#product-brazil-santos', '#subscription', '#checkout', '#account', '#guide', '#guide-v60', '#about', '#offer', '#privacy']) {
    await mob.goto(URL + h); await mob.waitForSelector('#app > *'); await mob.waitForTimeout(150);
    check('no overflow: ' + (h || '#home'), !(await mob.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  }

  check('no console errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
