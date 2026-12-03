(function () {
  'use strict';

  /* =====================================================
     Утилиты
  ===================================================== */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var byId = {};
  PRODUCTS.forEach(function (p) { byId[p.id] = p; });

  var FREE_SHIP = 15000, SUB_DISC = 0.15, PROMO = { NOMAD10: 0.1 };
  var DELIVERY = { courier: 1500, point: 800, pickup: 0 };
  var PER_KG = { classic: 17000, fruit: 23000, mix: 20000 };
  var LS_KEY = 'nomad-roast-v1';

  /* =====================================================
     Состояние (localStorage)
  ===================================================== */
  function load() {
    var d = {};
    try { d = JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch (e) {}
    return {
      lang: d.lang || 'ru',
      cart: d.cart || [],
      orders: d.orders || SEED_ORDERS,
      sub: d.sub === undefined ? SEED_SUB : d.sub,
      addrs: d.addrs || SEED_ADDRS,
      promo: d.promo || null,
      theme: d.theme || null
    };
  }
  var S = load();
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) {} }

  // Временное состояние интерфейса
  var F = { method: [], region: [], taste: [], format: [], sort: 'popular' };
  var PP = { weight: 250, grind: 'whole', sub: false, slide: 0 };
  var Q = { step: 0, a: {} };
  var SB = { step: 1, volume: 1, profile: 'classic', grind: 'whole', freq: 'monthly' };
  var CK = { delivery: 'courier', pay: 'card', done: null };
  var lastRoute = null;
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lastFocus = null, skelTimer = null;

  function currentTheme() { return S.theme || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }
  function applyTheme() { document.documentElement.dataset.theme = currentTheme(); }

  /* =====================================================
     Перевод и форматирование
  ===================================================== */
  function t(key, vars) {
    var s = (I18N[S.lang] && I18N[S.lang][key]);
    if (s === undefined) s = I18N.ru[key];
    if (s === undefined) s = key;
    if (vars) for (var k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }
  var money = function (n) { return Math.round(n).toLocaleString('ru-RU') + ' ₸'; };
  function dateFmt(iso) {
    var d = new Date(iso + 'T12:00:00');
    var loc = S.lang === 'en' ? 'en-GB' : S.lang === 'kk' ? 'kk-KZ' : 'ru-RU';
    try { return d.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return iso; }
  }
  function isoDate(offset) {
    var d = new Date(); d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  }
  function pName(p) { return p.type === 'accessory' ? t('p.' + p.id) : p.name; }
  function minPrice(p) { return p.type === 'coffee' ? p.price250 : p.price; }
  function weightLabel(w) { return w === 1000 ? t('w.1kg') : w + ' ' + t('w.g'); }

  /* =====================================================
     Цены и корзина
  ===================================================== */
  function subCalc(cfg) {
    var full = cfg.volume * PER_KG[cfg.profile];
    var monthly = Math.round(full * (1 - SUB_DISC) / 100) * 100;
    var n = cfg.freq === 'biweekly' ? 2 : 1;
    return { full: full, monthly: monthly, saved: full - monthly, deliveries: n, perDelivery: Math.round(monthly / n / 100) * 100 };
  }
  function unit(l) {
    if (l.kind === 'sub') return subCalc(l.cfg).perDelivery;
    var p = byId[l.pid], base = p.type === 'coffee' ? (l.weight === 1000 ? p.price1000 : p.price250) : p.price;
    if (l.sub) base = Math.round(base * (1 - SUB_DISC) / 10) * 10;
    return base;
  }
  function lineKey(l) { return l.kind === 'sub' ? 'sub-' + l.cfg.volume + l.cfg.profile + l.cfg.grind + l.cfg.freq : [l.pid, l.weight || 0, l.grind || '', l.sub ? 's' : 'o'].join('|'); }
  function cartCount() { return S.cart.reduce(function (n, l) { return n + l.qty; }, 0); }
  function subtotal() { return S.cart.reduce(function (n, l) { return n + unit(l) * l.qty; }, 0); }
  function discountAmt() { return S.promo && PROMO[S.promo] ? Math.round(subtotal() * PROMO[S.promo]) : 0; }
  function shipping(sub) {
    if (sub >= FREE_SHIP) return 0;
    return DELIVERY[CK.delivery];
  }

  function addLine(line, silent, srcEl) {
    line.key = lineKey(line);
    var ex = S.cart.filter(function (l) { return l.key === line.key; })[0];
    if (ex) ex.qty += line.qty || 1; else { line.qty = line.qty || 1; S.cart.push(line); }
    save(); updateBadge(true);
    if (silent) return;
    renderDrawer();
    if (srcEl && !reduceMotion && flyToCart(srcEl)) setTimeout(openDrawer, 520);
    else openDrawer();
  }
  // Миниатюра товара «летит» в иконку корзины
  function flyToCart(src) {
    var target = $('.header__tools [data-act=cart-open]');
    if (!src || !target || !src.getBoundingClientRect || !src.animate) return false;
    var a = src.getBoundingClientRect(), b = target.getBoundingClientRect();
    if (!a.width || !b.width) return false;
    var clone = src.cloneNode(true);
    clone.removeAttribute('id');
    clone.style.cssText = 'position:fixed;z-index:130;pointer-events:none;margin:0;left:' + a.left + 'px;top:' + a.top + 'px;width:' + a.width + 'px;height:' + a.height + 'px;';
    document.body.appendChild(clone);
    var dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    var anim = clone.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: 'translate(' + dx * 0.6 + 'px,' + (dy * 0.6 - 60) + 'px) scale(.5)', opacity: .95, offset: .55 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.08)', opacity: .2 }
    ], { duration: 500, easing: 'cubic-bezier(.5,0,.75,.4)' });
    anim.onfinish = function () { clone.remove(); };
    return true;
  }
  function lineTitle(l) {
    if (l.kind === 'sub') return t('sub.line') + ': ' + t('sb.prof.' + l.cfg.profile);
    return pName(byId[l.pid]);
  }
  function lineMeta(l) {
    if (l.kind === 'sub') return volLabel(l.cfg.volume) + ' · ' + t('sb.freq.' + l.cfg.freq) + ' · ' + t('g.' + l.cfg.grind);
    var p = byId[l.pid];
    if (p.type === 'coffee') return weightLabel(l.weight) + ' · ' + t('g.' + l.grind) + (l.sub ? ' · ' + t('pp.sub') : '');
    if (p.type === 'drip') return p.qty + ' ' + t('pcs');
    return '';
  }
  function volLabel(v) { return v === 0.5 ? '500 ' + t('w.g') : v + ' ' + t('w.kg'); }

  /* =====================================================
     Мелкие компоненты
  ===================================================== */
  function dots(n, label) {
    var s = '<span class="dots" role="img" aria-label="' + esc(label + ' ' + n + '/5') + '">';
    for (var i = 1; i <= 5; i++) s += '<i class="' + (i <= n ? 'on' : '') + '"></i>';
    return s + '</span>';
  }
  function chips(p) {
    return '<ul class="chips">' + (p.notes || []).map(function (n) { return '<li>' + esc(t('n.' + n)) + '</li>'; }).join('') + '</ul>';
  }
  function grindOptions(sel) {
    return GRINDS.map(function (g) { return '<option value="' + g + '"' + (g === sel ? ' selected' : '') + '>' + esc(t('g.' + g)) + '</option>'; }).join('');
  }
  function card(p, opts) {
    opts = opts || {};
    var origin = p.type === 'coffee' ? t('c.' + p.country) + ' · ' + t('proc.' + p.process) : p.type === 'drip' ? t('cat.drip') : t('cat.acc');
    var badge = p.badge ? '<span class="badge badge--' + p.badge + '">' + t('badge.' + p.badge) + '</span>' : '';
    var meters = p.type === 'accessory' ? '' :
      '<div class="meters"><span>' + t('acidity') + dots(p.acidity, t('acidity')) + '</span><span>' + t('density') + dots(p.density, t('density')) + '</span></div>';
    var grind = opts.grind && p.type === 'coffee' ? '<label class="sr" for="gr-' + p.id + '">' + t('pp.grind') + '</label><select class="select select--sm" id="gr-' + p.id + '">' + grindOptions('whole') + '</select>' : '';
    return '<article class="pcard">' + badge +
      '<a class="pcard__img" href="#product-' + p.id + '" aria-label="' + esc(pName(p)) + '">' + Art.main(p) + '</a>' +
      '<div class="pcard__body"><p class="pcard__origin">' + esc(origin) + '</p>' +
      '<h3 class="pcard__title"><a href="#product-' + p.id + '">' + esc(pName(p)) + '</a></h3>' +
      (p.notes ? chips(p) : '') + meters + grind +
      '<div class="pcard__foot"><span class="price">' + (p.type === 'coffee' ? t('from') + ' ' : '') + money(minPrice(p)) + '</span>' +
      '<button class="btn btn--accent btn--sm" data-act="add" data-pid="' + p.id + '">' + t('add') + '</button></div></div></article>';
  }

  /* =====================================================
     Header / Footer
  ===================================================== */
  function renderHeader() {
    var langs = ['ru', 'kk', 'en'].map(function (l) {
      return '<button type="button" data-act="lang" data-lang="' + l + '" class="' + (S.lang === l ? 'is-active' : '') + '" aria-pressed="' + (S.lang === l) + '">' + (l === 'kk' ? 'KZ' : l.toUpperCase()) + '</button>';
    }).join('');
    $('#hdr').innerHTML =
      '<div class="container header__inner">' +
      '<a href="#home" class="logo" aria-label="Nomad Roast"><span class="logo__mark"></span>NOMAD <b>ROAST</b></a>' +
      '<nav class="nav" id="nav" aria-label="Main">' +
      '<a href="#catalog" data-nav="catalog">' + t('nav.catalog') + '</a>' +
      '<a href="#subscription" data-nav="subscription">' + t('nav.sub') + '</a>' +
      '<a href="#guide" data-nav="guide">' + t('nav.guide') + '</a>' +
      '<a href="#about" data-nav="about">' + t('nav.about') + '</a>' +
      '<a href="#account" class="nav__acc" data-nav="account">' + t('nav.account') + '</a>' +
      '<div class="lang lang--nav" role="group" aria-label="Language">' + langs + '</div></nav>' +
      '<div class="header__tools">' +
      '<div class="lang lang--head" role="group" aria-label="Language">' + langs + '</div>' +
      '<button class="icon-btn" data-act="theme" aria-label="' + t(currentTheme() === 'dark' ? 'theme.light' : 'theme.dark') + '"><svg viewBox="0 0 24 24" class="ico-moon"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg><svg viewBox="0 0 24 24" class="ico-sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>' +
      '<button class="icon-btn" data-act="search-open" aria-label="' + t('search') + '"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg></button>' +
      '<a class="icon-btn icon-btn--acc" href="#account" aria-label="' + t('nav.account') + '"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 5-7 8-7s7 2 8 7"/></svg></a>' +
      '<button class="icon-btn" data-act="cart-open" aria-label="' + t('cart.title') + '"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1.2 11H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg><span class="count" id="count"></span></button>' +
      '<button class="icon-btn burger" data-act="menu" aria-label="Menu" aria-expanded="false"><span></span><span></span><span></span></button>' +
      '</div></div>';
    updateBadge();
  }
  function updateBadge(bump) {
    var c = $('#count'), n = cartCount();
    if (!c) return;
    c.textContent = n; c.hidden = !n; c.setAttribute('aria-hidden', 'true');
    var btn = c.closest('button'); if (btn) btn.setAttribute('aria-label', t('cart.aria', { n: n }));
    if (bump && !reduceMotion) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  }
  function setActiveNav(route) {
    var key = route.name === 'product' ? 'catalog' : route.name === 'guide' ? 'guide' : route.name;
    $$('.nav a').forEach(function (a) {
      var on = a.dataset.nav === key;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function renderFooter() {
    $('#ftr').innerHTML =
      '<div class="container footer__grid">' +
      '<div><a href="#home" class="logo logo--light"><span class="logo__mark"></span>NOMAD <b>ROAST</b></a><p class="footer__about">' + t('footer.about') + '</p>' +
      '<p class="footer__social"><a href="https://instagram.com" target="_blank" rel="noopener">Instagram</a><a href="https://t.me" target="_blank" rel="noopener">Telegram</a></p></div>' +
      '<div><h4>' + t('footer.nav') + '</h4><a href="#catalog">' + t('nav.catalog') + '</a><a href="#subscription">' + t('nav.sub') + '</a><a href="#guide">' + t('nav.guide') + '</a><a href="#about">' + t('nav.about') + '</a><a href="#account">' + t('nav.account') + '</a></div>' +
      '<div><h4>' + t('footer.contacts') + '</h4><p>' + t('footer.addr') + '</p><p>+7 701 000 00 00</p><p>hello@nomadroast.example</p><p>' + t('footer.hours') + '</p></div>' +
      '<div><h4>' + t('footer.news') + '</h4><p>' + t('footer.newsText') + '</p>' +
      '<form class="news" data-form="newsletter" novalidate><label class="sr" for="nl-email">Email</label><input id="nl-email" type="email" placeholder="email@example.com" autocomplete="email"><button class="btn btn--accent" type="submit">' + t('footer.subscribe') + '</button></form>' +
      '<p class="form-msg" id="nl-msg" role="status"></p></div></div>' +
      '<div class="container footer__bottom"><span>© ' + new Date().getFullYear() + ' Nomad Roast · ' + t('footer.demo') + '</span>' +
      '<span class="pay"><b>VISA</b><b>Mastercard</b><b>Kaspi Pay</b><b>Apple Pay</b><b>Google Pay</b></span>' +
      '<span><a href="#offer">' + t('footer.offer') + '</a> · <a href="#privacy">' + t('footer.privacy') + '</a></span></div>';
  }

  /* =====================================================
     Drawer (корзина) и поиск
  ===================================================== */
  function renderDrawer() {
    var sub = subtotal(), left = Math.max(0, FREE_SHIP - sub), pct = Math.min(100, Math.round(sub / FREE_SHIP * 100));
    var lines = S.cart.map(function (l) {
      var art = l.kind === 'sub' ? Art.main({ type: 'coffee', name: 'Subscription', label: 'SUBSCRIPTION', color: '#5C6B53' }) : Art.main(byId[l.pid]);
      return '<li class="line"><div class="line__img">' + art + '</div><div class="line__info"><p class="line__title">' + esc(lineTitle(l)) + '</p><p class="line__meta">' + esc(lineMeta(l)) + '</p>' +
        '<div class="qty"><button data-act="qty" data-key="' + esc(l.key) + '" data-d="-1" aria-label="−">−</button><span>' + l.qty + '</span><button data-act="qty" data-key="' + esc(l.key) + '" data-d="1" aria-label="+">+</button>' +
        '<button class="link" data-act="remove" data-key="' + esc(l.key) + '">' + t('remove') + '</button></div></div><p class="line__price">' + money(unit(l) * l.qty) + '</p></li>';
    }).join('');
    $('#drawer').innerHTML =
      '<div class="drawer__head"><h2>' + t('cart.title') + '</h2><button class="icon-btn" data-act="close-all" aria-label="' + t('close') + '">✕</button></div>' +
      (S.cart.length ?
        '<div class="ship"><p>' + (left ? t('cart.left', { n: '<b>' + money(left) + '</b>' }) : '✓ ' + t('cart.freeOk')) + '</p><div class="bar"><span style="width:' + pct + '%"></span></div></div>' +
        '<ul class="lines">' + lines + '</ul>' +
        '<div class="drawer__foot"><p class="row"><span>' + t('cart.subtotal') + '</span><b>' + money(sub) + '</b></p><a class="btn btn--accent btn--block" href="#checkout" data-act="close-all">' + t('cart.checkout') + '</a></div>'
        : '<div class="empty"><p>' + t('cart.empty') + '</p><a class="btn btn--accent" href="#catalog" data-act="close-all">' + t('cart.toCatalog') + '</a></div>');
  }
  function openDrawer() {
    var d = $('#drawer');
    if (!d.classList.contains('is-open') && $('#search').hidden) lastFocus = document.activeElement;
    $('#overlay').hidden = false; d.inert = false; d.classList.add('is-open'); d.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lock');
    var b = $('#drawer .icon-btn'); if (b) b.focus();
  }
  function closeAll() {
    var wasOpen = $('#drawer').classList.contains('is-open') || !$('#search').hidden;
    $('#overlay').hidden = true; $('#drawer').classList.remove('is-open'); $('#drawer').setAttribute('aria-hidden', 'true'); $('#drawer').inert = true;
    $('#search').hidden = true; document.body.classList.remove('lock');
    var nav = $('#nav'); if (nav) { nav.classList.remove('is-open'); var bg = $('.burger'); if (bg) bg.setAttribute('aria-expanded', 'false'); }
    if (wasOpen && lastFocus && document.body.contains(lastFocus) && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
    lastFocus = null;
  }
  // Фокус не уходит за пределы открытого drawer или окна поиска
  function trapTab(e) {
    var box = $('#drawer').classList.contains('is-open') ? $('#drawer') : (!$('#search').hidden ? $('#search') : null);
    if (!box || e.key !== 'Tab') return;
    var f = $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', box).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function toast(msg) {
    var el = $('#toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function openSearch() {
    if ($('#search').hidden) lastFocus = document.activeElement;
    $('#overlay').hidden = false;
    var box = $('#search'); box.hidden = false; document.body.classList.add('lock');
    box.innerHTML = '<div class="search__box"><div class="search__bar"><input id="q" type="search" placeholder="' + esc(t('search.ph')) + '" autocomplete="off" aria-label="' + esc(t('search')) + '"><button class="icon-btn" data-act="close-all" aria-label="' + t('close') + '">✕</button></div><ul class="search__res" id="q-res" aria-live="polite"></ul></div>';
    $('#q').focus(); runSearch('');
  }
  function runSearch(q) {
    q = q.trim().toLowerCase();
    var list = PRODUCTS.filter(function (p) {
      if (!q) return p.pop >= 90;
      var hay = [pName(p), p.country ? t('c.' + p.country) : '', (p.notes || []).map(function (n) { return t('n.' + n); }).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    }).slice(0, 8);
    $('#q-res').innerHTML = list.length ? list.map(function (p) {
      return '<li><a href="#product-' + p.id + '" data-act="close-all"><span class="search__img">' + Art.main(p) + '</span><span><b>' + esc(pName(p)) + '</b><small>' + esc(p.country ? t('c.' + p.country) : (p.type === 'drip' ? t('cat.drip') : t('cat.acc'))) + ' · ' + money(minPrice(p)) + '</small></span></a></li>';
    }).join('') : '<li class="search__empty">' + t('search.empty') + '</li>';
  }

  /* =====================================================
     Страницы
  ===================================================== */
  function parseRoute() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    if (h.indexOf('product-') === 0) return { name: 'product', id: h.slice(8) };
    if (h.indexOf('guide-') === 0) return { name: 'guide', id: h.slice(6) };
    if (['catalog', 'subscription', 'checkout', 'account', 'guide', 'about', 'offer', 'privacy'].indexOf(h) !== -1) return { name: h };
    return { name: 'home' };
  }

  /* ---------- Главная ---------- */
  function viewHome() {
    var popular = PRODUCTS.filter(function (p) { return p.type === 'coffee'; }).sort(function (a, b) { return b.pop - a.pop; }).slice(0, 4);
    return '' +
      '<section class="hero"><div class="container hero__inner">' +
      '<div class="hero__text"><p class="eyebrow">' + t('hero.eyebrow') + '</p><h1>' + t('hero.title').split(' ').map(function (w, i) { return '<span style="--i:' + i + '">' + esc(w) + '</span>'; }).join(' ') + '</h1><p class="lead">' + t('hero.lead') + '</p>' +
      '<div class="hero__btns"><a class="btn btn--accent" href="#catalog">' + t('hero.btn1') + '</a><a class="btn btn--outline" href="#subscription">' + t('hero.btn2') + '</a></div>' +
      '<ul class="hero__facts"><li><b>' + t('hero.f1b') + '</b>' + t('hero.f1') + '</li><li><b>' + t('hero.f2b') + '</b>' + t('hero.f2') + '</li><li><b>' + t('hero.f3b') + '</b>' + t('hero.f3') + '</li></ul></div>' +
      '<div class="hero__art">' + Art.hero() + '</div></div></section>' +

      '<section class="section"><div class="container"><header class="section__head"><div><p class="eyebrow">' + t('pop.eyebrow') + '</p><h2>' + t('pop.title') + '</h2></div><a class="link-arrow" href="#catalog">' + t('pop.all') + ' →</a></header>' +
      '<div class="grid">' + popular.map(function (p) { return card(p, { grind: true }); }).join('') + '</div></div></section>' +

      '<section class="section section--sand"><div class="container"><header class="section__head"><div><p class="eyebrow">' + t('quiz.eyebrow') + '</p><h2>' + t('quiz.title') + '</h2></div></header><div class="quiz" id="quiz">' + quizHTML() + '</div></div></section>' +

      '<section class="section"><div class="container"><header class="section__head"><div><p class="eyebrow">' + t('subs.eyebrow') + '</p><h2>' + t('subs.title') + '</h2></div></header>' +
      '<ol class="steps"><li><span>1</span><h3>' + t('subs.s1t') + '</h3><p>' + t('subs.s1d') + '</p></li><li><span>2</span><h3>' + t('subs.s2t') + '</h3><p>' + t('subs.s2d') + '</p></li><li><span>3</span><h3>' + t('subs.s3t') + '</h3><p>' + t('subs.s3d') + '</p></li></ol>' +
      '<p class="center"><a class="btn btn--accent" href="#subscription">' + t('subs.cta') + '</a></p></div></section>' +

      '<section class="section section--sand"><div class="container"><header class="section__head"><div><p class="eyebrow">' + t('guide.eyebrow') + '</p><h2>' + t('guide.title') + '</h2></div><a class="link-arrow" href="#guide">' + t('guide.all') + ' →</a></header><div class="grid grid--3">' + GUIDES.map(guideCard).join('') + '</div></div></section>' +

      '<section class="section"><div class="container"><header class="section__head"><div><p class="eyebrow">' + t('rev.eyebrow') + '</p><h2>' + t('rev.title') + '</h2></div></header>' +
      '<div class="grid grid--3">' + REVIEWS.map(function (r) { return '<figure class="review"><div class="stars" aria-label="' + r.stars + '/5">' + '★★★★★'.slice(0, r.stars) + '<i>' + '★★★★★'.slice(r.stars) + '</i></div><blockquote>' + esc(r[S.lang]) + '</blockquote><figcaption><b>' + esc(r.name) + '</b> · ' + esc(r.city) + '</figcaption></figure>'; }).join('') + '</div>' +
      '<div class="insta"><p class="insta__title">@nomadroast</p><div class="insta__grid">' + instaTiles() + '</div></div></div></section>';
  }
  function instaTiles() {
    var tiles = [['brazil-santos', 0], ['x', 2], ['ethiopia-yirgacheffe', 0], ['x', 1], ['colombia-huila', 0], ['x', 2]];
    return tiles.map(function (x, i) {
      var p = byId[x[0]] || PRODUCTS[0];
      return '<a class="insta__tile t' + (i % 3) + '" href="https://instagram.com" target="_blank" rel="noopener" aria-label="Instagram">' + Art.slide(p, x[1]) + '</a>';
    }).join('');
  }
  function guideCard(g) {
    var d = g[S.lang];
    return '<a class="gcard" href="#guide-' + g.id + '"><div class="gcard__art" style="background:' + g.color + '"><span class="gcard__time">' + g.time + ' ' + t('min') + '</span>' + Art.cup() + '</div>' +
      '<div class="gcard__body"><p class="gcard__ratio">' + t('guide.ratio') + ' ' + g.ratio + ' · ' + g.temp + '</p><h3>' + esc(d.title) + '</h3><p class="gcard__lead">' + esc(d.lead) + '</p><span class="gcard__btn">' + t('guide.read') + ' <i>→</i></span></div></a>';
  }

  /* ---------- Квиз ---------- */
  var QUIZ = [
    { id: 'method', opts: ['espresso', 'filter', 'turka', 'french'] },
    { id: 'taste', opts: ['acid', 'sweet', 'bitter'] },
    { id: 'grinder', opts: ['yes', 'no'] }
  ];
  function recommend(a) {
    var want = { espresso: ['espresso'], filter: ['filter'], turka: ['universal'], french: ['universal'] }[a.method];
    var best = null, bs = -1;
    PRODUCTS.filter(function (p) { return p.type === 'coffee'; }).forEach(function (p) {
      var s = p.pop / 100;
      if (p.method.some(function (m) { return want.indexOf(m) !== -1; })) s += 3;
      else if (p.method.indexOf('universal') !== -1) s += 1;
      if (p.taste === a.taste) s += 3;
      if (s > bs) { bs = s; best = p; }
    });
    return best;
  }
  function quizHTML() {
    var dotsHtml = '<div class="quiz__dots">' + QUIZ.map(function (_, i) { return '<i class="' + (i <= Q.step ? 'on' : '') + '"></i>'; }).join('') + '</div>';
    if (Q.step >= QUIZ.length) {
      var p = recommend(Q.a);
      var gr = Q.a.grinder === 'yes' ? 'whole' : Q.a.method === 'espresso' ? 'espresso' : Q.a.method === 'filter' ? 'filter' : Q.a.method === 'turka' ? 'turka' : 'french';
      return dotsHtml + '<div class="quiz__result"><div class="quiz__pack">' + Art.main(p) + '</div><div><p class="eyebrow">' + t('quiz.result') + '</p><h3>' + esc(p.name) + '</h3>' + chips(p) +
        '<p>' + t('quiz.why', { method: t('quiz.m.' + Q.a.method), taste: t('taste.' + Q.a.taste) }) + '</p><p><b>' + t('quiz.grind') + ':</b> ' + esc(t('g.' + gr)) + '</p>' +
        '<div class="hero__btns"><button class="btn btn--accent" data-act="quiz-add" data-pid="' + p.id + '" data-grind="' + gr + '">' + t('add') + ' · ' + money(p.price250) + '</button><a class="btn btn--outline" href="#product-' + p.id + '">' + t('quiz.open') + '</a><button class="link" data-act="quiz-reset">' + t('quiz.again') + '</button></div></div></div>';
    }
    var q = QUIZ[Q.step];
    return dotsHtml + '<p class="quiz__step">' + t('quiz.step', { n: Q.step + 1, total: QUIZ.length }) + '</p><h3 class="quiz__q">' + t('quiz.q.' + q.id) + '</h3><div class="quiz__opts">' +
      q.opts.map(function (o) { return '<button class="opt" data-act="quiz-pick" data-q="' + q.id + '" data-v="' + o + '">' + t('quiz.o.' + q.id + '.' + o) + '</button>'; }).join('') + '</div>' +
      (Q.step ? '<button class="link" data-act="quiz-back">← ' + t('back') + '</button>' : '');
  }
  function refreshQuiz() { var el = $('#quiz'); if (el) el.innerHTML = quizHTML(); }

  /* ---------- Каталог ---------- */
  var REGIONS = ['ethiopia', 'colombia', 'brazil', 'kenya', 'guatemala', 'costarica'];
  function filterGroup(name, values, labelFn) {
    return '<fieldset class="fgroup"><legend>' + t('f.' + name) + '</legend>' + values.map(function (v) {
      return '<label class="fcheck"><input type="checkbox" data-change="filter" data-group="' + name + '" value="' + v + '"' + (F[name].indexOf(v) !== -1 ? ' checked' : '') + '><span>' + esc(labelFn(v)) + '</span></label>';
    }).join('') + '</fieldset>';
  }
  function viewCatalog() {
    return '<section class="section section--tight"><div class="container"><header class="page-head"><h1>' + t('cat.title') + '</h1><p>' + t('cat.lead') + '</p></header>' +
      '<div class="catalog"><aside class="filters" id="filters"><button class="btn btn--outline btn--block filters__toggle" data-act="filters-toggle" aria-expanded="false">' + t('f.title') + '</button><div class="filters__body">' +
      filterGroup('method', ['espresso', 'filter', 'universal'], function (v) { return t('m.' + v); }) +
      filterGroup('region', REGIONS, function (v) { return t('c.' + v); }) +
      filterGroup('taste', ['acid', 'sweet', 'bitter'], function (v) { return t('taste.' + v); }) +
      filterGroup('format', ['b250', 'b1000', 'drip', 'acc'], function (v) { return t('fmt.' + v); }) +
      '<button class="link" data-act="filter-reset">' + t('f.reset') + '</button></div></aside>' +
      '<div><div class="toolbar"><p id="found"></p><label class="sort"><span>' + t('sort.label') + '</span><select class="select select--sm" id="sort" data-change="sort">' +
      ['popular', 'priceAsc', 'priceDesc', 'new'].map(function (s) { return '<option value="' + s + '"' + (F.sort === s ? ' selected' : '') + '>' + t('sort.' + s) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="grid grid--cat" id="grid"></div></div></div></div></section>';
  }
  function filtered() {
    var list = PRODUCTS.filter(function (p) {
      if (F.method.length && !(p.method || []).some(function (m) { return F.method.indexOf(m) !== -1; })) return false;
      if (F.region.length && F.region.indexOf(p.country) === -1) return false;
      if (F.taste.length && F.taste.indexOf(p.taste) === -1) return false;
      if (F.format.length) {
        var ok = F.format.some(function (f) {
          if (f === 'b250') return p.type === 'coffee' && p.sizes.indexOf(250) !== -1;
          if (f === 'b1000') return p.type === 'coffee' && p.sizes.indexOf(1000) !== -1;
          if (f === 'drip') return p.type === 'drip';
          return p.type === 'accessory';
        });
        if (!ok) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      if (F.sort === 'priceAsc') return minPrice(a) - minPrice(b);
      if (F.sort === 'priceDesc') return minPrice(b) - minPrice(a);
      if (F.sort === 'new') return b.added - a.added;
      return b.pop - a.pop;
    });
    return list;
  }
  function updateGrid(animate) {
    var g = $('#grid'); if (!g) return;
    var list = filtered();
    $('#found').textContent = t('found', { n: list.length });
    clearTimeout(skelTimer);
    var draw = function () {
      g.setAttribute('aria-busy', 'false');
      g.innerHTML = list.length ? list.map(function (p) { return card(p); }).join('') : '<div class="empty"><p>' + t('f.none') + '</p><button class="btn btn--outline" data-act="filter-reset">' + t('f.reset') + '</button></div>';
      initReveal(g);
    };
    if (animate && !reduceMotion && list.length) {
      g.setAttribute('aria-busy', 'true');
      var n = Math.min(Math.max(list.length, 3), 9), sk = '';
      for (var i = 0; i < n; i++) sk += '<div class="skel-card" aria-hidden="true"><div class="skel-card__img"></div><i></i><i></i><i></i></div>';
      g.innerHTML = sk;
      skelTimer = setTimeout(draw, 170);
    } else draw();
  }
  // Плавное появление блоков при прокрутке
  var revealIO = null;
  function initReveal(root) {
    if (reduceMotion) return;
    var sel = '.pcard, .gcard, .section__head, .steps li, .review, .quiz, .insta, .gallery, .pinfo, .builder > *, .checkout > *, .account > .box, .page-head, .cross h2, .callout, .facts li, .specs, .container--narrow > h1, .guide-steps li';
    var els = $$(sel, root || document).filter(function (e) { return !e.closest('.drawer, .search, .hero'); });
    if (!('IntersectionObserver' in window)) return;
    if (!revealIO) revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-visible'); revealIO.unobserve(en.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    els.forEach(function (e) {
      if (e.classList.contains('reveal')) return;
      var idx = Array.prototype.indexOf.call(e.parentNode.children, e);
      e.style.setProperty('--d', (idx % 4) * 70 + 'ms');
      e.classList.add('reveal');
      revealIO.observe(e);
    });
  }

  /* ---------- Карточка товара ---------- */
  function viewProduct(id) {
    var p = byId[id];
    if (!p) return viewCatalog();
    var isCoffee = p.type === 'coffee';
    var origin = isCoffee ? t('c.' + p.country) : p.type === 'drip' ? t('cat.drip') : t('cat.acc');
    var thumbs = [0, 1, 2].map(function (i) { return '<button class="thumb' + (PP.slide === i ? ' is-active' : '') + '" data-act="pp-slide" data-i="' + i + '" aria-label="' + t('pp.photo') + ' ' + (i + 1) + '">' + Art.slide(p, i) + '</button>'; }).join('');
    var price = ppPrice(p);
    var opts = '';
    if (isCoffee) {
      opts += '<div class="opt-group"><p class="opt-label">' + t('pp.buy') + '</p><div class="seg"><button class="' + (!PP.sub ? 'is-active' : '') + '" data-act="pp-mode" data-sub="0">' + t('pp.once') + '</button><button class="' + (PP.sub ? 'is-active' : '') + '" data-act="pp-mode" data-sub="1">' + t('pp.sub') + ' <em>−15%</em></button></div></div>' +
        '<div class="opt-group"><p class="opt-label">' + t('pp.weight') + '</p><div class="seg">' + p.sizes.map(function (w) { return '<button class="' + (PP.weight === w ? 'is-active' : '') + '" data-act="pp-weight" data-w="' + w + '">' + weightLabel(w) + '</button>'; }).join('') + '</div></div>' +
        '<div class="opt-group"><label class="opt-label" for="pp-grind">' + t('pp.grind') + '</label><select class="select" id="pp-grind" data-change="pp-grind">' + grindOptions(PP.grind) + '</select></div>';
    }
    var specs = '';
    if (isCoffee) {
      specs = '<dl class="specs"><div><dt>' + t('spec.country') + '</dt><dd>' + origin + '</dd></div><div><dt>' + t('spec.alt') + '</dt><dd>' + p.altitude + ' ' + t('spec.m') + '</dd></div><div><dt>' + t('spec.proc') + '</dt><dd>' + t('proc.' + p.process) + '</dd></div><div><dt>' + t('spec.q') + '</dt><dd>' + p.q + '</dd></div><div><dt>' + t('acidity') + '</dt><dd>' + dots(p.acidity, t('acidity')) + '</dd></div><div><dt>' + t('density') + '</dt><dd>' + dots(p.density, t('density')) + '</dd></div><div><dt>' + t('spec.roast') + '</dt><dd>' + t('spec.roastV') + '</dd></div></dl>';
    } else if (p.type === 'drip') {
      specs = '<dl class="specs"><div><dt>' + t('spec.pack') + '</dt><dd>' + p.qty + ' × 10 ' + t('w.g') + '</dd></div><div><dt>' + t('acidity') + '</dt><dd>' + dots(p.acidity, t('acidity')) + '</dd></div><div><dt>' + t('density') + '</dt><dd>' + dots(p.density, t('density')) + '</dd></div></dl>';
    }
    var desc = isCoffee ? t('pd.coffee', { name: p.name, country: origin, notes: p.notes.map(function (n) { return t('n.' + n); }).join(', '), proc: t('proc.' + p.process).toLowerCase() }) : p.type === 'drip' ? t('pd.drip') : t('pd.' + p.id);
    var cross = (isCoffee || p.type === 'drip' ? ['acc-filters', 'acc-v60', 'acc-scale', 'drip-classic'] : ['ethiopia-yirgacheffe', 'colombia-huila', 'nomad-espresso', 'acc-filters']).filter(function (x) { return x !== p.id; }).slice(0, 4);
    return '<section class="section section--tight"><div class="container"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">' + t('crumb.home') + '</a> / <a href="#catalog">' + t('nav.catalog') + '</a> / <span>' + esc(pName(p)) + '</span></nav>' +
      '<div class="product"><div class="gallery"><div class="gallery__main">' + Art.slide(p, PP.slide) + '</div><div class="gallery__thumbs">' + thumbs + '</div></div>' +
      '<div class="pinfo"><p class="eyebrow">' + esc(origin) + '</p><h1>' + esc(pName(p)) + '</h1>' + (p.notes ? chips(p) : '') + '<p class="pinfo__desc">' + desc + '</p>' + opts +
      '<div class="buy"><div><p class="price price--xl" id="pp-price">' + money(price) + '</p>' + (PP.sub && isCoffee ? '<p class="price-old">' + money(ppBase(p)) + '</p>' : '') + '</div><button class="btn btn--accent btn--lg" data-act="pp-add" data-pid="' + p.id + '">' + t('add') + '</button></div>' +
      '<ul class="perks"><li>' + t(p.type === 'accessory' ? 'pp.perk3' : 'pp.perk1') + '</li><li>' + t('pp.perk2') + '</li></ul>' + specs + '</div></div>' +
      '<div class="cross"><h2>' + t('pp.cross') + '</h2><div class="grid">' + cross.map(function (x) { return card(byId[x]); }).join('') + '</div></div></div></section>';
  }
  function ppBase(p) { return p.type === 'coffee' ? (PP.weight === 1000 ? p.price1000 : p.price250) : p.price; }
  function ppPrice(p) { var b = ppBase(p); return PP.sub && p.type === 'coffee' ? Math.round(b * (1 - SUB_DISC) / 10) * 10 : b; }

  function productLD(p) {
    var el = document.getElementById('ld'); if (el) el.remove();
    if (!p) return;
    el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ld';
    el.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: pName(p), brand: { '@type': 'Brand', name: 'Nomad Roast' }, category: p.type, offers: { '@type': 'Offer', priceCurrency: 'KZT', price: minPrice(p), availability: 'https://schema.org/InStock' } });
    document.head.appendChild(el);
  }

  /* ---------- Конструктор подписки ---------- */
  function viewSubscription() {
    return '<section class="section section--tight"><div class="container"><header class="page-head"><h1>' + t('sb.title') + '</h1><p>' + t('sb.lead') + '</p></header><div class="builder" id="builder">' + builderHTML() + '</div></div></section>';
  }
  function builderHTML() {
    var calc = subCalc(SB), steps = ['sb.s1', 'sb.s2', 'sb.s3', 'sb.s4'];
    var stepper = '<ol class="stepper">' + steps.map(function (s, i) { return '<li class="' + (SB.step === i + 1 ? 'is-active' : SB.step > i + 1 ? 'is-done' : '') + '"><span>' + (i + 1) + '</span>' + t(s) + '</li>'; }).join('') + '</ol>';
    var body = '';
    if (SB.step === 1) {
      body = '<h2>' + t('sb.q1') + '</h2><div class="cards3">' + [0.5, 1, 2].map(function (v) {
        return '<button class="choice' + (SB.volume === v ? ' is-active' : '') + '" data-act="sb-pick" data-f="volume" data-v="' + v + '"><b>' + volLabel(v) + '</b><span>' + t('sb.vol.' + v) + '</span></button>';
      }).join('') + '</div>';
    } else if (SB.step === 2) {
      body = '<h2>' + t('sb.q2') + '</h2><div class="cards3">' + ['classic', 'fruit', 'mix'].map(function (v) {
        return '<button class="choice' + (SB.profile === v ? ' is-active' : '') + '" data-act="sb-pick" data-f="profile" data-v="' + v + '"><b>' + t('sb.prof.' + v) + '</b><span>' + t('sb.profd.' + v) + '</span></button>';
      }).join('') + '</div>';
    } else if (SB.step === 3) {
      body = '<h2>' + t('sb.q3') + '</h2><p class="opt-label">' + t('pp.grind') + '</p><div class="seg seg--wrap">' + GRINDS.map(function (g) { return '<button class="' + (SB.grind === g ? 'is-active' : '') + '" data-act="sb-pick" data-f="grind" data-v="' + g + '">' + t('g.' + g) + '</button>'; }).join('') + '</div>' +
        '<p class="opt-label">' + t('sb.freqL') + '</p><div class="cards3 cards3--2">' + ['biweekly', 'monthly'].map(function (v) { return '<button class="choice' + (SB.freq === v ? ' is-active' : '') + '" data-act="sb-pick" data-f="freq" data-v="' + v + '"><b>' + t('sb.freq.' + v) + '</b><span>' + t('sb.freqd.' + v) + '</span></button>'; }).join('') + '</div>';
    } else {
      body = '<h2>' + t('sb.q4') + '</h2><ul class="summary">' +
        '<li><span>' + t('sb.s1') + '</span><b>' + volLabel(SB.volume) + ' / ' + t('sb.month') + '</b></li><li><span>' + t('sb.s2') + '</span><b>' + t('sb.prof.' + SB.profile) + '</b></li>' +
        '<li><span>' + t('pp.grind') + '</span><b>' + t('g.' + SB.grind) + '</b></li><li><span>' + t('sb.freqL') + '</span><b>' + t('sb.freq.' + SB.freq) + '</b></li></ul>' +
        '<p class="note">' + t('sb.note') + '</p>';
    }
    var nav = '<div class="builder__nav">' + (SB.step > 1 ? '<button class="btn btn--outline" data-act="sb-back">← ' + t('back') + '</button>' : '<span></span>') +
      (SB.step < 4 ? '<button class="btn btn--accent" data-act="sb-next">' + t('next') + ' →</button>' : '<button class="btn btn--accent" data-act="sb-add">' + t('sb.add') + '</button>') + '</div>';
    var aside = '<aside class="builder__sum"><h3>' + t('sb.sum') + '</h3><p class="row"><span>' + t('sb.full') + '</span><s>' + money(calc.full) + '</s></p><p class="row"><span>' + t('sb.monthly') + '</span><b class="price--xl">' + money(calc.monthly) + '</b></p>' +
      '<p class="row row--green"><span>' + t('sb.saved') + '</span><b>−' + money(calc.saved) + '</b></p><hr><p class="row"><span>' + t('sb.perDelivery') + ' (' + calc.deliveries + ' ' + t('sb.perMonth') + ')</span><b>' + money(calc.perDelivery) + '</b></p><ul class="perks"><li>' + t('sb.p1') + '</li><li>' + t('sb.p2') + '</li><li>' + t('sb.p3') + '</li></ul></aside>';
    return '<div class="builder__main">' + stepper + '<div class="builder__body">' + body + '</div>' + nav + '</div>' + aside;
  }
  function refreshBuilder() { var el = $('#builder'); if (el) el.innerHTML = builderHTML(); }

  /* ---------- Гайды ---------- */
  function viewGuides() {
    return '<section class="section section--tight"><div class="container"><header class="page-head"><h1>' + t('guide.title') + '</h1><p>' + t('guide.lead') + '</p></header><div class="grid grid--3">' + GUIDES.map(guideCard).join('') + '</div></div></section>';
  }
  function viewGuide(id) {
    var g = GUIDES.filter(function (x) { return x.id === id; })[0];
    if (!g) return viewGuides();
    var d = g[S.lang];
    return '<section class="section section--tight"><div class="container container--narrow"><nav class="crumbs"><a href="#home">' + t('crumb.home') + '</a> / <a href="#guide">' + t('nav.guide') + '</a> / <span>' + esc(d.title) + '</span></nav>' +
      '<h1>' + esc(d.title) + '</h1><p class="lead">' + esc(d.lead) + '</p>' +
      '<ul class="facts"><li><b>' + g.time + ' ' + t('min') + '</b>' + t('guide.time') + '</li><li><b>' + g.ratio + '</b>' + t('guide.ratio') + '</li><li><b>' + g.temp + '</b>' + t('guide.temp') + '</li></ul>' +
      '<ol class="guide-steps">' + d.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
      '<div class="callout"><h3>' + t('guide.need') + '</h3><p>' + t('guide.needText') + '</p><a class="btn btn--accent" href="#catalog">' + t('hero.btn1') + '</a></div></div></section>';
  }

  /* ---------- О нас ---------- */
  function viewAbout() {
    return '<section class="section section--tight"><div class="container container--narrow"><h1>' + t('about.title') + '</h1><p class="lead">' + t('about.lead') + '</p><p>' + t('about.p1') + '</p><p>' + t('about.p2') + '</p>' +
      '<ul class="facts"><li><b>2019</b>' + t('about.f1') + '</li><li><b>12</b>' + t('about.f2') + '</li><li><b>7 d</b>' + t('about.f3') + '</li></ul>' +
      '<h2>' + t('about.legal') + '</h2><p>' + t('about.legalText') + '</p></div></section>';
  }

  /* ---------- Юридические страницы ---------- */
  function viewLegal(kind) {
    return '<section class="section section--tight"><div class="container container--narrow"><nav class="crumbs"><a href="#home">' + t('crumb.home') + '</a> / <span>' + t('legal.' + kind + '.title') + '</span></nav>' +
      '<h1>' + t('legal.' + kind + '.title') + '</h1><p class="note">' + t('legal.demo') + '</p>' +
      ['p1', 'p2', 'p3'].map(function (k) { return '<p>' + t('legal.' + kind + '.' + k) + '</p>'; }).join('') + '</div></section>';
  }

  /* ---------- Checkout ---------- */
  function summaryHTML() {
    var sub = subtotal(), disc = discountAmt(), sh = shipping(sub - disc), total = sub - disc + sh;
    return '<h3>' + t('ck.order') + '</h3><ul class="lines lines--sm">' + S.cart.map(function (l) {
      return '<li class="line"><div class="line__img">' + (l.kind === 'sub' ? Art.main({ type: 'coffee', name: 'Subscription', label: 'SUBSCRIPTION', color: '#5C6B53' }) : Art.main(byId[l.pid])) + '</div><div class="line__info"><p class="line__title">' + esc(lineTitle(l)) + ' × ' + l.qty + '</p><p class="line__meta">' + esc(lineMeta(l)) + '</p></div><p class="line__price">' + money(unit(l) * l.qty) + '</p></li>';
    }).join('') + '</ul><p class="row"><span>' + t('cart.subtotal') + '</span><b>' + money(sub) + '</b></p>' +
      (disc ? '<p class="row row--green"><span>' + t('ck.promo') + ' ' + esc(S.promo) + '</span><b>−' + money(disc) + '</b></p>' : '') +
      '<p class="row"><span>' + t('ck.delivery') + '</span><b>' + (sh ? money(sh) : t('free')) + '</b></p><hr><p class="row row--total"><span>' + t('ck.total') + '</span><b>' + money(total) + '</b></p>';
  }
  function viewCheckout() {
    if (CK.done) {
      var o = CK.done;
      return '<section class="section"><div class="container container--narrow center"><div class="success">✓</div><h1>' + t('ck.thanks') + '</h1><p class="lead">' + t('ck.thanksText', { id: o.id }) + '</p><div class="card-box left"><p class="row"><span>' + t('ck.total') + '</span><b>' + money(o.total) + '</b></p><p class="row"><span>' + t('ck.date') + '</span><b>' + dateFmt(o.deliveryDate) + '</b></p><p class="row"><span>' + t('ck.method') + '</span><b>' + t('ck.d.' + o.delivery) + '</b></p></div>' +
        '<p class="note">' + t('ck.demoNote') + '</p><p><a class="btn btn--accent" href="#account">' + t('ck.toAccount') + '</a> <a class="btn btn--outline" href="#catalog">' + t('cart.toCatalog') + '</a></p></div></section>';
    }
    if (!S.cart.length) return '<section class="section"><div class="container container--narrow center"><h1>' + t('ck.title') + '</h1><div class="empty"><p>' + t('cart.empty') + '</p><a class="btn btn--accent" href="#catalog">' + t('cart.toCatalog') + '</a></div></div></section>';
    var addrOpts = S.addrs.map(function (a) { return '<option value="' + esc(a.text) + '">' + esc(a.label) + ' — ' + esc(a.text) + '</option>'; }).join('');
    return '<section class="section section--tight"><div class="container"><header class="page-head"><h1>' + t('ck.title') + '</h1></header>' +
      '<form class="checkout" data-form="checkout" novalidate><div class="checkout__main">' +
      '<fieldset class="box"><legend>1. ' + t('ck.contacts') + '</legend><div class="fields">' + field('ck-name', t('ck.name'), 'text', 'name') + field('ck-phone', t('ck.phone'), 'tel', 'tel', '+7 7__ ___ __ __') + field('ck-email', 'Email', 'email', 'email') + '</div></fieldset>' +
      '<fieldset class="box"><legend>2. ' + t('ck.delivery') + '</legend><div class="radios">' + ['courier', 'point', 'pickup'].map(function (d) {
        return '<label class="radio"><input type="radio" name="delivery" value="' + d + '" data-ck="delivery"' + (CK.delivery === d ? ' checked' : '') + '><span><b>' + t('ck.d.' + d) + '</b><small>' + t('ck.dd.' + d) + ' · ' + (DELIVERY[d] ? money(DELIVERY[d]) : t('free')) + '</small></span></label>';
      }).join('') + '</div><div id="addr-box"' + (CK.delivery === 'pickup' ? ' hidden' : '') + '><label for="ck-saved">' + t('ck.saved') + '</label><select class="select" id="ck-saved" data-ck="saved"><option value="">' + t('ck.enter') + '</option>' + addrOpts + '</select>' + field('ck-addr', t('ck.address'), 'text', 'street-address') + '</div>' +
      '<div class="fields">' + field('ck-date', t('ck.date'), 'date', '', '', isoDate(1)) + '</div></fieldset>' +
      '<fieldset class="box"><legend>3. ' + t('ck.pay') + '</legend><div class="radios">' + ['card', 'kaspi', 'apple'].map(function (d) {
        return '<label class="radio"><input type="radio" name="pay" value="' + d + '" data-ck="pay"' + (CK.pay === d ? ' checked' : '') + '><span><b>' + t('ck.p.' + d) + '</b></span></label>';
      }).join('') + '</div><div id="card-box"' + (CK.pay === 'card' ? '' : ' hidden') + '><div class="fields">' + field('ck-card', t('ck.cardNum'), 'text', 'cc-number', '0000 0000 0000 0000') + field('ck-exp', 'MM/YY', 'text', 'cc-exp', '09/29') + field('ck-cvc', 'CVC', 'text', 'cc-csc', '123') + '</div></div><p class="note">' + t('ck.demoNote') + '</p></fieldset>' +
      '</div><aside class="checkout__sum"><div id="sum">' + summaryHTML() + '</div>' +
      '<div class="promo"><label for="ck-promo">' + t('ck.promo') + '</label><div class="promo__row"><input id="ck-promo" type="text" placeholder="NOMAD10" value="' + esc(S.promo || '') + '" autocomplete="off"><button type="button" class="btn btn--outline" data-act="promo-apply">' + t('ck.apply') + '</button></div><p class="form-msg" id="promo-msg" role="status"></p></div>' +
      '<p class="form-msg form-msg--err" id="ck-err" role="alert"></p><button class="btn btn--accent btn--block btn--lg" type="submit">' + t('ck.place') + '</button></aside></form></div></section>';
  }
  function field(id, label, type, ac, ph, val) {
    return '<div class="field"><label for="' + id + '">' + label + '</label><input id="' + id + '" name="' + id + '" type="' + type + '"' + (ac ? ' autocomplete="' + ac + '"' : '') + (ph ? ' placeholder="' + ph + '"' : '') + (val ? ' value="' + val + '"' : '') + (type === 'date' ? ' min="' + isoDate(1) + '" max="' + isoDate(45) + '"' : '') + '></div>';
  }

  /* ---------- Личный кабинет ---------- */
  function viewAccount() {
    var sub = S.sub;
    var subHTML;
    if (sub) {
      var c = subCalc(sub);
      subHTML = '<div class="box"><div class="box__head"><h2>' + t('acc.sub') + '</h2><span class="status ' + (sub.paused ? 'status--pause' : 'status--on') + '">' + t(sub.paused ? 'acc.paused' : 'acc.active') + '</span></div>' +
        '<p class="box__sum"><b>' + t('sb.prof.' + sub.profile) + '</b> · ' + volLabel(sub.volume) + ' / ' + t('sb.month') + ' · ' + t('sb.freq.' + sub.freq) + ' · <b>' + money(c.monthly) + '</b> / ' + t('sb.month') + '</p>' +
        '<p>' + (sub.paused ? t('acc.pausedText') : t('acc.next') + ': <b>' + dateFmt(sub.next) + '</b>') + '</p>' +
        '<div class="fields fields--4"><div class="field"><label for="as-prof">' + t('sb.s2') + '</label><select class="select" id="as-prof">' + ['classic', 'fruit', 'mix'].map(function (v) { return '<option value="' + v + '"' + (sub.profile === v ? ' selected' : '') + '>' + t('sb.prof.' + v) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="as-grind">' + t('pp.grind') + '</label><select class="select" id="as-grind">' + grindOptions(sub.grind) + '</select></div>' +
        '<div class="field"><label for="as-freq">' + t('sb.freqL') + '</label><select class="select" id="as-freq">' + ['biweekly', 'monthly'].map(function (v) { return '<option value="' + v + '"' + (sub.freq === v ? ' selected' : '') + '>' + t('sb.freq.' + v) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="as-addr">' + t('acc.addr') + '</label><select class="select" id="as-addr">' + S.addrs.map(function (a) { return '<option value="' + a.id + '"' + (sub.addr === a.id ? ' selected' : '') + '>' + esc(a.label) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="as-date">' + t('acc.nextDate') + '</label><input class="select" type="date" id="as-date" value="' + sub.next + '" min="' + isoDate(1) + '"></div></div>' +
        '<div class="btn-row"><button class="btn btn--accent" data-act="sub-save">' + t('acc.save') + '</button><button class="btn btn--outline" data-act="sub-toggle">' + t(sub.paused ? 'acc.resume' : 'acc.pause') + '</button><button class="link link--danger" data-act="sub-cancel">' + t('acc.cancel') + '</button></div></div>';
    } else {
      subHTML = '<div class="box"><h2>' + t('acc.sub') + '</h2><p>' + t('acc.noSub') + '</p><a class="btn btn--accent" href="#subscription">' + t('subs.cta') + '</a></div>';
    }
    var orders = S.orders.map(function (o) {
      var items = o.items.map(function (i) { var p = byId[i.pid]; return esc(pName(p)) + (i.weight ? ' ' + weightLabel(i.weight) : '') + ' × ' + i.qty; }).join(', ');
      return '<li class="order"><div><p class="order__id">' + esc(o.id) + ' <span class="status status--on">' + t('st.' + o.status) + '</span></p><p class="order__date">' + dateFmt(o.date) + '</p><p class="order__items">' + items + '</p></div><div class="order__side"><b>' + money(o.total) + '</b><button class="btn btn--outline btn--sm" data-act="repeat" data-id="' + esc(o.id) + '">' + t('acc.repeat') + '</button></div></li>';
    }).join('');
    var addrs = S.addrs.map(function (a) { return '<li class="addr"><div><b>' + esc(a.label) + '</b><p>' + esc(a.text) + '</p></div><button class="link link--danger" data-act="addr-del" data-id="' + a.id + '">' + t('remove') + '</button></li>'; }).join('');
    return '<section class="section section--tight"><div class="container"><header class="page-head"><h1>' + t('acc.hello') + '</h1><p>' + t('acc.demo') + '</p></header><div class="account">' + subHTML +
      '<div class="box"><h2>' + t('acc.orders') + '</h2><ul class="orders">' + (orders || '<li>' + t('acc.noOrders') + '</li>') + '</ul></div>' +
      '<div class="box"><h2>' + t('acc.addrs') + '</h2><ul class="addrs">' + addrs + '</ul><form class="addr-form" data-form="addr" novalidate><div class="fields"><div class="field"><label for="na-label">' + t('acc.label') + '</label><input id="na-label" type="text"></div><div class="field field--wide"><label for="na-text">' + t('ck.address') + '</label><input id="na-text" type="text"></div></div><button class="btn btn--outline" type="submit">' + t('acc.addAddr') + '</button></form></div></div></div></section>';
  }

  /* =====================================================
     Рендер и роутер
  ===================================================== */
  function render() {
    var r = parseRoute(), html, title = t('title.home');
    var key = r.name + (r.id || '');
    if (key !== lastRoute) {
      if (r.name === 'product') { var pr = byId[r.id]; PP = { weight: pr && pr.sizes ? pr.sizes[0] : 250, grind: 'whole', sub: false, slide: 0 }; }
      if (r.name !== 'checkout') CK.done = null;
    }
    switch (r.name) {
      case 'catalog': html = viewCatalog(); title = t('title.catalog'); break;
      case 'product': html = viewProduct(r.id); title = byId[r.id] ? pName(byId[r.id]) + ' — Nomad Roast' : title; break;
      case 'subscription': html = viewSubscription(); title = t('title.sub'); break;
      case 'checkout': html = viewCheckout(); title = t('ck.title') + ' — Nomad Roast'; break;
      case 'account': html = viewAccount(); title = t('nav.account') + ' — Nomad Roast'; break;
      case 'guide': html = r.id ? viewGuide(r.id) : viewGuides(); title = t('nav.guide') + ' — Nomad Roast'; break;
      case 'about': html = viewAbout(); title = t('nav.about') + ' — Nomad Roast'; break;
      case 'offer': case 'privacy': html = viewLegal(r.name); title = t('legal.' + r.name + '.title') + ' — Nomad Roast'; break;
      default: html = viewHome();
    }
    var app = $('#app');
    app.innerHTML = html;
    document.title = title;
    document.documentElement.lang = S.lang;
    setMeta(title, metaDesc(r));
    productLD(r.name === 'product' ? byId[r.id] : null);
    if (r.name === 'catalog') updateGrid();
    setActiveNav(r);
    if (key !== lastRoute) {
      window.scrollTo(0, 0);
      if (!reduceMotion) { app.classList.remove('page-in'); void app.offsetWidth; app.classList.add('page-in'); }
      initReveal(app);
    }
    lastRoute = key;
  }
  function setMeta(title, desc) {
    var set = function (sel, val) { var m = $(sel); if (m) m.setAttribute('content', val); };
    set('meta[name=description]', desc); set('meta[property="og:title"]', title); set('meta[property="og:description"]', desc);
  }
  function metaDesc(r) {
    if (r.name === 'product' && byId[r.id]) { var p = byId[r.id]; return pName(p) + ' — ' + (p.country ? t('c.' + p.country) + ', ' : '') + t('from') + ' ' + money(minPrice(p)) + '. ' + t('meta.home'); }
    var map = { catalog: 'meta.catalog', subscription: 'meta.sub', guide: 'meta.guide', about: 'meta.about', offer: 'meta.default', privacy: 'meta.default', checkout: 'meta.default', account: 'meta.default' };
    return t(map[r.name] || 'meta.home');
  }
  function renderAll() { applyTheme(); renderHeader(); renderFooter(); renderDrawer(); render(); }

  /* =====================================================
     Обработчики
  ===================================================== */
  function addProductFromCard(pid, grind, srcEl) {
    var p = byId[pid];
    var line = p.type === 'coffee' ? { pid: pid, weight: p.sizes[0], grind: grind || 'whole', sub: false, qty: 1 } : { pid: pid, qty: 1 };
    addLine(line, false, srcEl); toast(t('toast.added'));
  }
  function setFromDom() {
    F.method = []; F.region = []; F.taste = []; F.format = [];
    $$('[data-change="filter"]:checked').forEach(function (c) { F[c.dataset.group].push(c.value); });
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var a = el.dataset.act, d = el.dataset;
    switch (a) {
      case 'skip': e.preventDefault(); $('#app').focus(); break;
      case 'lang': S.lang = d.lang; save(); renderAll(); break;
      case 'menu': var nav = $('#nav'), open = nav.classList.toggle('is-open'); el.setAttribute('aria-expanded', open); break;
      case 'theme': S.theme = currentTheme() === 'dark' ? 'light' : 'dark'; save(); applyTheme(); renderHeader(); break;
      case 'cart-open': renderDrawer(); openDrawer(); break;
      case 'search-open': openSearch(); break;
      case 'close-all': closeAll(); break;
      case 'add':
        var sel = $('#gr-' + d.pid);
        var card_ = el.closest('.pcard');
        addProductFromCard(d.pid, sel ? sel.value : 'whole', card_ ? $('.pcard__img svg', card_) : null); break;
      case 'qty':
        var l = S.cart.filter(function (x) { return x.key === d.key; })[0];
        if (l) { l.qty += parseInt(d.d, 10); if (l.qty < 1) S.cart = S.cart.filter(function (x) { return x !== l; }); save(); updateBadge(); renderDrawer(); refreshCheckoutSummary(); }
        break;
      case 'remove': S.cart = S.cart.filter(function (x) { return x.key !== d.key; }); save(); updateBadge(); renderDrawer(); refreshCheckoutSummary(); break;
      case 'filters-toggle': var fb = $('.filters__body'); var o2 = fb.classList.toggle('is-open'); el.setAttribute('aria-expanded', o2); break;
      case 'filter-reset': F.method = []; F.region = []; F.taste = []; F.format = []; $$('[data-change="filter"]').forEach(function (c) { c.checked = false; }); updateGrid(true); break;
      // Карточка товара
      case 'pp-slide': PP.slide = +d.i; render(); break;
      case 'pp-weight': PP.weight = +d.w; render(); break;
      case 'pp-mode': PP.sub = d.sub === '1'; render(); break;
      case 'pp-add':
        var p = byId[d.pid];
        addLine(p.type === 'coffee' ? { pid: p.id, weight: PP.weight, grind: PP.grind, sub: PP.sub, qty: 1 } : { pid: p.id, qty: 1 }, false, $('.gallery__main svg'));
        toast(t('toast.added')); break;
      // Квиз
      case 'quiz-pick': Q.a[d.q] = d.v; Q.step++; refreshQuiz(); break;
      case 'quiz-back': Q.step = Math.max(0, Q.step - 1); refreshQuiz(); break;
      case 'quiz-reset': Q = { step: 0, a: {} }; refreshQuiz(); break;
      case 'quiz-add': addLine({ pid: d.pid, weight: 250, grind: d.grind, sub: false, qty: 1 }, false, $('.quiz__pack svg')); toast(t('toast.added')); break;
      // Конструктор подписки
      case 'sb-pick': SB[d.f] = d.f === 'volume' ? parseFloat(d.v) : d.v; refreshBuilder(); break;
      case 'sb-next': SB.step = Math.min(4, SB.step + 1); refreshBuilder(); break;
      case 'sb-back': SB.step = Math.max(1, SB.step - 1); refreshBuilder(); break;
      case 'sb-add':
        addLine({ kind: 'sub', cfg: { volume: SB.volume, profile: SB.profile, grind: SB.grind, freq: SB.freq }, qty: 1 }, true);
        closeAll(); location.hash = '#checkout'; toast(t('toast.subAdded')); break;
      // Checkout
      case 'promo-apply':
        var code = ($('#ck-promo').value || '').trim().toUpperCase(), msg = $('#promo-msg');
        if (PROMO[code]) { S.promo = code; save(); msg.textContent = t('ck.promoOk'); msg.className = 'form-msg form-msg--ok'; }
        else { S.promo = null; save(); msg.textContent = t('ck.promoBad'); msg.className = 'form-msg form-msg--err'; }
        refreshCheckoutSummary(); break;
      // Аккаунт
      case 'repeat':
        var ord = S.orders.filter(function (x) { return x.id === d.id; })[0];
        if (ord) { ord.items.forEach(function (i) { addLine({ pid: i.pid, weight: i.weight, grind: i.grind, sub: i.sub, qty: i.qty }, true); }); renderDrawer(); openDrawer(); toast(t('toast.repeat')); }
        break;
      case 'sub-save':
        S.sub.profile = $('#as-prof').value; S.sub.grind = $('#as-grind').value; S.sub.freq = $('#as-freq').value; S.sub.addr = $('#as-addr').value; S.sub.next = $('#as-date').value || S.sub.next;
        save(); render(); toast(t('toast.saved')); break;
      case 'sub-toggle': S.sub.paused = !S.sub.paused; save(); render(); toast(t(S.sub.paused ? 'toast.paused' : 'toast.resumed')); break;
      case 'sub-cancel': S.sub = null; save(); render(); toast(t('toast.cancelled')); break;
      case 'addr-del': S.addrs = S.addrs.filter(function (x) { return x.id !== d.id; }); save(); render(); break;
    }
  });

  document.addEventListener('change', function (e) {
    var el = e.target, c = el.dataset.change;
    if (c === 'filter') { setFromDom(); updateGrid(true); }
    else if (c === 'sort') { F.sort = el.value; updateGrid(true); }
    else if (c === 'pp-grind') { PP.grind = el.value; }
    else if (el.dataset.ck === 'delivery') { CK.delivery = el.value; $('#addr-box').hidden = el.value === 'pickup'; refreshCheckoutSummary(); }
    else if (el.dataset.ck === 'pay') { CK.pay = el.value; $('#card-box').hidden = el.value !== 'card'; }
    else if (el.dataset.ck === 'saved') { if (el.value) $('#ck-addr').value = el.value; }
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'q') runSearch(e.target.value); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); else trapTab(e); });

  // Параллакс в hero: слои смещаются за курсором
  var parallaxRaf = 0;
  document.addEventListener('mousemove', function (e) {
    if (reduceMotion || parallaxRaf) return;
    var hero = e.target.closest && e.target.closest('.hero');
    if (!hero) return;
    parallaxRaf = requestAnimationFrame(function () {
      parallaxRaf = 0;
      var art = $('.hero__art'); if (!art) return;
      var r = hero.getBoundingClientRect();
      art.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5) * 2);
      art.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5) * 2);
    });
  });

  function refreshCheckoutSummary() { var s = $('#sum'); if (s) s.innerHTML = summaryHTML(); }

  document.addEventListener('submit', function (e) {
    var f = e.target, type = f.dataset.form; if (!type) return;
    e.preventDefault();
    if (type === 'newsletter') {
      var em = $('#nl-email').value.trim(), msg = $('#nl-msg');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { msg.textContent = t('err.email'); msg.className = 'form-msg form-msg--err'; return; }
      msg.textContent = t('footer.ok'); msg.className = 'form-msg form-msg--ok'; f.reset();
    }
    if (type === 'addr') {
      var lb = $('#na-label').value.trim(), tx = $('#na-text').value.trim();
      if (!lb || !tx) return;
      S.addrs.push({ id: 'a' + Date.now(), label: lb, text: tx }); save(); render();
    }
    if (type === 'checkout') placeOrder(f);
  });

  function placeOrder(f) {
    var err = $('#ck-err'), v = function (id) { return ($('#' + id).value || '').trim(); };
    var digits = v('ck-phone').replace(/\D/g, '');
    $$('.field input', f).forEach(function (i) { i.classList.remove('invalid'); });
    var bad = [];
    if (v('ck-name').length < 2) bad.push('ck-name');
    if (digits.length < 10 || digits.length > 12) bad.push('ck-phone');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('ck-email'))) bad.push('ck-email');
    if (CK.delivery !== 'pickup' && v('ck-addr').length < 5) bad.push('ck-addr');
    if (!v('ck-date')) bad.push('ck-date');
    if (CK.pay === 'card') {
      if (v('ck-card').replace(/\D/g, '').length < 16) bad.push('ck-card');
      if (!/^\d{2}\s*\/\s*\d{2}$/.test(v('ck-exp'))) bad.push('ck-exp');
      if (!/^\d{3,4}$/.test(v('ck-cvc'))) bad.push('ck-cvc');
    }
    if (bad.length) {
      bad.forEach(function (id) { $('#' + id).classList.add('invalid'); });
      err.textContent = t('err.form'); $('#' + bad[0]).focus(); return;
    }
    err.textContent = '';
    var sub = subtotal(), disc = discountAmt(), total = sub - disc + shipping(sub - disc);
    var order = { id: 'NR-' + (10000 + Math.floor(Math.random() * 89999)), date: isoDate(0), status: 'processing', total: total, delivery: CK.delivery, deliveryDate: v('ck-date'), items: [] };
    S.cart.forEach(function (l) {
      if (l.kind === 'sub') {
        var aid = (S.addrs[0] || {}).id;
        S.sub = { profile: l.cfg.profile, volume: l.cfg.volume, grind: l.cfg.grind, freq: l.cfg.freq, addr: aid, next: v('ck-date'), paused: false };
      } else order.items.push({ pid: l.pid, weight: l.weight, grind: l.grind, sub: l.sub, qty: l.qty });
    });
    if (order.items.length) S.orders.unshift(order);
    S.cart = []; S.promo = null; save();
    CK.done = order; updateBadge(); renderDrawer(); render(); window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', function () { closeAll(); render(); });

  $('#drawer').inert = true;
  renderAll();
})();
