/* SVG-иллюстрации вместо фотографий (в реальном проекте заменяются на фото) */
const Art = (function () {
  'use strict';
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  function bag(p) {
    var c = p.color, label = esc(p.label || 'COFFEE');
    return '<svg viewBox="0 0 200 250" role="img" aria-label="' + esc(p.name) + '">' +
      '<ellipse cx="100" cy="239" rx="68" ry="7" fill="rgba(28,25,23,.12)"/>' +
      '<path d="M45 28h110l12 22v178a8 8 0 0 1-8 8H41a8 8 0 0 1-8-8V50z" fill="' + c + '"/>' +
      '<path d="M45 28h110l12 22H33z" fill="rgba(0,0,0,.2)"/>' +
      '<rect x="55" y="82" width="90" height="108" rx="5" fill="#F9F7F2"/>' +
      '<text x="100" y="104" text-anchor="middle" font-size="8" letter-spacing="2" font-weight="800" fill="#1C1917" font-family="Manrope,Arial,sans-serif">NOMAD ROAST</text>' +
      '<line x1="72" y1="114" x2="128" y2="114" stroke="' + c + '" stroke-width="2"/>' +
      '<text x="100" y="142" text-anchor="middle" font-size="12" font-weight="800" fill="#1C1917" font-family="Manrope,Arial,sans-serif">' + label + '</text>' +
      '<text x="100" y="160" text-anchor="middle" font-size="7" fill="#5b544d" font-family="Inter,Arial,sans-serif">SPECIALTY COFFEE</text>' +
      '<circle cx="100" cy="176" r="5" fill="' + c + '"/></svg>';
  }

  function drip(p) {
    var c = p.color;
    return '<svg viewBox="0 0 200 250" role="img" aria-label="' + esc(p.name) + '">' +
      '<ellipse cx="100" cy="236" rx="72" ry="7" fill="rgba(28,25,23,.12)"/>' +
      '<rect x="40" y="70" width="120" height="160" rx="6" fill="' + c + '"/>' +
      '<rect x="40" y="70" width="120" height="22" fill="rgba(0,0,0,.2)"/>' +
      '<rect x="56" y="108" width="88" height="84" rx="4" fill="#F9F7F2"/>' +
      '<text x="100" y="134" text-anchor="middle" font-size="12" font-weight="800" fill="#1C1917" font-family="Manrope,Arial,sans-serif">DRIP</text>' +
      '<text x="100" y="152" text-anchor="middle" font-size="7" fill="#5b544d" font-family="Inter,Arial,sans-serif">10 × 10 g</text>' +
      '<path d="M156 62l24 18-6 22-26-8z" fill="#EFECE6" stroke="' + c + '" stroke-width="3"/></svg>';
  }

  function accessory(p) {
    var inner = '';
    if (p.kind === 'dripper') {
      inner = '<path d="M50 80h100l-26 90H76z" fill="#F9F7F2" stroke="#1C1917" stroke-width="4" stroke-linejoin="round"/><rect x="70" y="170" width="60" height="14" rx="3" fill="#C85A32"/><rect x="58" y="184" width="84" height="34" rx="6" fill="#EFECE6" stroke="#1C1917" stroke-width="4"/><path d="M150 90h18a12 12 0 0 1 0 24h-10" fill="none" stroke="#1C1917" stroke-width="4"/>';
    } else if (p.kind === 'filters') {
      inner = '<ellipse cx="100" cy="196" rx="62" ry="16" fill="#F9F7F2" stroke="#1C1917" stroke-width="3"/><ellipse cx="100" cy="176" rx="62" ry="16" fill="#F9F7F2" stroke="#1C1917" stroke-width="3"/><ellipse cx="100" cy="156" rx="62" ry="16" fill="#F9F7F2" stroke="#1C1917" stroke-width="3"/><ellipse cx="100" cy="136" rx="62" ry="16" fill="#fff" stroke="#1C1917" stroke-width="3"/><path d="M60 136l40 12 40-12" fill="none" stroke="#C85A32" stroke-width="3"/>';
    } else if (p.kind === 'scale') {
      inner = '<rect x="36" y="150" width="128" height="62" rx="12" fill="#1C1917"/><rect x="56" y="164" width="88" height="28" rx="5" fill="#C9D4BD"/><text x="100" y="185" text-anchor="middle" font-size="18" font-weight="800" fill="#1C1917" font-family="Manrope,Arial,sans-serif">240.0</text><circle cx="100" cy="202" r="3" fill="#C85A32"/><rect x="62" y="132" width="76" height="10" rx="3" fill="#EFECE6" stroke="#1C1917" stroke-width="3"/>';
    } else {
      inner = '<path d="M62 100h72l10 92a10 10 0 0 1-10 11H62a10 10 0 0 1-10-11z" fill="#1C1917"/><path d="M134 112c28 0 40-24 54-34" fill="none" stroke="#1C1917" stroke-width="9" stroke-linecap="round"/><path d="M60 118c-22 0-24 40-6 50" fill="none" stroke="#C85A32" stroke-width="7" stroke-linecap="round"/><rect x="66" y="86" width="64" height="14" rx="6" fill="#C85A32"/><circle cx="98" cy="80" r="6" fill="#C85A32"/>';
    }
    return '<svg viewBox="0 0 200 250" role="img" aria-label="' + esc(p.name) + '"><ellipse cx="100" cy="230" rx="70" ry="7" fill="rgba(28,25,23,.12)"/>' + inner + '</svg>';
  }

  function beans() {
    var out = '', seed = 7, i;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (i = 0; i < 26; i++) {
      var x = 30 + rnd() * 140, y = 40 + rnd() * 170, r = rnd() * 180, s = 0.8 + rnd() * 0.5;
      out += '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + r.toFixed(0) + ') scale(' + s.toFixed(2) + ')">' +
        '<ellipse rx="17" ry="11" fill="' + (i % 3 ? '#4a2f1d' : '#5d3b25') + '"/><path d="M-14 0q14-7 28 0" fill="none" stroke="#2a1a10" stroke-width="2.2" stroke-linecap="round"/></g>';
    }
    return '<svg viewBox="0 0 200 250" role="img" aria-label="Coffee beans">' + out + '</svg>';
  }

  function cup() {
    return '<svg viewBox="0 0 200 250" role="img" aria-label="Cup">' +
      '<ellipse cx="100" cy="214" rx="76" ry="10" fill="rgba(28,25,23,.14)"/>' +
      '<ellipse cx="100" cy="196" rx="70" ry="12" fill="#EFECE6" stroke="#1C1917" stroke-width="3"/>' +
      '<path d="M56 110h88v50a44 44 0 0 1-88 0z" fill="#F9F7F2" stroke="#1C1917" stroke-width="4"/>' +
      '<ellipse cx="100" cy="110" rx="44" ry="9" fill="#5d3b25" stroke="#1C1917" stroke-width="4"/>' +
      '<path d="M144 124h8a16 16 0 0 1 0 32h-12" fill="none" stroke="#1C1917" stroke-width="4"/>' +
      '<path d="M84 90c-8-10 8-16 0-28M104 92c-8-10 8-16 0-28M122 90c-8-10 8-16 0-28" fill="none" stroke="#C85A32" stroke-width="3" stroke-linecap="round" opacity=".7"/></svg>';
  }

  function main(p) {
    if (p.type === 'coffee') return bag(p);
    if (p.type === 'drip') return drip(p);
    return accessory(p);
  }

  function slide(p, i) { return i === 1 ? beans() : i === 2 ? cup() : main(p); }

  function hero() {
    return '<svg viewBox="0 0 520 520" role="img" aria-label="V60 pour-over">' +
      '<circle cx="260" cy="270" r="214" fill="#C85A32"/>' +
      '<circle cx="260" cy="270" r="214" fill="url(#hg)" opacity=".25"/>' +
      '<defs><radialGradient id="hg" cx="30%" cy="25%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>' +
      '<path d="M170 140h180l-44 150H214z" fill="#F9F7F2" stroke="#1C1917" stroke-width="7" stroke-linejoin="round"/>' +
      '<rect x="206" y="290" width="108" height="22" rx="5" fill="#1C1917"/>' +
      '<path d="M190 312h140v62a44 44 0 0 1-44 44h-52a44 44 0 0 1-44-44z" fill="#EFECE6" stroke="#1C1917" stroke-width="7"/>' +
      '<path d="M330 330h22a26 26 0 0 1 0 52h-26" fill="none" stroke="#1C1917" stroke-width="7"/>' +
      '<path d="M222 98c-14-16 14-28 0-52M262 102c-14-16 14-28 0-52M302 98c-14-16 14-28 0-52" fill="none" stroke="#F9F7F2" stroke-width="6" stroke-linecap="round" opacity=".85"/>' +
      '<g fill="#1C1917"><ellipse cx="96" cy="430" rx="22" ry="14" transform="rotate(-25 96 430)"/><ellipse cx="146" cy="462" rx="20" ry="13" transform="rotate(20 146 462)"/><ellipse cx="430" cy="440" rx="22" ry="14" transform="rotate(30 430 440)"/></g>' +
      '<path d="M82 428q14-9 28-3M133 462q14-7 26 1M417 438q14-9 28-1" fill="none" stroke="#F9F7F2" stroke-width="3" stroke-linecap="round"/></svg>';
  }

  return { main: main, slide: slide, hero: hero, beans: beans, cup: cup };
})();
