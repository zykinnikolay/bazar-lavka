/// ============================================================
// БАЗА ДАННЫХ "БазарЛавка"
// Строгая система фасовки: весовые vs штучные товары
// ============================================================

const DB_KEYS = {
    MARKETS: 'bazar_markets',
    CATEGORIES: 'bazar_categories',
    STALLS: 'bazar_stalls',
    PRODUCTS: 'bazar_products',
    ORDERS: 'bazar_orders',
    SETTINGS: 'bazar_settings',
    CART: 'bazar_cart',
    CURRENT_MARKET: 'bazar_current_market',
    CURRENT_VENDOR: 'bazar_current_vendor'
};

// ---------- НАЧАЛЬНЫЕ ДАННЫЕ ----------

const DEFAULT_MARKETS = [
    {
        id: 'south',
        name: 'Фермерский рынок "Южный"',
        address: 'Набережные Челны, пр. Московский, 142',
        status: 'open',
        deliveryTime: '35–45 мин',
        coords: [55.7033, 52.3561],
        description: 'Крупнейший фермерский рынок города. Свежие продукты каждый день.'
    },
    {
        id: 'komsomol',
        name: 'Комсомольский рынок',
        address: 'Набережные Челны, пр. Московский, 34',
        status: 'soon',
        deliveryTime: 'Скоро открытие',
        coords: [55.7289, 52.3721],
        description: 'Открытие запланировано на весну 2027.'
    },
    {
        id: 'central',
        name: 'Центральный базар',
        address: 'Набережные Челны, пр. Вахитова, 19',
        status: 'soon',
        deliveryTime: 'Скоро открытие',
        coords: [55.6945, 52.3289],
        description: 'Исторический рынок в центре города.'
    }
];

const DEFAULT_CATEGORIES = [
    { id: 'meat', name: 'Мясо и птица', emoji: '🥩', color: 'bg-red-50 text-red-700' },
    { id: 'dairy', name: 'Молоко и сыры', emoji: '🧀', color: 'bg-yellow-50 text-yellow-700' },
    { id: 'vegs', name: 'Овощи и зелень', emoji: '🥬', color: 'bg-green-50 text-green-700' },
    { id: 'honey', name: 'Мёд и орехи', emoji: '🍯', color: 'bg-amber-50 text-amber-700' },
    { id: 'bakery', name: 'Выпечка', emoji: '🥖', color: 'bg-orange-50 text-orange-700' }
];

const DEFAULT_STALLS = [
    {
        id: 'stall-1',
        marketId: 'south',
        number: '№4',
        name: 'Мясная лавка Рустама',
        owner: 'Рустам',
        rating: 4.9,
        photo: null,
        description: 'Свежее фермерское мясо. Собственное хозяйство в Арском районе.',
        specialization: 'meat'
    },
    {
        id: 'stall-2',
        marketId: 'south',
        number: '№7',
        name: 'Молочная ферма "У Марии"',
        owner: 'Мария',
        rating: 5.0,
        photo: null,
        description: 'Домашние сыры, творог и молоко от своих коров.',
        specialization: 'dairy'
    },
    {
        id: 'stall-3',
        marketId: 'south',
        number: '№12',
        name: 'Овощи от деда Ибрагима',
        owner: 'Ибрагим',
        rating: 4.8,
        photo: null,
        description: 'Овощи и зелень с собственного огорода. Без химии.',
        specialization: 'vegs'
    },
    {
        id: 'stall-4',
        marketId: 'south',
        number: '№18',
        name: 'Пасека "Башкирский мёд"',
        owner: 'Айрат',
        rating: 4.9,
        photo: null,
        description: 'Натуральный мёд и орехи из Башкирии.',
        specialization: 'honey'
    },
    {
        id: 'stall-5',
        marketId: 'south',
        number: '№22',
        name: 'Пекарня "Тёплый хлеб"',
        owner: 'Алина',
        rating: 4.7,
        photo: null,
        description: 'Свежая выпечка каждое утро. Дрожжевое тесто по бабушкиному рецепту.',
        specialization: 'bakery'
    }
];

// ---------- ТОВАРЫ С НОВОЙ СТРУКТУРОЙ ФАСОВКИ ----------

const DEFAULT_PRODUCTS = [
    // Мясная лавка Рустама - ВЕСОВЫЕ
    {
        id: 'p1', stallId: 'stall-1', categoryId: 'meat',
        name: 'Вырезка говяжья',
        pricePerUnit: 950, unitType: 'kg', unitLabel: 'кг', step: 0.5,
        emoji: '🥩', photo: null,
        description: 'Свежая фермерская вырезка, идеальна для стейков.',
        inStock: true, status: 'published',
        nutrition: { protein: 18, fat: 2, carbs: 0, calories: 90 },
        ingredients: '100% говядина', shelfLife: '5 дней',
        storageConditions: 'при температуре от 0°C до +4°C',
        brand: 'Мясная лавка Рустама', country: 'Россия', productType: 'Мясо'
    },
    {
        id: 'p2', stallId: 'stall-1', categoryId: 'meat',
        name: 'Фарш домашний (на вес)',
        pricePerUnit: 520, unitType: 'kg', unitLabel: 'кг', step: 0.5,
        emoji: '🍖', photo: null,
        description: 'Свинина + говядина. Крутим при вас.',
        inStock: true, status: 'published',
        nutrition: { protein: 15, fat: 20, carbs: 0, calories: 250 },
        ingredients: 'Говядина, свинина', shelfLife: '3 дня',
        storageConditions: 'при температуре от 0°C до +4°C',
        brand: 'Мясная лавка Рустама', country: 'Россия', productType: 'Мясо'
    },
    {
        id: 'p2b', stallId: 'stall-1', categoryId: 'meat',
        name: 'Фарш домашний в подложке 400г',
        pricePerUnit: 220, unitType: 'pcs', unitLabel: 'шт', step: 1,
        emoji: '🍖', photo: null,
        description: 'Готовый фарш в упаковке, 400 г.',
        inStock: true, status: 'published',
        nutrition: { protein: 15, fat: 20, carbs: 0, calories: 250 },
        ingredients: 'Говядина, свинина', shelfLife: '3 дня',
        storageConditions: 'при температуре от 0°C до +4°C',
        brand: 'Мясная лавка Рустама', country: 'Россия', productType: 'Мясо'
    },
    {
        id: 'p3', stallId: 'stall-1', categoryId: 'meat',
        name: 'Курица целая',
        pricePerUnit: 320, unitType: 'kg', unitLabel: 'кг', step: 0.5,
        emoji: '🍗', photo: null,
        description: 'Бройлер, 1.8–2.2 кг.',
        inStock: true, status: 'published',
        nutrition: { protein: 23, fat: 12, carbs: 0, calories: 190 },
        ingredients: '100% курица', shelfLife: '7 дней',
        storageConditions: 'при температуре от 0°C до +4°C',
        brand: 'Мясная лавка Рустама', country: 'Россия', productType: 'Мясо'
    },
    {
        id: 'p4', stallId: 'stall-1', categoryId: 'meat',
        name: 'Рёбрышки свиные',
        pricePerUnit: 450, unitType: 'kg', unitLabel: 'кг', step: 0.5,
        emoji: '🍖', photo: null,
        description: 'Для запекания и гриля.',
        inStock: true, status: 'published',
        nutrition: { protein: 16, fat: 25, carbs: 0, calories: 280 },
        ingredients: '100% свинина', shelfLife: '5 дней',
        storageConditions: 'при температуре от 0°C до +4°C',
        brand: 'Мясная лавка Рустама', country: 'Россия', productType: 'Мясо'
    },

    // Молочная ферма Марии - ВЕСОВЫЕ И ШТУЧНЫЕ
    {
        id: 'p5', stallId: 'stall-2', categoryId: 'dairy',
        name: 'Сыр Адыгейский',
        pricePerUnit: 680, unitType: 'kg', unitLabel: 'кг', step: 0.2,
        emoji: '🧀', photo: null,
        description: 'Мягкий, свежий, собственного производства.',
        inStock: true, status: 'published',
        nutrition: { protein: 18, fat: 24, carbs: 2, calories: 280 },
        ingredients: 'Молоко коровье, соль, сычужный фермент', shelfLife: '30 дней',
        storageConditions: 'при температуре от 0°C до +6°C',
        brand: 'Молочная ферма "У Марии"', country: 'Россия', productType: 'Молочный продукт'
    },
    {
        id: 'p6', stallId: 'stall-2', categoryId: 'dairy',
        name: 'Творог домашний 9%',
        pricePerUnit: 380, unitType: 'kg', unitLabel: 'кг', step: 0.5,
        emoji: '🥛', photo: null,
        description: 'Жирный, зернистый.',
        inStock: true, status: 'published',
        nutrition: { protein: 16, fat: 9, carbs: 2, calories: 150 },
        ingredients: 'Молоко коровье, закваска', shelfLife: '5 дней',
        storageConditions: 'при температуре от 0°C до +6°C',
        brand: 'Молочная ферма "У Марии"', country: 'Россия', productType: 'Молочный продукт'
    },
    {
        id: 'p7', stallId: 'stall-2', categoryId: 'dairy',
        name: 'Сметана 20%',
        pricePerUnit: 290, unitType: 'kg', unitLabel: 'кг', step: 0.2,
        emoji: '🥣', photo: null,
        description: 'Густая, натуральная.',
        inStock: true, status: 'published',
        nutrition: { protein: 2, fat: 20, carbs: 3, calories: 200 },
        ingredients: 'Сливки, закваска', shelfLife: '10 дней',
        storageConditions: 'при температуре от 0°C до +6°C',
        brand: 'Молочная ферма "У Марии"', country: 'Россия', productType: 'Молочный продукт'
    },
    {
        id: 'p8', stallId: 'stall-2', categoryId: 'dairy',
        name: 'Молоко фермерское',
        pricePerUnit: 120, unitType: 'pcs', unitLabel: 'л', step: 1,
        emoji: '🥛', photo: null,
        description: '1 литр. Пастеризованное.',
        inStock: true, status: 'published',
        nutrition: { protein: 3, fat: 3.5, carbs: 5, calories: 60 },
        ingredients: 'Молоко коровье цельное', shelfLife: '7 дней',
        storageConditions: 'при температуре от 0°C до +6°C',
        brand: 'Молочная ферма "У Марии"', country: 'Россия', productType: 'Молочный продукт'
    },

    // Овощи от Ибрагима - ВЕСОВЫЕ И ШТУЧНЫЕ
    {
        id: 'p9', stallId: 'stall-3', categoryId: 'vegs',
        name: 'Томаты "Бычье сердце"',
        pricePerUnit: 280, unitType: 'kg', unitLabel: 'кг', step: 0.5,
        emoji: '🍅', photo: null,
        description: 'Мясистые, сладкие.',
        inStock: true, status: 'published',
        nutrition: { protein: 1, fat: 0.2, carbs: 4, calories: 20 },
        ingredients: '100% томаты', shelfLife: '7 дней',
        storageConditions: 'при температуре от +10°C до +15°C',
        brand: 'Овощи от деда Ибрагима', country: 'Россия', productType: 'Овощи'
    },
    {
        id: 'p10', stallId: 'stall-3', categoryId: 'vegs',
        name: 'Огурцы грунтовые',
        pricePerUnit: 180, unitType: 'kg', unitLabel: 'кг', step: 0.5,
        emoji: '🥒', photo: null,
        description: 'Хрустящие, ароматные.',
        inStock: true, status: 'published',
        nutrition: { protein: 0.8, fat: 0.1, carbs: 3, calories: 15 },
        ingredients: '100% огурцы', shelfLife: '5 дней',
        storageConditions: 'при температуре от 0°C до +6°C',
        brand: 'Овощи от деда Ибрагима', country: 'Россия', productType: 'Овощи'
    },
    {
        id: 'p11', stallId: 'stall-3', categoryId: 'vegs',
        name: 'Картофель молодой',
        pricePerUnit: 90, unitType: 'kg', unitLabel: 'кг', step: 0.5,
        emoji: '🥔', photo: null,
        description: 'Нового урожая.',
        inStock: true, status: 'published',
        nutrition: { protein: 2, fat: 0.1, carbs: 17, calories: 77 },
        ingredients: '100% картофель', shelfLife: '30 дней',
        storageConditions: 'в тёмном прохладном месте',
        brand: 'Овощи от деда Ибрагима', country: 'Россия', productType: 'Овощи'
    },
    {
        id: 'p12', stallId: 'stall-3', categoryId: 'vegs',
        name: 'Зелень (укроп, петрушка)',
        pricePerUnit: 50, unitType: 'pcs', unitLabel: 'пучок', step: 1,
        emoji: '🌿', photo: null,
        description: 'Свежесрезанная.',
        inStock: true, status: 'published',
        nutrition: { protein: 2, fat: 0.5, carbs: 5, calories: 30 },
        ingredients: 'Зелень', shelfLife: '3 дня',
        storageConditions: 'при температуре от 0°C до +4°C',
        brand: 'Овощи от деда Ибрагима', country: 'Россия', productType: 'Зелень'
    },

    // Пасека Айрата - ВЕСОВЫЕ
    {
        id: 'p13', stallId: 'stall-4', categoryId: 'honey',
        name: 'Мёд липовый',
        pricePerUnit: 650, unitType: 'kg', unitLabel: 'кг', step: 0.2,
        emoji: '🍯', photo: null,
        description: 'Урожай 2025, Башкирия.',
        inStock: true, status: 'published',
        nutrition: { protein: 0.3, fat: 0, carbs: 82, calories: 330 },
        ingredients: '100% мёд липовый', shelfLife: '365 дней',
        storageConditions: 'при температуре от +5°C до +20°C',
        brand: 'Пасека "Башкирский мёд"', country: 'Россия', productType: 'Мёд'
    },
    {
        id: 'p14', stallId: 'stall-4', categoryId: 'honey',
        name: 'Мёд гречишный',
        pricePerUnit: 580, unitType: 'kg', unitLabel: 'кг', step: 0.2,
        emoji: '🍯', photo: null,
        description: 'Тёмный, с насыщенным вкусом.',
        inStock: true, status: 'published',
        nutrition: { protein: 0.5, fat: 0, carbs: 80, calories: 320 },
        ingredients: '100% мёд гречишный', shelfLife: '365 дней',
        storageConditions: 'при температуре от +5°C до +20°C',
        brand: 'Пасека "Башкирский мёд"', country: 'Россия', productType: 'Мёд'
    },
    {
        id: 'p15', stallId: 'stall-4', categoryId: 'honey',
        name: 'Грецкий орех',
        pricePerUnit: 720, unitType: 'kg', unitLabel: 'кг', step: 0.2,
        emoji: '🌰', photo: null,
        description: 'Чищенный, отборный.',
        inStock: true, status: 'published',
        nutrition: { protein: 15, fat: 65, carbs: 14, calories: 650 },
        ingredients: '100% грецкий орех', shelfLife: '180 дней',
        storageConditions: 'в сухом прохладном месте',
        brand: 'Пасека "Башкирский мёд"', country: 'Россия', productType: 'Орехи'
    },

    // Пекарня Алины - ШТУЧНЫЕ
    {
        id: 'p16', stallId: 'stall-5', categoryId: 'bakery',
        name: 'Хлеб ржаной на закваске',
        pricePerUnit: 120, unitType: 'pcs', unitLabel: 'шт', step: 1,
        emoji: '🍞', photo: null,
        description: '500 г.',
        inStock: true, status: 'published',
        nutrition: { protein: 7, fat: 1, carbs: 40, calories: 200 },
        ingredients: 'Мука ржаная, вода, закваска, соль', shelfLife: '3 дня',
        storageConditions: 'при комнатной температуре',
        brand: 'Пекарня "Тёплый хлеб"', country: 'Россия', productType: 'Выпечка'
    },
    {
        id: 'p17', stallId: 'stall-5', categoryId: 'bakery',
        name: 'Пирожки с капустой',
        pricePerUnit: 60, unitType: 'pcs', unitLabel: 'шт', step: 1,
        emoji: '🥟', photo: null,
        description: 'Жареные, свежие.',
        inStock: true, status: 'published',
        nutrition: { protein: 5, fat: 8, carbs: 30, calories: 200 },
        ingredients: 'Мука, капуста, лук, масло', shelfLife: '2 дня',
        storageConditions: 'при комнатной температуре',
        brand: 'Пекарня "Тёплый хлеб"', country: 'Россия', productType: 'Выпечка'
    },
    {
        id: 'p18', stallId: 'stall-5', categoryId: 'bakery',
        name: 'Эчпочмак',
        pricePerUnit: 95, unitType: 'pcs', unitLabel: 'шт', step: 1,
        emoji: '🥟', photo: null,
        description: 'Татарский пирожок с мясом и картошкой.',
        inStock: true, status: 'published',
        nutrition: { protein: 8, fat: 10, carbs: 25, calories: 220 },
        ingredients: 'Мука, говядина, картофель, лук', shelfLife: '2 дня',
        storageConditions: 'при комнатной температуре',
        brand: 'Пекарня "Тёплый хлеб"', country: 'Россия', productType: 'Выпечка'
    }
];

const DEFAULT_SETTINGS = {
    commissionPercent: 15,
    reservePercent: 10,
    deliveryFee: 149,
    freeDeliveryThreshold: 3500,
    assemblyFee: 59
};

const DEFAULT_ORDERS = [
    {
        id: 'ORD-1001',
        status: 'new',
        createdAt: Date.now() - 1000 * 60 * 15,
        customer: { name: 'Анна К.', phone: '+7 (987) 654-32-10', address: 'пр. Московский, 89, кв. 45' },
        items: [
            { productId: 'p1', quantity: 1, weight: 1.0, actualWeight: null },
            { productId: 'p9', quantity: 1, weight: 1.5, actualWeight: null },
            { productId: 'p16', quantity: 2, weight: 2, actualWeight: null }
        ],
        subtotal: 1690,
        reserve: 169,
        total: 2057,
        actualTotal: null,
        refund: null
    },
    {
        id: 'ORD-1002',
        status: 'new',
        createdAt: Date.now() - 1000 * 60 * 5,
        customer: { name: 'Ильдар М.', phone: '+7 (917) 222-33-44', address: 'пр. Вахитова, 12, кв. 8' },
        items: [
            { productId: 'p5', quantity: 1, weight: 0.4, actualWeight: null },
            { productId: 'p6', quantity: 1, weight: 0.6, actualWeight: null },
            { productId: 'p13', quantity: 1, weight: 1.0, actualWeight: null }
        ],
        subtotal: 1018,
        reserve: 102,
        total: 1318,
        actualTotal: null,
        refund: null
    }
];

// ---------- ЛОГИКА ХРАНЕНИЯ ----------

const DB = {
    load(key, defaultValue) {
        try {
            const raw = localStorage.getItem(key);
            if (raw === null) {
                this.save(key, defaultValue);
                return JSON.parse(JSON.stringify(defaultValue));
            }
            return JSON.parse(raw);
        } catch (e) {
            console.error('DB load error:', key, e);
            return JSON.parse(JSON.stringify(defaultValue));
        }
    },

    save(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            console.error('DB save error:', key, e);
            return false;
        }
    },

    init() {
        this.markets = this.load(DB_KEYS.MARKETS, DEFAULT_MARKETS);
        this.categories = this.load(DB_KEYS.CATEGORIES, DEFAULT_CATEGORIES);
        this.stalls = this.load(DB_KEYS.STALLS, DEFAULT_STALLS);
        this.products = this.load(DB_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
        this.orders = this.load(DB_KEYS.ORDERS, DEFAULT_ORDERS);
        this.settings = this.load(DB_KEYS.SETTINGS, DEFAULT_SETTINGS);
        this.cart = this.load(DB_KEYS.CART, []);
        this.currentMarketId = this.load(DB_KEYS.CURRENT_MARKET, 'south');
        this.currentVendorStallId = this.load(DB_KEYS.CURRENT_VENDOR, 'stall-1');
    },

    saveAll() {
        this.save(DB_KEYS.MARKETS, this.markets);
        this.save(DB_KEYS.CATEGORIES, this.categories);
        this.save(DB_KEYS.STALLS, this.stalls);
        this.save(DB_KEYS.PRODUCTS, this.products);
        this.save(DB_KEYS.ORDERS, this.orders);
        this.save(DB_KEYS.SETTINGS, this.settings);
        this.save(DB_KEYS.CART, this.cart);
        this.save(DB_KEYS.CURRENT_MARKET, this.currentMarketId);
        this.save(DB_KEYS.CURRENT_VENDOR, this.currentVendorStallId);
    },

    reset() {
        Object.values(DB_KEYS).forEach(k => localStorage.removeItem(k));
        this.init();
    },

    getMarket(id) { return this.markets.find(m => m.id === id); },
    getCurrentMarket() { return this.getMarket(this.currentMarketId); },
    getCategory(id) { return this.categories.find(c => c.id === id); },
    getStall(id) { return this.stalls.find(s => s.id === id); },
    getStallsByMarket(marketId) { return this.stalls.filter(s => s.marketId === marketId); },
    getProduct(id) { return this.products.find(p => p.id === id); },
    getProductsByStall(stallId) { return this.products.filter(p => p.stallId === stallId); },

    getProductsByCategory(categoryId, marketId) {
        const stallIds = this.getStallsByMarket(marketId).map(s => s.id);
        return this.products.filter(p => p.categoryId === categoryId && stallIds.includes(p.stallId) && p.inStock && p.status === 'published');
    },

    getAvailableProducts(marketId) {
        const stallIds = this.getStallsByMarket(marketId).map(s => s.id);
        return this.products.filter(p => stallIds.includes(p.stallId) && p.inStock && p.status === 'published');
    },

    updateProduct(productId, updates) {
        const idx = this.products.findIndex(p => p.id === productId);
        if (idx !== -1) {
            this.products[idx] = { ...this.products[idx], ...updates };
            this.save(DB_KEYS.PRODUCTS, this.products);
            return true;
        }
        return false;
    },

    addProduct(product) {
        product.id = 'p' + Date.now() + Math.floor(Math.random() * 1000);
        this.products.push(product);
        this.save(DB_KEYS.PRODUCTS, this.products);
        return product;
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
        if (idx !== -1) {
            this.orders[idx] = { ...this.orders[idx], ...updates };
            this.save(DB_KEYS.ORDERS, this.orders);
            return true;
        }
        return false;
    },

    saveCart() { this.save(DB_KEYS.CART, this.cart); },
    clearCart() { this.cart = []; this.save(DB_KEYS.CART, this.cart); },

    getVendorRevenue(stallId) {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const commission = this.settings.commissionPercent / 100;
        let revenue = 0;

        this.orders.forEach(order => {
            if (order.createdAt < todayStart.getTime()) return;
            const baseTotal = order.actualTotal || order.total;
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
        let gmv = 0;
        const payouts = {};

        this.orders.forEach(order => {
            const baseTotal = order.actualTotal || order.total;
            gmv += baseTotal;

            order.items.forEach(item => {
                const product = this.getProduct(item.productId);
                if (!product) return;
                const stall = this.getStall(product.stallId);
                if (!stall) return;
                const price = product.pricePerUnit * (item.actualWeight || item.weight);
                if (!payouts[stall.id]) {
                    payouts[stall.id] = { stallName: stall.name, owner: stall.owner, amount: 0 };
                }
                payouts[stall.id].amount += price * (1 - commission);
            });
        });

        return {
            gmv: Math.round(gmv),
            profit: Math.round(gmv * commission),
            payouts: Object.values(payouts).map(p => ({ ...p, amount: Math.round(p.amount) }))
        };
    }
};

DB.init();/ ============================================================
// БАЗА ДАННЫХ "БазарЛавка"
// Автосохранение в localStorage, загрузка при старте
// ============================================================

const DB_KEYS = {
    MARKETS: 'bazar_markets',
    CATEGORIES: 'bazar_categories',
    STALLS: 'bazar_stalls',
    PRODUCTS: 'bazar_products',
    ORDERS: 'bazar_orders',
    SETTINGS: 'bazar_settings',
    CART: 'bazar_cart',
    CURRENT_MARKET: 'bazar_current_market',
    CURRENT_VENDOR: 'bazar_current_vendor'
};

// ---------- НАЧАЛЬНЫЕ ДАННЫЕ (заполняются только при первом запуске) ----------

const DEFAULT_MARKETS = [
    {
        id: 'south',
        name: 'Фермерский рынок "Южный"',
        address: 'Набережные Челны, пр. Московский, 142',
        status: 'open', // open | soon
        deliveryTime: '35–45 мин',
        coords: [55.7033, 52.3561], // широта, долгота
        description: 'Крупнейший фермерский рынок города. Свежие продукты каждый день.'
    },
    {
        id: 'komsomol',
        name: 'Комсомольский рынок',
        address: 'Набережные Челны, пр. Московский, 34',
        status: 'soon',
        deliveryTime: 'Скоро открытие',
        coords: [55.7289, 52.3721],
        description: 'Открытие запланировано на весну 2027.'
    },
    {
        id: 'central',
        name: 'Центральный базар',
        address: 'Набережные Челны, пр. Вахитова, 19',
        status: 'soon',
        deliveryTime: 'Скоро открытие',
        coords: [55.6945, 52.3289],
        description: 'Исторический рынок в центре города.'
    }
];

const DEFAULT_CATEGORIES = [
    { id: 'meat', name: 'Мясо и птица', emoji: '🥩', color: 'bg-red-50 text-red-700' },
    { id: 'dairy', name: 'Молоко и сыры', emoji: '🧀', color: 'bg-yellow-50 text-yellow-700' },
    { id: 'vegs', name: 'Овощи и зелень', emoji: '🥬', color: 'bg-green-50 text-green-700' },
    { id: 'honey', name: 'Мёд и орехи', emoji: '🍯', color: 'bg-amber-50 text-amber-700' },
    { id: 'bakery', name: 'Выпечка', emoji: '🥖', color: 'bg-orange-50 text-orange-700' }
];

const DEFAULT_STALLS = [
    {
        id: 'stall-1',
        marketId: 'south',
        number: '№4',
        name: 'Мясная лавка Рустама',
        owner: 'Рустам',
        rating: 4.9,
        photo: null,
        description: 'Свежее фермерское мясо. Собственное хозяйство в Арском районе.',
        specialization: 'meat'
    },
    {
        id: 'stall-2',
        marketId: 'south',
        number: '№7',
        name: 'Молочная ферма "У Марии"',
        owner: 'Мария',
        rating: 5.0,
        photo: null,
        description: 'Домашние сыры, творог и молоко от своих коров.',
        specialization: 'dairy'
    },
    {
        id: 'stall-3',
        marketId: 'south',
        number: '№12',
        name: 'Овощи от деда Ибрагима',
        owner: 'Ибрагим',
        rating: 4.8,
        photo: null,
        description: 'Овощи и зелень с собственного огорода. Без химии.',
        specialization: 'vegs'
    },
    {
        id: 'stall-4',
        marketId: 'south',
        number: '№18',
        name: 'Пасека "Башкирский мёд"',
        owner: 'Айрат',
        rating: 4.9,
        photo: null,
        description: 'Натуральный мёд и орехи из Башкирии.',
        specialization: 'honey'
    },
    {
        id: 'stall-5',
        marketId: 'south',
        number: '№22',
        name: 'Пекарня "Тёплый хлеб"',
        owner: 'Алина',
        rating: 4.7,
        photo: null,
        description: 'Свежая выпечка каждое утро. Дрожжевое тесто по бабушкиному рецепту.',
        specialization: 'bakery'
    }
];

const DEFAULT_PRODUCTS = [
    // Мясная лавка Рустама
    { id: 'p1', stallId: 'stall-1', categoryId: 'meat', name: 'Вырезка говяжья', price: 950, unit: 'кг', isWeighted: true, step: 0.5, emoji: '🥩', photo: null, description: 'Мякоть задней части, идеальна для стейков.', inStock: true },
    { id: 'p2', stallId: 'stall-1', categoryId: 'meat', name: 'Фарш домашний', price: 520, unit: 'кг', isWeighted: true, step: 0.5, emoji: '🍖', photo: null, description: 'Свинина + говядина. Крутим при вас.', inStock: true },
    { id: 'p3', stallId: 'stall-1', categoryId: 'meat', name: 'Курица целая', price: 320, unit: 'кг', isWeighted: true, step: 0.5, emoji: '🍗', photo: null, description: 'Бройлер, 1.8–2.2 кг.', inStock: true },
    { id: 'p4', stallId: 'stall-1', categoryId: 'meat', name: 'Рёбрышки свиные', price: 450, unit: 'кг', isWeighted: true, step: 0.5, emoji: '🍖', photo: null, description: 'Для запекания и гриля.', inStock: true },

    // Молочная ферма Марии
    { id: 'p5', stallId: 'stall-2', categoryId: 'dairy', name: 'Сыр Адыгейский', price: 680, unit: 'кг', isWeighted: true, step: 0.2, emoji: '🧀', photo: null, description: 'Мягкий, свежий, собственного производства.', inStock: true },
    { id: 'p6', stallId: 'stall-2', categoryId: 'dairy', name: 'Творог домашний 9%', price: 380, unit: 'кг', isWeighted: true, step: 0.2, emoji: '🥛', photo: null, description: 'Жирный, зернистый.', inStock: true },
    { id: 'p7', stallId: 'stall-2', categoryId: 'dairy', name: 'Сметана 20%', price: 290, unit: 'кг', isWeighted: true, step: 0.2, emoji: '🥣', photo: null, description: 'Густая, натуральная.', inStock: true },
    { id: 'p8', stallId: 'stall-2', categoryId: 'dairy', name: 'Молоко фермерское', price: 120, unit: 'л', isWeighted: false, step: 1, emoji: '🥛', photo: null, description: '1 литр. Пастеризованное.', inStock: true },

    // Овощи от Ибрагима
    { id: 'p9', stallId: 'stall-3', categoryId: 'vegs', name: 'Томаты "Бычье сердце"', price: 280, unit: 'кг', isWeighted: true, step: 0.5, emoji: '🍅', photo: null, description: 'Мясистые, сладкие.', inStock: true },
    { id: 'p10', stallId: 'stall-3', categoryId: 'vegs', name: 'Огурцы грунтовые', price: 180, unit: 'кг', isWeighted: true, step: 0.5, emoji: '🥒', photo: null, description: 'Хрустящие, ароматные.', inStock: true },
    { id: 'p11', stallId: 'stall-3', categoryId: 'vegs', name: 'Картофель молодой', price: 90, unit: 'кг', isWeighted: true, step: 0.5, emoji: '🥔', photo: null, description: 'Нового урожая.', inStock: true },
    { id: 'p12', stallId: 'stall-3', categoryId: 'vegs', name: 'Зелень (укроп, петрушка)', price: 50, unit: 'пучок', isWeighted: false, step: 1, emoji: '🌿', photo: null, description: 'Свежесрезанная.', inStock: true },

    // Пасека Айрата
    { id: 'p13', stallId: 'stall-4', categoryId: 'honey', name: 'Мёд липовый', price: 650, unit: 'кг', isWeighted: true, step: 0.5, emoji: '🍯', photo: null, description: 'Урожай 2025, Башкирия.', inStock: true },
    { id: 'p14', stallId: 'stall-4', categoryId: 'honey', name: 'Мёд гречишный', price: 580, unit: 'кг', isWeighted: true, step: 0.5, emoji: '🍯', photo: null, description: 'Тёмный, с насыщенным вкусом.', inStock: true },
    { id: 'p15', stallId: 'stall-4', categoryId: 'honey', name: 'Грецкий орех', price: 720, unit: 'кг', isWeighted: true, step: 0.5, emoji: '🌰', photo: null, description: 'Чищенный, отборный.', inStock: true },

    // Пекарня Алины
    { id: 'p16', stallId: 'stall-5', categoryId: 'bakery', name: 'Хлеб ржаной на закваске', price: 120, unit: 'шт', isWeighted: false, step: 1, emoji: '🍞', photo: null, description: '500 г.', inStock: true },
    { id: 'p17', stallId: 'stall-5', categoryId: 'bakery', name: 'Пирожки с капустой', price: 60, unit: 'шт', isWeighted: false, step: 1, emoji: '🥟', photo: null, description: 'Жареные, свежие.', inStock: true },
    { id: 'p18', stallId: 'stall-5', categoryId: 'bakery', name: 'Эчпочмак', price: 95, unit: 'шт', isWeighted: false, step: 1, emoji: '🥟', photo: null, description: 'Татарский пирожок с мясом и картошкой.', inStock: true }
];

const DEFAULT_SETTINGS = {
    commissionPercent: 15,
    reservePercent: 10,
    deliveryFee: 149,
    freeDeliveryThreshold: 3500,
    assemblyFee: 59
};

// Тестовые заказы для экрана сборщика
const DEFAULT_ORDERS = [
    {
        id: 'ORD-1001',
        status: 'new', // new | weighed | delivered
        createdAt: Date.now() - 1000 * 60 * 15,
        customer: { name: 'Анна К.', phone: '+7 (987) 654-32-10', address: 'пр. Московский, 89, кв. 45' },
        items: [
            { productId: 'p1', quantity: 1, weight: 1.0, actualWeight: null },
            { productId: 'p9', quantity: 1, weight: 1.5, actualWeight: null },
            { productId: 'p16', quantity: 2, weight: 2, actualWeight: null }
        ],
        subtotal: 1690,
        reserve: 169,
        total: 2057,
        actualTotal: null,
        refund: null
    },
    {
        id: 'ORD-1002',
        status: 'new',
        createdAt: Date.now() - 1000 * 60 * 5,
        customer: { name: 'Ильдар М.', phone: '+7 (917) 222-33-44', address: 'пр. Вахитова, 12, кв. 8' },
        items: [
            { productId: 'p5', quantity: 1, weight: 0.4, actualWeight: null },
            { productId: 'p6', quantity: 1, weight: 0.6, actualWeight: null },
            { productId: 'p13', quantity: 1, weight: 1.0, actualWeight: null }
        ],
        subtotal: 1018,
        reserve: 102,
        total: 1318,
        actualTotal: null,
        refund: null
    }
];

// ---------- ЛОГИКА ХРАНЕНИЯ ----------

const DB = {
    // Загрузить данные из localStorage или создать начальные
    load(key, defaultValue) {
        try {
            const raw = localStorage.getItem(key);
            if (raw === null) {
                this.save(key, defaultValue);
                return JSON.parse(JSON.stringify(defaultValue));
            }
            return JSON.parse(raw);
        } catch (e) {
            console.error('DB load error:', key, e);
            return JSON.parse(JSON.stringify(defaultValue));
        }
    },

    save(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            console.error('DB save error:', key, e);
            return false;
        }
    },

    // Инициализация всех данных
    init() {
        this.markets = this.load(DB_KEYS.MARKETS, DEFAULT_MARKETS);
        this.categories = this.load(DB_KEYS.CATEGORIES, DEFAULT_CATEGORIES);
        this.stalls = this.load(DB_KEYS.STALLS, DEFAULT_STALLS);
        this.products = this.load(DB_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
        this.orders = this.load(DB_KEYS.ORDERS, DEFAULT_ORDERS);
        this.settings = this.load(DB_KEYS.SETTINGS, DEFAULT_SETTINGS);
        this.cart = this.load(DB_KEYS.CART, []);
        this.currentMarketId = this.load(DB_KEYS.CURRENT_MARKET, 'south');
        this.currentVendorStallId = this.load(DB_KEYS.CURRENT_VENDOR, 'stall-1');
    },

    // Сохранение изменений
    saveAll() {
        this.save(DB_KEYS.MARKETS, this.markets);
        this.save(DB_KEYS.CATEGORIES, this.categories);
        this.save(DB_KEYS.STALLS, this.stalls);
        this.save(DB_KEYS.PRODUCTS, this.products);
        this.save(DB_KEYS.ORDERS, this.orders);
        this.save(DB_KEYS.SETTINGS, this.settings);
        this.save(DB_KEYS.CART, this.cart);
        this.save(DB_KEYS.CURRENT_MARKET, this.currentMarketId);
        this.save(DB_KEYS.CURRENT_VENDOR, this.currentVendorStallId);
    },

    // Сброс к начальным данным (для тестов)
    reset() {
        Object.values(DB_KEYS).forEach(k => localStorage.removeItem(k));
        this.init();
    },

    // ---------- ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ ----------

    getMarket(id) {
        return this.markets.find(m => m.id === id);
    },

    getCurrentMarket() {
        return this.getMarket(this.currentMarketId);
    },

    getCategory(id) {
        return this.categories.find(c => c.id === id);
    },

    getStall(id) {
        return this.stalls.find(s => s.id === id);
    },

    getStallsByMarket(marketId) {
        return this.stalls.filter(s => s.marketId === marketId);
    },

    getProduct(id) {
        return this.products.find(p => p.id === id);
    },

    getProductsByStall(stallId) {
        return this.products.filter(p => p.stallId === stallId);
    },

    getProductsByCategory(categoryId, marketId) {
        const stallIds = this.getStallsByMarket(marketId).map(s => s.id);
        return this.products.filter(p => p.categoryId === categoryId && stallIds.includes(p.stallId) && p.inStock);
    },

    getAvailableProducts(marketId) {
        const stallIds = this.getStallsByMarket(marketId).map(s => s.id);
        return this.products.filter(p => stallIds.includes(p.stallId) && p.inStock);
    },

    updateProduct(productId, updates) {
        const idx = this.products.findIndex(p => p.id === productId);
        if (idx !== -1) {
            this.products[idx] = { ...this.products[idx], ...updates };
            this.save(DB_KEYS.PRODUCTS, this.products);
            return true;
        }
        return false;
    },

    addProduct(product) {
        product.id = 'p' + Date.now() + Math.floor(Math.random() * 1000);
        this.products.push(product);
        this.save(DB_KEYS.PRODUCTS, this.products);
        return product;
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
        if (idx !== -1) {
            this.orders[idx] = { ...this.orders[idx], ...updates };
            this.save(DB_KEYS.ORDERS, this.orders);
            return true;
        }
        return false;
    },

    saveCart() {
        this.save(DB_KEYS.CART, this.cart);
    },

    clearCart() {
        this.cart = [];
        this.save(DB_KEYS.CART, this.cart);
    },

    // Подсчёт выручки лавки за сегодня
    getVendorRevenue(stallId) {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const commission = this.settings.commissionPercent / 100;
        let revenue = 0;

        this.orders.forEach(order => {
            if (order.createdAt < todayStart.getTime()) return;
            const baseTotal = order.actualTotal || order.total;
            order.items.forEach(item => {
                const product = this.getProduct(item.productId);
                if (product && product.stallId === stallId) {
                    const price = product.price * (item.actualWeight || item.weight);
                    revenue += price * (1 - commission);
                }
            });
        });
        return Math.round(revenue);
    },

    // Общая статистика для админки
    getAdminStats() {
        const commission = this.settings.commissionPercent / 100;
        let gmv = 0;
        const payouts = {};

        this.orders.forEach(order => {
            const baseTotal = order.actualTotal || order.total;
            gmv += baseTotal;

            order.items.forEach(item => {
                const product = this.getProduct(item.productId);
                if (!product) return;
                const stall = this.getStall(product.stallId);
                if (!stall) return;
                const price = product.price * (item.actualWeight || item.weight);
                if (!payouts[stall.id]) {
                    payouts[stall.id] = { stallName: stall.name, owner: stall.owner, amount: 0 };
                }
                payouts[stall.id].amount += price * (1 - commission);
            });
        });

        return {
            gmv: Math.round(gmv),
            profit: Math.round(gmv * commission),
            payouts: Object.values(payouts).map(p => ({ ...p, amount: Math.round(p.amount) }))
        };
    }
};

// Инициализация при загрузке
DB.init();
