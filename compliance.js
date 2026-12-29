// ============================================================
// МОДУЛЬ COMPLIANCE — законодательный контроль РФ
// 1. FORBIDDEN_RULES — запрет нелегальных товаров
// 2. CATEGORY_DOCS_RULES — матрица обязательных документов
// 3. Шаблоны документов продавца
// ============================================================

const Compliance = {

    // ---------- 1. ЗАПРЕЩЁННЫЕ ТОВАРЫ ----------
    FORBIDDEN_RULES: [
        {
            category: 'Алкоголь',
            keywords: ['пиво', 'пивной напиток', 'сидр', 'пуаре', 'медовуха', 'вино', 'шампанское', 'игристое',
                       'водка', 'коньяк', 'виски', 'ром', 'джин', 'текила', 'ликёр', 'ликер', 'настойка', 'наливка',
                       'самогон', 'брага', 'этиловый спирт', 'спирт этиловый', 'алко'],
            exceptions: ['винный уксус', 'пивные дрожжи']
        },
        {
            category: 'Энергетические напитки',
            keywords: ['энергетик', 'энергетический напиток', 'тонизирующий напиток',
                       'red bull', 'adrenaline rush', 'burn', 'flash up', 'monster',
                       'drive me', 'tornado', 'gorilla', 'lit energy']
        },
        {
            category: 'Табак и никотиносодержащая продукция',
            keywords: ['сигарет', 'табак', 'кальян', 'вейп', 'электронная сигарет', 'одноразк',
                       'жижа', 'жидкость для вейпа', 'снюс', 'стик', 'iqos', 'glo', 'hqd', 'elf bar',
                       'никотин', 'никотинов', 'никотиносодерж']
        },
        {
            category: 'Лекарственные препараты и БАД',
            keywords: ['лекарств', 'таблетк', 'капсул', 'антибиотик', 'рецептурн', 'бад',
                       'фармацевтик', 'фарм', 'медицинск препарат', 'лечебн'],
            exceptions: ['таблетки для посудомоечной машины', 'таблетки от накипи']
        },
        {
            category: 'Запрещённые к доставке товары',
            keywords: ['пиротехник', 'петард', 'салют', 'фейерверк', 'оружи', 'патрон',
                       'нож', 'холодное оружие', 'яд', 'химикат', 'мухомор', 'психоактивн']
        }
    ],

    checkForbidden(productName) {
        if (!productName) return { forbidden: false };
        const name = productName.toLowerCase().trim();
        for (const rule of this.FORBIDDEN_RULES) {
            let isException = false;
            if (rule.exceptions) {
                for (const exc of rule.exceptions) {
                    if (name.includes(exc.toLowerCase())) { isException = true; break; }
                }
            }
            if (isException) continue;
            for (const kw of rule.keywords) {
                if (name.includes(kw.toLowerCase())) {
                    return { forbidden: true, category: rule.category };
                }
            }
        }
        return { forbidden: false };
    },

    // ---------- 2. МАТРИЦА ДОКУМЕНТОВ ----------
    CATEGORY_DOCS_RULES: {
        'vegs-fresh': { label: 'Свежие овощи, фрукты, зелень', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'optional', allowSaveWithoutDocs: true },
        'fruits-berries': { label: 'Фрукты, ягоды', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'optional', allowSaveWithoutDocs: true },
        'nuts-dried': { label: 'Орехи, сухофрукты', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'optional', allowSaveWithoutDocs: true },
        'frozen-veg-fruit-1': { label: 'Замороженные овощи, фрукты', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'canned-veg': { label: 'Консервы, соленья', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'milk-cream': { label: 'Молоко, сливки', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'curd-smetana': { label: 'Творог, сметана', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'cheese': { label: 'Сыр', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'kefir-ryazhenka': { label: 'Кефир, ряженка', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'yogurt-dessert': { label: 'Йогурты, сырки, десерты', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'butter-margarine': { label: 'Масло, маргарин', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'eggs': { label: 'Яйца', mercury: 'required', честныйзнак: 'hidden', declaration: 'hidden', allowSaveWithoutDocs: false },
        'bread-lavash': { label: 'Хлеб, лаваш', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'pastry': { label: 'Сдоба, выпечка', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'crackers': { label: 'Хлебцы, сухари', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'meat-poultry-raw': { label: 'Свежее/охлаждённое мясо, птица', mercury: 'required', честныйзнак: 'hidden', declaration: 'hidden', allowSaveWithoutDocs: false },
        'mince-semifinished': { label: 'Фарш, полуфабрикаты мясные', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'sausages-deli': { label: 'Колбасы, деликатесы', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'canned-meat': { label: 'Тушёнка, мясные консервы', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'bbq-grill': { label: 'Шашлык, гриль', mercury: 'required', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'fish-raw': { label: 'Свежая/охлаждённая рыба', mercury: 'required', честныйзнак: 'hidden', declaration: 'hidden', allowSaveWithoutDocs: false },
        'seafood-raw': { label: 'Свежие морепродукты', mercury: 'required', честныйзнак: 'hidden', declaration: 'hidden', allowSaveWithoutDocs: false },
        'fish-cutlets': { label: 'Рыбные котлеты, фарш', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'caviar-snacks': { label: 'Икра, рыбные закуски', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'chocolate-candy': { label: 'Шоколад, конфеты', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'cookies-wafers': { label: 'Печенье, вафли, пряники', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'zephyr-marmalade': { label: 'Зефир, мармелад, халва', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'cakes-pastries': { label: 'Торты, пирожные', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'icecream': { label: 'Мороженое', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'gum-candy-drops': { label: 'Жвачка, леденцы, драже', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'jam-honey-pastes': { label: 'Варенье, мёд, пасты', mercury: 'required', честныйзнак: 'hidden', declaration: 'hidden', allowSaveWithoutDocs: false },
        'chips-crackers': { label: 'Чипсы, сухарики', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'straw-crackers': { label: 'Соломка, крекеры', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'meat-cheese-snacks': { label: 'Мясные и сырные снеки', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'fish-snacks': { label: 'Рыбные снеки', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'corn-snacks': { label: 'Кукурузные снеки', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'nuts-seeds': { label: 'Орехи, семечки', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'pasta-grains': { label: 'Макароны, крупы', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'cereals-muesli': { label: 'Хлопья, каши, мюсли', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'tea-coffee-cacao': { label: 'Чай, кофе, какао', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'sugar-salt-spices': { label: 'Сахар, соль, специи', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'oil-vinegar': { label: 'Масло растительное, уксус', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'mayo-ketchup-sauces': { label: 'Майонез, кетчуп, соусы', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'canned-bakery': { label: 'Консервы, соленья (бакалея)', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'baking-ingredients': { label: 'Ингредиенты для выпечки', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'quick-cook': { label: 'Быстро приготовить', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'frozen-dumplings': { label: 'Пельмени, вареники', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'frozen-cutlets': { label: 'Замороженные котлеты, мясо', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'frozen-fish': { label: 'Замороженная рыба, дары моря', mercury: 'required', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'frozen-pancakes': { label: 'Блины, готовые блюда (заморозка)', mercury: 'required', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'frozen-pastry': { label: 'Замороженная выпечка, тесто', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'frozen-veg-fruit-2': { label: 'Замороженные овощи, фрукты', mercury: 'hidden', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'frozen-icecream': { label: 'Мороженое, десерты (заморозка)', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'water': { label: 'Вода', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'soda': { label: 'Газировка', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'juices-mors': { label: 'Соки, морсы', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'cold-tea-kvass': { label: 'Холодный чай, квас', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'hot-coffee': { label: 'Горячий кофе (готовый)', mercury: 'hidden', честныйзнак: 'required', declaration: 'required', allowSaveWithoutDocs: false },
        'ready-combo': { label: 'Комбо (готовая еда)', mercury: 'required', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'ready-breakfast': { label: 'Завтраки (готовая еда)', mercury: 'required', честныйзнак: 'hidden', declaration: 'required', allowSaveWithoutDocs: false },
        'ready-snacks': { label: 'Перекусы и
