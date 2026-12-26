const AI_ENDPOINT = '/api/ai';

// ---------- УТИЛИТЫ ФАСОВКИ ----------
const PACKAGING_OPTIONS = [
    { value: 'pcs-1-шт', unitType: 'pcs', unitLabel: 'шт', step: 1, label: 'Поштучно (1 шт)' },
    { value: 'pcs-1-л', unitType: 'pcs', unitLabel: 'л', step: 1, label: 'Литр (1 л)' },
    { value: 'pcs-1-пучок', unitType: 'pcs', unitLabel: 'пучок', step: 1, label: 'Пучок (1 пучок)' },
    { value: 'pcs-1-дес', unitType: 'pcs', unitLabel: 'дес.', step: 1, label: 'Десяток (1 дес.)' },
    { value: 'pcs-1-уп', unitType: 'pcs', unitLabel: 'уп', step: 1, label: 'Упаковка (1 уп)' },
    { value: 'kg-0.5', unitType: 'kg', unitLabel: 'кг', step: 0.5, label: 'Весовой: шаг 0.5 кг (мясо, овощи, творог)' },
    { value: 'kg-0.2', unitType: 'kg', unitLabel: 'кг', step: 0.2, label: 'Весовой: шаг 0.2 кг (сыр, мёд, орехи, масло)' },
    { value: 'kg-0.25', unitType: 'kg', unitLabel: 'кг', step: 0.25, label: 'Весовой: шаг 0.25 кг (ягоды)' },
    { value: 'kg-1', unitType: 'kg', unitLabel: 'кг', step: 1, label: 'Весовой: шаг 1 кг' }
];

function parsePackaging(value) {
    const opt = PACKAGING_OPTIONS.find(o => o.value === value);
    return opt || PACKAGING_OPTIONS[0];
}

function formatWeight(qty, unitType, unitLabel) {
    if (unitType === 'kg' && qty < 1) {
        return Math.round(qty * 1000) + ' г';
    }
    return qty + ' ' + unitLabel;
}

function formatPriceOnCard(product) {
    if (product.unitType === 'kg') {
        const stepPrice = Math.round(product.pricePerUnit * product.step);
        return { main: stepPrice + ' ₽', sub: product.pricePerUnit + ' ₽/кг' };
    }
    return { main: product.pricePerUnit + ' ₽', sub: product.pricePerUnit + ' ₽/' + product.unitLabel };
}

function calcItemTotal(product, qty) {
    return Math.round(product.pricePerUnit * qty);
}

function addStep(qty, step) {
    return Number((qty + step).toFixed(2));
}

function subStep(qty, step) {
    return Number((qty - step).toFixed(2));
}

// ---------- ГЛАВНЫЙ ОБЪЕКТ ----------
const app = {
    ymap: null,
    marketPlacemarks: [],
    aiBusy: false,
    chatHistory: [],
    mapExpanded: false,

    init() {
        this.chatHistory = [{
            role: 'assistant',
            text: 'Привет! 👋 Я ваш ИИ-помощник. Пришлите фото ценника, прайс из 1С/Excel или просто напишите, что у вас есть — я создам карточки товаров.'
        }];
        this.initMap();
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
        allDiv.innerHTML = `<div class="cat-emoji">🛍️</div><div class="cat-name">Все товары</div><div class="cat-count
