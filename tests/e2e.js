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

  console.log('Home / cart');
  await go('');
  check('hero title present', (await text('h1')).length > 10);
  await page.click('.grid .pcard:first-child [data-act=add]');
  check('cart badge = 1', (await text('#count')) === '1');
  check('drawer opens', await page.$eval('#drawer', (e) => e.classList.contains('is-open')));
  await page.keyboard.press('Escape');
  check('drawer closes on Esc', !(await page.$eval('#drawer', (e) => e.classList.contains('is-open'))));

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
  await page.keyboard.press('Escape');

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
  await page.keyboard.press('Escape');

  console.log('Search and languages');
  await page.click('[data-act=search-open]'); await page.fill('#q', 'черника');
  check('search finds items', (await page.$$('#q-res li a')).length >= 1);
  await page.keyboard.press('Escape');
  const h1ru = await text('h1');
  await page.click('.lang--head [data-lang=kk]'); const h1kk = await text('h1');
  await page.click('.lang--head [data-lang=en]'); const h1en = await text('h1');
  check('h1 differs across languages', h1ru !== h1kk && h1kk !== h1en && h1ru !== h1en, [h1ru, h1kk, h1en].join(' | '));

  console.log('Mobile 360px: no horizontal scroll');
  const mob = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await mob.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  for (const h of ['', '#catalog', '#product-brazil-santos', '#subscription', '#checkout', '#account', '#guide', '#guide-v60', '#about']) {
    await mob.goto(URL + h); await mob.waitForSelector('#app > *'); await mob.waitForTimeout(150);
    check('no overflow: ' + (h || '#home'), !(await mob.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
  }

  check('no console errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
