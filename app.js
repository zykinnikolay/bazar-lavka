// ============================================================
// БИЗНЕС-ЛОГИКА "БазарЛавка" + реальный YandexGPT (AI Studio)
// ============================================================

const AI_ENDPOINT = '/api/ai';

const app = {
    ymap: null,
    marketPlacemarks: [],
    aiBusy: false,

    // ---------- ИНИЦИАЛИЗАЦИЯ ----------
    init() {
        this.initMap();
        this.renderCategories();
        this.renderProducts();
        this.renderStalls();
        this.renderVendorStallSelector();
        this.renderVendorProducts();
        this.renderPickerOrders();
        this.renderAdmin();
        this.updateCartBadge();
        this.updateHeaderMarket();

        const sel = document.getElementById('header-market-selector');
        if (sel) sel.onclick = () => this.openMarketPicker();
    },

    // ---------- ЯНДЕКС КАРТЫ ----------
    initMap() {
        if (typeof ymaps === 'undefined') {
            console.warn('Яндекс Карты не загружены.');
            return;
        }
        ymaps.ready(() => {
            this.ymap = new ymaps.Map('yandex-map', {
                center: [55.72, 52.35],
                zoom: 12,
                controls: ['zoomControl']
            });
            this.renderMapPlacemarks();
        });
    },

    renderMapPlacemarks() {
        if (!this.ymap) return;
        this.marketPlacemarks.forEach(p => this.ymap.geoObjects.remove(p));
        this.marketPlacemarks = [];
        DB.markets.forEach(market => {
            const color = market.status === 'open' ? '#10b981' : '#9ca3af';
            const placemark = new ymaps.Placemark(market.coords, {
                balloonContentHeader: market.name,
                balloonContentBody: market.description + '<br><b>' + market.deliveryTime + '</b>',
                hintContent: market.name
            }, { preset: 'islands#circleDotIcon', iconColor: color });
            placemark.events.add('click', () => {
                if (market.status === 'open') this.selectMarket(market.id);
                else this.showToast('⏳ ' + market.name + ' скоро откроется!');
            });
            this.ymap.geoObjects.add(placemark);
            this.marketPlacemarks.push(placemark);
        });
    },

    // ---------- ВЫБОР РЫНКА (модалка) ----------
    openMarketPicker() {
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        content.innerHTML = `
            <div class="p-5">
                <div class="flex justify-between items-start mb-3">
                    <h3 class="font-bold text-xl">Выберите рынок</h3>
                    <button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button>
                </div>
                <div class="space-y-2">
                    ${DB.markets.map(m => `
                        <button onclick="app.pickMarketFromModal('${m.id}')" class="w-full text-left p-3 rounded-xl border ${m.id === DB.currentMarketId ? 'border-brand-500 bg-brand-50' : 'border-gray-200'} ${m.status === 'open' ? '' : 'opacity-50'}">
                            <div class="flex items-center justify-between">
                                <span class="font-semibold text-sm">${m.name}</span>
                                <span class="text-xs ${m.status === 'open' ? 'text-green-600' : 'text-amber-600'}">${m.status === 'open' ? m.deliveryTime : 'Скоро'}</span>
                            </div>
                            <div class="text-xs text-gray-500 mt-1">${m.address}</div>
                        </button>
                    `).join('')}
                </div>
            </div>`;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    },

    pickMarketFromModal(marketId) {
        this.closeProductModal();
        this.selectMarket(marketId);
    },

    // ---------- ПЕРЕКЛЮЧЕНИЕ ЭКРАНОВ ----------
    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        const target = document.getElementById(screenId);
        if (target) target.classList.add('active');

        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active', 'text-brand-600');
            btn.classList.add('text-gray-400');
        });
        const activeBtn = document.querySelector(`.nav-btn[data-screen="${screenId}"]`);
        if (activeBtn) {
            activeBtn.classList.add('active', 'text-brand-600');
            activeBtn.classList.remove('text-gray-400');
        }

        if (screenId === 'screen-cart') this.renderCart();
        if (screenId === 'screen-picker') this.renderPickerOrders();
        if (screenId === 'screen-vendor') { this.renderVendorStallSelector(); this.renderVendorProducts(); }
        if (screenId === 'screen-admin') this.renderAdmin();
        window.scrollTo(0, 0);
    },

    selectMarket(marketId) {
        const market = DB.getMarket(marketId);
        if (!market) return;
        if (market.status !== 'open') { this.showToast('⏳ Этот рынок скоро откроется'); return; }
        DB.currentMarketId = marketId;
        DB.save(DB_KEYS.CURRENT_MARKET, marketId);
        this.updateHeaderMarket();
        this.renderCategories();
        this.renderProducts();
        this.renderStalls();
        if (this.ymap) this.ymap.setCenter(market.coords, 14, { duration: 300 });
        this.showToast('📍 ' + market.name);
    },

    updateHeaderMarket() {
        const market = DB.getCurrentMarket();
        if (!market) return;
        document.getElementById('header-market-name').textContent = market.name;
        document.getElementById('map-delivery-time').textContent = market.deliveryTime;
        const st = document.getElementById('map-market-status');
        st.textContent = market.status === 'open' ? 'Открыт' : 'Скоро';
        st.className = market.status === 'open'
            ? 'bg-green-100 text-green-700 text-xs font-bold px-2 py-1 rounded-full'
            : 'bg-amber-100 text-amber-700 text-xs font-bold px-2 py-1 rounded-full';
    },

    // ---------- ТАБЫ ВИТРИНЫ ----------
    switchBuyerTab(tab) {
        const catView = document.getElementById('buyer-categories-view');
        const stallView = document.getElementById('buyer-stalls-view');
        const tabCat = document.getElementById('tab-categories');
        const tabStall = document.getElementById('tab-stalls');
        if (tab === 'categories') {
            catView.classList.remove('hidden'); stallView.classList.add('hidden');
            tabCat.classList.add('text-brand-600', 'border-b-2', 'border-brand-600', 'font-semibold');
            tabCat.classList.remove('text-gray-500', 'font-medium');
            tabStall.classList.remove('text-brand-600', 'border-b-2', 'border-brand-600', 'font-semibold');
            tabStall.classList.add('text-gray-500', 'font-medium');
        } else {
            catView.classList.add('hidden'); stallView.classList.remove('hidden');
            tabStall.classList.add('text-brand-600', 'border-b-2', 'border-brand-600', 'font-semibold');
            tabStall.classList.remove('text-gray-500', 'font-medium');
            tabCat.classList.remove('text-brand-600', 'border-b-2', 'border-brand-600', 'font-semibold');
            tabCat.classList.add('text-gray-500', 'font-medium');
        }
    },

    renderCategories() {
        const container = document.getElementById('categories-grid');
        if (!container) return;
        container.innerHTML = '';
        DB.categories.forEach(cat => {
            const count = DB.getProductsByCategory(cat.id, DB.currentMarketId).length;
            const div = document.createElement('div');
            div.className = `${cat.color} p-4 rounded-xl cursor-pointer hover:shadow-md transition`;
            div.onclick = () => this.filterByCategory(cat.id);
            div.innerHTML = `<div class="text-3xl mb-2">${cat.emoji}</div><div class="font-semibold text-sm">${cat.name}</div><div class="text-xs opacity-75 mt-1">${count} товаров</div>`;
            container.appendChild(div);
        });
    },

    filterByCategory(categoryId) {
        const products = DB.getProductsByCategory(categoryId, DB.currentMarketId);
        const container = document.getElementById('products-grid');
        container.innerHTML = '';
        const h3 = document.querySelector('#buyer-categories-view h3');
        if (h3) h3.textContent = DB.getCategory(categoryId).name;
        if (products.length === 0) {
            container.innerHTML = '<p class="col-span-2 text-center text-gray-400 py-8">Нет товаров в этой категории</p>';
            return;
        }
        products.forEach(p => container.appendChild(this.createProductCard(p)));
    },

    renderProducts() {
        const container = document.getElementById('products-grid');
        if (!container) return;
        container.innerHTML = '';
        const h3 = document.querySelector('#buyer-categories-view h3');
        if (h3) h3.textContent = 'Свежее сегодня';
        const products = DB.getAvailableProducts(DB.currentMarketId).slice(0, 8);
        if (products.length === 0) {
            container.innerHTML = '<p class="col-span-2 text-center text-gray-400 py-8">Товары скоро появятся</p>';
            return;
        }
        products.forEach(p => container.appendChild(this.createProductCard(p)));
    },

    createProductCard(product) {
        const stall = DB.getStall(product.stallId);
        const div = document.createElement('div');
        div.className = 'product-card bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm';
        div.onclick = () => this.openProductModal(product.id);
        div.innerHTML = `
            <div class="h-28 bg-gray-50 flex items-center justify-center text-5xl">
                ${product.photo ? `<img src="${product.photo}" class="w-full h-full object-cover">` : product.emoji}
            </div>
            <div class="p-3">
                <div class="text-xs text-gray-500 mb-1">${stall ? stall.name : ''}</div>
                <div class="font-semibold text-sm mb-2" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${product.name}</div>
                <div class="flex items-center justify-between">
                    <div class="font-bold text-brand-700">${product.price} ₽/${product.unit}</div>
                    <button class="bg-brand-50 text-brand-600 w-7 h-7 rounded-full flex items-center justify-center text-lg font-bold" onclick="event.stopPropagation(); app.openProductModal('${product.id}')">+</button>
                </div>
            </div>`;
        return div;
    },

    renderStalls() {
        const container = document.getElementById('buyer-stalls-view');
        if (!container) return;
        container.innerHTML = '';
        const stalls = DB.getStallsByMarket(DB.currentMarketId);
        if (stalls.length === 0) {
            container.innerHTML = '<p class="text-center text-gray-400 py-8">Прилавки скоро появятся</p>';
            return;
        }
        stalls.forEach(stall => {
            const products = DB.getProductsByStall(stall.id).filter(p => p.inStock);
            const div = document.createElement('div');
            div.className = 'bg-white rounded-xl border border-gray-100 p-4 shadow-sm';
            div.innerHTML = `
                <div class="flex items-start justify-between mb-2">
                    <div>
                        <div class="font-bold text-lg">${stall.name}</div>
                        <div class="text-xs text-gray-500">Прилавок ${stall.number} • ${stall.owner}</div>
                    </div>
                    <div class="flex items-center gap-1 bg-amber-50 px-2 py-1 rounded-lg"><span class="text-amber-500">★</span><span class="text-sm font-semibold">${stall.rating}</span></div>
                </div>
                <p class="text-sm text-gray-600 mb-3">${stall.description}</p>
                <div class="flex gap-2 overflow-x-auto pb-2">
                    ${products.slice(0, 5).map(p => `<div class="flex-shrink-0 w-20 bg-gray-50 rounded-lg p-2 text-center cursor-pointer" onclick="app.openProductModal('${p.id}')"><div class="text-2xl mb-1">${p.photo ? `<img src="${p.photo}" class="w-12 h-12 rounded object-cover mx-auto">` : p.emoji}</div><div class="text-xs font-semibold truncate">${p.name}</div><div class="text-xs text-brand-700 font-bold">${p.price} ₽</div></div>`).join('')}
                </div>
                <button onclick="app.showStallProducts('${stall.id}')" class="w-full mt-3 bg-brand-50 text-brand-700 py-2 rounded-lg text-sm font-semibold hover:bg-brand-100">Все товары (${products.length}) →</button>`;
            container.appendChild(div);
        });
    },

    showStallProducts(stallId) {
        const stall = DB.getStall(stallId);
        const products = DB.getProductsByStall(stallId).filter(p => p.inStock);
        const container = document.getElementById('products-grid');
        container.innerHTML = '';
        const h3 = document.querySelector('#buyer-categories-view h3');
        if (h3) h3.textContent = stall.name;
        products.forEach(p => container.appendChild(this.createProductCard(p)));
        this.switchBuyerTab('categories');
    },

    // ---------- МОДАЛКА ТОВАРА ----------
    openProductModal(productId) {
        const product = DB.getProduct(productId);
        if (!product) return;
        const stall = DB.getStall(product.stallId);
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        const isMeat = product.categoryId === 'meat';
        const cuttingOptions = isMeat ? `
            <div class="mt-3"><label class="text-sm font-semibold text-gray-700">Разделка:</label>
            <div class="grid grid-cols-3 gap-2 mt-2">
                <label class="border rounded-lg p-2 text-center cursor-pointer has-[:checked]:bg-brand-50 has-[:checked]:border-brand-500"><input type="radio" name="cutting" value="whole" checked class="hidden"><div class="text-xs">Целым куском</div></label>
                <label class="border rounded-lg p-2 text-center cursor-pointer has-[:checked]:bg-brand-50 has-[:checked]:border-brand-500"><input type="radio" name="cutting" value="steak" class="hidden"><div class="text-xs">На стейки</div></label>
                <label class="border rounded-lg p-2 text-center cursor-pointer has-[:checked]:bg-brand-50 has-[:checked]:border-brand-500"><input type="radio" name="cutting" value="mince" class="hidden"><div class="text-xs">На фарш</div></label>
            </div></div>` : '';
        content.innerHTML = `
            <div class="p-5">
                <div class="flex justify-between items-start mb-3"><div><h3 class="font-bold text-xl">${product.name}</h3><p class="text-sm text-gray-500">${stall ? stall.name : ''}</p></div><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div>
                <div class="h-48 bg-gray-100 rounded-xl flex items-center justify-center text-7xl mb-3">${product.photo ? `<img src="${product.photo}" class="w-full h-full object-cover rounded-xl">` : product.emoji}</div>
                <p class="text-sm text-gray-600 mb-3">${product.description || ''}</p>
                <div class="text-2xl font-bold text-brand-700 mb-3">${product.price} ₽/${product.unit}</div>
                ${cuttingOptions}
                <div class="mt-4"><label class="text-sm font-semibold text-gray-700">Количество:</label>
                    <div class="weight-control mt-2"><button class="weight-btn" onclick="app.changeModalWeight(-${product.step})">−</button><span id="modal-weight" class="font-bold text-lg">${product.step} ${product.unit}</span><button class="weight-btn" onclick="app.changeModalWeight(${product.step})">+</button></div>
                </div>
                <div class="bg-orange-50 border border-orange-100 rounded-lg p-3 mt-4 text-xs text-orange-800">⚖️ Точный вес может отличаться на ±10%. Неизрасходованный резерв вернётся на карту автоматически.</div>
                <button onclick="app.addToCartFromModal('${product.id}')" class="w-full mt-4 bg-brand-600 text-white py-3 rounded-xl font-bold hover:bg-brand-700">Добавить в корзину</button>
            </div>`;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        modal.dataset.productId = productId;
        modal.dataset.currentWeight = product.step;
    },

    closeProductModal() {
        const m = document.getElementById('product-modal');
        m.classList.add('hidden');
        m.classList.remove('flex');
    },

    changeModalWeight(delta) {
        const modal = document.getElementById('product-modal');
        let weight = parseFloat(modal.dataset.currentWeight) + delta;
        if (weight < 0.1) weight = 0.1;
        weight = Math.round(weight * 100) / 100;
        modal.dataset.currentWeight = weight;
        const product = DB.getProduct(modal.dataset.productId);
        document.getElementById('modal-weight').textContent = weight + ' ' + product.unit;
    },

    addToCartFromModal(productId) {
        const modal = document.getElementById('product-modal');
        this.addToCart(productId, parseFloat(modal.dataset.currentWeight));
        this.closeProductModal();
    },

    // ---------- КОРЗИНА ----------
    addToCart(productId, weight) {
        const existing = DB.cart.find(item => item.productId === productId);
        if (existing) { existing.weight += weight; existing.quantity += 1; }
        else DB.cart.push({ productId, weight, quantity: 1 });
        DB.saveCart();
        this.updateCartBadge();
        this.showToast('✅ Добавлено в корзину');
    },

    removeFromCart(productId) {
        DB.cart = DB.cart.filter(i => i.productId !== productId);
        DB.saveCart();
        this.updateCartBadge();
        this.renderCart();
    },

    changeCartWeight(productId, delta) {
        const item = DB.cart.find(i => i.productId === productId);
        if (!item) return;
        const product = DB.getProduct(productId);
        item.weight = Math.round((item.weight + delta) * 100) / 100;
        if (item.weight < product.step) { this.removeFromCart(productId); return; }
        DB.saveCart();
        this.renderCart();
        this.updateCartBadge();
    },

    updateCartBadge() {
        const badge = document.getElementById('cart-badge');
        const count = DB.cart.reduce((s, i) => s + i.quantity, 0);
        if (count > 0) { badge.textContent = count; badge.classList.remove('hidden'); }
        else badge.classList.add('hidden');
    },

    renderCart() {
        const container = document.getElementById('cart-items');
        const emptyBlock = document.getElementById('cart-empty');
        const summaryBlock = document.getElementById('cart-summary');
        const payBtn = document.getElementById('cart-pay-btn');
        const chefBlock = document.getElementById('ai-chef-block');
        container.innerHTML = '';
        if (DB.cart.length === 0) {
            emptyBlock.classList.remove('hidden');
            summaryBlock.classList.add('hidden');
            payBtn.classList.add('hidden');
            chefBlock.classList.add('hidden');
            return;
        }
        emptyBlock.classList.add('hidden');
        summaryBlock.classList.remove('hidden');
        payBtn.classList.remove('hidden');

        let subtotal = 0, weightedSubtotal = 0;
        DB.cart.forEach(item => {
            const product = DB.getProduct(item.productId);
            if (!product) return;
            const stall = DB.getStall(product.stallId);
            const itemTotal = product.price * item.weight;
            subtotal += itemTotal;
            if (product.isWeighted) weightedSubtotal += itemTotal;
            const div = document.createElement('div');
            div.className = 'bg-white rounded-xl border border-gray-100 p-3 flex items-center gap-3';
            div.innerHTML = `
                <div class="w-16 h-16 bg-gray-50 rounded-lg flex items-center justify-center text-3xl flex-shrink-0">${product.photo ? `<img src="${product.photo}" class="w-full h-full object-cover rounded-lg">` : product.emoji}</div>
                <div class="flex-1 min-w-0"><div class="font-semibold text-sm truncate">${product.name}</div><div class="text-xs text-gray-500">${stall ? stall.name : ''}</div><div class="text-brand-700 font-bold text-sm mt-1">${itemTotal.toFixed(0)} ₽</div></div>
                <div class="flex flex-col items-end gap-1"><button onclick="app.removeFromCart('${product.id}')" class="text-gray-400 text-xs">✕</button>
                    <div class="weight-control"><button class="weight-btn" onclick="app.changeCartWeight('${product.id}', -${product.step})">−</button><span class="text-xs font-bold px-2">${item.weight} ${product.unit}</span><button class="weight-btn" onclick="app.changeCartWeight('${product.id}', ${product.step})">+</button></div>
                </div>`;
            container.appendChild(div);
        });

        const reserve = Math.round(weightedSubtotal * DB.settings.reservePercent / 100);
        const delivery = subtotal >= DB.settings.freeDeliveryThreshold ? 0 : DB.settings.deliveryFee;
        const total = subtotal + reserve + DB.settings.assemblyFee + delivery;
        document.getElementById('cart-subtotal').textContent = Math.round(subtotal) + ' ₽';
        document.getElementById('cart-reserve').textContent = reserve + ' ₽';
        document.getElementById('cart-delivery').textContent = delivery === 0 ? 'Бесплатно' : delivery + ' ₽';
        document.getElementById('cart-total').textContent = Math.round(total) + ' ₽';

        this.renderAIChef(DB.cart);
    },

    // ---------- ИИ-ШЕФ ----------
    async renderAIChef(cart) {
        const block = document.getElementById('ai-chef-block');
        const recipesDiv = document.getElementById('ai-chef-recipes');
        recipesDiv.innerHTML = '';
        if (cart.length < 2) { block.classList.add('hidden'); return; }
        block.classList.remove('hidden');
        recipesDiv.innerHTML = '<div class="text-sm text-purple-700 animate-pulse">🤖 ИИ-шеф думает...</div>';
        const items = cart.map(i => { const p = DB.getProduct(i.productId); return p ? `${p.name} (${i.weight} ${p.unit})` : ''; }).filter(Boolean);
        try {
            const res = await fetch(AI_ENDPOINT, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: 'chef', items })
            });
            const data = await res.json();
            const recipes = data.parsed?.recipes || [];
            if (!recipes.length) throw new Error('empty');
            recipesDiv.innerHTML = '';
            recipes.slice(0, 2).forEach(r => {
                const div = document.createElement('div');
                div.className = 'bg-white rounded-lg p-3 border border-purple-100';
                const missing = (r.missing || []).map(m => typeof m === 'string' ? m : m.name).filter(Boolean);
                div.innerHTML = `<div class="font-semibold text-sm">${r.name}</div><div class="text-xs text-gray-500">⏱ ${r.time || ''}</div>
                    ${missing.length ? `<div class="mt-2 text-xs text-purple-700">Не хватает: ${missing.join(', ')} <button onclick="app.addMissingToCart('${encodeURIComponent(missing.join('|'))}')" class="ml-1 bg-purple-600 text-white px-2 py-1 rounded text-xs">+ Добавить</button></div>` : ''}`;
                recipesDiv.appendChild(div);
            });
        } catch (e) {
            recipesDiv.innerHTML = '';
            this.renderAIChefFallback(cart, recipesDiv);
        }
    },

    renderAIChefFallback(cart, recipesDiv) {
        const productIds = cart.map(i => i.productId);
        const has = (cat) => productIds.some(id => DB.getProduct(id)?.categoryId === cat);
        const recipes = [];
        if (has('meat') && has('vegs')) recipes.push({ name: '🥘 Стейк с овощами гриль', time: '25 мин' });
        if (has('dairy') && has('vegs')) recipes.push({ name: '🥗 Сырный салат с томатами', time: '10 мин' });
        if (has('meat')) recipes.push({ name: '🍲 Домашний фарш с картошкой', time: '40 мин' });
        if (!recipes.length) recipes.push({ name: '🍳 Завтрак из ваших продуктов', time: '15 мин' });
        recipes.slice(0, 2).forEach(r => {
            const div = document.createElement('div');
            div.className = 'bg-white rounded-lg p-3 border border-purple-100';
            div.innerHTML = `<div class="font-semibold text-sm">${r.name}</div><div class="text-xs text-gray-500">⏱ ${r.time}</div>`;
            recipesDiv.appendChild(div);
        });
    },

    addMissingToCart(names) {
        const list = decodeURIComponent(names).split('|');
        let added = 0;
        list.forEach(name => {
            const p = DB.products.find(pr => pr.inStock && pr.name.toLowerCase().includes(name.toLowerCase().trim()));
            if (p) { this.addToCart(p.id, p.step); added++; }
        });
        this.showToast(added ? `🛒 Добавлено: ${added}` : '⚠️ Не нашёл такие товары на витрине');
    },

    // ---------- ОПЛАТА ----------
    processPayment() {
        if (DB.cart.length === 0) return;
        let subtotal = 0, weightedSubtotal = 0;
        const items = DB.cart.map(item => {
            const product = DB.getProduct(item.productId);
            const itemTotal = product.price * item.weight;
            subtotal += itemTotal;
            if (product.isWeighted) weightedSubtotal += itemTotal;
            return { productId: item.productId, quantity: item.quantity, weight: item.weight, actualWeight: null };
        });
        const reserve = Math.round(weightedSubtotal * DB.settings.reservePercent / 100);
        const delivery = subtotal >= DB.settings.freeDeliveryThreshold ? 0 : DB.settings.deliveryFee;
        const total = Math.round(subtotal + reserve + DB.settings.assemblyFee + delivery);
        const order = {
            status: 'new',
            customer: { name: 'Вы (демо)', phone: '+7 (___) ___-__-__', address: 'Набережные Челны, пр. Московский, 89' },
            items, subtotal: Math.round(subtotal), reserve, total, actualTotal: null, refund: null
        };
        DB.addOrder(order);
        DB.clearCart();
        this.updateCartBadge();
        this.showOrderStatus(order);
        this.showToast('✅ Заказ оплачен! Сборщик уже идёт к прилавку.');
    },

    showOrderStatus(order) {
        this.showScreen('screen-order-status');
        const content = document.getElementById('order-status-content');
        content.innerHTML = `
            <div class="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                <div class="flex items-center justify-between mb-3"><div class="font-bold text-lg">Заказ ${order.id}</div><span class="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-1 rounded-full">Новый</span></div>
                <div class="space-y-2 text-sm">${order.items.map(item => { const p = DB.getProduct(item.productId); return `<div class="flex justify-between"><span>${p.name} × ${item.weight} ${p.unit}</span><span>${Math.round(p.price * item.weight)} ₽</span></div>`; }).join('')}</div>
                <div class="border-t mt-3 pt-3 space-y-1 text-sm">
                    <div class="flex justify-between"><span>Товары</span><span>${order.subtotal} ₽</span></div>
                    <div class="flex justify-between text-orange-600"><span>Резерв (+${DB.settings.reservePercent}%)</span><span>${order.reserve} ₽</span></div>
                    <div class="flex justify-between"><span>Сборка</span><span>${DB.settings.assemblyFee} ₽</span></div>
                    <div class="flex justify-between font-bold text-lg pt-2 border-t"><span>Оплачено</span><span>${order.total} ₽</span></div>
                </div>
                <div class="mt-4 bg-green-50 border border-green-100 rounded-lg p-3 text-sm text-green-800">⏳ Сборщик взвесит товары. Точная сумма и возврат появятся здесь.</div>
            </div>
            <button onclick="app.showScreen('screen-buyer')" class="w-full bg-brand-600 text-white py-3 rounded-xl font-bold">Вернуться к покупкам</button>`;
    },

    // ---------- СБОРЩИК ----------
    renderPickerOrders() {
        const container = document.getElementById('picker-orders-list');
        if (!container) return;
        container.innerHTML = '';
        if (DB.orders.length === 0) { container.innerHTML = '<p class="text-center text-gray-400 py-8">Нет заказов</p>'; return; }
        DB.orders.forEach(order => {
            const statusLabels = { new: 'Новый', weighed: 'Взвешен и собран', delivered: 'Передан курьеру' };
            const statusColors = { new: 'bg-amber-100 text-amber-700', weighed: 'bg-blue-100 text-blue-700', delivered: 'bg-green-100 text-green-700' };
            const byStall = {};
            order.items.forEach(item => {
                const product = DB.getProduct(item.productId);
                if (!product) return;
                if (!byStall[product.stallId]) byStall[product.stallId] = [];
                byStall[product.stallId].push({ item, product });
            });
            const div = document.createElement('div');
            div.className = 'bg-white rounded-xl border border-gray-100 p-4 shadow-sm';
            div.innerHTML = `
                <div class="flex items-center justify-between mb-3"><div><div class="font-bold">${order.id}</div><div class="text-xs text-gray-500">${order.customer.name} • ${order.customer.address}</div></div><span class="${statusColors[order.status]} text-xs font-bold px-2 py-1 rounded-full">${statusLabels[order.status]}</span></div>
                <div class="space-y-3">${Object.keys(byStall).map(stallId => {
                    const stall = DB.getStall(stallId);
                    return `<div class="bg-gray-50 rounded-lg p-3"><div class="text-xs font-bold text-gray-700 mb-2">🏪 Прилавок ${stall.number} • ${stall.name}</div>
                    ${byStall[stallId].map(({ item, product }) => `<div class="flex items-center gap-2 mb-2"><span class="text-xl">${product.emoji}</span><div class="flex-1"><div class="text-sm font-semibold">${product.name}</div><div class="text-xs text-gray-500">Заказано: ${item.weight} ${product.unit}</div></div>${product.isWeighted ? `<input type="number" step="0.1" value="${item.actualWeight || item.weight}" onchange="app.updateOrderItemWeight('${order.id}', '${product.id}', this.value)" class="w-20 p-1 border rounded text-sm text-right"><span class="text-xs text-gray-500">${product.unit}</span>` : `<span class="text-sm font-bold">${item.weight} ${product.unit}</span>`}</div>`).join('')}</div>`;
                }).join('')}</div>
                ${order.refund !== null ? `<div class="mt-3 bg-green-50 border border-green-100 rounded-lg p-3 text-sm"><div class="font-bold text-green-800">💰 Возврат клиенту: ${order.refund} ₽</div><div class="text-xs text-green-700">Точная сумма: ${order.actualTotal} ₽ (из ${order.total} ₽)</div></div>` : ''}
                <div class="flex gap-2 mt-3">${order.status === 'new' ? `<button onclick="app.changeOrderStatus('${order.id}', 'weighed')" class="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm font-semibold">Взвешен и собран</button>` : ''}${order.status === 'weighed' ? `<button onclick="app.changeOrderStatus('${order.id}', 'delivered')" class="flex-1 bg-green-600 text-white py-2 rounded-lg text-sm font-semibold">Передан курьеру</button>` : ''}${order.status === 'delivered' ? `<span class="flex-1 text-center text-green-600 font-semibold py-2">✅ Выполнен</span>` : ''}</div>`;
            container.appendChild(div);
        });
    },

    updateOrderItemWeight(orderId, productId, value) {
        const order = DB.orders.find(o => o.id === orderId);
        if (!order) return;
        const item = order.items.find(i => i.productId === productId);
        if (!item) return;
        const product = DB.getProduct(productId);
        const newWeight = parseFloat(value);
        if (isNaN(newWeight) || newWeight < 0) return;
        item.actualWeight = newWeight;
        let actualSubtotal = 0;
        order.items.forEach(i => { const p = DB.getProduct(i.productId); actualSubtotal += p.price * (i.actualWeight || i.weight); });
        const actualReserve = Math.round(actualSubtotal * DB.settings.reservePercent / 100);
        const actualDelivery = actualSubtotal >= DB.settings.freeDeliveryThreshold ? 0 : DB.settings.deliveryFee;
        const actualTotal = Math.round(actualSubtotal + actualReserve + DB.settings.assemblyFee + actualDelivery);
        const refund = Math.max(0, order.total - actualTotal);
        order.actualTotal = actualTotal;
        order.refund = refund;
        DB.updateOrder(orderId, { actualTotal, refund });
        this.showToast(`⚖️ ${product.name}: ${newWeight} ${product.unit}`);
        this.renderPickerOrders();
    },

    changeOrderStatus(orderId, status) {
        DB.updateOrder(orderId, { status });
        this.showToast('✅ Статус обновлён');
        this.renderPickerOrders();
    },

    // ---------- КАБИНЕТ ЛАВКИ ----------
    renderVendorStallSelector() {
        const select = document.getElementById('vendor-stall-selector');
        if (!select) return;
        select.innerHTML = '';
        DB.stalls.forEach(stall => {
            const opt = document.createElement('option');
            opt.value = stall.id;
            opt.textContent = `Прилавок ${stall.number} • ${stall.name}`;
            if (stall.id === DB.currentVendorStallId) opt.selected = true;
            select.appendChild(opt);
        });
    },

    switchVendorStall(stallId) {
        DB.currentVendorStallId = stallId;
        DB.save(DB_KEYS.CURRENT_VENDOR, stallId);
        this.renderVendorProducts();
    },

    renderVendorProducts() {
        const container = document.getElementById('vendor-products-list');
        if (!container) return;
        container.innerHTML = '';
        const stall = DB.getStall(DB.currentVendorStallId);
        if (!stall) return;
        document.getElementById('vendor-revenue').textContent = DB.getVendorRevenue(stall.id) + ' ₽';
        const products = DB.getProductsByStall(stall.id);
        if (products.length === 0) { container.innerHTML = '<p class="text-center text-gray-400 py-4">Нет товаров. Добавьте первый!</p>'; return; }
        products.forEach(p => {
            const div = document.createElement('div');
            div.className = 'bg-white rounded-xl border border-gray-100 p-3 flex items-center gap-3';
            div.innerHTML = `
                <div class="w-14 h-14 bg-gray-50 rounded-lg flex items-center justify-center text-2xl flex-shrink-0">${p.photo ? `<img src="${p.photo}" class="w-full h-full object-cover rounded-lg">` : p.emoji}</div>
                <div class="flex-1 min-w-0"><div class="font-semibold text-sm truncate">${p.name}</div><div class="text-xs text-gray-500">${p.price} ₽/${p.unit}</div></div>
                <button onclick="app.editProduct('${p.id}')" class="text-gray-400 hover:text-gray-600 text-sm">✏️</button>
                <label class="toggle-switch"><input type="checkbox" ${p.inStock ? 'checked' : ''} onchange="app.toggleProductStock('${p.id}', this.checked)"><span class="slider"></span></label>`;
            container.appendChild(div);
        });
    },

    toggleProductStock(productId, inStock) {
        DB.updateProduct(productId, { inStock });
        this.showToast(inStock ? '✅ Товар на витрине' : '⏸ Товар скрыт');
        this.renderVendorProducts();
    },

    editProduct(productId) {
        const p = DB.getProduct(productId);
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        content.innerHTML = `
            <div class="p-5">
                <div class="flex justify-between items-start mb-3"><h3 class="font-bold text-xl">Редактирование</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div>
                <div class="space-y-3">
                    <div><label class="text-sm text-gray-600">Название</label><input id="edit-prod-name" value="${p.name}" class="w-full mt-1 p-2 border rounded-lg"></div>
                    <div class="grid grid-cols-2 gap-2"><div><label class="text-sm text-gray-600">Цена (₽)</label><input id="edit-prod-price" type="number" value="${p.price}" class="w-full mt-1 p-2 border rounded-lg"></div><div><label class="text-sm text-gray-600">Единица</label><select id="edit-prod-unit" class="w-full mt-1 p-2 border rounded-lg">${['кг','л','шт','пучок'].map(u => `<option value="${u}" ${p.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div></div>
                    <div><label class="text-sm text-gray-600">Категория</label><select id="edit-prod-category" class="w-full mt-1 p-2 border rounded-lg">${DB.categories.map(c => `<option value="${c.id}" ${p.categoryId === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>
                    <div><label class="text-sm text-gray-600">Эмодзи</label><input id="edit-prod-emoji" value="${p.emoji}" class="w-full mt-1 p-2 border rounded-lg"></div>
                    <div><label class="text-sm text-gray-600">Описание</label><textarea id="edit-prod-desc" class="w-full mt-1 p-2 border rounded-lg" rows="2">${p.description || ''}</textarea></div>
                    <div><label class="text-sm text-gray-600">Фото</label><input id="edit-prod-photo" type="file" accept="image/*" class="w-full mt-1 p-2 border rounded-lg"></div>
                    <button onclick="app.saveEditProduct('${p.id}')" class="w-full bg-brand-600 text-white py-3 rounded-xl font-bold">Сохранить</button>
                </div>
            </div>`;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    },

    async saveEditProduct(productId) {
        const updates = {
            name: document.getElementById('edit-prod-name').value.trim(),
            price: parseFloat(document.getElementById('edit-prod-price').value),
            unit: document.getElementById('edit-prod-unit').value,
            categoryId: document.getElementById('edit-prod-category').value,
            emoji: document.getElementById('edit-prod-emoji').value || '📦',
            description: document.getElementById('edit-prod-desc').value,
        };
        const photoInput = document.getElementById('edit-prod-photo');
        if (photoInput.files[0]) updates.photo = await this.compressImage(photoInput.files[0]);
        DB.updateProduct(productId, updates);
        this.closeProductModal();
        this.renderVendorProducts();
        this.showToast('✅ Сохранено');
    },

    openAddProductModal() {
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        content.innerHTML = `
            <div class="p-5">
                <div class="flex justify-between items-start mb-3"><h3 class="font-bold text-xl">Новый товар</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div>
                <div class="space-y-3">
                    <div><label class="text-sm text-gray-600">Название</label><input id="new-prod-name" class="w-full mt-1 p-2 border rounded-lg" placeholder="Например: Сыр домашний"></div>
                    <div class="grid grid-cols-2 gap-2"><div><label class="text-sm text-gray-600">Цена (₽)</label><input id="new-prod-price" type="number" class="w-full mt-1 p-2 border rounded-lg" placeholder="500"></div><div><label class="text-sm text-gray-600">Единица</label><select id="new-prod-unit" class="w-full mt-1 p-2 border rounded-lg"><option value="кг">кг</option><option value="л">л</option><option value="шт">шт</option><option value="пучок">пучок</option></select></div></div>
                    <div><label class="text-sm text-gray-600">Категория</label><select id="new-prod-category" class="w-full mt-1 p-2 border rounded-lg">${DB.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select></div>
                    <div><label class="text-sm text-gray-600">Эмодзи</label><input id="new-prod-emoji" class="w-full mt-1 p-2 border rounded-lg" placeholder="🧀" value="📦"></div>
                    <div><label class="text-sm text-gray-600">Описание</label><textarea id="new-prod-desc" class="w-full mt-1 p-2 border rounded-lg" rows="2"></textarea></div>
                    <div><label class="text-sm text-gray-600">Фото</label><input id="new-prod-photo" type="file" accept="image/*" class="w-full mt-1 p-2 border rounded-lg"></div>
                    <button onclick="app.saveNewProduct()" class="w-full bg-brand-600 text-white py-3 rounded-xl font-bold">Добавить товар</button>
                </div>
            </div>`;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    },

    async saveNewProduct() {
        const name = document.getElementById('new-prod-name').value.trim();
        const price = parseFloat(document.getElementById('new-prod-price').value);
        const unit = document.getElementById('new-prod-unit').value;
        const categoryId = document.getElementById('new-prod-category').value;
        const emoji = document.getElementById('new-prod-emoji').value || '📦';
        const description = document.getElementById('new-prod-desc').value;
        const photoInput = document.getElementById('new-prod-photo');
        if (!name || isNaN(price)) { this.showToast('⚠️ Заполните название и цену'); return; }
        let photo = null;
        if (photoInput.files[0]) photo = await this.compressImage(photoInput.files[0]);
        DB.addProduct({ stallId: DB.currentVendorStallId, categoryId, name, price, unit, isWeighted: unit === 'кг' || unit === 'л', step: unit === 'кг' ? 0.5 : unit === 'л' ? 0.2 : 1, emoji, photo, description, inStock: true });
        this.closeProductModal();
        this.renderVendorProducts();
        this.showToast('✅ Товар добавлен');
    },

    compressImage(file) {
        return new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const maxW = 600;
                    const scale = Math.min(1, maxW / img.width);
                    canvas.width = img.width * scale;
                    canvas.height = img.height * scale;
                    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', 0.75));
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
    },

    // ---------- ИИ-ПОМОЩНИК ЛАВКИ ----------
    async callAI(payload) {
        if (this.aiBusy) return null;
        this.aiBusy = true;
        const preview = document.getElementById('ai-vendor-preview');
        preview.classList.remove('hidden');
        preview.innerHTML = '<div class="bg-white rounded-lg p-3 border border-brand-200 text-sm text-brand-700 animate-pulse">🤖 ИИ анализирует данные...</div>';
        try {
            const res = await fetch(AI_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const data = await res.json();
            if (!data.ok) throw new Error(data.error || 'Ошибка ИИ');
            return data.parsed;
        } catch (e) {
            console.error(e);
            preview.innerHTML = `<div class="bg-red-50 rounded-lg p-3 border border-red-200 text-sm text-red-700">⚠️ ${e.message}</div>`;
            return null;
        } finally { this.aiBusy = false; }
    },

    async processVendorAIRequest() {
        const input = document.getElementById('ai-vendor-input').value.trim();
        if (!input) return;
        const stallProducts = DB.getProductsByStall(DB.currentVendorStallId).map(p => ({ id: p.id, name: p.name, price: p.price, unit: p.unit }));
        const parsed = await this.callAI({ mode: 'text', text: input, stallProducts });
        if (!parsed || !parsed.actions) return;
        this.showAIPreview(parsed.actions);
    },

    async handleVendorPhotoUpload(input) {
        const file = input.files[0];
        if (!file) return;
        const dataUrl = await this.compressImage(file);
        const parsed = await this.callAI({ mode: 'vision', imageBase64: dataUrl });
        if (!parsed || !parsed.products) return;
        this.showImportPreview(parsed.products);
        input.value = '';
    },

    handleVendorFileUpload(input) {
        const file = input.files[0];
        if (!file) return;
        if (typeof XLSX === 'undefined') { this.showToast('⚠️ Библиотека Excel не загрузилась'); return; }
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const wb = XLSX.read(data, { type: 'array' });
                const sheet = wb.Sheets[wb.SheetNames[0]];
                const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
                const parsed = await this.callAI({ mode: 'file', fileRows: rows });
                if (!parsed || !parsed.products) return;
                this.showImportPreview(parsed.products);
            } catch (err) { this.showToast('⚠️ Ошибка чтения файла'); console.error(err); }
        };
        reader.readAsArrayBuffer(file);
        input.value = '';
    },

    showAIPreview(actions) {
        const preview = document.getElementById('ai-vendor-preview');
        preview.classList.remove('hidden');
        preview.innerHTML = `
            <div class="bg-white rounded-lg p-3 border border-brand-200">
                <div class="font-semibold text-sm mb-2">📋 ИИ понял ${actions.length} команд(ы):</div>
                <div class="space-y-1 text-sm max-h-48 overflow-y-auto">
                    ${actions.map(a => {
                        if (a.type === 'price') return `<div class="text-blue-700">💰 ${a.name} → ${a.value} ₽</div>`;
                        if (a.type === 'hide') return `<div class="text-orange-700">⏸ Скрыть: ${a.name}</div>`;
                        if (a.type === 'stock') return `<div class="text-green-700">✅ В наличии: ${a.name}</div>`;
                        if (a.type === 'add') return `<div class="text-green-700">➕ Новый: ${a.name} — ${a.price} ₽/${a.unit || 'кг'}</div>`;
                        return '';
                    }).join('')}
                </div>
                <button onclick="app.confirmAIChanges()" class="w-full mt-2 bg-brand-600 text-white py-2 rounded-lg text-sm font-semibold">Подтвердить и обновить витрину</button>
            </div>`;
        preview.dataset.actions = JSON.stringify(actions);
    },

    confirmAIChanges() {
        const preview = document.getElementById('ai-vendor-preview');
        const actions = JSON.parse(preview.dataset.actions || '[]');
        const stallId = DB.currentVendorStallId;
        actions.forEach(a => {
            const match = (name) => {
                const n = (name || '').toLowerCase().replace(/[^а-яa-zё]/gi, '');
                return DB.products.find(p => p.stallId === stallId && p.name.toLowerCase().replace(/[^а-яa-zё]/gi, '').includes(n));
            };
            if (a.type === 'price') { const p = match(a.name); if (p) DB.updateProduct(p.id, { price: a.value }); }
            if (a.type === 'hide') { const p = match(a.name); if (p) DB.updateProduct(p.id, { inStock: false }); }
            if (a.type === 'stock') { const p = match(a.name); if (p) DB.updateProduct(p.id, { inStock: true }); }
            if (a.type === 'add') {
                DB.addProduct({ stallId, categoryId: a.category || 'meat', name: a.name, price: a.price, unit: a.unit || 'кг', isWeighted: (a.unit || 'кг') !== 'шт', step: (a.unit || 'кг') === 'кг' ? 0.5 : 1, emoji: a.emoji || '📦', photo: null, description: '', inStock: true });
            }
        });
        preview.classList.add('hidden');
        document.getElementById('ai-vendor-input').value = '';
        this.renderVendorProducts();
        this.showToast('✅ Витрина обновлена');
    },

    showImportPreview(products) {
        const preview = document.getElementById('ai-vendor-preview');
        preview.classList.remove('hidden');
        preview.innerHTML = `
            <div class="bg-white rounded-lg p-3 border border-brand-200">
                <div class="font-semibold text-sm mb-2">📊 ИИ нашёл ${products.length} товаров:</div>
                <div class="max-h-48 overflow-y-auto text-xs space-y-1">
                    ${products.map(p => `<div class="flex justify-between border-b border-gray-100 py-1"><span>${p.emoji || '📦'} ${p.name}</span><span class="font-bold text-brand-700">${p.price} ₽/${p.unit || 'кг'}</span></div>`).join('')}
                </div>
                <button onclick="app.importProducts()" class="w-full mt-2 bg-brand-600 text-white py-2 rounded-lg text-sm font-semibold">Добавить все на витрину</button>
            </div>`;
        preview.dataset.products = JSON.stringify(products);
    },

    importProducts() {
        const preview = document.getElementById('ai-vendor-preview');
        const products = JSON.parse(preview.dataset.products || '[]');
        const stallId = DB.currentVendorStallId;
        products.forEach(p => {
            const existing = DB.products.find(pr => pr.stallId === stallId && pr.name.toLowerCase().includes(p.name.toLowerCase()));
            if (existing) DB.updateProduct(existing.id, { price: p.price, inStock: true });
            else DB.addProduct({ stallId, categoryId: p.category || 'meat', name: p.name, price: p.price, unit: p.unit || 'кг', isWeighted: (p.unit || 'кг') !== 'шт', step: (p.unit || 'кг') === 'кг' ? 0.5 : 1, emoji: p.emoji || '📦', photo: null, description: 'Добавлено ИИ', inStock: true });
        });
        preview.classList.add('hidden');
        this.renderVendorProducts();
        this.showToast(`✅ Импортировано ${products.length} товаров`);
    },

    // ---------- СУПЕРАДМИН ----------
    renderAdmin() {
        const stats = DB.getAdminStats();
        document.getElementById('admin-gmv').textContent = stats.gmv + ' ₽';
        document.getElementById('admin-profit').textContent = stats.profit + ' ₽';
        document.getElementById('admin-commission').value = DB.settings.commissionPercent;
        document.getElementById('admin-reserve').value = DB.settings.reservePercent;
        document.getElementById('admin-delivery').value = DB.settings.deliveryFee;
        document.getElementById('admin-free-delivery').value = DB.settings.freeDeliveryThreshold;
        const payoutsDiv = document.getElementById('admin-payouts-list');
        payoutsDiv.innerHTML = '';
        if (stats.payouts.length === 0) payoutsDiv.innerHTML = '<p class="text-sm text-gray-400">Нет выплат</p>';
        else stats.payouts.forEach(p => {
            const div = document.createElement('div');
            div.className = 'flex justify-between items-center bg-gray-50 rounded-lg p-2 text-sm';
            div.innerHTML = `<span>${p.stallName}</span><span class="font-bold">${p.amount} ₽</span>`;
            payoutsDiv.appendChild(div);
        });
    },

    saveAdminSettings() {
        DB.settings.commissionPercent = parseFloat(document.getElementById('admin-commission').value) || 15;
        DB.settings.reservePercent = parseFloat(document.getElementById('admin-reserve').value) || 10;
        DB.settings.deliveryFee = parseFloat(document.getElementById('admin-delivery').value) || 149;
        DB.settings.freeDeliveryThreshold = parseFloat(document.getElementById('admin-free-delivery').value) || 3500;
        DB.save(DB_KEYS.SETTINGS, DB.settings);
        this.showToast('✅ Настройки сохранены');
        this.renderAdmin();
    },

    // ---------- TOASTS ----------
    showToast(message) {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 2500);
    }
};

document.addEventListener('DOMContentLoaded', () => app.init());
