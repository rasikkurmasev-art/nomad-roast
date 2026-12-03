/* Проверка переводов: одинаковые ключи в ru/kk/en и наличие всех ключей, которые использует app.js */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const I18N = new Function(read('js/i18n.js') + '; return I18N;')();
const app = read('js/app.js');
const data = read('js/data.js');
let failed = 0;
const fail = (msg) => { failed++; console.error('FAIL ' + msg); };

const ru = Object.keys(I18N.ru);
['kk', 'en'].forEach((l) => {
  const miss = ru.filter((k) => !(k in I18N[l]));
  const extra = Object.keys(I18N[l]).filter((k) => !(k in I18N.ru));
  if (miss.length) fail(l + ' missing keys: ' + miss.join(', '));
  if (extra.length) fail(l + ' extra keys: ' + extra.join(', '));
  Object.keys(I18N[l]).forEach((k) => { if (!String(I18N[l][k]).trim() && k !== 'from') fail(l + ' empty value: ' + k); });
});

// Ключи, использованные в app.js: статические t('key') и динамические с префиксом
const used = new Set();
[...app.matchAll(/\bt\('([a-zA-Z0-9_.-]+)'/g)].forEach((m) => { if (!m[1].endsWith('.')) used.add(m[1]); });
const dyn = {
  'g.': ['whole', 'turka', 'espresso', 'filter', 'french'],
  'c.': ['ethiopia', 'colombia', 'brazil', 'kenya', 'guatemala', 'costarica', 'blend'],
  'proc.': ['washed', 'natural', 'honey', 'mixed'],
  'taste.': ['acid', 'sweet', 'bitter'],
  'm.': ['espresso', 'filter', 'universal'],
  'fmt.': ['b250', 'b1000', 'drip', 'acc'],
  'sort.': ['popular', 'priceAsc', 'priceDesc', 'new'],
  'st.': ['delivered', 'processing'],
  'badge.': ['new', 'bestseller'],
  'sb.prof.': ['classic', 'fruit', 'mix'], 'sb.profd.': ['classic', 'fruit', 'mix'],
  'sb.freq.': ['biweekly', 'monthly'], 'sb.freqd.': ['biweekly', 'monthly'],
  'sb.vol.': ['0.5', '1', '2'],
  'ck.d.': ['courier', 'point', 'pickup'], 'ck.dd.': ['courier', 'point', 'pickup'], 'ck.p.': ['card', 'kaspi', 'apple'],
  'quiz.m.': ['espresso', 'filter', 'turka', 'french'],
  'quiz.o.method.': ['espresso', 'filter', 'turka', 'french'],
  'quiz.o.taste.': ['acid', 'sweet', 'bitter'], 'quiz.o.grinder.': ['yes', 'no'],
  'quiz.q.': ['method', 'taste', 'grinder'],
  'f.': ['method', 'region', 'taste', 'format'],
  'p.': ['acc-v60', 'acc-filters', 'acc-scale', 'acc-kettle'], 'pd.': ['acc-v60', 'acc-filters', 'acc-scale', 'acc-kettle'],
  'sb.s': ['1', '2', '3', '4'],
  'legal.offer.': ['title', 'p1', 'p2', 'p3'], 'legal.privacy.': ['title', 'p1', 'p2', 'p3'],
  'meta.': ['home', 'catalog', 'sub', 'guide', 'about', 'default']
};
Object.keys(dyn).forEach((p) => dyn[p].forEach((v) => used.add(p + v)));
[...data.matchAll(/notes: \[([^\]]+)\]/g)].forEach((m) => m[1].split(',').forEach((n) => used.add('n.' + n.trim().replace(/'/g, ''))));
['pp.perk1', 'pp.perk3', 'legal.demo', 'theme.dark', 'theme.light', 'acc.active', 'acc.paused', 'acc.pause', 'acc.resume', 'toast.paused', 'toast.resumed'].forEach((k) => used.add(k));

const missing = [...used].filter((k) => !(k in I18N.ru));
if (missing.length) fail('keys used in code but not defined: ' + missing.join(', '));

if (failed) { console.error('\ni18n check failed: ' + failed + ' problem(s)'); process.exit(1); }
console.log('i18n OK: ' + ru.length + ' keys x 3 languages, ' + used.size + ' used keys checked');
