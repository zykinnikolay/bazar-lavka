// ============================================================
// МОДУЛЬ COMPLIANCE — законодательный контроль РФ
// 1. FORBIDDEN_RULES — запрет нелегальных товаров
// 2. CATEGORY_DOCS_RULES — матрица обязательных документов
// 3. Шаблоны документов продавца
// ============================================================

const Compliance = {

    // ---------- 1. ЗАПРЕЩЁННЫЕ ТОВАРИ (ФЗ о торговле, 289-ФЗ, правила маркетплейсов) ----------
    FORBIDDEN_RULES: [
        // Алкоголь и спиртосодержащее
        {
            category: 'Алкоголь',
            keywords: ['пиво', 'пивной напиток', 'сидр', 'пуаре', 'медовуха', 'вино', 'шампанское', 'игристое',
                       'водка', 'коньяк', 'виски', 'ром', 'джин', 'текила', 'ликёр', 'ликер', 'настойка', 'наливка',
                       'самогон', 'брага', 'этиловый спирт', 'спирт этиловый', 'алко'],
            exceptions: ['винный уксус', 'пивные дрожжи', 'пивной сусло'],
            pattern: null // для "градус/об" — отдельная проверка
        },
        // Энергетики
        {
            category: 'Энергетические напитки',
            keywords: ['энергетик', 'энергетический напиток', 'тонизирующий напиток',
                       'red bull', 'adrenaline rush', 'burn', 'flash up', 'monster',
                       'drive me', 'tornado', 'gorilla', 'lit energy', 'нектарин', 'вольт', 'драйв']
        },
        // Табак и никотин
        {
            category: 'Табак и никотиносодержащая продукция',
            keywords: ['сигарет', 'табак', 'кальян', 'вейп', 'электронная сигарет', 'одноразк',
                       'жижа', 'жидкость для вейпа', 'снюс', 'стик', 'iqos', 'glo', 'hqd', 'elf bar',
                       'никотин', 'никотинов', 'никотиносодерж']
        },
        // Лекарства и БАДы
        {
            category: 'Лекарственные препараты и БАД',
            keywords: ['лекарств', 'таблетк', 'капсул', 'антибиотик', 'рецептурн', 'бад',
                       'фармацевтик', 'фарм', 'медицинск препарат', 'лечебн'],
            exceptions: ['таблетки для посудомоечной машины', 'таблетки от накипи']
        },
        // Прочее запрещённое
        {
            category: 'Запрещённые к доставке товары',
            keywords: ['пиротехник', 'петард', 'салют', 'фейерверк', 'оружи', 'патрон',
                       'нож', 'холодное оружие', 'яд', 'химикат', 'мухомор', 'психоактивн']
        }
    ],

    // Проверка названия товара на запрещённость
    // Возвращает: { forbidden: true/false, category: string }
    checkForbidden(productName) {
        if (!productName) return { forbidden: false };
        const name = productName.toLowerCase().trim();

        for (const rule of this.FORBIDDEN_RULES) {
            // Проверка исключений
            let isException = false;
            if (rule.exceptions) {
                for (const exc of rule.exceptions) {
                    if (name.includes(exc.toLowerCase())) {
                        isException = true;
                        break;
                    }
                }
            }
            if (isException) continue;

            // Проверка ключевых слов
            for (const kw of rule.keywords) {
                if (name.includes(kw.toLowerCase())) {
                    return { forbidden: true, category: rule.category };
                }
            }

            // Спец-правило: "градус/об" в контексте напитков
            if (rule.category === 'Алкоголь' && /(\d+[\.,]?\d*)\s*%(?:\s*об)?/i.test(name)) {
                // Если есть упоминание напитка рядом с градусами
                const drinkWords = ['напиток', 'пить', 'бутылк', 'банка', 'алко', 'вино', 'пиво'];
                for (const dw of drinkWords) {
                    if (name.includes(dw)) {
                        return { forbidden: true, category: rule.category };
                    }
                }
            }
        }
        return { forbidden: false };
    },

    // ---------- 2. МАТРИЦА ДОКУМЕНТОВ ПО КАТЕГОРИЯМ ----------
    // Подкатегория -> какие документы обязательны
    CATEGORY_DOCS_RULES: {
        // 1. Свежие овощи/фрукты/зелень/ягоды/грибы/орехи/сухофрукты (непереработанные)
        'vegs-fresh': {
            label: 'Свежие овощи, фрукты, зелень, ягоды, грибы',
            mercury: 'hidden',       // не нужен
            честныйзнак: 'hidden',   // не нужен
            declaration: 'optional', // под спойлером
            allowSaveWithoutDocs: true
        },
        'nuts-dried': {
            label: 'Орехи, сухофрукты',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'optional',
            allowSaveWithoutDocs: true
        },
        'frozen-veg-fruit': {
            label: 'Замороженные овощи, фрукты',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required', // переработка (заморозка)
            allowSaveWithoutDocs: false
        },
        'canned-veg': {
            label: 'Консервы, соленья (овощные)',
            mercury: 'hidden',
            честныйзнак: 'required', // консервы подлежат маркировке
            declaration: 'required',
            allowSaveWithoutDocs: false
        },

        // 2. Молочная продукция
        'milk-cream': {
            label: 'Молоко, сливки',
            mercury: 'required',
            честныйзнак: 'required', // молочка подлежит маркировке
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'curd-smetana': {
            label: 'Творог, сметана',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'cheese': {
            label: 'Сыр',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'kefir-ryazhenka': {
            label: 'Кефир, ряженка',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'yogurt-dessert': {
            label: 'Йогурты, сырки, десерты',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'butter-margarine': {
            label: 'Масло, маргарин',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'eggs': {
            label: 'Яйца',
            mercury: 'required', // яйцо — продукт животного происхождения
            честныйзнак: 'hidden',
            declaration: 'hidden',
            allowSaveWithoutDocs: false
        },

        // 3. Хлеб и выпечка
        'bread-lavash': {
            label: 'Хлеб, лаваш',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'pastry': {
            label: 'Сдоба, выпечка',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'crackers': {
            label: 'Хлебцы, сухари',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },

        // 4. Мясо, птица, колбасы
        'meat-poultry-raw': {
            label: 'Свежее/охлаждённое мясо, птица',
            mercury: 'required',
            честныйзнак: 'hidden',
            declaration: 'hidden', // для сырого мяса достаточно ВСД
            allowSaveWithoutDocs: false
        },
        'mince-semifinished': {
            label: 'Фарш, полуфабрикаты мясные',
            mercury: 'required',
            честныйзнак: 'required', // полуфабрикаты маркируются
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'sausages-deli': {
            label: 'Колбасы, деликатесы',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'canned-meat': {
            label: 'Тушёнка, мясные консервы',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'bbq-grill': {
            label: 'Шашлык, гриль (маринованное мясо)',
            mercury: 'required',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },

        // 5. Рыба и морепродукты
        'fish-raw': {
            label: 'Свежая/охлаждённая рыба',
            mercury: 'required',
            честныйзнак: 'hidden',
            declaration: 'hidden',
            allowSaveWithoutDocs: false
        },
        'seafood-raw': {
            label: 'Свежие морепродукты',
            mercury: 'required',
            честныйзнак: 'hidden',
            declaration: 'hidden',
            allowSaveWithoutDocs: false
        },
        'fish-cutlets': {
            label: 'Рыбные котлеты, фарш',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'caviar-snacks': {
            label: 'Икра, рыбные закуски',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },

        // 6. Сладости
        'chocolate-candy': {
            label: 'Шоколад, конфеты',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'cookies-wafers': {
            label: 'Печенье, вафли, пряники',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'zephyr-marmalade': {
            label: 'Зефир, мармелад, халва',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'cakes-pastries': {
            label: 'Торты, пирожные',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'icecream': {
            label: 'Мороженое',
            mercury: 'hidden',
            честныйзнак: 'required', // мороженое маркируется
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'gum-candy-drops': {
            label: 'Жвачка, леденцы, драже',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'jam-honey-pastes': {
            label: 'Варенье, мёд, пасты',
            mercury: 'required', // мёд — продукт животного происхождения (пчеловодство)
            честныйзнак: 'hidden',
            declaration: 'hidden',
            allowSaveWithoutDocs: false
        },

        // 7. Снеки и чипсы
        'chips-crackers': {
            label: 'Чипсы, сухарики',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'straw-crackers': {
            label: 'Соломка, крекеры',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'meat-cheese-snacks': {
            label: 'Мясные и сырные снеки',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'fish-snacks': {
            label: 'Рыбные снеки',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'corn-snacks': {
            label: 'Кукурузные снеки',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'nuts-seeds': {
            label: 'Орехи, семечки (снековые)',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },

        // 8. Бакалея
        'pasta-grains': {
            label: 'Макароны, крупы',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'cereals-muesli': {
            label: 'Хлопья, каши, мюсли',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'tea-coffee-cacao': {
            label: 'Чай, кофе, какао',
            mercury: 'hidden',
            честныйзнак: 'required', // кофе подлежит маркировке
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'sugar-salt-spices': {
            label: 'Сахар, соль, специи',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'oil-vinegar': {
            label: 'Масло растительное, уксус',
            mercury: 'hidden',
            честныйзнак: 'required', // растительное масло маркируется
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'mayo-ketchup-sauces': {
            label: 'Майонез, кетчуп, соусы',
            mercury: 'hidden',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'canned-bakery': {
            label: 'Консервы, соленья (бакалея)',
            mercury: 'hidden',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'baking-ingredients': {
            label: 'Ингредиенты для выпечки',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'quick-cook': {
            label: 'Быстро приготовить',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },

        // 9. Замороженные продукты
        'frozen-dumplings': {
            label: 'Пельмени, вареники',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'frozen-cutlets': {
            label: 'Замороженные котлеты, мясо',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'frozen-fish': {
            label: 'Замороженная рыба, дары моря',
            mercury: 'required',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'frozen-pancakes': {
            label: 'Блины, готовые блюда (заморозка)',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'frozen-pastry': {
            label: 'Замороженная выпечка, тесто',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'frozen-veg-fruit': {
            label: 'Замороженные овощи, фрукты',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'frozen-icecream': {
            label: 'Мороженое, десерты (заморозка)',
            mercury: 'hidden',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },

        // 10. Вода и напитки
        'water': {
            label: 'Вода',
            mercury: 'hidden',
            честныйзнак: 'required', // вода маркируется
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'soda': {
            label: 'Газировка',
            mercury: 'hidden',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'juices-mors': {
            label: 'Соки, морсы',
            mercury: 'hidden',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'cold-tea-kvass': {
            label: 'Холодный чай, квас',
            mercury: 'hidden',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'hot-coffee': {
            label: 'Горячий кофе (готовый)',
            mercury: 'hidden',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },

        // 11. Готовая еда
        'ready-combo': {
            label: 'Комбо (готовая еда)',
            mercury: 'required',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'ready-breakfast': {
            label: 'Завтраки (готовая еда)',
            mercury: 'required',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'ready-snacks': {
            label: 'Перекусы и напитки (готовая еда)',
            mercury: 'required',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'ready-salads': {
            label: 'Салаты и закуски (готовая еда)',
            mercury: 'required',
            честныйзнак: 'required',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'ready-main': {
            label: 'Основные блюда и супы',
            mercury: 'required',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'ready-sushi': {
            label: 'Суши и роллы',
            mercury: 'required',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        },
        'ready-bakery': {
            label: 'Наша пекарня (готовая)',
            mercury: 'hidden',
            честныйзнак: 'hidden',
            declaration: 'required',
            allowSaveWithoutDocs: false
        }
    },

    // Получить правила документов для подкатегории
    getDocsRules(subcategoryId) {
        return this.CATEGORY_DOCS_RULES[subcategoryId] || null;
    },

    // Проверить, можно ли сохранить товар с текущими документами
    // Возвращает: { canSave: bool, missing: string[] }
    validateDocs(product) {
        const rules = this.getDocsRules(product.subcategoryId);
        if (!rules) {
            return { canSave: false, missing: ['Не выбрана подкатегория'] };
        }

        const missing = [];

        if (rules.mercury === 'required' && !product.mercuryDoc) {
            missing.push('ФГИС «Меркурий» (ВСД)');
        }
        if (rules.честныйзнак === 'required' && !product.chestnyZnakDoc) {
            missing.push('Маркировка «Честный ЗНАК»');
        }
        if (rules.declaration === 'required' && !product.declarationDoc) {
            missing.push('Декларация соответствия (Росаккредитация)');
        }

        return { canSave: missing.length === 0, missing, rules };
    },

    // ---------- 3. ШАБЛОНЫ ДОКУМЕНТОВ ПРОДАВЦА ----------
    // Хранятся в localStorage по ключу bazar_doc_templates_{stallId}

    getTemplatesKey(stallId) {
        return 'bazar_doc_templates_' + stallId;
    },

    getTemplates(stallId) {
        try {
            const raw = localStorage.getItem(this.getTemplatesKey(stallId));
            return raw ? JSON.parse(raw) : [];
        } catch (e) { return []; }
    },

    saveTemplates(stallId, templates) {
        localStorage.setItem(this.getTemplatesKey(stallId), JSON.stringify(templates));
    },

    addTemplate(stallId, template) {
        const templates = this.getTemplates(stallId);
        template.id = 'tmpl_' + Date.now();
        template.createdAt = new Date().toISOString();
        templates.push(template);
        this.saveTemplates(stallId, templates);
        return template;
    },

    deleteTemplate(stallId, templateId) {
        const templates = this.getTemplates(stallId).filter(t => t.id !== templateId);
        this.saveTemplates(stallId, templates);
    },

    // Получить шаблоны, подходящие для подкатегории
    getTemplatesForSubcategory(stallId, subcategoryId) {
        const rules = this.getDocsRules(subcategoryId);
        if (!rules) return [];
        const templates = this.getTemplates(stallId);
        return templates.filter(t => {
            if (t.type === 'mercury' && rules.mercury !== 'hidden') return true;
            if (t.type === 'declaration' && rules.declaration !== 'hidden') return true;
            if (t.type === 'chestnyznak' && rules.честныйзнак !== 'hidden') return true;
            return false;
        });
    },

    // ---------- УТИЛИТЫ ДЛЯ UI ----------

    // Получить текст статуса документа
    getDocStatusText(status) {
        const map = {
            'required': '⚠️ ОБЯЗАТЕЛЬНО',
            'optional': '📎 По желанию',
            'hidden': '— Не требуется'
        };
        return map[status] || status;
    },

    // Получить цвет бейджа документа
    getDocBadgeColor(status) {
        const map = {
            'required': 'bg-red-100 text-red-700',
            'optional': 'bg-blue-100 text-blue-700',
            'hidden': 'bg-gray-100 text-gray-500'
        };
        return map[status] || 'bg-gray-100 text-gray-700';
    },

    // Получить иконку бейджа на витрине
    getDocBadgeIcon(type) {
        const map = {
            'mercury': '🛡️',
            'declaration': '📄',
            'chestnyznak': '✅'
        };
        return map[type] || '📋';
    },

    // Получить подпись бейджа на витрине
    getDocBadgeLabel(type) {
        const map = {
            'mercury': 'Проверено в Меркурии',
            'declaration': 'Декларация Росаккредитации',
            'chestnyznak': 'Честный ЗНАК'
        };
        return map[type] || type;
    },

    // Получить бейджи для карточки товара на витрине
    getProductBadges(product) {
        const rules = this.getDocsRules(product.subcategoryId);
        if (!rules) return [];
        const badges = [];
        if (rules.mercury === 'required' && product.mercuryDoc) {
            badges.push({ type: 'mercury', icon: '🛡️', label: 'Проверено в Меркурии' });
        }
        if (rules.declaration === 'required' && product.declarationDoc) {
            badges.push({ type: 'declaration', icon: '📄', label: 'Декларация Росаккредитации', link: product.declarationLink });
        }
        if (rules.честныйзнак === 'required' && product.chestnyZnakDoc) {
            badges.push({ type: 'chestnyznak', icon: '✅', label: 'Честный ЗНАК' });
        }
        return badges;
    },

    // ---------- ПРОВЕРКА ПРИ ИМПОРТЕ ----------
    // Проверяет массив товаров из Excel/ИИ и возвращает отчёт
    validateImportProducts(products, stallId) {
        const report = { allowed: [], rejected: [] };

        products.forEach((p, idx) => {
            // 1. Проверка на запрещёнку
            const forbidden = this.checkForbidden(p.name);
            if (forbidden.forbidden) {
                report.rejected.push({
                    row: idx + 1,
                    name: p.name,
                    reason: 'Товар запрещён к онлайн-продаже и доставке по закону РФ (категория: ' + forbidden.category + ')'
                });
                return;
            }

            // 2. Проверка документов
            const validation = this.validateDocs(p);
            if (!validation.canSave) {
                report.rejected.push({
                    row: idx + 1,
                    name: p.name,
                    reason: 'Не заполнены обязательные документы: ' + validation.missing.join(', ')
                });
                return;
            }

            report.allowed.push(p);
        });

        return report;
    }
};

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Compliance;
}
