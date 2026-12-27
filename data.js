const DB_KEYS = {
    MARKETS: 'bazar_markets',
    CATEGORIES: 'bazar_categories',
    STALLS: 'bazar_stalls',
    PRODUCTS: 'bazar_products',
    ORDERS: 'bazar_orders',
    SETTINGS: 'bazar_settings',
    CART: 'bazar_cart',
    CURRENT_MARKET: 'bazar_current_market',
    CURRENT_VENDOR: 'bazar_current_vendor',
    USERS: 'bazar_users',
    CURRENT_USER: 'bazar_current_user'
};

const DEFAULT_MARKETS = [
    { id: 'south', name: 'Фермерский рынок "Южный"', address: 'Набережные Челны, пр. Московский, 142', status: 'open', deliveryTime: '35–45 мин', coords: [55.7033, 52.3561], description: 'Крупнейший фермерский рынок города.' },
    { id: 'komsomol', name: 'Комсомольский рынок', address: 'Набережные Челны, пр. Московский, 34', status: 'soon', deliveryTime: 'Скоро открытие', coords: [55.7289, 52.3721], description: 'Открытие запланировано на весну 2027.' },
    { id: 'central', name: 'Центральный базар', address: 'Набережные Челны, пр. Вахитова, 19', status: 'soon', deliveryTime: 'Скоро открытие', coords: [55.6945, 52.3289], description: 'Исторический рынок в центре города.' }
];

const DEFAULT_CATEGORIES = [
    { id: 'meat', name: 'Мясо и птица', emoji: '🥩', color: 'bg-red-50 text-red-700' },
    { id: 'dairy', name: 'Молоко и сыры', emoji: '🧀', color: 'bg-yellow-50 text-yellow-700' },
    { id: 'vegs', name: 'Овощи и зелень', emoji: '🥬', color: 'bg-green-50 text-green-700' },
    { id: 'honey', name: 'Мёд и орехи', emoji: '🍯', color: 'bg-amber-50 text-amber-700' },
    { id: 'bakery', name: 'Выпечка', emoji: '🥖', color: 'bg-orange-50 text-orange-700' }
];

const DEFAULT_STALLS = [
    { id: 'stall-1', marketId: 'south', number: '№4', name: 'Мясная лавка Рустама', owner: 'Рустам', rating: 4.9, photo: null, description: 'Свежее фермерское мясо.', specialization: 'meat', legalName: 'ИП Ахметов Р.И.', inn: '165001234567', tradePlace: 'Место №4, ряд Б', login: 'rustam', pin: '1234' },
    { id: 'stall-2', marketId: 'south', number: '№7', name: 'Молочная ферма "У Марии"', owner: 'Мария', rating: 5.0, photo: null, description: 'Домашние сыры и творог.', specialization: 'dairy', legalName: 'КФХ «Заречье»', inn: '165009876543', tradePlace: 'Место №7, ряд А', login: 'maria', pin: '1234' },
    { id: 'stall-3', marketId: 'south', number: '№12', name: 'Овощи от деда Ибрагима', owner: 'Ибрагим', rating: 4.8, photo: null, description: 'Овощи и зелень.', specialization: 'vegs', legalName: 'Самозанятый Хайруллин И.Х.', inn: '165011122233', tradePlace: 'Место №12, ряд В', login: 'ibragim', pin: '1234' },
    { id: 'stall-4', marketId: 'south', number: '№18', name: 'Пасека "Башкирский мёд"', owner: 'Айрат', rating: 4.9, photo: null, description: 'Натуральный мёд.', specialization: 'honey', legalName: 'ИП Сафин А.Р.', inn: '165004455667', tradePlace: 'Место №18, ряд Г', login: 'airat', pin: '1234' },
    { id: 'stall-5', marketId: 'south', number: '№22', name: 'Пекарня "Тёплый хлеб"', owner: 'Алина', rating: 4.7, photo: null, description: 'Свежая выпечка.', specialization: 'bakery', legalName: 'ООО «Тёплый хлеб»', inn: '165007788990', tradePlace: 'Место №22, ряд Д', login: 'alina', pin: '1234' }
];

const DEFAULT_PRODUCTS = [
    { id: 'p1', stallId: 'stall-1', categoryId: 'meat', name: 'Вырезка говяжья', pricePerUnit: 950, unitType: 'kg', unitLabel: 'кг', step: 0.5, emoji: '🥩', images: [], stock: null, description: 'Свежая фермерская вырезка.', inStock: true, status: 'published', nutrition: { protein: 18, fat: 2, carbs: 0, calories: 90 }, ingredients: '100% говядина', shelfLife: '5 суток', storageConditions: 'от 0°C до +4°C', brand: 'Мясная лавка Рустама', country: 'Россия', productType: 'Мясо', docType: 'mercury', declarationNumber: '', declarationLink: '' },
    { id: 'p2', stallId: 'stall-1', categoryId: 'meat', name: 'Фарш домашний (на вес)', pricePerUnit: 520, unitType: 'kg', unitLabel: 'кг', step: 0.5, emoji: '🍖', images: [], stock: 12.5, description: 'Свинина + говядина.', inStock: true, status: 'published', nutrition: { protein: 15, fat: 20, carbs: 0, calories: 250 }, ingredients: 'Говядина, свинина', shelfLife: '3 суток', storageConditions: 'от 0°C до +4°C', brand: 'Мясная лавка Рустама', country: 'Россия', productType: 'Мясо', docType: 'declaration', declarationNumber: 'ЕАЭС N RU Д-RU.РА01.В.12345/24', declarationLink: 'https://pub.fsa.gov.ru/pcs/request' },
    { id: 'p3', stallId: 'stall-1', categoryId: 'meat', name: 'Курица целая', pricePerUnit: 320, unitType: 'kg', unitLabel: 'кг', step: 0.5, emoji: '🍗', images: [], stock: null, description: 'Бройлер, 1.8–2.2 кг.', inStock: true, status: 'published', nutrition: { protein: 23, fat: 12, carbs: 0, calories: 190 }, ingredients: '100% курица', shelfLife: '7 суток', storageConditions: 'от 0°C до +4°C', brand: 'Мясная лавка Рустама', country: 'Россия', productType: 'Птица', docType: 'mercury', declarationNumber: '', declarationLink: '' },
    { id: 'p5', stallId: 'stall-2', categoryId: 'dairy', name: 'Сыр Адыгейский', pricePerUnit: 680, unitType: 'kg', unitLabel: 'кг', step: 0.2, emoji: '🧀', images: [], stock: 4.2, description: 'Мягкий, свежий.', inStock: true, status: 'published', nutrition: { protein: 18, fat: 24, carbs: 2, calories: 280 }, ingredients: 'Молоко коровье, соль, сычужный фермент', shelfLife: '30 суток', storageConditions: 'от 0°C до +6°C', brand: 'Молочная ферма "У Марии"', country: 'Россия', productType: 'Сыр', docType: 'declaration', declarationNumber: 'ЕАЭС N RU Д-RU.РА04.В.67890/24', declarationLink: 'https://pub.fsa.gov.ru/pcs/request' },
    { id: 'p6', stallId: 'stall-2', categoryId: 'dairy', name: 'Творог домашний 9%', pricePerUnit: 380, unitType: 'kg', unitLabel: 'кг', step: 0.5, emoji: '🥛', images: [], stock: null, description: 'Жирный, зернистый.', inStock: true, status: 'published', nutrition: { protein: 16, fat: 9, carbs: 2, calories: 150 }, ingredients: 'Молоко коровье, закваска', shelfLife: '5 суток', storageConditions: 'от 0°C до +6°C', brand: 'Молочная ферма "У Марии"', country: 'Россия', productType: 'Творог', docType: 'declaration', declarationNumber: 'ЕАЭС N RU Д-RU.РА04.В.11111/24', declarationLink: 'https://pub.fsa.gov.ru/pcs/request' },
    { id: 'p8', stallId: 'stall-2', categoryId: 'dairy', name: 'Молоко фермерское', pricePerUnit: 120, unitType: 'pcs', unitLabel: 'л', step: 1, emoji: '🥛', images: [], stock: 20, description: '1 литр.', inStock: true, status: 'published', nutrition: { protein: 3, fat: 3.5, carbs: 5, calories: 60 }, ingredients: 'Молоко коровье цельное', shelfLife: '7 суток', storageConditions: 'от 0°C до +6°C', brand: 'Молочная ферма "У Марии"', country: 'Россия', productType: 'Молоко', docType: 'mercury', declarationNumber: '', declarationLink: '' },
    { id: 'p9', stallId: 'stall-3', categoryId: 'vegs', name: 'Томаты "Бычье сердце"', pricePerUnit: 280, unitType: 'kg', unitLabel: 'кг', step: 0.5, emoji: '🍅', images: [], stock: null, description: 'Мясистые, сладкие.', inStock: true, status: 'published', nutrition: { protein: 1, fat: 0.2, carbs: 4, calories: 20 }, ingredients: '100% томаты', shelfLife: '7 суток', storageConditions: 'от +10°C до +15°C', brand: 'Овощи от деда Ибрагима', country: 'Россия', productType: 'Овощи', docType: 'mercury', declarationNumber: '', declarationLink: '' },
    { id: 'p12', stallId: 'stall-3', categoryId: 'vegs', name: 'Зелень (укроп, петрушка)', pricePerUnit: 50, unitType: 'pcs', unitLabel: 'пучок', step: 1, emoji: '🌿', images: [], stock: 30, description: 'Свежесрезанная.', inStock: true, status: 'published', nutrition: { protein: 2, fat: 0.5, carbs: 5, calories: 30 }, ingredients: 'Зелень', shelfLife: '3 суток', storageConditions: 'от 0°C до +4°C', brand: 'Овощи от деда Ибрагима', country: 'Россия', productType: 'Зелень', docType: 'mercury', declarationNumber: '', declarationLink: '' },
    { id: 'p13', stallId: 'stall-4', categoryId: 'honey', name: 'Мёд липовый', pricePerUnit: 650, unitType: 'kg', unitLabel: 'кг', step: 0.2, emoji: '🍯', images: [], stock: 18, description: 'Урожай 2025.', inStock: true, status: 'published', nutrition: { protein: 0.3, fat: 0, carbs: 82, calories: 330 }, ingredients: '100% мёд липовый', shelfLife: '365 суток', storageConditions: 'от +5°C до +20°C', brand: 'Пасека "Башкирский мёд"', country: 'Россия', productType: 'Мёд', docType: 'mercury', declarationNumber: '', declarationLink: '' },
    { id: 'p16', stallId: 'stall-5', categoryId: 'bakery', name: 'Хлеб ржаной на закваске', pricePerUnit: 120, unitType: 'pcs', unitLabel: 'шт', step: 1, emoji: '🍞', images: [], stock: 14, description: '500 г.', inStock: true, status: 'published', nutrition: { protein: 7, fat: 1, carbs: 40, calories: 200 }, ingredients: 'Мука ржаная, вода, закваска, соль', shelfLife: '3 суток', storageConditions: 'комнатная температура', brand: 'Пекарня "Тёплый хлеб"', country: 'Россия', productType: 'Хлеб', docType: 'declaration', declarationNumber: 'ЕАЭС N RU Д-RU.РА09.В.33333/24', declarationLink: 'https://pub.fsa.gov.ru/pcs/request' }
];

const DEFAULT_SETTINGS = { commissionPercent: 15, reservePercent: 10, deliveryFee: 149, freeDeliveryThreshold: 3500, assemblyFee: 59 };

const DEFAULT_ORDERS = [
    { id: 'ORD-1001', status: 'new', createdAt: Date.now() - 1000 * 60 * 15, customer: { name: 'Анна К.', phone: '+7 (987) 654-32-10', address: 'пр. Московский, 89, кв. 45' }, items: [ { productId: 'p1', quantity: 1, weight: 1.0, actualWeight: null }, { productId: 'p9', quantity: 1, weight: 1.5, actualWeight: null } ], subtotal: 1370, reserve: 137, total: 1705, actualTotal: null, refund: null }
];

// Начальные пользователи (тестовые аккаунты)
const DEFAULT_USERS = [
    { id: 'u1', phone: '+7 (999) 000-00-01', name: 'Клиент Тест', role: 'customer', createdAt: Date.now() },
    { id: 'u2', phone: '+7 (999) 000-00-02', name: 'Сборщик Иван', role: 'picker', createdAt: Date.now() },
    { id: 'u3', phone: '+7 (999) 000-00-03', name: 'Администратор', role: 'admin', createdAt: Date.now() }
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
            if (p.docType === undefined) p.docType = null;
            if (p.declarationNumber === undefined) p.declarationNumber = '';
            if (p.declarationLink === undefined) p.declarationLink = '';
        });
        this.stalls.forEach(s => {
            if (s.legalName === undefined) s.legalName = '';
            if (s.inn === undefined) s.inn = '';
            if (s.tradePlace === undefined) s.tradePlace = '';
            if (s.login === undefined) s.login = '';
            if (s.pin === undefined) s.pin = '';
        });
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
        this.users = this.load(DB_KEYS.USERS, DEFAULT_USERS);
        this.currentUser = this.load(DB_KEYS.CURRENT_USER, null);
        this.migrate();
        this.save(DB_KEYS.PRODUCTS, this.products);
        this.save(DB_KEYS.STALLS, this.stalls);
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
        this.save(DB_KEYS.USERS, this.users);
        this.save(DB_KEYS.CURRENT_USER, this.currentUser);
    },

    reset() { Object.values(DB_KEYS).forEach(k => localStorage.removeItem(k)); this.init(); },

    getMarket(id) { return this.markets.find(m => m.id === id); },
    getCurrentMarket() { return this.getMarket(this.currentMarketId); },
    getCategory(id) { return this.categories.find(c => c.id === id); },
    getStall(id) { return this.stalls.find(s => s.id === id); },
    getStallsByMarket(marketId) { return this.stalls.filter(s => s.marketId === marketId); },
    getProduct(id) { return this.products.find(p => p.id === id); },
    getProductsByStall(stallId) { return this.products.filter(p => p.stallId === stallId); },
    getMainImage(p) { return (p.images && p.images.length) ? p.images[0] : null; },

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
        if (idx !== -1) { this.products[idx] = { ...this.products[idx], ...updates }; this.save(DB_KEYS.PRODUCTS, this.products); return true; }
        return false;
    },
    addProduct(product) {
        product.id = 'p' + Date.now() + Math.floor(Math.random() * 1000);
        if (!Array.isArray(product.images)) product.images = [];
        if (product.stock === undefined) product.stock = null;
        if (product.docType === undefined) product.docType = null;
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

    // Пользователи
    addUser(user) {
        user.id = 'u' + Date.now();
        user.createdAt = Date.now();
        this.users.push(user);
        this.save(DB_KEYS.USERS, this.users);
        return user;
    },
    findUserByPhone(phone) {
        return this.users.find(u => u.phone === phone);
    },
    login(phone, role) {
        let user = this.findUserByPhone(phone);
        if (!user) {
            user = this.addUser({ phone, name: 'Пользователь ' + phone.slice(-4), role });
        }
        this.currentUser = user;
        this.save(DB_KEYS.CURRENT_USER, user);
        return user;
    },
    logout() {
        this.currentUser = null;
        this.save(DB_KEYS.CURRENT_USER, null);
    },
    getCurrentUser() { return this.currentUser; },
    isAdmin() { return this.currentUser && this.currentUser.role === 'admin'; },
    isPicker() { return this.currentUser && this.currentUser.role === 'picker'; },
    isVendor() { return this.currentUser && this.currentUser.role === 'vendor'; },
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
    }
};

DB.init();
