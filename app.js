const AI_ENDPOINT = '/api/ai';

const app = {
    ymap: null,
    marketPlacemarks: [],
    aiBusy: false,
    chatHistory: [],
    mapExpanded: false,
    currentSearch: '',
    cartSteppers: {},

    init() {
        this.chatHistory = [{
            role: 'assistant',
            text: 'Привет! 👋 Я ваш ИИ-помощник. Пришлите фото ценника, прайс из 1С/Excel или просто напишите, что поменять по ценам и наличию.'
        }];
        this.initMap();
        this.renderPromo();
        this.renderCategories();
        this.renderProducts();
        this.renderStalls();
        this.renderVendorStallSelector();
        this.renderVendorProducts();
        this.renderChat();
        this.renderPickerOrders();
        this.renderAdmin();
        this.updateCartBadge();
        this.updateHeaderMarket();
        document.getElementById('header-market-btn').onclick = () => this.openMarketPicker();
    },

    // ===== КАРТА =====
    initMap() {
        if (typeof ymaps === 'undefined') { console.warn('Яндекс Карты не загружены'); return; }
        ymaps.ready(() => {
            this.ymap = new ymaps.Map('yandex-map', { center: [55.72, 52.35], zoom: 12, controls: ['zoomControl'] });
            this.renderMapPlacemarks();
        });
    },
    renderMapPlacemarks() {
        if (!this.ymap) return;
        this.marketPlacemarks.forEach(p => this.ymap.geoObjects.remove(p));
        this.marketPlacemarks = [];
        DB.markets.forEach(m => {
            const color = m.status === 'open' ? '#10b981' : '#9ca3af';
            const pm = new ymaps.Placemark(m.coords, {
                balloonContentHeader: m.name,
                balloonContentBody: m.description + '<br><b>' + m.deliveryTime + '</b>',
                hintContent: m.name
            }, { preset: 'islands#circleDotIcon', iconColor: color });
            pm.events.add('click', () => {
                if (m.status === 'open') this.selectMarket(m.id);
                else this.showToast('⏳ ' + m.name + ' скоро откроется');
            });
            this.ymap.geoObjects.add(pm);
            this.marketPlacemarks.push(pm);
        });
    },
    toggleMapExpand() {
        this.mapExpanded = !this.mapExpanded;
        const wrapper = document.getElementById('map-wrapper');
        const text = document.getElementById('map-expand-text');
        const icon = document.getElementById('map-expand-icon');
        if (this.mapExpanded) {
            wrapper.style.height = '300px';
            text.textContent = 'Свернуть карту';
            icon.style.transform = 'rotate(180deg)';
        } else {
            wrapper.style.height = '140px';
            text.textContent = 'Развернуть карту';
            icon.style.transform = 'rotate(0deg)';
        }
        if (this.ymap) setTimeout(() => this.ymap.container.fitToViewport(), 350);
    },

    // ===== ЭКРАНЫ =====
    showScreen(id) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        const t = document.getElementById(id);
        if (t) t.classList.add('active');
        document.querySelectorAll('.nav-btn').forEach(b => { b.classList.remove('active'); b.classList.add('text-gray-400'); });
        const ab = document.querySelector(`.nav-btn[data-screen="${id}"]`);
        if (ab) { ab.classList.add('active'); ab.classList.remove('text-gray-400'); }
        if (id === 'screen-cart') this.renderCart();
        if (id === 'screen-picker') this.renderPickerOrders();
        if (id === 'screen-vendor') { this.renderVendorStallSelector(); this.renderVendorProducts(); }
        if (id === 'screen-admin') this.renderAdmin();
        window.scrollTo(0, 0);
    },

    // ===== ВИТРИНА =====
    renderPromo() {},

    renderCategories() {
        const c = document.getElementById('categories-grid');
        if (!c) return;
        c.innerHTML = '';
        DB.categories.forEach(cat => {
            const count = DB.getProductsByCategory(cat.id, DB.currentMarketId).length;
            const div = document.createElement('div');
            div.className = 'category-tile';
            div.onclick = () => this.filterByCategory(cat.id);
            div.innerHTML = `<div class="cat-emoji">${cat.emoji}</div><div class="cat-name">${cat.name}</div><div class="cat-count">${count} тов.</div>`;
            c.appendChild(div);
        });
        const allDiv = document.createElement('div');
        allDiv.className = 'category-tile cat-all';
        allDiv.onclick = () => this.renderProducts();
        allDiv.innerHTML = `<div class="cat-emoji">🛍️</div><div class="cat-name">Все товары</div><div class="cat-count">${DB.getAvailableProducts(DB.currentMarketId).length} тов.</div>`;
        c.appendChild(allDiv);
    },

    filterByCategory(catId) {
        const products = DB.getProductsByCategory(catId, DB.currentMarketId);
        const c = document.getElementById('products-grid');
        c.innerHTML = '';
        const h3 = document.querySelector('#buyer-categories-view > div:last-child > h3');
        if (h3) h3.textContent = DB.getCategory(catId).name;
        if (products.length === 0) { c.innerHTML = '<p class="col-span-2 text-center text-gray-400 py-8 text-sm">Нет товаров</p>'; return; }
        products.forEach(p => c.appendChild(this.createProductCard(p)));
    },

    renderProducts() {
        const c = document.getElementById('products-grid');
        if (!c) return;
        c.innerHTML = '';
        const h3 = document.querySelector('#buyer-categories-view > div:last-child > h3');
        if (h3) h3.textContent = 'Свежее сегодня';
        const products = DB.getAvailableProducts(DB.currentMarketId).slice(0, 12);
        if (products.length === 0) { c.innerHTML = '<p class="col-span-2 text-center text-gray-400 py-8 text-sm">Товары скоро появятся</p>'; return; }
        products.forEach(p => c.appendChild(this.createProductCard(p)));
    },

    createProductCard(p) {
        const stall = DB.getStall(p.stallId);
        const cat = DB.getCategory(p.categoryId);
        const div = document.createElement('div');
        div.className = 'product-card';
        const inCart = DB.cart.find(i => i.productId === p.id);
        const displayWeight = inCart ? inCart.weight : p.step;

        div.innerHTML = `
            <div class="product-media cat-${cat ? cat.id : 'default'}" onclick="app.openProductModal('${p.id}')">
                ${p.photo ? `<img src="${p.photo}">` : p.emoji}
                ${p.isWeighted ? '<div class="badge-weight">Весовой ±10%</div>' : ''}
                <div class="unit-tag">${p.unit}</div>
            </div>
            <div class="product-body">
                <div class="product-shop" onclick="event.stopPropagation(); app.showStallProducts('${p.stallId}')">${stall ? 'Прилавок ' + stall.number + ' • ' + stall.owner : ''}</div>
                <div class="product-name" onclick="app.openProductModal('${p.id}')">${p.name}</div>
                <div class="product-step">за ${p.step} ${p.unit}</div>
                <div class="product-foot">
                    ${inCart ? this.renderStepperHTML(p.id, inCart.weight) : this.renderPricePillHTML(p.id, p.price * p.step)}
                </div>
            </div>`;
        return div;
    },

    renderPricePillHTML(pid, price) {
        return `<div class="price-pill"><span class="price-val">${Math.round(price)} ₽</span><button class="add-btn" onclick="event.stopPropagation(); app.addToCart('${pid}', ${DB.getProduct(pid).step})">+</button></div>`;
    },

    renderStepperHTML(pid, weight) {
        const p = DB.getProduct(pid);
        return `<div class="stepper"><button class="step-btn" onclick="event.stopPropagation(); app.changeCartWeight('${pid}', -${p.step})">−</button><span class="step-val">${weight} ${p.unit}</span><button class="step-btn" onclick="event.stopPropagation(); app.changeCartWeight('${pid}', ${p.step})">+</button></div>`;
    },

    renderStalls() {
        const c = document.getElementById('buyer-stalls-view');
        if (!c) return;
        c.innerHTML = '';
        const stalls = DB.getStallsByMarket(DB.currentMarketId);
        if (stalls.length === 0) { c.innerHTML = '<p class="text-center text-gray-400 py-8 text-sm">Прилавки скоро появятся</p>'; return; }
        stalls.forEach(s => {
            const products = DB.getProductsByStall(s.id).filter(p => p.inStock);
            const div = document.createElement('div');
            div.className = 'stall-card';
            div.innerHTML = `
                <div class="flex items-start justify-between mb-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <div class="stall-avatar">${s.photo ? `<img src="${s.photo}">` : '🧑‍🌾'}</div>
                        <div class="min-w-0">
                            <div class="font-bold text-sm text-gray-900 truncate">${s.name}</div>
                            <div class="text-[11px] text-gray-500">Прилавок ${s.number} • ${s.owner}</div>
                        </div>
                    </div>
                    <div class="rating-pill flex-shrink-0">★ ${s.rating}</div>
                </div>
                <p class="text-[11px] text-gray-600 mb-2 line-clamp-2">${s.description}</p>
                <div class="flex gap-2 overflow-x-auto pb-2">
                    ${products.slice(0,5).map(p => `<div class="flex-shrink-0 w-16 bg-gray-50 rounded-lg p-1.5 text-center cursor-pointer" onclick="app.openProductModal('${p.id}')"><div class="text-xl mb-0.5">${p.photo ? `<img src="${p.photo}" class="w-8 h-8 rounded object-cover mx-auto">` : p.emoji}</div><div class="text-[10px] font-semibold truncate">${p.name}</div><div class="text-[10px] text-brand-700 font-bold">${p.price} ₽</div></div>`).join('')}
                </div>
                <button onclick="app.showStallProducts('${s.id}')" class="w-full mt-2 bg-brand-50 text-brand-700 py-1.5 rounded-lg text-[11px] font-bold hover:bg-brand-100">Все товары (${products.length}) →</button>`;
            c.appendChild(div);
        });
    },

    showStallProducts(stallId) {
        const stall = DB.getStall(stallId);
        const products = DB.getProductsByStall(stallId).filter(p => p.inStock);
        const c = document.getElementById('products-grid');
        c.innerHTML = '';
        const h3 = document.querySelector('#buyer-categories-view > div:last-child > h3');
        if (h3) h3.textContent = stall.name;
        products.forEach(p => c.appendChild(this.createProductCard(p)));
        this.switchBuyerTab('categories');
    },

    switchBuyerTab(tab) {
        const catView = document.getElementById('buyer-categories-view');
        const stallView = document.getElementById('buyer-stalls-view');
        const tabCat = document.getElementById('tab-categories');
        const tabStall = document.getElementById('tab-stalls');
        if (tab === 'categories') {
            catView.classList.remove('hidden'); stallView.classList.add('hidden');
            tabCat.className = 'tab-btn flex-1 py-2 text-xs font-bold rounded-lg bg-brand-500 text-white';
            tabStall.className = 'tab-btn flex-1 py-2 text-xs font-bold rounded-lg text-gray-500';
        } else {
            catView.classList.add('hidden'); stallView.classList.remove('hidden');
            tabStall.className = 'tab-btn flex-1 py-2 text-xs font-bold rounded-lg bg-brand-500 text-white';
            tabCat.className = 'tab-btn flex-1 py-2 text-xs font-bold rounded-lg text-gray-500';
        }
    },

    handleSearch(q) {
        this.currentSearch = q.trim().toLowerCase();
        const dd = document.getElementById('search-dropdown');
        if (!this.currentSearch) { dd.classList.add('hidden'); dd.innerHTML = ''; return; }
        const results = DB.getAvailableProducts(DB.currentMarketId).filter(p => p.name.toLowerCase().includes(this.currentSearch)).slice(0, 6);
        if (results.length === 0) { dd.classList.add('hidden'); return; }
        dd.classList.remove('hidden');
        dd.innerHTML = results.map(p => {
            const stall = DB.getStall(p.stallId);
            return `<div class="flex items-center gap-2 p-2 hover:bg-gray-50 cursor-pointer border-b border-gray-50 last:border-0" onclick="app.openProductModal('${p.id}'); document.getElementById('search-dropdown').classList.add('hidden');">
                <div class="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-xl flex-shrink-0">${p.photo ? `<img src="${p.photo}" class="w-full h-full object-cover rounded-lg">` : p.emoji}</div>
                <div class="flex-1 min-w-0">
                    <div class="text-xs font-semibold truncate">${p.name}</div>
                    <div class="text-[10px] text-gray-500 truncate">${stall ? stall.name : ''}</div>
                </div>
                <div class="text-xs font-bold text-brand-700">${p.price} ₽/${p.unit}</div>
            </div>`;
        }).join('');
    },

    // ===== РЫНОК =====
    selectMarket(id) {
        const m = DB.getMarket(id);
        if (!m) return;
        if (m.status !== 'open') { this.showToast('⏳ Этот рынок скоро откроется'); return; }
        DB.currentMarketId = id;
        DB.save(DB_KEYS.CURRENT_MARKET, id);
        this.updateHeaderMarket();
        this.renderCategories();
        this.renderProducts();
        this.renderStalls();
        if (this.ymap) this.ymap.setCenter(m.coords, 14, { duration: 300 });
        this.showToast('📍 ' + m.name);
    },
    updateHeaderMarket() {
        const m = DB.getCurrentMarket();
        if (!m) return;
        document.getElementById('header-market-name').textContent = m.name;
        document.getElementById('map-delivery-time').textContent = m.deliveryTime;
        const st = document.getElementById('map-market-status');
        st.textContent = m.status === 'open' ? 'Открыт' : 'Скоро';
        st.className = m.status === 'open' ? 'bg-green-100 text-green-700 text-[10px] font-bold px-2 py-1 rounded-full' : 'bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-1 rounded-full';
    },
    openMarketPicker() {
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        content.innerHTML = `
            <div class="p-4">
                <div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Выберите рынок</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div>
                <div class="space-y-2">
                    ${DB.markets.map(m => `<button onclick="app.pickMarketFromModal('${m.id}')" class="w-full text-left p-3 rounded-xl border ${m.id === DB.currentMarketId ? 'border-brand-500 bg-brand-50' : 'border-gray-200 bg-white'} ${m.status === 'open' ? '' : 'opacity-60'}">
                        <div class="flex items-center justify-between"><span class="font-semibold text-sm">${m.name}</span><span class="text-[10px] ${m.status === 'open' ? 'text-green-600' : 'text-amber-600'} font-bold">${m.status === 'open' ? m.deliveryTime : 'Скоро'}</span></div>
                        <div class="text-[11px] text-gray-500 mt-0.5">${m.address}</div>
                    </button>`).join('')}
                </div>
            </div>`;
        modal.classList.remove('hidden'); modal.classList.add('flex');
    },
    pickMarketFromModal(id) { this.closeProductModal(); this.selectMarket(id); },

    // ===== МОДАЛКА ТОВАРА =====
    openProductModal(pid) {
        const p = DB.getProduct(pid);
        if (!p) return;
        const stall = DB.getStall(p.stallId);
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        const isMeat = p.categoryId === 'meat';
        const cuttingOptions = isMeat ? `<div class="mt-3"><label class="text-xs font-bold text-gray-700">Разделка:</label><div class="grid grid-cols-3 gap-2 mt-1.5">
            <label class="border rounded-lg p-2 text-center cursor-pointer has-[:checked]:bg-brand-50 has-[:checked]:border-brand-500"><input type="radio" name="cutting" value="whole" checked class="hidden"><div class="text-[11px]">Целым куском</div></label>
            <label class="border rounded-lg p-2 text-center cursor-pointer has-[:checked]:bg-brand-50 has-[:checked]:border-brand-500"><input type="radio" name="cutting" value="steak" class="hidden"><div class="text-[11px]">На стейки</div></label>
            <label class="border rounded-lg p-2 text-center cursor-pointer has-[:checked]:bg-brand-50 has-[:checked]:border-brand-500"><input type="radio" name="cutting" value="mince" class="hidden"><div class="text-[11px]">На фарш</div></label>
        </div></div>` : '';
        content.innerHTML = `
            <div class="p-4">
                <div class="flex justify-between items-start mb-2"><div><h3 class="font-extrabold text-lg">${p.name}</h3><p class="text-xs text-gray-500">${stall ? stall.name : ''}</p></div><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div>
                <div class="h-44 bg-gray-100 rounded-2xl flex items-center justify-center text-6xl mb-2 overflow-hidden">${p.photo ? `<img src="${p.photo}" class="w-full h-full object-cover">` : p.emoji}</div>
                <p class="text-xs text-gray-600 mb-2">${p.description || ''}</p>
                <div class="text-xl font-extrabold text-brand-700 mb-2">${p.price} ₽/${p.unit}</div>
                ${cuttingOptions}
                <div class="mt-3"><label class="text-xs font-bold text-gray-700">Количество:</label>
                    <div class="weight-control mt-1.5"><button class="weight-btn" onclick="app.changeModalWeight(-${p.step})">−</button><span id="modal-weight" class="font-extrabold text-sm">${p.step} ${p.unit}</span><button class="weight-btn" onclick="app.changeModalWeight(${p.step})">+</button></div>
                </div>
                <div class="bg-orange-50 border border-orange-100 rounded-lg p-2 mt-3 text-[11px] text-orange-800">⚖️ Точный вес может отличаться на ±10%. Неизрасходованный резерв вернётся на карту автоматически.</div>
                <button onclick="app.addToCartFromModal('${p.id}')" class="btn-primary w-full mt-3 py-3 text-sm">Добавить в корзину</button>
            </div>`;
        modal.classList.remove('hidden'); modal.classList.add('flex');
        modal.dataset.productId = pid; modal.dataset.currentWeight = p.step;
    },
    closeProductModal() { const m = document.getElementById('product-modal'); m.classList.add('hidden'); m.classList.remove('flex'); },
    changeModalWeight(delta) {
        const m = document.getElementById('product-modal');
        let w = parseFloat(m.dataset.currentWeight) + delta;
        if (w < 0.1) w = 0.1;
        w = Math.round(w * 100) / 100;
        m.dataset.currentWeight = w;
        const p = DB.getProduct(m.dataset.productId);
        document.getElementById('modal-weight').textContent = w + ' ' + p.unit;
    },
    addToCartFromModal(pid) {
        const m = document.getElementById('product-modal');
        this.addToCart(pid, parseFloat(m.dataset.currentWeight));
        this.closeProductModal();
    },

    // ===== КОРЗИНА =====
    addToCart(pid, weight) {
        const ex = DB.cart.find(i => i.productId === pid);
        if (ex) { ex.weight += weight; ex.quantity += 1; }
        else DB.cart.push({ productId: pid, weight, quantity: 1 });
        DB.saveCart(); this.updateCartBadge(); this.showToast('✅ Добавлено');
        if (document.getElementById('screen-buyer').classList.contains('active')) this.renderProducts();
    },
    removeFromCart(pid) { DB.cart = DB.cart.filter(i => i.productId !== pid); DB.saveCart(); this.updateCartBadge(); this.renderCart(); this.renderProducts(); },
    changeCartWeight(pid, delta) {
        const item = DB.cart.find(i => i.productId === pid);
        if (!item) return;
        const p = DB.getProduct(pid);
        item.weight = Math.round((item.weight + delta) * 100) / 100;
        if (item.weight < p.step) { this.removeFromCart(pid); return; }
        DB.saveCart(); this.renderCart(); this.updateCartBadge(); this.renderProducts();
    },
    updateCartBadge() {
        const b = document.getElementById('cart-badge');
        const count = DB.cart.reduce((s, i) => s + i.quantity, 0);
        if (count > 0) { b.textContent = count; b.classList.remove('hidden'); }
        else b.classList.add('hidden');
    },
    renderCart() {
        const c = document.getElementById('cart-items');
        const empty = document.getElementById('cart-empty');
        const sum = document.getElementById('cart-summary');
        const pay = document.getElementById('cart-pay-btn');
        const chef = document.getElementById('ai-chef-block');
        c.innerHTML = '';
        if (DB.cart.length === 0) {
            empty.classList.remove('hidden'); sum.classList.add('hidden'); pay.classList.add('hidden'); chef.classList.add('hidden'); return;
        }
        empty.classList.add('hidden'); sum.classList.remove('hidden'); pay.classList.remove('hidden');
        let sub = 0, wsub = 0;
        DB.cart.forEach(item => {
            const p = DB.getProduct(item.productId);
            if (!p) return;
            const stall = DB.getStall(p.stallId);
            const t = p.price * item.weight;
            sub += t; if (p.isWeighted) wsub += t;
            const div = document.createElement('div');
            div.className = 'cart-row flex items-center gap-2';
            div.innerHTML = `
                <div class="w-14 h-14 bg-gray-50 rounded-xl flex items-center justify-center text-2xl flex-shrink-0">${p.photo ? `<img src="${p.photo}" class="w-full h-full object-cover rounded-xl">` : p.emoji}</div>
                <div class="flex-1 min-w-0"><div class="font-semibold text-sm truncate">${p.name}</div><div class="text-[10px] text-gray-500">${stall ? stall.name : ''}</div><div class="text-brand-700 font-extrabold text-sm mt-0.5">${t.toFixed(0)} ₽</div></div>
                <div class="flex flex-col items-end gap-1"><button onclick="app.removeFromCart('${p.id}')" class="text-gray-400 text-xs">✕</button><div class="weight-control"><button class="weight-btn" onclick="app.changeCartWeight('${p.id}', -${p.step})">−</button><span class="text-[10px] font-bold px-1.5">${item.weight} ${p.unit}</span><button class="weight-btn" onclick="app.changeCartWeight('${p.id}', ${p.step})">+</button></div></div>`;
            c.appendChild(div);
        });
        const reserve = Math.round(wsub * DB.settings.reservePercent / 100);
        const delivery = sub >= DB.settings.freeDeliveryThreshold ? 0 : DB.settings.deliveryFee;
        const total = sub + reserve + DB.settings.assemblyFee + delivery;
        document.getElementById('cart-subtotal').textContent = Math.round(sub) + ' ₽';
        document.getElementById('cart-reserve').textContent = reserve + ' ₽';
        document.getElementById('cart-delivery').textContent = delivery === 0 ? 'Бесплатно' : delivery + ' ₽';
        document.getElementById('cart-total').textContent = Math.round(total) + ' ₽';
        this.renderAIChef(DB.cart);
    },

    async renderAIChef(cart) {
        const block = document.getElementById('ai-chef-block');
        const rd = document.getElementById('ai-chef-recipes');
        rd.innerHTML = '';
        if (cart.length < 2) { block.classList.add('hidden'); return; }
        block.classList.remove('hidden');
        rd.innerHTML = '<div class="text-xs text-purple-700 animate-pulse">🤖 ИИ-шеф думает...</div>';
        const items = cart.map(i => { const p = DB.getProduct(i.productId); return p ? `${p.name} (${i.weight} ${p.unit})` : ''; }).filter(Boolean);
        try {
            const res = await fetch(AI_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'chef', items }) });
            const data = await res.json();
            const recipes = data.parsed?.recipes || [];
            if (!recipes.length) throw new Error('empty');
            rd.innerHTML = '';
            recipes.slice(0, 2).forEach(r => {
                const div = document.createElement('div');
                div.className = 'chef-card';
                const missing = (r.missing || []).map(m => typeof m === 'string' ? m : m.name).filter(Boolean);
                div.innerHTML = `<div class="font-bold text-sm">${r.name}</div><div class="text-[10px] text-gray-500">⏱ ${r.time || ''}</div>${missing.length ? `<div class="mt-1.5 text-[11px] text-purple-700">Не хватает: ${missing.join(', ')} <button onclick="app.addMissingToCart('${encodeURIComponent(missing.join('|'))}')" class="ml-1 bg-purple-600 text-white px-2 py-0.5 rounded text-[10px] font-bold">+ Добавить</button></div>` : ''}`;
                rd.appendChild(div);
            });
        } catch (e) { rd.innerHTML = ''; this.renderAIChefFallback(cart, rd); }
    },
    renderAIChefFallback(cart, rd) {
        const ids = cart.map(i => i.productId);
        const has = (cat) => ids.some(id => DB.getProduct(id)?.categoryId === cat);
        const recipes = [];
        if (has('meat') && has('vegs')) recipes.push({ name: '🥘 Стейк с овощами гриль', time: '25 мин' });
        if (has('dairy') && has('vegs')) recipes.push({ name: '🥗 Сырный салат с томатами', time: '10 мин' });
        if (has('meat')) recipes.push({ name: '🍲 Фарш с картошкой', time: '40 мин' });
        if (!recipes.length) recipes.push({ name: '🍳 Завтрак из ваших продуктов', time: '15 мин' });
        recipes.slice(0, 2).forEach(r => {
            const div = document.createElement('div');
            div.className = 'chef-card';
            div.innerHTML = `<div class="font-bold text-sm">${r.name}</div><div class="text-[10px] text-gray-500">⏱ ${r.time}</div>`;
            rd.appendChild(div);
        });
    },
    addMissingToCart(names) {
        const list = decodeURIComponent(names).split('|');
        let added = 0;
        list.forEach(n => { const p = DB.products.find(pr => pr.inStock && pr.name.toLowerCase().includes(n.toLowerCase().trim())); if (p) { this.addToCart(p.id, p.step); added++; } });
        this.showToast(added ? `🛒 Добавлено: ${added}` : '⚠️ Не нашёл');
    },

    // ===== ОПЛАТА =====
    processPayment() {
        if (DB.cart.length === 0) return;
        let sub = 0, wsub = 0;
        const items = DB.cart.map(item => {
            const p = DB.getProduct(item.productId);
            const t = p.price * item.weight;
            sub += t; if (p.isWeighted) wsub += t;
            return { productId: item.productId, quantity: item.quantity, weight: item.weight, actualWeight: null };
        });
        const reserve = Math.round(wsub * DB.settings.reservePercent / 100);
        const delivery = sub >= DB.settings.freeDeliveryThreshold ? 0 : DB.settings.deliveryFee;
        const total = Math.round(sub + reserve + DB.settings.assemblyFee + delivery);
        const order = { status: 'new', customer: { name: 'Вы (демо)', phone: '+7 (___) ___-__-__', address: 'Набережные Челны, пр. Московский, 89' }, items, subtotal: Math.round(sub), reserve, total, actualTotal: null, refund: null };
        DB.addOrder(order); DB.clearCart(); this.updateCartBadge(); this.showOrderStatus(order); this.showToast('✅ Заказ оплачен!');
    },
    showOrderStatus(order) {
        this.showScreen('screen-order-status');
        const c = document.getElementById('order-status-content');
        c.innerHTML = `
            <div class="bg-white rounded-2xl border border-gray-100 p-3 shadow-sm">
                <div class="flex items-center justify-between mb-2"><div class="font-extrabold">Заказ ${order.id}</div><span class="bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-1 rounded-full">Новый</span></div>
                <div class="space-y-1.5 text-xs">${order.items.map(i => { const p = DB.getProduct(i.productId); return `<div class="flex justify-between"><span>${p.name} × ${i.weight} ${p.unit}</span><span class="font-bold">${Math.round(p.price * i.weight)} ₽</span></div>`; }).join('')}</div>
                <div class="border-t mt-2 pt-2 space-y-1 text-xs">
                    <div class="flex justify-between"><span>Товары</span><span>${order.subtotal} ₽</span></div>
                    <div class="flex justify-between text-orange-600"><span>Резерв (+${DB.settings.reservePercent}%)</span><span>${order.reserve} ₽</span></div>
                    <div class="flex justify-between"><span>Сборка</span><span>${DB.settings.assemblyFee} ₽</span></div>
                    <div class="flex justify-between font-extrabold text-base pt-1 border-t"><span>Оплачено</span><span>${order.total} ₽</span></div>
                </div>
                <div class="mt-3 bg-green-50 border border-green-100 rounded-lg p-2 text-[11px] text-green-800">⏳ Сборщик взвесит товары. Точная сумма и возврат появятся здесь.</div>
            </div>
            <button onclick="app.showScreen('screen-buyer')" class="btn-primary w-full py-3 text-sm">Вернуться к покупкам</button>`;
    },

    // ===== СБОРЩИК =====
    renderPickerOrders() {
        const c = document.getElementById('picker-orders-list');
        if (!c) return;
        c.innerHTML = '';
        if (DB.orders.length === 0) { c.innerHTML = '<p class="text-center text-gray-400 py-8 text-sm">Нет заказов</p>'; return; }
        DB.orders.forEach(order => {
            const labels = { new: 'Новый', weighed: 'Взвешен', delivered: 'Передан курьеру' };
            const colors = { new: 'bg-amber-100 text-amber-700', weighed: 'bg-blue-100 text-blue-700', delivered: 'bg-green-100 text-green-700' };
            const byStall = {};
            order.items.forEach(item => { const p = DB.getProduct(item.productId); if (!p) return; if (!byStall[p.stallId]) byStall[p.stallId] = []; byStall[p.stallId].push({ item, product: p }); });
            const div = document.createElement('div');
            div.className = 'bg-white rounded-2xl border border-gray-100 p-3 shadow-sm';
            div.innerHTML = `
                <div class="flex items-center justify-between mb-2"><div><div class="font-extrabold text-sm">${order.id}</div><div class="text-[10px] text-gray-500">${order.customer.name} • ${order.customer.address}</div></div><span class="${colors[order.status]} text-[10px] font-bold px-2 py-1 rounded-full">${labels[order.status]}</span></div>
                <div class="space-y-2">${Object.keys(byStall).map(sid => { const s = DB.getStall(sid); return `<div class="bg-gray-50 rounded-xl p-2"><div class="text-[10px] font-bold text-gray-700 mb-1.5">🏪 Прилавок ${s.number} • ${s.name}</div>${byStall[sid].map(({ item, product: p }) => `<div class="flex items-center gap-1.5 mb-1.5"><span class="text-lg">${p.emoji}</span><div class="flex-1 min-w-0"><div class="text-xs font-semibold truncate">${p.name}</div><div class="text-[10px] text-gray-500">Заказано: ${item.weight} ${p.unit}</div></div>${p.isWeighted ? `<input type="number" step="0.1" value="${item.actualWeight || item.weight}" onchange="app.updateOrderItemWeight('${order.id}', '${p.id}', this.value)" class="w-16 p-1 border rounded text-xs text-right"><span class="text-[10px] text-gray-500">${p.unit}</span>` : `<span class="text-xs font-bold">${item.weight} ${p.unit}</span>`}</div>`).join('')}</div>`; }).join('')}</div>
                ${order.refund !== null ? `<div class="mt-2 bg-green-50 border border-green-100 rounded-lg p-2 text-xs"><div class="font-bold text-green-800">💰 Возврат: ${order.refund} ₽</div><div class="text-[10px] text-green-700">Точная сумма: ${order.actualTotal} ₽ (из ${order.total} ₽)</div></div>` : ''}
                <div class="flex gap-1.5 mt-2">${order.status === 'new' ? `<button onclick="app.changeOrderStatus('${order.id}', 'weighed')" class="flex-1 bg-blue-600 text-white py-2 rounded-lg text-[11px] font-bold">Взвешен и собран</button>` : ''}${order.status === 'weighed' ? `<button onclick="app.changeOrderStatus('${order.id}', 'delivered')" class="flex-1 bg-green-600 text-white py-2 rounded-lg text-[11px] font-bold">Передан курьеру</button>` : ''}${order.status === 'delivered' ? `<span class="flex-1 text-center text-green-600 font-bold py-2 text-xs">✅ Выполнен</span>` : ''}</div>`;
            c.appendChild(div);
        });
    },
    updateOrderItemWeight(oid, pid, val) {
        const order = DB.orders.find(o => o.id === oid); if (!order) return;
        const item = order.items.find(i => i.productId === pid); if (!item) return;
        const p = DB.getProduct(pid);
        const w = parseFloat(val); if (isNaN(w) || w < 0) return;
        item.actualWeight = w;
        let asub = 0; order.items.forEach(i => { const pr = DB.getProduct(i.productId); asub += pr.price * (i.actualWeight || i.weight); });
        const ares = Math.round(asub * DB.settings.reservePercent / 100);
        const adel = asub >= DB.settings.freeDeliveryThreshold ? 0 : DB.settings.deliveryFee;
        const atot = Math.round(asub + ares + DB.settings.assemblyFee + adel);
        const ref = Math.max(0, order.total - atot);
        order.actualTotal = atot; order.refund = ref;
        DB.updateOrder(oid, { actualTotal: atot, refund: ref });
        this.showToast(`⚖️ ${p.name}: ${w} ${p.unit}`);
        this.renderPickerOrders();
    },
    changeOrderStatus(oid, status) { DB.updateOrder(oid, { status }); this.showToast('✅ Статус обновлён'); this.renderPickerOrders(); },

    // ===== ЛАВКА =====
    renderVendorStallSelector() {
        const s = document.getElementById('vendor-stall-selector');
        if (!s) return;
        s.innerHTML = '';
        DB.stalls.forEach(st => {
            const o = document.createElement('option');
            o.value = st.id; o.textContent = `Прилавок ${st.number} • ${st.name}`;
            if (st.id === DB.currentVendorStallId) o.selected = true;
            s.appendChild(o);
        });
    },
    switchVendorStall(id) { DB.currentVendorStallId = id; DB.save(DB_KEYS.CURRENT_VENDOR, id); this.renderVendorHeader(); this.renderVendorProducts(); },

    renderVendorHeader() {
        const stall = DB.getStall(DB.currentVendorStallId);
        if (!stall) return;
        document.getElementById('stall-title').textContent = `Прилавок ${stall.number} • ${stall.name}`;
        document.getElementById('vendor-revenue').textContent = DB.getVendorRevenue(stall.id) + ' ₽';
        const active = DB.orders.filter(o => o.status !== 'delivered').filter(o => o.items.some(i => { const p = DB.getProduct(i.productId); return p && p.stallId === stall.id; })).length;
        document.getElementById('vendor-active-orders').textContent = active;
        const av = document.getElementById('stall-avatar');
        av.innerHTML = stall.photo ? `<img src="${stall.photo}">` : '🧑‍🌾';
    },

    renderVendorProducts() {
        const c = document.getElementById('vendor-products-list');
        if (!c) return;
        c.innerHTML = '';
        const stall = DB.getStall(DB.currentVendorStallId);
        if (!stall) return;
        this.renderVendorHeader();
        const q = (document.getElementById('vendor-search')?.value || '').toLowerCase().trim();
        let products = DB.getProductsByStall(stall.id);
        if (q) products = products.filter(p => p.name.toLowerCase().includes(q));
        document.getElementById('vendor-products-title').textContent = `Мои товары (${products.length})`;
        if (products.length === 0) { c.innerHTML = '<p class="text-center text-gray-400 py-6 text-xs">Нет товаров. Добавьте первый!</p>'; return; }
        products.forEach(p => {
            const cat = DB.getCategory(p.categoryId);
            const div = document.createElement('div');
            div.className = 'vendor-product' + (p.inStock ? '' : ' out-of-stock');
            div.innerHTML = `
                <div class="vendor-product-thumb">${p.photo ? `<img src="${p.photo}">` : p.emoji}</div>
                <div class="vendor-product-info">
                    <div class="vendor-product-name">${p.name}</div>
                    <div class="vendor-product-meta">${cat ? cat.name : ''} • ${p.isWeighted ? 'Весовой' : 'Штучный'}</div>
                    <div class="vendor-product-price">${p.price} ₽ / ${p.unit}</div>
                </div>
                <div class="vendor-product-actions">
                    <button onclick="app.editProduct('${p.id}')" class="edit-btn">✏️</button>
                    <div class="toggle-wrap">
                        <label class="toggle-switch"><input type="checkbox" ${p.inStock ? 'checked' : ''} onchange="app.toggleProductStock('${p.id}', this.checked)"><span class="slider"></span></label>
                    </div>
                </div>`;
            c.appendChild(div);
        });
    },
    toggleProductStock(pid, inStock) { DB.updateProduct(pid, { inStock }); this.showToast(inStock ? '✅ На витрине' : '⏸ Скрыт'); this.renderVendorProducts(); },

    editProduct(pid) {
        const p = DB.getProduct(pid);
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        content.innerHTML = `
            <div class="p-4">
                <div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Редактирование</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div>
                <div class="space-y-2">
                    <div><label class="text-[11px] text-gray-600 font-semibold">Название</label><input id="edit-prod-name" value="${p.name}" class="field-input"></div>
                    <div class="grid grid-cols-2 gap-2"><div><label class="text-[11px] text-gray-600 font-semibold">Цена (₽)</label><input id="edit-prod-price" type="number" value="${p.price}" class="field-input"></div><div><label class="text-[11px] text-gray-600 font-semibold">Единица</label><select id="edit-prod-unit" class="field-select">${['кг','л','шт','пучок'].map(u => `<option value="${u}" ${p.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div></div>
                    <div><label class="text-[11px] text-gray-600 font-semibold">Категория</label><select id="edit-prod-category" class="field-select">${DB.categories.map(c => `<option value="${c.id}" ${p.categoryId === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>
                    <div><label class="text-[11px] text-gray-600 font-semibold">Эмодзи</label><input id="edit-prod-emoji" value="${p.emoji}" class="field-input"></div>
                    <div><label class="text-[11px] text-gray-600 font-semibold">Описание</label><textarea id="edit-prod-desc" class="field-textarea" rows="2">${p.description || ''}</textarea></div>
                    <div><label class="text-[11px] text-gray-600 font-semibold">Фото</label><input id="edit-prod-photo" type="file" accept="image/*" class="field-input"></div>
                    <button onclick="app.saveEditProduct('${p.id}')" class="btn-primary w-full py-2.5 text-sm">Сохранить</button>
                </div>
            </div>`;
        modal.classList.remove('hidden'); modal.classList.add('flex');
    },
    async saveEditProduct(pid) {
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
        DB.updateProduct(pid, updates);
        this.closeProductModal(); this.renderVendorProducts(); this.showToast('✅ Сохранено');
    },

    openAddProductModal() {
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        content.innerHTML = `
            <div class="p-4">
                <div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Новый товар</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div>
                <div class="space-y-2">
                    <div><label class="text-[11px] text-gray-600 font-semibold">Название</label><input id="new-prod-name" class="field-input" placeholder="Например: Сыр домашний"></div>
                    <div class="grid grid-cols-2 gap-2"><div><label class="text-[11px] text-gray-600 font-semibold">Цена (₽)</label><input id="new-prod-price" type="number" class="field-input" placeholder="500"></div><div><label class="text-[11px] text-gray-600 font-semibold">Единица</label><select id="new-prod-unit" class="field-select"><option value="кг">кг</option><option value="л">л</option><option value="шт">шт</option><option value="пучок">пучок</option></select></div></div>
                    <div><label class="text-[11px] text-gray-600 font-semibold">Категория</label><select id="new-prod-category" class="field-select">${DB.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select></div>
                    <div><label class="text-[11px] text-gray-600 font-semibold">Эмодзи</label><input id="new-prod-emoji" class="field-input" placeholder="🧀" value="📦"></div>
                    <div><label class="text-[11px] text-gray-600 font-semibold">Описание</label><textarea id="new-prod-desc" class="field-textarea" rows="2"></textarea></div>
                    <div><label class="text-[11px] text-gray-600 font-semibold">Фото</label><input id="new-prod-photo" type="file" accept="image/*" class="field-input"></div>
                    <button onclick="app.saveNewProduct()" class="btn-primary w-full py-2.5 text-sm">Добавить товар</button>
                </div>
            </div>`;
        modal.classList.remove('hidden'); modal.classList.add('flex');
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
        this.closeProductModal(); this.renderVendorProducts(); this.showToast('✅ Товар добавлен');
    },

    openStallSettings() {
        const stall = DB.getStall(DB.currentVendorStallId);
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        content.innerHTML = `
            <div class="p-4">
                <div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Настроить лавку</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div>
                <div class="space-y-2">
                    <div><label class="text-[11px] text-gray-600 font-semibold">Название</label><input id="stall-set-name" value="${stall.name}" class="field-input"></div>
                    <div><label class="text-[11px] text-gray-600 font-semibold">Описание</label><textarea id="stall-set-desc" class="field-textarea" rows="3">${stall.description || ''}</textarea></div>
                    <div><label class="text-[11px] text-gray-600 font-semibold">Фото прилавка</label><input id="stall-set-photo" type="file" accept="image/*" class="field-input"></div>
                    <button onclick="app.saveStallSettings()" class="btn-primary w-full py-2.5 text-sm">Сохранить</button>
                </div>
            </div>`;
        modal.classList.remove('hidden'); modal.classList.add('flex');
    },
    async saveStallSettings() {
        const stall = DB.getStall(DB.currentVendorStallId);
        const updates = {
            name: document.getElementById('stall-set-name').value.trim(),
            description: document.getElementById('stall-set-desc').value,
        };
        const photoInput = document.getElementById('stall-set-photo');
        if (photoInput.files[0]) updates.photo = await this.compressImage(photoInput.files[0]);
        const idx = DB.stalls.findIndex(s => s.id === stall.id);
        if (idx !== -1) { DB.stalls[idx] = { ...DB.stalls[idx], ...updates }; DB.save(DB_KEYS.STALLS, DB.stalls); }
        this.closeProductModal(); this.renderVendorHeader(); this.renderStalls(); this.showToast('✅ Лавка обновлена');
    },

    showVendorOrders() { this.showScreen('screen-picker'); },

    compressImage(file) {
        return new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const maxW = 600;
                    const scale = Math.min(1, maxW / img.width);
                    canvas.width = img.width * scale; canvas.height = img.height * scale;
                    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', 0.75));
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
    },

    // ===== ИИ-ЧАТ ЛАВКИ =====
    renderChat() {
        const c = document.getElementById('chat-history');
        if (!c) return;
        c.innerHTML = '';
        this.chatHistory.forEach(msg => {
            const row = document.createElement('div');
            row.className = 'chat-row ' + msg.role;
            const bubble = document.createElement('div');
            bubble.className = 'chat-bubble ' + msg.role;
            bubble.textContent = msg.text;
            row.appendChild(bubble);
            if (msg.previewHTML) {
                const prev = document.createElement('div');
                prev.className = 'chat-preview';
                prev.innerHTML = msg.previewHTML;
                row.appendChild(prev);
            }
            c.appendChild(row);
        });
        c.scrollTop = c.scrollHeight;
    },

    sendVendorMessage() {
        const input = document.getElementById('chat-input');
        const text = input.value.trim();
        if (!text) return;
        this.chatHistory.push({ role: 'user', text });
        input.value = '';
        this.renderChat();
        this.processVendorAIRequest(text);
    },

    async processVendorAIRequest(text) {
        const stallProducts = DB.getProductsByStall(DB.currentVendorStallId).map(p => ({ id: p.id, name: p.name, price: p.price, unit: p.unit }));
        const parsed = await this.callAI({ mode: 'text', text, stallProducts });
        if (!parsed || !parsed.actions) {
            this.chatHistory.push({ role: 'assistant', text: 'Не понял команды. Попробуйте: "Вырезка 950, сметана закончилась"' });
            this.renderChat();
            return;
        }
        const previewHTML = this.buildAIPreviewHTML(parsed.actions);
        this.chatHistory.push({ role: 'assistant', text: `Понял ${parsed.actions.length} команд(ы):`, previewHTML });
        this.renderChat();
    },

    buildAIPreviewHTML(actions) {
        return `<div class="space-y-1 text-xs">${actions.map(a => {
            if (a.type === 'price') return `<div class="text-blue-700">💰 ${a.name} → ${a.value} ₽</div>`;
            if (a.type === 'hide') return `<div class="text-orange-700">⏸ Скрыть: ${a.name}</div>`;
            if (a.type === 'stock') return `<div class="text-green-700">✅ В наличии: ${a.name}</div>`;
            if (a.type === 'add') return `<div class="text-green-700">➕ Новый: ${a.name} — ${a.price} ₽/${a.unit || 'кг'}</div>`;
            return '';
        }).join('')}</div><button onclick="app.confirmAIChangesFromChat()" class="mt-2 w-full bg-brand-500 text-white py-1.5 rounded-lg text-[11px] font-bold">Применить к витрине</button>`;
    },

    confirmAIChangesFromChat() {
        const lastAssistant = [...this.chatHistory].reverse().find(m => m.role === 'assistant' && m.previewHTML);
        if (!lastAssistant) return;
        const actions = lastAssistant._actions || [];
        if (actions.length === 0) {
            const previewDiv = document.createElement('div');
            previewDiv.innerHTML = lastAssistant.previewHTML;
            const btn = previewDiv.querySelector('button');
            if (btn) {
                const onclickStr = btn.getAttribute('onclick') || '';
                const match = onclickStr.match(/app\.confirmAIChanges\(\)/);
                if (match) this.confirmAIChanges();
            }
            return;
        }
        this.applyActions(actions);
    },

    async callAI(payload) {
        if (this.aiBusy) return null;
        this.aiBusy = true;
        try {
            const res = await fetch(AI_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const data = await res.json();
            if (!data.ok) throw new Error(data.error || 'Ошибка ИИ');
            return data.parsed;
        } catch (e) {
            console.error(e);
            return null;
        } finally { this.aiBusy = false; }
    },

    async handleVendorPhotoUpload(input) {
        const file = input.files[0];
        if (!file) return;
        const dataUrl = await this.compressImage(file);
        this.chatHistory.push({ role: 'user', text: '📷 Фото ценника' });
        this.renderChat();
        const parsed = await this.callAI({ mode: 'vision', imageBase64: dataUrl });
        if (!parsed || !parsed.products) {
            this.chatHistory.push({ role: 'assistant', text: 'Не удалось распознать товары. Попробуйте другое фото.' });
            this.renderChat(); input.value = ''; return;
        }
        const previewHTML = this.buildImportPreviewHTML(parsed.products);
        this.chatHistory.push({ role: 'assistant', text: `Нашёл ${parsed.products.length} товаров:`, previewHTML, _products: parsed.products });
        this.renderChat(); input.value = '';
    },

    handleVendorFileUpload(input) {
        const file = input.files[0];
        if (!file) return;
        if (typeof XLSX === 'undefined') { this.showToast('⚠️ Excel не загрузился'); return; }
        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const wb = XLSX.read(data, { type: 'array' });
                const sheet = wb.Sheets[wb.SheetNames[0]];
                const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
                this.chatHistory.push({ role: 'user', text: '📎 Файл: ' + file.name });
                this.renderChat();
                const parsed = await this.callAI({ mode: 'file', fileRows: rows });
                if (!parsed || !parsed.products) {
                    this.chatHistory.push({ role: 'assistant', text: 'Не удалось прочитать файл.' });
                    this.renderChat(); return;
                }
                const previewHTML = this.buildImportPreviewHTML(parsed.products);
                this.chatHistory.push({ role: 'assistant', text: `Нашёл ${parsed.products.length} товаров:`, previewHTML, _products: parsed.products });
                this.renderChat();
            } catch (err) { this.showToast('⚠️ Ошибка чтения'); console.error(err); }
        };
        reader.readAsArrayBuffer(file);
        input.value = '';
    },

    buildImportPreviewHTML(products) {
        return `<div class="max-h-32 overflow-y-auto text-xs space-y-0.5">${products.map(p => `<div class="flex justify-between border-b border-gray-100 py-0.5"><span>${p.emoji || '📦'} ${p.name}</span><span class="font-bold text-brand-700">${p.price} ₽/${p.unit || 'кг'}</span></div>`).join('')}</div><button onclick="app.importProductsFromChat()" class="mt-2 w-full bg-brand-500 text-white py-1.5 rounded-lg text-[11px] font-bold">Добавить все на витрину</button>`;
    },

    importProductsFromChat() {
        const last = [...this.chatHistory].reverse().find(m => m.role === 'assistant' && m._products);
        if (!last) return;
        this.importProducts(last._products);
    },

    confirmAIChanges() {
        const lastAssistant = [...this.chatHistory].reverse().find(m => m.role === 'assistant' && m.previewHTML);
        if (!lastAssistant) return;
        const previewDiv = document.createElement('div');
        previewDiv.innerHTML = lastAssistant.previewHTML;
        const btn = previewDiv.querySelector('button');
        if (btn) {
            const onclickStr = btn.getAttribute('onclick') || '';
            const match = onclickStr.match(/app\.confirmAIChanges\(\)/);
            if (match) {
                const stallId = DB.currentVendorStallId;
                const actions = this._lastActions || [];
                this.applyActions(actions);
            }
        }
    },

    applyActions(actions) {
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
        this.renderVendorProducts();
        this.showToast('✅ Витрина обновлена');
    },

    importProducts(products) {
        const stallId = DB.currentVendorStallId;
        products.forEach(p => {
            const existing = DB.products.find(pr => pr.stallId === stallId && pr.name.toLowerCase().includes(p.name.toLowerCase()));
            if (existing) DB.updateProduct(existing.id, { price: p.price, inStock: true });
            else DB.addProduct({ stallId, categoryId: p.category || 'meat', name: p.name, price: p.price, unit: p.unit || 'кг', isWeighted: (p.unit || 'кг') !== 'шт', step: (p.unit || 'кг') === 'кг' ? 0.5 : 1, emoji: p.emoji || '📦', photo: null, description: 'Добавлено ИИ', inStock: true });
        });
        this.renderVendorProducts();
        this.showToast(`✅ Импортировано ${products.length} товаров`);
    },

    // ===== АДМИН =====
    renderAdmin() {
        const stats = DB.getAdminStats();
        document.getElementById('admin-gmv').textContent = stats.gmv + ' ₽';
        document.getElementById('admin-profit').textContent = stats.profit + ' ₽';
        document.getElementById('admin-commission').value = DB.settings.commissionPercent;
        document.getElementById('admin-reserve').value = DB.settings.reservePercent;
        document.getElementById('admin-delivery').value = DB.settings.deliveryFee;
        document.getElementById('admin-free-delivery').value = DB.settings.freeDeliveryThreshold;
        const pd = document.getElementById('admin-payouts-list');
        pd.innerHTML = '';
        if (stats.payouts.length === 0) pd.innerHTML = '<p class="text-xs text-gray-400">Нет выплат</p>';
        else stats.payouts.forEach(p => {
            const div = document.createElement('div');
            div.className = 'flex justify-between items-center bg-gray-50 rounded-lg p-2 text-xs';
            div.innerHTML = `<span>${p.stallName}</span><span class="font-extrabold">${p.amount} ₽</span>`;
            pd.appendChild(div);
        });
    },
    saveAdminSettings() {
        DB.settings.commissionPercent = parseFloat(document.getElementById('admin-commission').value) || 15;
        DB.settings.reservePercent = parseFloat(document.getElementById('admin-reserve').value) || 10;
        DB.settings.deliveryFee = parseFloat(document.getElementById('admin-delivery').value) || 149;
        DB.settings.freeDeliveryThreshold = parseFloat(document.getElementById('admin-free-delivery').value) || 3500;
        DB.save(DB_KEYS.SETTINGS, DB.settings);
        this.showToast('✅ Настройки сохранены'); this.renderAdmin();
    },

    // ===== TOASTS =====
    showToast(msg) {
        const c = document.getElementById('toast-container');
        const t = document.createElement('div');
        t.className = 'toast'; t.textContent = msg;
        c.appendChild(t);
        setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 2200);
    }
};

document.addEventListener('DOMContentLoaded', () => app.init());
