/* Данные магазина: товары, гайды, отзывы. Всё вымышленное, для демо. */
const GRINDS = ['whole', 'turka', 'espresso', 'filter', 'french'];

const PRODUCTS = [
  // ---- Кофе в зёрнах ----
  { id: 'brazil-santos', type: 'coffee', name: 'Brazil Santos', label: 'SANTOS', country: 'brazil', notes: ['hazelnut', 'darkchoc', 'caramel'], acidity: 2, density: 4, taste: 'bitter', method: ['espresso', 'universal'], altitude: '1000–1200', process: 'natural', q: 83.5, price250: 4200, sizes: [250, 1000], color: '#7A4A2B', pop: 100, added: 3 },
  { id: 'nomad-espresso', type: 'coffee', name: 'Nomad Espresso Blend', label: 'ESPRESSO', country: 'blend', notes: ['darkchoc', 'nuts', 'caramel'], acidity: 2, density: 5, taste: 'bitter', method: ['espresso'], altitude: '1200–1700', process: 'mixed', q: 84, price250: 3900, sizes: [250, 1000], color: '#3B2A22', pop: 98, added: 2, badge: 'bestseller' },
  { id: 'colombia-huila', type: 'coffee', name: 'Colombia Huila', label: 'HUILA', country: 'colombia', notes: ['caramel', 'redapple', 'milkchoc'], acidity: 3, density: 3, taste: 'sweet', method: ['universal'], altitude: '1700–1900', process: 'washed', q: 85, price250: 4900, sizes: [250, 1000], color: '#C85A32', pop: 90, added: 4 },
  { id: 'ethiopia-yirgacheffe', type: 'coffee', name: 'Ethiopia Yirgacheffe', label: 'YIRGACHEFFE', country: 'ethiopia', notes: ['blueberry', 'bergamot', 'jasmine'], acidity: 4, density: 2, taste: 'acid', method: ['filter'], altitude: '1900–2200', process: 'washed', q: 87.5, price250: 5900, sizes: [250, 1000], color: '#5C6B53', pop: 95, added: 5 },
  { id: 'ethiopia-guji', type: 'coffee', name: 'Ethiopia Guji Natural', label: 'GUJI', country: 'ethiopia', notes: ['strawberry', 'tropical', 'wine'], acidity: 4, density: 2, taste: 'acid', method: ['filter'], altitude: '2000–2200', process: 'natural', q: 88.5, price250: 6500, sizes: [250], color: '#A23E48', pop: 85, added: 9, badge: 'new' },
  { id: 'kenya-aa', type: 'coffee', name: 'Kenya AA Kiambu', label: 'KENYA AA', country: 'kenya', notes: ['blackcurrant', 'grapefruit', 'brownsugar'], acidity: 5, density: 3, taste: 'acid', method: ['filter'], altitude: '1700–1900', process: 'washed', q: 88, price250: 6900, sizes: [250], color: '#2F4858', pop: 70, added: 8, badge: 'new' },
  { id: 'guatemala-antigua', type: 'coffee', name: 'Guatemala Antigua', label: 'ANTIGUA', country: 'guatemala', notes: ['cocoa', 'orange', 'almond'], acidity: 3, density: 3, taste: 'sweet', method: ['universal', 'espresso'], altitude: '1500–1700', process: 'washed', q: 85.5, price250: 5200, sizes: [250, 1000], color: '#8C5E3C', pop: 60, added: 6 },
  { id: 'costarica-tarrazu', type: 'coffee', name: 'Costa Rica Tarrazú Honey', label: 'TARRAZÚ', country: 'costarica', notes: ['honey', 'peach', 'brownsugar'], acidity: 3, density: 3, taste: 'sweet', method: ['filter', 'universal'], altitude: '1500–1700', process: 'honey', q: 86, price250: 5600, sizes: [250, 1000], color: '#D79A3A', pop: 65, added: 7, badge: 'new' },

  // ---- Дрип-пакеты ----
  { id: 'drip-classic', type: 'drip', name: 'Drip Classic', label: 'DRIP', notes: ['caramel', 'milkchoc'], acidity: 2, density: 3, taste: 'sweet', method: ['filter'], color: '#C85A32', price: 2900, pop: 80, added: 1, qty: 10 },
  { id: 'drip-fruity', type: 'drip', name: 'Drip Fruity', label: 'DRIP', notes: ['blueberry', 'bergamot'], acidity: 4, density: 2, taste: 'acid', method: ['filter'], color: '#5C6B53', price: 3400, pop: 72, added: 1, qty: 10 },

  // ---- Аксессуары ----
  { id: 'acc-v60', type: 'accessory', kind: 'dripper', name: 'Dripper V60 Ceramic', color: '#EFECE6', price: 7500, pop: 55, added: 2 },
  { id: 'acc-filters', type: 'accessory', kind: 'filters', name: 'Paper Filters V60 ×100', color: '#EFECE6', price: 2100, pop: 62, added: 2 },
  { id: 'acc-scale', type: 'accessory', kind: 'scale', name: 'Brew Scale 0.1 g', color: '#1C1917', price: 12900, pop: 50, added: 3 },
  { id: 'acc-kettle', type: 'accessory', kind: 'kettle', name: 'Gooseneck Kettle 0.9 L', color: '#1C1917', price: 18500, pop: 45, added: 3 }
];

// Цена 1 кг — со скидкой за объём
PRODUCTS.forEach(function (p) {
  if (p.type === 'coffee') p.price1000 = Math.round(p.price250 * 3.6 / 100) * 100;
});

// Гайды по завариванию (3 языка)
const GUIDES = [
  {
    id: 'v60', time: 4, ratio: '1 : 16', temp: '93–95 °C', color: '#5C6B53',
    ru: { title: 'Воронка V60', lead: 'Чистый, ароматный фильтр-кофе с яркой кислинкой.', steps: ['Промойте бумажный фильтр горячей водой и слейте воду из колбы.', 'Засыпьте 15 г кофе средней помолки и выровняйте слой.', 'Блюм: залейте 30 г воды и подождите 30–40 секунд.', 'Медленно, спиралью долейте воду до 240 г за 2–2,5 минуты.', 'Дождитесь стока, перемешайте напиток и наслаждайтесь.'] },
    kk: { title: 'V60 воронкасы', lead: 'Таза, хош иісті, жеңіл қышқылдығы бар сүзгі кофесі.', steps: ['Қағаз сүзгіні ыстық сумен шайып, колбадағы суды төгіңіз.', '15 г орташа ұнтақталған кофені салып, қабатын теңестіріңіз.', 'Блум: 30 г су құйып, 30–40 секунд күтіңіз.', 'Суды баяу, спираль бойынша 2–2,5 минутта 240 г-ға дейін құйыңыз.', 'Су толық ағып біткенше күтіп, сусынды араластырып, ішіңіз.'] },
    en: { title: 'V60 pour-over', lead: 'Clean, aromatic filter coffee with a bright acidity.', steps: ['Rinse the paper filter with hot water and discard the rinse water.', 'Add 15 g of medium-ground coffee and level the bed.', 'Bloom: pour 30 g of water and wait 30–40 seconds.', 'Pour slowly in spirals up to 240 g over 2–2.5 minutes.', 'Let it drain, swirl the brew and enjoy.'] }
  },
  {
    id: 'french', time: 5, ratio: '1 : 15', temp: '92–94 °C', color: '#C85A32',
    ru: { title: 'Френч-пресс', lead: 'Плотный, насыщенный вкус с маслянистой текстурой.', steps: ['Засыпьте 30 г кофе крупной помолки в прогретый френч-пресс.', 'Залейте 450 г воды и запустите таймер на 4 минуты.', 'Аккуратно разбейте корку ложкой и снимите пенку.', 'Установите поршень, не нажимая, и подождите ещё минуту.', 'Медленно опустите поршень и сразу перелейте кофе в чашки.'] },
    kk: { title: 'Француз-пресс', lead: 'Тығыз, қою дәм және майлы құрылым.', steps: ['Қыздырылған француз-пресске 30 г ірі ұнтақталған кофе салыңыз.', '450 г су құйып, таймерді 4 минутқа қосыңыз.', 'Қабықты қасықпен абайлап бұзып, көбігін алыңыз.', 'Поршеньді баспай орнатып, тағы бір минут күтіңіз.', 'Поршеньді баяу түсіріп, кофені бірден шыныаяққа құйыңыз.'] },
    en: { title: 'French press', lead: 'Full-bodied, rich flavour with an oily texture.', steps: ['Add 30 g of coarsely ground coffee to a pre-heated French press.', 'Pour in 450 g of water and start a 4-minute timer.', 'Gently break the crust with a spoon and skim the foam.', 'Place the plunger without pressing and wait one more minute.', 'Press slowly and pour into cups right away.'] }
  },
  {
    id: 'turka', time: 5, ratio: '1 : 10', temp: '≈ 90 °C', color: '#7A4A2B',
    ru: { title: 'Турка (джезва)', lead: 'Классический крепкий кофе с густой пенкой.', steps: ['Налейте в турку 100 мл холодной воды.', 'Добавьте 8 г кофе очень мелкой помолки, не размешивая.', 'Нагревайте на минимальном огне, пока не начнёт подниматься пенка.', 'Снимите с огня до кипения, подождите 10 секунд и верните на огонь.', 'Повторите ещё раз и разлейте кофе, дав осесть гуще.'] },
    kk: { title: 'Түрік (джезва)', lead: 'Қою көбігі бар классикалық күшті кофе.', steps: ['Түрікке 100 мл суық су құйыңыз.', '8 г өте майда ұнтақталған кофені араластырмай салыңыз.', 'Көбік көтеріле бастағанша өте баяу отта қыздырыңыз.', 'Қайнамай тұрып оттан алып, 10 секунд күтіп, қайта қойыңыз.', 'Тағы бір рет қайталап, қалдығы тұнғанша күтіп, құйыңыз.'] },
    en: { title: 'Turkish cezve', lead: 'Classic strong coffee with a thick foam.', steps: ['Pour 100 ml of cold water into the cezve.', 'Add 8 g of very fine-ground coffee without stirring.', 'Heat on the lowest flame until the foam starts to rise.', 'Remove before boiling, wait 10 seconds and return to the heat.', 'Repeat once more and pour, letting the grounds settle.'] }
  }
];

// Отзывы
const REVIEWS = [
  { name: 'Айдана К.', city: 'Алматы', stars: 5, ru: 'Подписка спасла мои утра: пачка приходит ровно тогда, когда заканчивается старая. Йиргачефф просто космос.', kk: 'Жазылым таңымды құтқарды: ескі қаптама біткенде жаңасы келеді. Иргачеф керемет.', en: 'The subscription saved my mornings: a new bag arrives just as the old one runs out. The Yirgacheffe is amazing.' },
  { name: 'Тимур Б.', city: 'Астана', stars: 5, ru: 'Заказываем в офис по килограмму в месяц. Кофе свежий, на пачке дата обжарки, команда довольна.', kk: 'Кеңсеге айына бір килограмм тапсырыс береміз. Кофе балғын, қаптамада қуыру күні бар.', en: 'We order a kilo a month for the office. The coffee is fresh with a roast date on the bag. The team is happy.' },
  { name: 'Марина С.', city: 'Шымкент', stars: 4, ru: 'Квиз подобрал идеальный кофе для воронки. Гайд по V60 помог наконец заварить его правильно.', kk: 'Квиз воронкаға тамаша кофе таңдады. V60 нұсқаулығы оны дұрыс демдеуге көмектесті.', en: 'The quiz picked the perfect coffee for my V60, and the guide helped me finally brew it right.' }
];

// Демо-данные личного кабинета
const SEED_ADDRS = [
  { id: 'a1', label: 'Дом', text: 'Алматы, ул. Тимирязева, 28, кв. 14' },
  { id: 'a2', label: 'Офис', text: 'Алматы, пр. Аль-Фараби, 77/7, офис 305' }
];
const SEED_ORDERS = [
  { id: 'NR-10234', date: '2026-11-12', status: 'delivered', total: 16700, items: [{ pid: 'ethiopia-yirgacheffe', weight: 250, grind: 'filter', sub: false, qty: 2 }, { pid: 'acc-filters', qty: 1 }] },
  { id: 'NR-10198', date: '2026-10-29', status: 'delivered', total: 8100, items: [{ pid: 'brazil-santos', weight: 250, grind: 'espresso', sub: false, qty: 1 }, { pid: 'drip-classic', qty: 1 }] }
];
const SEED_SUB = { profile: 'fruit', volume: 1, grind: 'filter', freq: 'monthly', addr: 'a1', next: '2026-12-15', paused: false };
