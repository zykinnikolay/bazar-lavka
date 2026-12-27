// ============================================================
// UI-РЕДАКТОР ДАННЫХ "БазарЛавка"
// Управление рынками, лавками, товарами, категориями через UI
// ============================================================

const AdminEditor = {
    currentTab: 'markets',
    
    init() {
        this.render();
    },
    
    render() {
        const container = document.getElementById('admin-editor-content');
        if (!container) return;
        
        container.innerHTML = `
            <div class="space-y-4">
                <!-- Вкладки -->
                <div class="flex bg-white rounded-xl p-1 border border-gray-100">
                    <button onclick="AdminEditor.switchTab('markets')" class="tab-btn flex-1 py-2 text-xs font-bold rounded-lg ${this.currentTab === 'markets' ? 'bg-brand-500 text-white' : 'text-gray-500'}">🗺️ Рынки</button>
                    <button onclick="AdminEditor.switchTab('stalls')" class="tab-btn flex-1 py-2 text-xs font-bold rounded-lg ${this.currentTab === 'stalls' ? 'bg-brand-500 text-white' : 'text-gray-500'}">🏪 Лавки</button>
                    <button onclick="AdminEditor.switchTab('products')" class="tab-btn flex-1 py-2 text-xs font-bold rounded-lg ${this.currentTab === 'products' ? 'bg-brand-500 text-white' : 'text-gray-500'}">📦 Товары</button>
                    <button onclick="AdminEditor.switchTab('categories')" class="tab-btn flex-1 py-2 text-xs font-bold rounded-lg ${this.currentTab === 'categories' ? 'bg-brand-500 text-white' : 'text-gray-500'}">📂 Категории</button>
                    <button onclick="AdminEditor.switchTab('backup')" class="tab-btn flex-1 py-2 text-xs font-bold rounded-lg ${this.currentTab === 'backup' ? 'bg-brand-500 text-white' : 'text-gray-500'}">💾 Бэкап</button>
                </div>
                
                <!-- Контент -->
                <div id="editor-tab-content"></div>
            </div>
        `;
        
        this.renderTabContent();
    },
    
    switchTab(tab) {
        this.currentTab = tab;
        this.render();
    },
    
    renderTabContent() {
        const content = document.getElementById('editor-tab-content');
        if (!content) return;
        
        switch(this.currentTab) {
            case 'markets': this.renderMarkets(content); break;
            case 'stalls': this.renderStalls(content); break;
            case 'products': this.renderProducts(content); break;
            case 'categories': this.renderCategories(content); break;
            case 'backup': this.renderBackup(content); break;
        }
    },
    
    // ===== РЫНКИ =====
    renderMarkets(container) {
        container.innerHTML = `
            <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                <div class="flex items-center justify-between mb-3">
                    <h3 class="text-lg font-extrabold text-gray-900">Рынки (${DB.markets.length})</h3>
                    <button onclick="AdminEditor.addMarket()" class="bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold px-4 py-2 rounded-lg">+ Добавить рынок</button>
                </div>
                <div class="space-y-2">
                    ${DB.markets.map((m, idx) => `
                        <div class="bg-gray-50 rounded-xl p-3 flex items-center gap-3">
                            <div class="flex-1 min-w-0">
                                <div class="font-bold text-sm text-gray-900 truncate">${m.name}</div>
                                <div class="text-xs text-gray-500 truncate">${m.address}</div>
                                <div class="text-xs mt-1">
                                    <span class="${m.status === 'open' ? 'text-green-600' : 'text-amber-600'} font-bold">${m.status === 'open' ? 'Открыт' : 'Скоро'}</span>
                                    <span class="text-gray-400 mx-1">•</span>
                                    <span class="text-gray-600">${m.deliveryTime}</span>
                                </div>
                            </div>
                            <div class="flex gap-1">
                                <button onclick="AdminEditor.editMarket(${idx})" class="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center hover:bg-blue-200">✏️</button>
                                <button onclick="AdminEditor.deleteMarket(${idx})" class="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center hover:bg-red-200">🗑️</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    },
    
    addMarket() {
        const name = prompt('Название рынка:');
        if (!name) return;
        const address = prompt('Адрес:');
        const status = confirm('Рынок открыт? (Отмена = Скоро открытие)') ? 'open' : 'soon';
        const deliveryTime = prompt('Время доставки:', '35-45 мин') || '35-45 мин';
        const lat = parseFloat(prompt('Широта (например: 55.7033):', '55.7033')) || 55.7033;
        const lng = parseFloat(prompt('Долгота (например: 52.3561):', '52.3561')) || 52.3561;
        
        DB.markets.push({
            id: 'm' + Date.now(),
            name, address, status, deliveryTime,
            coords: [lat, lng],
            description: 'Новый рынок'
        });
        DB.save(DB_KEYS.MARKETS, DB.markets);
        this.render();
        app.showToast('✅ Рынок добавлен');
    },
    
    editMarket(idx) {
        const m = DB.markets[idx];
        const name = prompt('Название:', m.name);
        if (name === null) return;
        const address = prompt('Адрес:', m.address);
        const status = confirm('Рынок открыт? (Отмена = Скоро)') ? 'open' : 'soon';
        const deliveryTime = prompt('Время доставки:', m.deliveryTime);
        
        m.name = name || m.name;
        m.address = address || m.address;
        m.status = status;
        m.deliveryTime = deliveryTime || m.deliveryTime;
        
        DB.save(DB_KEYS.MARKETS, DB.markets);
        this.render();
        app.showToast('✅ Рынок обновлён');
    },
    
    deleteMarket(idx) {
        if (!confirm('Удалить рынок?')) return;
        DB.markets.splice(idx, 1);
        DB.save(DB_KEYS.MARKETS, DB.markets);
        this.render();
        app.showToast('🗑️ Рынок удалён');
    },
    
    // ===== ЛАВКИ =====
    renderStalls(container) {
        container.innerHTML = `
            <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                <div class="flex items-center justify-between mb-3">
                    <h3 class="text-lg font-extrabold text-gray-900">Лавки (${DB.stalls.length})</h3>
                    <button onclick="AdminEditor.addStall()" class="bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold px-4 py-2 rounded-lg">+ Добавить лавку</button>
                </div>
                <div class="space-y-2">
                    ${DB.stalls.map((s, idx) => `
                        <div class="bg-gray-50 rounded-xl p-3 flex items-center gap-3">
                            <div class="flex-1 min-w-0">
                                <div class="font-bold text-sm text-gray-900 truncate">${s.name}</div>
                                <div class="text-xs text-gray-500">Прилавок ${s.number} • ${s.owner}</div>
                                <div class="text-xs text-gray-400 mt-0.5">${s.legalName || 'Нет юр. данных'}</div>
                            </div>
                            <div class="flex gap-1">
                                <button onclick="AdminEditor.editStall(${idx})" class="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center hover:bg-blue-200">✏️</button>
                                <button onclick="AdminEditor.deleteStall(${idx})" class="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center hover:bg-red-200">🗑️</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    },
    
    addStall() {
        const name = prompt('Название лавки:');
        if (!name) return;
        const owner = prompt('Имя владельца:');
        const number = prompt('Номер прилавка:', '№1');
        const marketId = DB.markets[0]?.id || 'south';
        const login = prompt('Логин для входа:', owner?.toLowerCase() || 'vendor');
        const pin = prompt('PIN-код (4 цифры):', '1234');
        
        DB.stalls.push({
            id: 'stall-' + Date.now(),
            marketId, number: number || '№1', name, owner: owner || 'Владелец',
            rating: 5.0, photo: null, description: 'Новая лавка',
            specialization: 'meat',
            legalName: '', inn: '', tradePlace: '',
            login: login || 'vendor', pin: pin || '1234'
        });
        DB.save(DB_KEYS.STALLS, DB.stalls);
        this.render();
        app.showToast('✅ Лавка добавлена');
    },
    
    editStall(idx) {
        const s = DB.stalls[idx];
        const name = prompt('Название:', s.name);
        if (name === null) return;
        const owner = prompt('Владелец:', s.owner);
        const number = prompt('Номер прилавка:', s.number);
        const legalName = prompt('Юр. название (ИП/ООО):', s.legalName || '');
        const inn = prompt('ИНН:', s.inn || '');
        const login = prompt('Логин:', s.login);
        const pin = prompt('PIN:', s.pin);
        
        s.name = name || s.name;
        s.owner = owner || s.owner;
        s.number = number || s.number;
        s.legalName = legalName;
        s.inn = inn;
        s.login = login || s.login;
        s.pin = pin || s.pin;
        
        DB.save(DB_KEYS.STALLS, DB.stalls);
        this.render();
        app.showToast('✅ Лавка обновлена');
    },
    
    deleteStall(idx) {
        if (!confirm('Удалить лавку? Все её товары тоже удалятся.')) return;
        const stallId = DB.stalls[idx].id;
        DB.products = DB.products.filter(p => p.stallId !== stallId);
        DB.stalls.splice(idx, 1);
        DB.save(DB_KEYS.STALLS, DB.stalls);
        DB.save(DB_KEYS.PRODUCTS, DB.products);
        this.render();
        app.showToast('🗑️ Лавка удалена');
    },
    
    // ===== ТОВАРЫ =====
    renderProducts(container) {
        container.innerHTML = `
            <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                <div class="flex items-center justify-between mb-3">
                    <h3 class="text-lg font-extrabold text-gray-900">Товары (${DB.products.length})</h3>
                    <button onclick="AdminEditor.addProduct()" class="bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold px-4 py-2 rounded-lg">+ Добавить товар</button>
                </div>
                <div class="space-y-2 max-h-[500px] overflow-y-auto">
                    ${DB.products.map((p, idx) => {
                        const stall = DB.getStall(p.stallId);
                        return `
                            <div class="bg-gray-50 rounded-xl p-3 flex items-center gap-3">
                                <div class="w-12 h-12 bg-white rounded-lg flex items-center justify-center text-2xl flex-shrink-0">
                                    ${DB.getMainImage(p) ? '<img src="' + DB.getMainImage(p) + '" class="w-full h-full object-cover rounded-lg">' : p.emoji}
                                </div>
                                <div class="flex-1 min-w-0">
                                    <div class="font-bold text-sm text-gray-900 truncate">${p.name}</div>
                                    <div class="text-xs text-gray-500">${stall ? stall.name : 'Неизвестно'} • ${p.pricePerUnit} ₽/${p.unitLabel}</div>
                                    <div class="text-xs mt-0.5">
                                        <span class="${p.inStock ? 'text-green-600' : 'text-red-600'} font-bold">${p.inStock ? 'В наличии' : 'Нет'}</span>
                                        <span class="text-gray-400 mx-1">•</span>
                                        <span class="${p.status === 'published' ? 'text-blue-600' : 'text-amber-600'}">${p.status === 'published' ? 'Опубликован' : 'Черновик'}</span>
                                    </div>
                                </div>
                                <div class="flex gap-1">
                                    <button onclick="AdminEditor.editProduct(${idx})" class="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center hover:bg-blue-200">✏️</button>
                                    <button onclick="AdminEditor.deleteProduct(${idx})" class="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center hover:bg-red-200">🗑️</button>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    },
    
    addProduct() {
        const name = prompt('Название товара:');
        if (!name) return;
        const price = parseFloat(prompt('Цена за единицу (₽):', '100'));
        if (isNaN(price)) return;
        const stallId = DB.stalls[0]?.id;
        if (!stallId) { alert('Сначала создайте лавку'); return; }
        
        DB.addProduct({
            stallId, categoryId: 'meat', name, pricePerUnit: price,
            unitType: 'kg', unitLabel: 'кг', step: 0.5,
            emoji: '📦', images: [], stock: null,
            description: '', inStock: true, status: 'draft',
            nutrition: { protein: 0, fat: 0, carbs: 0, calories: 0 },
            ingredients: '', shelfLife: '', storageConditions: '',
            docType: null, declarationNumber: '', declarationLink: '',
            brand: '', country: 'Россия', productType: ''
        });
        this.render();
        app.showToast('✅ Товар добавлен (черновик)');
    },
    
    editProduct(idx) {
        const p = DB.products[idx];
        const name = prompt('Название:', p.name);
        if (name === null) return;
        const price = parseFloat(prompt('Цена:', p.pricePerUnit));
        const inStock = confirm('В наличии? (Отмена = Нет)');
        const status = confirm('Опубликован? (Отмена = Черновик)') ? 'published' : 'draft';
        
        p.name = name || p.name;
        p.pricePerUnit = isNaN(price) ? p.pricePerUnit : price;
        p.inStock = inStock;
        p.status = status;
        
        DB.save(DB_KEYS.PRODUCTS, DB.products);
        this.render();
        app.showToast('✅ Товар обновлён');
    },
    
    deleteProduct(idx) {
        if (!confirm('Удалить товар?')) return;
        DB.products.splice(idx, 1);
        DB.save(DB_KEYS.PRODUCTS, DB.products);
        this.render();
        app.showToast('🗑️ Товар удалён');
    },
    
    // ===== КАТЕГОРИИ =====
    renderCategories(container) {
        container.innerHTML = `
            <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
                <div class="flex items-center justify-between mb-3">
                    <h3 class="text-lg font-extrabold text-gray-900">Категории (${DB.categories.length})</h3>
                    <button onclick="AdminEditor.addCategory()" class="bg-brand-500 hover:bg-brand-600 text-white text-sm font-bold px-4 py-2 rounded-lg">+ Добавить категорию</button>
                </div>
                <div class="space-y-2">
                    ${DB.categories.map((c, idx) => `
                        <div class="bg-gray-50 rounded-xl p-3 flex items-center gap-3">
                            <div class="text-3xl">${c.emoji}</div>
                            <div class="flex-1">
                                <div class="font-bold text-sm text-gray-900">${c.name}</div>
                            </div>
                            <div class="flex gap-1">
                                <button onclick="AdminEditor.editCategory(${idx})" class="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center hover:bg-blue-200">✏️</button>
                                <button onclick="AdminEditor.deleteCategory(${idx})" class="w-8 h-8 rounded-lg bg-red-100 text-red-700 flex items-center justify-center hover:bg-red-200">🗑️</button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    },
    
    addCategory() {
        const name = prompt('Название категории:');
        if (!name) return;
        const emoji = prompt('Эмодзи:', '📦') || '📦';
        
        DB.categories.push({
            id: 'cat-' + Date.now(),
            name, emoji,
            color: 'bg-gray-50 text-gray-700'
        });
        DB.save(DB_KEYS.CATEGORIES, DB.categories);
        this.render();
        app.showToast('✅ Категория добавлена');
    },
    
    editCategory(idx) {
        const c = DB.categories[idx];
        const name = prompt('Название:', c.name);
        if (name === null) return;
        const emoji = prompt('Эмодзи:', c.emoji);
        
        c.name = name || c.name;
        c.emoji = emoji || c.emoji;
        
        DB.save(DB_KEYS.CATEGORIES, DB.categories);
        this.render();
        app.showToast('✅ Категория обновлена');
    },
    
    deleteCategory(idx) {
        if (!confirm('Удалить категорию?')) return;
        DB.categories.splice(idx, 1);
        DB.save(DB_KEYS.CATEGORIES, DB.categories);
        this.render();
        app.showToast('🗑️ Категория удалена');
    },
    
    // ===== БЭКАП =====
    renderBackup(container) {
        container.innerHTML = `
            <div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm space-y-4">
                <h3 class="text-lg font-extrabold text-gray-900">💾 Бэкап и восстановление</h3>
                
                <div class="bg-blue-50 rounded-xl p-4 border border-blue-100">
                    <div class="font-bold text-sm text-blue-900 mb-2">Экспорт данных</div>
                    <div class="text-xs text-blue-700 mb-3">Скачать все данные (рынки, лавки, товары, заказы) в JSON-файл</div>
                    <button onclick="AdminEditor.exportData()" class="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-blue-700">📥 Скачать бэкап</button>
                </div>
                
                <div class="bg-green-50 rounded-xl p-4 border border-green-100">
                    <div class="font-bold text-sm text-green-900 mb-2">Импорт данных</div>
                    <div class="text-xs text-green-700 mb-3">Загрузить данные из JSON-файла (внимание: текущие данные будут заменены!)</div>
                    <input type="file" id="import-file" accept=".json" class="hidden" onchange="AdminEditor.importData(this)">
                    <label class="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-green-700 cursor-pointer inline-block">
                        📤 Загрузить бэкап
                        <input type="file" accept=".json" class="hidden" onchange="AdminEditor.importData(this)">
                    </label>
                </div>
                
                <div class="bg-red-50 rounded-xl p-4 border border-red-100">
                    <div class="font-bold text-sm text-red-900 mb-2">Сброс данных</div>
                    <div class="text-xs text-red-700 mb-3">Удалить все данные и вернуть начальные значения</div>
                    <button onclick="AdminEditor.resetData()" class="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-red-700">⚠️ Сбросить всё</button>
                </div>
            </div>
        `;
    },
    
    exportData() {
        const data = {
            markets: DB.markets,
            stalls: DB.stalls,
            products: DB.products,
            categories: DB.categories,
            orders: DB.orders,
            settings: DB.settings,
            exportDate: new Date().toISOString()
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bazar-lavka-backup-' + Date.now() + '.json';
        a.click();
        URL.revokeObjectURL(url);
        app.showToast('✅ Бэкап скачан');
    },
    
    importData(input) {
        const file = input.files[0];
        if (!file) return;
        if (!confirm('Внимание! Текущие данные будут заменены. Продолжить?')) return;
        
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                if (data.markets) { DB.markets = data.markets; DB.save(DB_KEYS.MARKETS, DB.markets); }
                if (data.stalls) { DB.stalls = data.stalls; DB.save(DB_KEYS.STALLS, DB.stalls); }
                if (data.products) { DB.products = data.products; DB.save(DB_KEYS.PRODUCTS, DB.products); }
                if (data.categories) { DB.categories = data.categories; DB.save(DB_KEYS.CATEGORIES, DB.categories); }
                if (data.orders) { DB.orders = data.orders; DB.save(DB_KEYS.ORDERS, DB.orders); }
                if (data.settings) { DB.settings = data.settings; DB.save(DB_KEYS.SETTINGS, DB.settings); }
                this.render();
                app.showToast('✅ Данные импортированы');
            } catch (err) {
                alert('Ошибка импорта: ' + err.message);
            }
        };
        reader.readAsText(file);
        input.value = '';
    },
    
    resetData() {
        if (!confirm('ВНИМАНИЕ! Все данные будут удалены и возвращены к начальным значениям. Продолжить?')) return;
        if (!confirm('Точно уверены? Это действие необратимо!')) return;
        DB.reset();
        this.render();
        app.showToast('⚠️ Данные сброшены');
    }
};

// Автоинициализация при загрузке
if (document.getElementById('admin-editor-content')) {
    AdminEditor.init();
}
