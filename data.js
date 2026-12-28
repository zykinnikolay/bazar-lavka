// ============================================================
// БАЗА ДАННЫХ "БазарЛавка" v5
// Категории + подкатегории, шаблоны документов, compliance-поля
// ============================================================

const DB_KEYS = {
    MARKETS: 'bazar_markets',
    CATEGORIES: 'bazar_categories',
    SUBCATEGORIES: 'bazar_subcategories',
    STALLS: 'bazar_stalls',
    PRODUCTS: 'bazar_products',
    ORDERS: 'bazar_orders',
    SETTINGS: 'bazar_settings',
    CART: 'bazar_cart',
    CURRENT_MARKET: 'bazar_current_market',
    CURRENT_VENDOR: 'bazar_current_vendor',
    USERS: 'bazar_users',
    CURRENT_USER: 'bazar_current_user',
    DOC_TEMPLATES: 'bazar_doc_templates'
};

// ---------- РЫНКИ ----------
const DEFAULT_MARKETS = [
    { id: 'south', name: 'Фермерский рынок "Южный"', address: 'Набережные Челны, пр. Московский, 142', status: 'open', deliveryTime: '35–45 мин', coords: [55.7033, 52.3561], description: 'Крупнейший фермерский рынок города.', workHours: { open: '08:00', close: '20:00', days: [1,2,3,4,5,6,0] }, closedDates: [] },
    { id: 'komsomol', name: 'Комсомольский рынок', address: 'Набережные Челны, пр. Московский, 34', status: 'soon', deliveryTime: 'Скоро открытие', coords: [55.7289, 52.3721], description: 'Открытие запланировано на весну 2027.', workHours: { open: '08:00', close: '20:00', days: [1,2,3,4,5,6] }, closedDates: [] },
    { id: 'central', name: 'Центральный базар', address: 'Набережные Челны, пр. Вахитова, 19', status: 'soon', deliveryTime: 'Скоро открытие', coords: [55.6945, 52.3289], description: 'Исторический рынок в центре города.', workHours: { open: '07:00', close: '18:00', days: [1,2,3,4,5,6] }, closedDates: [] }
];

// ---------- КАТЕГОРИИ (11 штук по ТЗ) ----------
const DEFAULT_CATEGORIES = [
    { id: 'cat-1', name: 'Овощи, фрукты, орехи', emoji: '🥦', color: 'bg-green-50 text-green-700' },
    { id: 'cat-2', name: 'Молочные продукты, яйца', emoji: '🥛', color: 'bg-blue-50 text-blue-700' },
    { id: 'cat-3', name: 'Хлеб и выпечка', emoji: '🍞', color: 'bg-amber-50 text-amber-700' },
    { id: 'cat-4', name: 'Мясо, птица, колбасы', emoji: '🥩', color: 'bg-red-50 text-red-700' },
    { id: 'cat-5', name: 'Рыба и морепродукты', emoji: '🐟', color: 'bg-cyan-50 text-cyan-700' },
    { id: 'cat-6', name: 'Сладости', emoji: '🍫', color: 'bg-pink-50 text-pink-700' },
    { id: 'cat-7', name: 'Снеки и чипсы', emoji: '🍿', color: 'bg-orange-50 text-orange-700' },
    { id: 'cat-8', name: 'Бакалея', emoji: '🫙', color: 'bg-yellow-50 text-yellow-700' },
    { id: 'cat-9', name: 'Замороженные продукты', emoji: '❄️', color: 'bg-sky-50 text-sky-700' },
    { id: 'cat-10', name: 'Вода и напитки', emoji: '🥤', color: 'bg-indigo-50 text-indigo-700' },
    { id: 'cat-11', name: 'Готовая еда', emoji: '🍱', color: 'bg-purple-50 text-purple-700' }
];

// ---------- ПОДКАТЕГОРИИ ----------
const DEFAULT_SUBCATEGORIES = [
    // 1. Овощи, фрукты, орехи
    { id: 'vegs-fresh', categoryId: 'cat-1', name: 'Овощи, зелень, грибы', emoji: '🥬' },
    { id: 'fruits-berries', categoryId: 'cat-1', name: 'Фрукты, ягоды', emoji: '🍎' },
    { id: 'nuts-dried', categoryId: 'cat-1', name: 'Орехи, сухофрукты', emoji: '🌰' },
    { id: 'frozen-veg-fruit-1', categoryId: 'cat-1', name: 'Замороженные овощи, фрукты', emoji: '🧊' },
    { id: 'canned-veg', categoryId: 'cat-1', name: 'Консервы, соленья', emoji: '🥫' },

    // 2. Молочные продукты, яйца
    { id: 'milk-cream', categoryId: 'cat-2', name: 'Молоко, сливки', emoji: '🥛' },
    { id: 'curd-smetana', categoryId: 'cat-2', name: 'Творог, сметана', emoji: '🥣' },
    { id: 'cheese', categoryId: 'cat-2', name: 'Сыр', emoji: '🧀' },
    { id: 'kefir-ryazhenka', categoryId: 'cat-2', name: 'Кефир, ряженка', emoji: '🍶' },
    { id: 'yogurt-dessert', categoryId: 'cat-2', name: 'Йогурты, сырки, десерты', emoji: '🍨' },
    { id: 'butter-margarine', categoryId: 'cat-2', name: 'Масло, маргарин', emoji: '🧈' },
    { id: 'eggs', categoryId: 'cat-2', name: 'Яйца', emoji: '🥚' },

    // 3. Хлеб и выпечка
    { id: 'bread-lavash', categoryId: 'cat-3', name: 'Хлеб, лаваш', emoji: '🍞' },
    { id: 'pastry', categoryId: 'cat-3', name: 'Сдоба, выпечка', emoji: '🥐' },
    { id: 'crackers', categoryId: 'cat-3', name: 'Хлебцы, сухари', emoji: '🥖' },

    // 4. Мясо, птица, колбасы
    { id: 'meat-poultry-raw', categoryId: 'cat-4', name: 'Мясо, птица', emoji: '🥩' },
    { id: 'mince-semifinished', categoryId: 'cat-4', name: 'Фарш, полуфабрикаты', emoji: '🍖' },
    { id: 'sausages-deli', categoryId: 'cat-4', name: 'Колбасы, деликатесы', emoji: '🌭' },
    { id: 'canned-meat', categoryId: 'cat-4', name: 'Тушёнка, консервы', emoji: '🥫' },
    { id: 'bbq-grill', categoryId: 'cat-4', name: 'Шашлык, гриль', emoji: '🍢' },

    // 5. Рыба и морепродукты
    { id: 'fish-raw', categoryId: 'cat-5', name: 'Рыба', emoji: '🐟' },
    { id: 'seafood-raw', categoryId: 'cat-5', name: 'Морепродукты', emoji: '🦐' },
    { id: 'fish-cutlets', categoryId: 'cat-5', name: 'Котлеты, фарш', emoji: '🐠' },
    { id: 'caviar-snacks', categoryId: 'cat-5', name: 'Икра, закуски', emoji: '🫙' },

    // 6. Сладости
    { id: 'chocolate-candy', categoryId: 'cat-6', name: 'Шоколад, конфеты', emoji: '🍫' },
    { id: 'cookies-wafers', categoryId: 'cat-6', name: 'Печенье, вафли, пряники', emoji: '🍪' },
    { id: 'zephyr-marmalade', categoryId: 'cat-6', name: 'Зефир, мармелад, халва', emoji: '🍡' },
    { id: 'cakes-pastries', categoryId: 'cat-6', name: 'Торты, пирожные', emoji: '🎂' },
    { id: 'icecream', categoryId: 'cat-6', name: 'Мороженое', emoji: '🍦' },
    { id: 'gum-candy-drops', categoryId: 'cat-6', name: 'Жвачка, леденцы, драже', emoji: '🍬' },
    { id: 'jam-honey-pastes', categoryId: 'cat-6', name: 'Варенье, мёд, пасты', emoji: '🍯' },

    // 7. Снеки и чипсы
    { id: 'chips-crackers', categoryId: 'cat-7', name: 'Чипсы, сухарики', emoji: '🥔' },
    { id: 'straw-crackers', categoryId: 'cat-7', name: 'Соломка, крекеры', emoji: '🥨' },
    { id: 'meat-cheese-snacks', categoryId: 'cat-7', name: 'Мясные и сырные снеки', emoji: '🧀' },
    { id: 'fish-snacks', categoryId: 'cat-7', name: 'Рыбные снеки', emoji: '🐡' },
    { id: 'corn-snacks', categoryId: 'cat-7', name: 'Кукурузные снеки', emoji: '🌽' },
    { id: 'nuts-seeds', categoryId: 'cat-7', name: 'Орехи, семечки', emoji: '🌻' },

    // 8. Бакалея
    { id: 'pasta-grains', categoryId: 'cat-8', name: 'Макароны, крупы', emoji: '🍝' },
    { id: 'cereals-muesli', categoryId: 'cat-8', name: 'Хлопья, каши, мюсли', emoji: '🥣' },
    { id: 'tea-coffee-cacao', categoryId: 'cat-8', name: 'Чай, кофе, какао', emoji: '☕' },
    { id: 'sugar-salt-spices', categoryId: 'cat-8', name: 'Сахар, соль, специи', emoji: '🧂' },
    { id: 'oil-vinegar', categoryId: 'cat-8', name: 'Масло, уксус', emoji: '🫒' },
    { id: 'mayo-ketchup-sauces', categoryId: 'cat-8', name: 'Майонез, кетчуп, соусы', emoji: '🥫' },
    { id: 'canned-bakery', categoryId: 'cat-8', name: 'Консервы, соленья', emoji: '🥫' },
    { id: 'baking-ingredients', categoryId: 'cat-8', name: 'Ингредиенты для выпечки', emoji: '🌾' },
    { id: 'quick-cook', categoryId: 'cat-8', name: 'Быстро приготовить', emoji: '⚡' },

    // 9. Замороженные продукты
    { id: 'frozen-dumplings', categoryId: 'cat-9', name: 'Пельмени, вареники', emoji: '🥟' },
    { id: 'frozen-cutlets', categoryId: 'cat-9', name: 'Котлеты, мясо', emoji: '🍖' },
    { id: 'frozen-fish', categoryId: 'cat-9', name: 'Рыба, дары моря', emoji: '🐠' },
    { id: 'frozen-pancakes', categoryId: 'cat-9', name: 'Блины, готовые блюда', emoji: '🥞' },
    { id: 'frozen-pastry', categoryId: 'cat-9', name: 'Выпечка, тесто', emoji: '🥐' },
    { id: 'frozen-veg-fruit-2', categoryId: 'cat-9', name: 'Овощи, фрукты', emoji: '🥦' },
    { id: 'frozen-icecream', categoryId: 'cat-9', name: 'Мороженое, десерты', emoji: '🍨' },

    // 10. Вода и напитки
    { id: 'water', categoryId: 'cat-10', name: 'Вода', emoji: '💧' },
    { id: 'soda', categoryId: 'cat-10', name: 'Газировка', emoji: '🥤' },
    { id: 'juices-mors', categoryId: 'cat-10', name: 'Соки, морсы', emoji: '🧃' },
    { id: 'cold-tea-kvass', categoryId: 'cat-10', name: 'Холодный чай, квас', emoji: '🍵' },
    { id: 'hot-coffee', categoryId: 'cat-10', name: 'Горячий кофе', emoji: '☕' },

    // 11. Готовая еда
    { id: 'ready-combo', categoryId: 'cat-11', name: 'Комбо', emoji: '🍱' },
    { id: 'ready-breakfast', categoryId: 'cat-11', name: 'Завтраки', emoji: '🍳' },
    { id: 'ready-snacks', categoryId: 'cat-11', name: 'Перекусы и напитки', emoji: '🥪' },
    { id: 'ready-salads', categoryId: 'cat-11', name: 'Салаты и закуски', emoji: '🥗' },
    { id: 'ready-main', categoryId: 'cat-11', name: 'Основные блюда и супы', emoji: '🍲' },
    { id: 'ready-sushi', categoryId: 'cat-11', name: 'Суши и роллы', emoji: '🍣' },
    { id: 'ready-hot-coffee', categoryId: 'cat-11', name: 'Горячий кофе', emoji: '☕' },
    { id: 'ready-bakery', categoryId: 'cat-11', name: 'Наша пекарня', emoji: '🥖' },
    { id: 'ready-all', categoryId: 'cat-11', name: 'Вся готовая еда', emoji: '🍽️' }
];

// ---------- ЛАВКИ ----------
const DEFAULT_STALLS = [
    { id: 'stall-1', marketId: 'south', number: '№4', name: 'Мясная лавка Рустама', owner: 'Рустам', rating: 4.9, photo: null, description: 'Свежее фермерское мясо.', specialization: 'meat', legalName: 'ИП Ахметов Р.И.', inn: '165001234567', tradePlace: 'Место №4, ряд Б', login: 'rustam', pin: '1234', workHours: { open: '08:00', close: '17:00', days: [1,2,3,4,5,6] }, closedToday: false, taxSystem: 'УСН 6%', registered: true },
    { id: 'stall-2', marketId: 'south', number: '№7', name: 'Молочная ферма "У Марии"', owner: 'Мария', rating: 5.0, photo: null, description: 'Домашние сыры и творог.', specialization: 'dairy', legalName: 'КФХ «Заречье»', inn: '165009876543', tradePlace: 'Место №7, ряд А', login: 'maria', pin: '1234', workHours: { open: '08:00', close: '18:00', days: [1,2,3,4,5,6,0] }, closedToday: false, taxSystem: 'ЕСХН', registered: true },
    { id: 'stall-3', marketId: 'south', number: '№12', name: 'Овощи от деда Ибрагима', owner: 'Ибрагим', rating: 4.8, photo: null, description: 'Овощи и зелень.', specialization: 'vegs', legalName: 'Самозанятый Хайруллин И.Х.', inn: '165011122233', tradePlace: 'Место №12, ряд В', login: 'ibragim', pin: '1234', workHours: { open: '08:00', close: '19:00', days: [1,2,3,4,5,6] }, closedToday: false, taxSystem: 'НПД (самозанятый)', registered: true },
    { id: 'stall-4', marketId: 'south', number: '№18', name: 'Пасека "Башкирский мёд"', owner: 'Айрат', rating: 4.9, photo: null, description: 'Натуральный мёд.', specialization: 'honey', legalName: 'ИП Сафин А.Р.', inn: '165004455667', tradePlace: 'Место №18, ряд Г', login: 'airat', pin: '1234', workHours: { open: '09:00', close: '18:00', days: [1,2,3,4,5,6] }, closedToday: false, taxSystem: 'УСН 15%', registered: true },
    { id: 'stall-5', marketId: 'south', number: '№22', name: 'Пекарня "Тёплый хлеб"', owner: 'Алина', rating: 4.7, photo: null, description: 'Свежая выпечка.', specialization: 'bakery', legalName: 'ООО «Тёплый хлеб»', inn: '165007788990', tradePlace: 'Место №22, ряд Д', login: 'alina', pin: '1234', workHours: { open: '07:00', close: '20:00', days: [1,2,3,4,5,6,0] }, closedToday: false, taxSystem: 'ОСН', registered: true }
];

// ---------- ТОВАРЫ (с новыми полями compliance) ----------
const DEFAULT_PRODUCTS = [
    { id: 'p1', stallId: 'stall-1', categoryId: 'cat-4', subcategoryId: 'meat-poultry-raw', name: 'Вырезка говяжья', pricePerUnit: 950, unitType: 'kg', unitLabel: 'кг', step: 0.5, emoji: '🥩', images: [], stock: null, description: 'Свежая фермерская вырезка.', inStock: true, status: 'published', nutrition: { protein: 18, fat: 2, carbs: 0, calories: 90 }, ingredients: '100% говядина', shelfLife: '5 суток', storageConditions: 'от 0°C до +4°C', brand: 'Мясная лавка Рустама', country: 'Россия', productType: 'Мясо', mercuryDoc: { number: 'ВСД-12345', date: '2026-12-20' }, declarationDoc: null, chestnyZnakDoc: null, isOnSale: false, salePrice: null },
    { id: 'p2', stallId: 'stall-1', categoryId: 'cat-4', subcategoryId: 'mince-semifinished', name: 'Фарш домашний (на вес)', pricePerUnit: 520, unitType: 'kg', unitLabel: 'кг', step: 0.5, emoji: '🍖', images: [], stock: 12.5, description: 'Свинина + говядина.', inStock: true, status: 'published', nutrition: { protein: 15, fat: 20, carbs: 0, calories: 250 }, ingredients: 'Говядина, свинина', shelfLife: '3 суток', storageConditions: 'от 0°C до +4°C', brand: 'Мясная лавка Рустама', country: 'Россия', productType: 'Мясо', mercuryDoc: { number: 'ВСД-12346', date: '2026-12-20' }, declarationDoc: { number: 'ЕАЭС N RU Д-RU.РА01.В.12345/24', link: 'https://pub.fsa.gov.ru/pcs/request' }, chestnyZnakDoc: { code: '01-12345678901234' }, isOnSale: false, salePrice: null },
    { id: 'p5', stallId: 'stall-2', categoryId: 'cat-2', subcategoryId: 'cheese', name: 'Сыр Адыгейский', pricePerUnit: 680, unitType: 'kg', unitLabel: 'кг', step: 0.2, emoji: '🧀', images: [], stock: 4.2, description: 'Мягкий, свежий.', inStock: true, status: 'published', nutrition: { protein: 18, fat: 24, carbs: 2, calories: 280 }, ingredients: 'Молоко коровье, соль, сычужный фермент', shelfLife: '30 суток', storageConditions: 'от 0°C до +6°C', brand: 'Молочная ферма "У Марии"', country: 'Россия', productType: 'Сыр', mercuryDoc: { number: 'ВСД-22345', date: '2026-12-18' }, declarationDoc: { number: 'ЕАЭС N RU Д-RU.РА04.В.67890/24', link: 'https://pub.fsa.gov.ru/pcs/request' }, chestnyZnakDoc: { code: '01-22345678901234' }, isOnSale: true, salePrice: 580 },
    { id: 'p6', stallId: 'stall-2', categoryId: 'cat-2', subcategoryId: 'curd-smetana', name: 'Творог домашний 9%', pricePerUnit: 380, unitType: 'kg', unitLabel: 'кг', step: 0.5, emoji: '🥛', images: [], stock: null, description: 'Жирный, зернистый.', inStock: true, status: 'published', nutrition: { protein: 16, fat: 9, carbs: 2, calories: 150 }, ingredients: 'Молоко коровье, закваска', shelfLife: '5 суток', storageConditions: 'от 0°C до +6°C', brand: 'Молочная ферма "У Марии"', country: 'Россия', productType: 'Творог', mercuryDoc: { number: 'ВСД-22346', date: '2026-12-20' }, declarationDoc: { number: 'ЕАЭС N RU Д-RU.РА04.В.11111/24', link: 'https://pub.fsa.gov.ru/pcs/request' }, chestnyZnakDoc: { code: '01-32345678901234' }, isOnSale: false, salePrice: null },
    { id: 'p8', stallId: 'stall-2', categoryId: 'cat-2', subcategoryId: 'milk-cream', name: 'Молоко фермерское', pricePerUnit: 120, unitType: 'pcs', unitLabel: 'л', step: 1, emoji: '🥛', images: [], stock: 20, description: '1 литр.', inStock: true, status: 'published', nutrition: { protein: 3, fat: 3.5, carbs: 5, calories: 60 }, ingredients: 'Молоко коровье цельное', shelfLife: '7 суток', storageConditions: 'от 0°C до +6°C', brand: 'Молочная ферма "У Марии"', country: 'Россия', productType: 'Молоко', mercuryDoc: { number: 'ВСД-22347', date: '2026-12-20' }, declarationDoc: { number: 'ЕАЭС N RU Д-RU.РА04.В.22222/24', link: 'https://pub.fsa.gov.ru/pcs/request' }, chestnyZnakDoc: { code: '01-42345678901234' }, isOnSale: false, salePrice: null },
    { id: 'p9', stallId: 'stall-3', categoryId: 'cat-1', subcategoryId: 'vegs-fresh', name: 'Томаты "Бычье сердце"', pricePerUnit: 280, unitType: 'kg', unitLabel: 'кг', step: 0.5, emoji: '🍅', images: [], stock: null, description: 'Мясистые, сладкие.', inStock: true, status: 'published', nutrition: { protein: 1, fat: 0.2, carbs: 4, calories: 20 }, ingredients: '100% томаты', shelfLife: '7 суток', storageConditions: 'от +10°C до +15°C', brand: 'Овощи от деда Ибрагима', country: 'Россия', productType: 'Овощи', mercuryDoc: null, declarationDoc: null, chestnyZnakDoc: null, isOnSale: false, salePrice: null },
    { id: 'p12', stallId: 'stall-3', categoryId: 'cat-1', subcategoryId: 'vegs-fresh', name: 'Зелень (укроп, петрушка)', pricePerUnit: 50, unitType: 'pcs', unitLabel: 'пучок', step: 1, emoji: '🌿', images: [], stock: 30, description: 'Свежесрезанная.', inStock: true, status: 'published', nutrition: { protein: 2, fat: 0.5, carbs: 5, calories: 30 }, ingredients: 'Зелень', shelfLife: '3 суток', storageConditions: 'от 0°C до +4°C', brand: 'Овощи от деда Ибрагима', country: 'Россия', productType: 'Зелень', mercuryDoc: null, declarationDoc: null, chestnyZnakDoc: null, isOnSale: false, salePrice: null },
    { id: 'p13', stallId: 'stall-4', categoryId: 'cat-6', subcategoryId: 'jam-honey-pastes', name: 'Мёд липовый', pricePerUnit: 650, unitType: 'kg', unitLabel: 'кг', step: 0.2, emoji: '🍯', images: [], stock: 18, description: 'Урожай 2025.', inStock: true, status: 'published', nutrition: { protein: 0.3, fat: 0, carbs: 82, calories: 330 }, ingredients: '100% мёд липовый', shelfLife: '365 суток', storageConditions: 'от +5°C до +20°C', brand: 'Пасека "Башкирский мёд"', country: 'Россия', productType: 'Мёд', mercuryDoc: { number: 'ВСД-44345', date: '2026-12-01' }, declarationDoc: null, chestnyZnakDoc: null, isOnSale: false, salePrice: null },
    { id: 'p16', stallId: 'stall-5', categoryId: 'cat-3', subcategoryId: 'bread-lavash', name: 'Хлеб ржаной на закваске', pricePerUnit: 120, unitType: 'pcs', unitLabel: 'шт', step: 1, emoji: '🍞', images: [], stock: 14, description: '500 г.', inStock: true, status: 'published', nutrition: { protein: 7, fat: 1, carbs: 40, calories: 200 }, ingredients: 'Мука ржаная, вода, закваска, соль', shelfLife: '3 суток', storageConditions: 'комнатная температура', brand: 'Пекарня "Тёплый хлеб"', country: 'Россия', productType: 'Хлеб', mercuryDoc: null, declarationDoc: { number: 'ЕАЭС N RU Д-RU.РА09.В.33333/24', link: 'https://pub.fsa.gov.ru/pcs/request' }, chestnyZnakDoc: null, isOnSale: false, salePrice: null }
];

const DEFAULT_SETTINGS = {
    commissionPercent: 12,
    reservePercent: 10,
    deliveryFee: 149,
    freeDeliveryThreshold: 2500,
    assemblyFee: 59,
    roadCoefficient: 1.28,
    baseDeliveryFee: 120,
    pricePerKmCity: 22,
    pricePerKmSuburb: 30,
    demandCoefficient: 1.0,
    extraWeightFee: 50,
    extraWeightThreshold: 10,
    courierShare: 0.85,
    districts: [
        { name: 'Новый город', coords: [55.7289, 52.3721] },
        { name: 'ЗЯБ', coords: [55.7150, 52.3400] },
        { name: 'ГЭС', coords: [55.7400, 52.4000] },
        { name: 'Замелекесье', coords: [55.6900, 52.3200] },
        { name: 'Сидоровка', coords: [55.7100, 52.3600] },
        { name: 'Пригород', coords: [55.6800, 52.3000] }
    ]
};

const DEFAULT_ORDERS = [
    { id: 'ORD-1001', status: 'new', createdAt: Date.now() - 1000 * 60 * 15, customer: { name: 'Анна К.', phone: '+7 (987) 654-32-10', address: 'пр. Московский, 89, кв. 45', coords: [55.7200, 52.3700] }, deliverySlot: 'Как можно быстрее', items: [ { productId: 'p1', quantity: 1, weight: 1.0, actualWeight: null }, { productId: 'p9', quantity: 1, weight: 1.5, actualWeight: null } ], subtotal: 1370, reserve: 137, total: 1705, actualTotal: null, refund: null, courierId: null, pickerId: null }
];

const DEFAULT_USERS = [
    { id: 'u1', phone: '+7 (999) 000-00-01', name: 'Клиент Тест', role: 'customer', createdAt: Date.now(), addresses: [] },
    { id: 'u2', phone: '+7 (999) 000-00-02', name: 'Сборщик Иван', role: 'picker', createdAt: Date.now(), vehicle: 'Пеший', district: null, onDuty: false },
    { id: 'u3', phone: '+7 (999) 000-00-03', name: 'Администратор', role: 'admin', createdAt: Date.now() },
    { id: 'u4', phone: '+7 (999) 000-00-04', name: 'Курьер Алексей', role: 'courier', createdAt: Date.now(), vehicle: 'Вело', district: 'Новый город', onDuty: true }
];

const DB = {
    load(key, defaultValue) {
        try {
            const raw = localStorage.getItem(key);
            if (raw === null) { this.save(key, defaultValue); return JSON.parse(JSON.stringify(defaultValue)); }
            return JSON.parse(raw);
        } catch (e) { console.error('DB load error:', key, e); return JSON.parse(JSON.stringify(defaultValue)); }
    },
    save(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); return true; }
        catch (e) { console.error('DB save error:', key, e); return false; }
    },

    migrate() {
        this.products.forEach(p => {
            if (!Array.isArray(p.images)) { p.images = (p.photo ? [p.photo] : []); delete p.photo; }
            if (p.stock === undefined) p.stock = null;
            if (p.subcategoryId === undefined) p.subcategoryId = this.guessSubcategory(p);
            if (p.mercuryDoc === undefined) p.mercuryDoc = p.docType === 'mercury' ? { number: p.declarationNumber || '', date: '' } : null;
            if (p.declarationDoc === undefined) p.declarationDoc = p.docType === 'declaration' ? { number: p.declarationNumber || '', link: p.declarationLink || '' } : null;
            if (p.chestnyZnakDoc === undefined) p.chestnyZnakDoc = null;
            if (p.isOnSale === undefined) p.isOnSale = false;
            if (p.salePrice === undefined) p.salePrice = null;
            delete p.docType;
            delete p.declarationNumber;
            delete p.declarationLink;
        });
        this.stalls.forEach(s => {
            if (s.workHours === undefined) s.workHours = { open: '08:00', close: '20:00', days: [1,2,3,4,5,6] };
            if (s.closedToday === undefined) s.closedToday = false;
            if (s.taxSystem === undefined) s.taxSystem = '';
            if (s.registered === undefined) s.registered = true;
        });
        this.markets.forEach(m => {
            if (m.workHours === undefined) m.workHours = { open: '08:00', close: '20:00', days: [1,2,3,4,5,6,0] };
            if (m.closedDates === undefined) m.closedDates = [];
        });
    },

    guessSubcategory(p) {
        const map = { meat: 'meat-poultry-raw', dairy: 'milk-cream', vegs: 'vegs-fresh', honey: 'jam-honey-pastes', bakery: 'bread-lavash' };
        return map[p.categoryId] || 'vegs-fresh';
    },

    init() {
        this.markets = this.load(DB_KEYS.MARKETS, DEFAULT_MARKETS);
        this.categories = this.load(DB_KEYS.CATEGORIES, DEFAULT_CATEGORIES);
        this.subcategories = this.load(DB_KEYS.SUBCATEGORIES, DEFAULT_SUBCATEGORIES);
        this.stalls = this.load(DB_KEYS.STALLS, DEFAULT_STALLS);
        this.products = this.load(DB_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
        this.orders = this.load(DB_KEYS.ORDERS, DEFAULT_ORDERS);
        this.settings = this.load(DB_KEYS.SETTINGS, DEFAULT_SETTINGS);
        this.cart = this.load(DB_KEYS.CART, []);
        this.currentMarketId = this.load(DB_KEYS.CURRENT_MARKET, 'south');
        this.currentVendorStallId = this.load(DB_KEYS.CURRENT_VENDOR, 'stall-1');
        this.users = this.load(DB_KEYS.USERS, DEFAULT_USERS);
        this.currentUser = this.load(DB_KEYS.CURRENT_USER, null);
        this.migrate();
        this.save(DB_KEYS.PRODUCTS, this.products);
        this.save(DB_KEYS.STALLS, this.stalls);
        this.save(DB_KEYS.SUBCATEGORIES, this.subcategories);
    },

    saveAll() {
        this.save(DB_KEYS.MARKETS, this.markets);
        this.save(DB_KEYS.CATEGORIES, this.categories);
        this.save(DB_KEYS.SUBCATEGORIES, this.subcategories);
        this.save(DB_KEYS.STALLS, this.stalls);
        this.save(DB_KEYS.PRODUCTS, this.products);
        this.save(DB_KEYS.ORDERS, this.orders);
        this.save(DB_KEYS.SETTINGS, this.settings);
        this.save(DB_KEYS.CART, this.cart);
        this.save(DB_KEYS.CURRENT_MARKET, this.currentMarketId);
        this.save(DB_KEYS.CURRENT_VENDOR, this.currentVendorStallId);
        this.save(DB_KEYS.USERS, this.users);
        this.save(DB_KEYS.CURRENT_USER, this.currentUser);
    },

    reset() { Object.values(DB_KEYS).forEach(k => localStorage.removeItem(k)); this.init(); },

    getMarket(id) { return this.markets.find(m => m.id === id); },
    getCurrentMarket() { return this.getMarket(this.currentMarketId); },
    getCategory(id) { return this.categories.find(c => c.id === id); },
    getSubcategory(id) { return this.subcategories.find(s => s.id === id); },
    getSubcategoriesByCategory(catId) { return this.subcategories.filter(s => s.categoryId === catId); },
    getStall(id) { return this.stalls.find(s => s.id === id); },
    getStallsByMarket(marketId) { return this.stalls.filter(s => s.marketId === marketId); },
    getProduct(id) { return this.products.find(p => p.id === id); },
    getProductsByStall(stallId) { return this.products.filter(p => p.stallId === stallId); },
    getMainImage(p) { return (p.images && p.images.length) ? p.images[0] : null; },

    getProductsByCategory(catId, marketId) {
        const stallIds = this.getStallsByMarket(marketId).map(s => s.id);
        return this.products.filter(p => p.categoryId === catId && stallIds.includes(p.stallId) && p.inStock && p.status === 'published');
    },

    getProductsBySubcategory(subcatId, marketId) {
        const stallIds = this.getStallsByMarket(marketId).map(s => s.id);
        return this.products.filter(p => p.subcategoryId === subcatId && stallIds.includes(p.stallId) && p.inStock && p.status === 'published');
    },

    getAvailableProducts(marketId) {
        const stallIds = this.getStallsByMarket(marketId).map(s => s.id);
        return this.products.filter(p => stallIds.includes(p.stallId) && p.inStock && p.status === 'published');
    },

    getSaleProducts(marketId) {
        return this.getAvailableProducts(marketId).filter(p => p.isOnSale && p.salePrice);
    },

    updateProduct(productId, updates) {
        const idx = this.products.findIndex(p => p.id === productId);
        if (idx !== -1) { this.products[idx] = { ...this.products[idx], ...updates }; this.save(DB_KEYS.PRODUCTS, this.products); return true; }
        return false;
    },

    addProduct(product) {
        // COMPLIANCE: проверка на запрещёнку
        const forbidden = Compliance.checkForbidden(product.name);
        if (forbidden.forbidden) {
            return { error: 'Товар запрещён к онлайн-продаже и доставке по закону РФ (категория: ' + forbidden.category + ')' };
        }
        // COMPLIANCE: проверка документов
        const validation = Compliance.validateDocs(product);
        if (!validation.canSave) {
            return { error: 'Не заполнены обязательные документы: ' + validation.missing.join(', ') };
        }
        product.id = 'p' + Date.now() + Math.floor(Math.random() * 1000);
        if (!Array.isArray(product.images)) product.images = [];
        if (product.stock === undefined) product.stock = null;
        this.products.push(product);
        this.save(DB_KEYS.PRODUCTS, this.products);
        return product;
    },

    decrementStock(productId, qty) {
        const p = this.getProduct(productId);
        if (!p || p.stock === null || p.stock === undefined) return;
        p.stock = Number((p.stock - qty).toFixed(2));
        if (p.stock < p.step) p.inStock = false;
        this.save(DB_KEYS.PRODUCTS, this.products);
    },

    addOrder(order) {
        order.id = 'ORD-' + (1000 + this.orders.length + 1);
        order.createdAt = Date.now();
        this.orders.unshift(order);
        this.save(DB_KEYS.ORDERS, this.orders);
        return order;
    },

    updateOrder(orderId, updates) {
        const idx = this.orders.findIndex(o => o.id === orderId);
        if (idx !== -1) { this.orders[idx] = { ...this.orders[idx], ...updates }; this.save(DB_KEYS.ORDERS, this.orders); return true; }
        return false;
    },

    saveCart() { this.save(DB_KEYS.CART, this.cart); },
    clearCart() { this.cart = []; this.save(DB_KEYS.CART, this.cart); },

    addUser(user) {
        user.id = 'u' + Date.now();
        user.createdAt = Date.now();
        this.users.push(user);
        this.save(DB_KEYS.USERS, this.users);
        return user;
    },
    findUserByPhone(phone) { return this.users.find(u => u.phone === phone); },
    login(phone, role) {
        let user = this.findUserByPhone(phone);
        if (!user) user = this.addUser({ phone, name: 'Пользователь ' + phone.slice(-4), role });
        this.currentUser = user;
        this.save(DB_KEYS.CURRENT_USER, user);
        return user;
    },
    logout() { this.currentUser = null; this.save(DB_KEYS.CURRENT_USER, null); },
    getCurrentUser() { return this.currentUser; },
    isAdmin() { return this.currentUser && this.currentUser.role === 'admin'; },
    isPicker() { return this.currentUser && this.currentUser.role === 'picker'; },
    isVendor() { return this.currentUser && this.currentUser.role === 'vendor'; },
    isCourier() { return this.currentUser && this.currentUser.role === 'courier'; },
    isCustomer() { return !this.currentUser || this.currentUser.role === 'customer'; },

    getVendorRevenue(stallId) {
        const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
        const commission = this.settings.commissionPercent / 100;
        let revenue = 0;
        this.orders.forEach(order => {
            if (order.createdAt < todayStart.getTime()) return;
            order.items.forEach(item => {
                const product = this.getProduct(item.productId);
                if (product && product.stallId === stallId) {
                    const price = product.pricePerUnit * (item.actualWeight || item.weight);
                    revenue += price * (1 - commission);
                }
            });
        });
        return Math.round(revenue);
    },

    getAdminStats() {
        const commission = this.settings.commissionPercent / 100;
        let gmv = 0; const payouts = {};
        this.orders.forEach(order => {
            const baseTotal = order.actualTotal || order.total || 0;
            gmv += baseTotal;
            order.items.forEach(item => {
                const product = this.getProduct(item.productId);
                if (!product) return;
                const stall = this.getStall(product.stallId);
                if (!stall) return;
                const price = product.pricePerUnit * (item.actualWeight || item.weight);
                if (!payouts[stall.id]) payouts[stall.id] = { stallName: stall.name, owner: stall.owner, amount: 0 };
                payouts[stall.id].amount += price * (1 - commission);
            });
        });
        return { gmv: Math.round(gmv), profit: Math.round(gmv * commission), payouts: Object.values(payouts).map(p => ({ ...p, amount: Math.round(p.amount) })) };
    },

    // Проверка: открыт ли рынок/лавка сейчас
    isOpenNow(entity) {
        if (!entity || !entity.workHours) return false;
        const now = new Date();
        const day = now.getDay(); // 0=вс, 1=пн...
        if (!entity.workHours.days.includes(day)) return false;
        if (entity.closedDates && entity.closedDates.includes(now.toISOString().slice(0,10))) return false;
        if (entity.closedToday) return false;
        const [oh, om] = entity.workHours.open.split(':').map(Number);
        const [ch, cm] = entity.workHours.close.split(':').map(Number);
        const openMin = oh * 60 + om;
        const closeMin = ch * 60 + cm;
        const nowMin = now.getHours() * 60 + now.getMinutes();
        return nowMin >= openMin && nowMin < closeMin;
    },

    getClosingTime(entity) {
        if (!entity || !entity.workHours) return null;
        return entity.workHours.close;
    }
};

DB.init();
