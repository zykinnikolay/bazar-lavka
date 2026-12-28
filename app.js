// ============================================================
// БИЗНЕС-ЛОГИКА "БазарЛавка" v7
// Левая колонка с аккордеоном + поиск по лавкам + корзина
// ============================================================

const AI_ENDPOINT = '/api/ai';
const SMS_CODE = '1234';

const PACKAGING_OPTIONS = [
    { value: 'pcs-1-шт', unitType: 'pcs', unitLabel: 'шт', step: 1, label: 'Поштучно (1 шт)' },
    { value: 'pcs-1-л', unitType: 'pcs', unitLabel: 'л', step: 1, label: 'Литр (1 л)' },
    { value: 'pcs-1-пучок', unitType: 'pcs', unitLabel: 'пучок', step: 1, label: 'Пучок' },
    { value: 'kg-0.1', unitType: 'kg', unitLabel: 'кг', step: 0.1, label: 'Весовой: шаг 0.1 кг' },
    { value: 'kg-0.2', unitType: 'kg', unitLabel: 'кг', step: 0.2, label: 'Весовой: шаг 0.2 кг' },
    { value: 'kg-0.25', unitType: 'kg', unitLabel: 'кг', step: 0.25, label: 'Весовой: шаг 0.25 кг' },
    { value: 'kg-0.5', unitType: 'kg', unitLabel: 'кг', step: 0.5, label: 'Весовой: шаг 0.5 кг' },
    { value: 'kg-1', unitType: 'kg', unitLabel: 'кг', step: 1, label: 'Весовой: шаг 1 кг' }
];

function parsePackaging(value) {
    const opt = PACKAGING_OPTIONS.find(o => o.value === value);
    return opt || PACKAGING_OPTIONS[0];
}

function formatWeight(qty, unitType, unitLabel) {
    if (unitType === 'kg' && qty < 1) return Math.round(qty * 1000) + ' г';
    return qty + ' ' + unitLabel;
}

function formatPriceOnCard(product) {
    if (product.unitType === 'kg') {
        const stepPrice = Math.round(product.pricePerUnit * product.step);
        return { main: stepPrice + ' ₽', sub: product.pricePerUnit + ' ₽/кг' };
    }
    return { main: product.pricePerUnit + ' ₽', sub: product.pricePerUnit + ' ₽/' + product.unitLabel };
}

function formatStepLabel(p) {
    if (p.unitType === 'pcs') return 'Поштучно: 1 ' + p.unitLabel;
    return 'Шаг: ' + p.step + ' ' + p.unitLabel;
}

function calcItemTotal(product, qty) { return Math.round(product.pricePerUnit * qty); }
function addStep(qty, step) { return Number((qty + step).toFixed(2)); }

function cleanName(name) {
    const allowed = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюяabcdefghijklmnopqrstuvwxyz0123456789 ';
    return (name || '').toLowerCase().split('').filter(c => allowed.includes(c)).join('').trim();
}

function compressImage(file) {
    return new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const maxW = 800;
                const scale = Math.min(1, maxW / img.width);
                canvas.width = img.width * scale; canvas.height = img.height * scale;
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.8));
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

async function compressImages(files) {
    const results = [];
    for (const file of files) {
        if (file && file.type && file.type.startsWith('image/')) results.push(await compressImage(file));
    }
    return results;
}

const app = {
    ymap: null,
    marketPlacemarks: [],
    aiBusy: false,
    chatHistory: [],
    mapExpanded: false,
    editingImages: [],
    initialized: false,
    smsCode: null,
    pendingRegistration: null,
    currentCategoryId: null,
    currentSubcategoryId: null,
    currentViewTab: 'all',

    init() {
        this.initLoginListeners();
        this.checkAuth();
    },

    checkAuth() {
        const user = DB.getCurrentUser();
        if (user && user.role !== 'customer') this.showMainApp();
        else this.showBuyerHome();
    },

    showBuyerHome() {
        const loginScreen = document.getElementById('screen-login');
        const mainApp = document.getElementById('main-app');
        if (loginScreen) loginScreen.classList.add('hidden');
        if (mainApp) mainApp.classList.remove('hidden');
        this.showScreen('screen-buyer');
        if (!this.initialized) {
            this.initialized = true;
            this.chatHistory = [{ role: 'assistant', text: 'Привет! 👋 Я ИИ-помощник.' }];
            this.initMap();
            this.renderCategorySidebar();
            this.renderProductsByCategory();
            this.renderStalls();
            this.renderVendorStallSelector();
            this.renderVendorProducts();
            this.renderChat();
            this.renderPickerOrders();
            this.renderCourierDashboard();
            this.renderAdmin();
            this.updateCartBadge();
            this.updateHeaderMarket();
            this.updateAuthButton();
            const desktopBtn = document.getElementById('header-market-btn');
            if (desktopBtn) desktopBtn.onclick = () => this.openMarketPicker();
            const mobileBtn = document.getElementById('header-market-btn-mobile');
            if (mobileBtn) mobileBtn.onclick = () => this.openMarketPicker();
        }
    },

    showLoginScreen(role) {
        const loginScreen = document.getElementById('screen-login');
        const mainApp = document.getElementById('main-app');
        if (loginScreen) loginScreen.classList.remove('hidden');
        if (mainApp) mainApp.classList.add('hidden');
        if (role) {
            const roleSelect = document.getElementById('login-role');
            if (roleSelect) { roleSelect.value = role; roleSelect.onchange(); }
        }
    },

    initLoginListeners() {
        const roleSelect = document.getElementById('login-role');
        if (roleSelect) {
            roleSelect.onchange = () => {
                const vendorFields = document.getElementById('vendor-login-fields');
                if (vendorFields) {
                    if (roleSelect.value === 'vendor') vendorFields.classList.remove('hidden');
                    else vendorFields.classList.add('hidden');
                }
            };
        }
    },

    doLogin() {
        const phone = document.getElementById('login-phone').value.trim();
        const role = document.getElementById('login-role').value;
        if (!phone) { this.showToast('⚠️ Введите телефон'); return; }
        if (role === 'vendor') {
            const login = document.getElementById('login-vendor-login').value.trim();
            const pin = document.getElementById('login-vendor-pin').value.trim();
            const stall = DB.stalls.find(s => s.login === login && s.pin === pin);
            if (!stall) { this.showToast('⚠️ Неверный логин или PIN'); return; }
            DB.currentVendorStallId = stall.id;
            DB.save(DB_KEYS.CURRENT_VENDOR, stall.id);
            let user = DB.findUserByPhone(phone);
            if (!user) user = DB.addUser({ phone, name: stall.owner, role: 'vendor', stallId: stall.id });
            else { user.role = 'vendor'; user.stallId = stall.id; user.name = stall.owner; DB.save(DB_KEYS.USERS, DB.users); }
            DB.currentUser = user;
            DB.save(DB_KEYS.CURRENT_USER, user);
        } else {
            DB.login(phone, role);
        }
        this.showMainApp();
        this.showToast('✅ Добро пожаловать, ' + DB.getCurrentUser().name + '!');
    },

    doLogout() {
        DB.logout();
        this.showBuyerHome();
        this.showToast('👋 Вы вышли из системы');
    },

    showMainApp() {
        const loginScreen = document.getElementById('screen-login');
        const mainApp = document.getElementById('main-app');
        if (loginScreen) loginScreen.classList.add('hidden');
        if (mainApp) mainApp.classList.remove('hidden');
        const user = DB.getCurrentUser();
        if (!user) return;
        const roleVisibility = {
            'screen-buyer': true,
            'screen-picker': DB.isPicker() || DB.isAdmin(),
            'screen-vendor': DB.isVendor() || DB.isAdmin(),
            'screen-courier': DB.isCourier() || DB.isAdmin(),
            'screen-admin': DB.isAdmin(),
            'screen-editor': DB.isAdmin()
        };
        Object.keys(roleVisibility).forEach(screenId => {
            const visible = roleVisibility[screenId];
            document.querySelectorAll('[data-screen="' + screenId + '"]').forEach(el => {
                el.style.display = visible ? '' : 'none';
            });
        });
        let firstScreen = 'screen-buyer';
        if (DB.isCourier()) firstScreen = 'screen-courier';
        else if (DB.isPicker()) firstScreen = 'screen-picker';
        else if (DB.isVendor()) firstScreen = 'screen-vendor';
        else if (DB.isAdmin()) firstScreen = 'screen-admin';
        if (!this.initialized) {
            this.initialized = true;
            this.chatHistory = [{ role: 'assistant', text: 'Привет! 👋 Я ИИ-помощник.' }];
            this.initMap();
            this.renderCategorySidebar();
            this.renderProductsByCategory();
            this.renderStalls();
            this.renderVendorStallSelector();
            this.renderVendorProducts();
            this.renderChat();
            this.renderPickerOrders();
            this.renderCourierDashboard();
            this.renderAdmin();
            this.updateCartBadge();
            this.updateHeaderMarket();
            this.updateAuthButton();
            const desktopBtn = document.getElementById('header-market-btn');
            if (desktopBtn) desktopBtn.onclick = () => this.openMarketPicker();
            const mobileBtn = document.getElementById('header-market-btn-mobile');
            if (mobileBtn) mobileBtn.onclick = () => this.openMarketPicker();
        }
        this.showScreen(firstScreen);
    },

    openCustomerAuth() {
        const user = DB.getCurrentUser();
        if (user && user.role === 'customer') {
            if (confirm('Вы вошли как ' + user.name + ' (' + user.phone + ')\n\nВыйти из аккаунта?')) {
                DB.logout();
                this.updateAuthButton();
                this.showToast('👋 Вы вышли');
            }
            return;
        }
        const modal = document.getElementById('customer-auth-modal');
        if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
    },
    closeCustomerAuth() {
        const modal = document.getElementById('customer-auth-modal');
        if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    },
    sendCustomerSms() {
        const phone = document.getElementById('cust-auth-phone').value.trim();
        if (phone.length < 10) { this.showToast('⚠️ Введите корректный телефон'); return; }
        this.smsCode = SMS_CODE;
        const smsBlock = document.getElementById('cust-sms-block');
        if (smsBlock) smsBlock.classList.remove('hidden');
        this.showToast('📱 SMS-код: ' + this.smsCode + ' (демо)');
    },
    verifyCustomerSms() {
        const code = document.getElementById('cust-auth-code').value.trim();
        if (code !== this.smsCode) { this.showToast('❌ Неверный код'); return; }
        const phone = document.getElementById('cust-auth-phone').value.trim();
        DB.login(phone, 'customer');
        this.closeCustomerAuth();
        this.updateAuthButton();
        this.showToast('✅ Добро пожаловать!');
    },
    updateAuthButton() {
        const user = DB.getCurrentUser();
        const btnText = document.getElementById('auth-btn-text');
        if (btnText) btnText.textContent = (user && user.role === 'customer') ? (user.name || user.phone) : 'Войти';
    },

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
        if (this.mapExpanded) { wrapper.style.height = '300px'; text.textContent = 'Свернуть карту'; icon.style.transform = 'rotate(180deg)'; }
        else { wrapper.style.height = '180px'; text.textContent = 'Развернуть карту'; icon.style.transform = 'rotate(0deg)'; }
        if (this.ymap) setTimeout(() => this.ymap.container.fitToViewport(), 350);
    },

    showScreen(id) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        const t = document.getElementById(id);
        if (t) t.classList.add('active');
        document.querySelectorAll('.nav-btn').forEach(b => { b.classList.remove('active'); b.classList.add('text-gray-400'); });
        const ab = document.querySelector('.nav-btn[data-screen="' + id + '"]');
        if (ab) { ab.classList.add('active'); ab.classList.remove('text-gray-400'); }
        document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
        const at = document.querySelector('.nav-tab[data-screen="' + id + '"]');
        if (at) at.classList.add('active');
        if (id === 'screen-cart') this.renderCart();
        if (id === 'screen-picker') this.renderPickerOrders();
        if (id === 'screen-courier') this.renderCourierDashboard();
        if (id === 'screen-vendor') { this.renderVendorStallSelector(); this.renderVendorProducts(); }
        if (id === 'screen-admin') this.renderAdmin();
        if (id === 'screen-editor' && typeof AdminEditor !== 'undefined') AdminEditor.init();
        window.scrollTo(0, 0);
    },

    // ===== ЛЕВАЯ КОЛОНКА С АККОРДЕОНОМ =====
    renderCategorySidebar() {
        const sidebar = document.getElementById('category-sidebar');
        if (!sidebar) return;
        sidebar.innerHTML = '';
        
        const allBtn = document.createElement('button');
        const allActive = !this.currentCategoryId;
        allBtn.className = 'category-sidebar-btn w-full text-left px-3 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ' + (allActive ? 'bg-brand-500 text-white' : 'text-gray-700 hover:bg-gray-100');
        allBtn.innerHTML = '<span class="text-lg">🛍️</span><span class="flex-1 truncate">Все товары</span><span class="text-xs opacity-75">' + DB.getAvailableProducts(DB.currentMarketId).length + '</span>';
        allBtn.onclick = () => this.selectCategory(null);
        sidebar.appendChild(allBtn);
        
        DB.categories.forEach(cat => {
            const count = DB.getProductsByCategory(cat.id, DB.currentMarketId).length;
            const isActive = this.currentCategoryId === cat.id;
            
            const catBtn = document.createElement('button');
            catBtn.className = 'category-sidebar-btn w-full text-left px-3 py-2 rounded-lg text-sm font-semibold transition flex items-center gap-2 ' + (isActive ? 'bg-brand-500 text-white' : 'text-gray-700 hover:bg-gray-100');
            catBtn.innerHTML = '<span class="text-lg">' + cat.emoji + '</span><span class="flex-1 truncate">' + cat.name + '</span><span class="text-xs opacity-75">' + count + '</span><span class="ml-1 transition-transform text-[10px] ' + (isActive ? 'rotate-180' : '') + '">▼</span>';
            catBtn.onclick = () => this.toggleCategory(cat.id);
            sidebar.appendChild(catBtn);
            
            // Подкатегории аккордеоном
            if (isActive) {
                const subcats = DB.getSubcategoriesByCategory(cat.id);
                const subContainer = document.createElement('div');
                subContainer.className = 'ml-4 mt-1 space-y-1 pb-1';
                
                const allSubBtn = document.createElement('button');
                const allSubActive = !this.currentSubcategoryId;
                allSubBtn.className = 'w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition ' + (allSubActive ? 'bg-brand-100 text-brand-700' : 'text-gray-600 hover:bg-gray-100');
                allSubBtn.textContent = 'Все';
                allSubBtn.onclick = () => this.selectSubcategory(null);
                subContainer.appendChild(allSubBtn);
                
                subcats.forEach(sc => {
                    const subBtn = document.createElement('button');
                    const subActive = this.currentSubcategoryId === sc.id;
                    subBtn.className = 'w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1 ' + (subActive ? 'bg-brand-100 text-brand-700' : 'text-gray-600 hover:bg-gray-100');
                    subBtn.innerHTML = '<span>' + sc.emoji + '</span><span class="flex-1 truncate">' + sc.name + '</span>';
                    subBtn.onclick = () => this.selectSubcategory(sc.id);
                    subContainer.appendChild(subBtn);
                });
                
                sidebar.appendChild(subContainer);
            }
        });
    },

    toggleCategory(catId) {
        if (this.currentCategoryId === catId) {
            this.currentCategoryId = null;
            this.currentSubcategoryId = null;
        } else {
            this.currentCategoryId = catId;
            this.currentSubcategoryId = null;
        }
        this.renderCategorySidebar();
        this.renderProductsByCategory();
    },

    selectCategory(catId) {
        this.currentCategoryId = catId;
        this.currentSubcategoryId = null;
        this.renderCategorySidebar();
        this.renderProductsByCategory();
    },

    selectSubcategory(subcatId) {
        this.currentSubcategoryId = subcatId;
        this.renderCategorySidebar();
        this.renderProductsByCategory();
    },

    renderProductsByCategory() {
        const c = document.getElementById('products-grid');
        const title = document.getElementById('current-category-title');
        if (!c) return;
        c.innerHTML = '';
        let products = [];
        let titleText = 'Все товары';
        if (this.currentSubcategoryId) {
            const subcat = DB.getSubcategory(this.currentSubcategoryId);
            products = DB.getProductsBySubcategory(this.currentSubcategoryId, DB.currentMarketId);
            titleText = subcat ? subcat.name : 'Товары';
        } else if (this.currentCategoryId) {
            const cat = DB.getCategory(this.currentCategoryId);
            products = DB.getProductsByCategory(this.currentCategoryId, DB.currentMarketId);
            titleText = cat ? cat.name : 'Товары';
        } else {
            products = DB.getAvailableProducts(DB.currentMarketId);
            titleText = 'Все товары';
        }
        if (title) title.textContent = titleText;
        if (products.length === 0) {
            c.innerHTML = '<p class="col-span-2 md:col-span-3 lg:col-span-4 xl:col-span-5 text-center text-gray-400 py-8 text-sm">В этой категории пока нет товаров</p>';
            return;
        }
        products.forEach(p => c.appendChild(this.createProductCard(p)));
    },

    createProductCard(p) {
        const stall = DB.getStall(p.stallId);
        const cat = DB.getCategory(p.categoryId);
        const priceInfo = formatPriceOnCard(p);
        const inCart = DB.cart.find(i => i.productId === p.id);
        const mainImg = DB.getMainImage(p);
        const stockBadge = this.renderStockBadgeForCard(p);
        const saleBadge = p.isOnSale && p.salePrice ? '<div class="absolute top-2 left-2 bg-red-500 text-white text-[10px] font-bold px-2 py-1 rounded-full">АКЦИЯ</div>' : '';
        const complianceBadges = Compliance.getProductBadges(p);
        const badgesHTML = complianceBadges.length ? '<div class="flex flex-wrap gap-1 mt-1">' + complianceBadges.map(b => '<span class="text-[9px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full">' + b.icon + ' ' + b.label + '</span>').join('') + '</div>' : '';
        const displayPrice = p.isOnSale && p.salePrice ? p.salePrice : p.pricePerUnit;
        const displayPriceInfo = p.unitType === 'kg' ? { main: Math.round(displayPrice * p.step) + ' ₽', sub: displayPrice + ' ₽/кг' } : { main: displayPrice + ' ₽', sub: displayPrice + ' ₽/' + p.unitLabel };
        const div = document.createElement('div');
        div.className = 'product-card';
        div.innerHTML =
            '<div class="product-media cat-' + (cat ? cat.id : 'default') + '" onclick="app.openProductModal(\'' + p.id + '\')">' +
                saleBadge +
                (mainImg ? '<img src="' + mainImg + '">' : p.emoji) +
                (p.unitType === 'kg' ? '<div class="badge-weight">Весовой</div>' : '') +
                '<div class="unit-tag">' + p.unitLabel + '</div>' +
            '</div>' +
            '<div class="product-body">' +
                '<div class="product-shop" onclick="event.stopPropagation(); app.showStallProducts(\'' + p.stallId + '\')">' + (stall ? 'Прилавок ' + stall.number + ' • ' + stall.owner : '') + '</div>' +
                '<div class="product-name" onclick="app.openProductModal(\'' + p.id + '\')">' + p.name + '</div>' +
                (stockBadge ? '<div class="text-[10px] text-orange-600 font-semibold mb-1">' + stockBadge + '</div>' : '') +
                badgesHTML +
                '<div class="product-step">' + formatStepLabel(p) + '</div>' +
                '<div class="product-foot">' +
                    (inCart ? this.renderStepperHTML(p.id, inCart.weight, p) : this.renderPricePillHTML(p.id, p, displayPriceInfo, p.isOnSale && p.salePrice ? p.pricePerUnit : null)) +
                '</div>' +
            '</div>';
        return div;
    },

    renderStockBadgeForCard(p) {
        if (p.stock === null || p.stock === undefined) return null;
        if (p.stock < p.step * 2) return '⚠️ Осталось: ' + formatWeight(p.stock, p.unitType, p.unitLabel);
        return null;
    },

    renderPricePillHTML(pid, p, priceInfo, oldPrice) {
        const oldPriceHTML = oldPrice ? '<span class="text-[9px] text-gray-400 line-through">' + Math.round(oldPrice * p.step) + ' ₽</span>' : '';
        return '<div class="price-pill"><div class="flex flex-col"><span class="price-val">' + priceInfo.main + '</span><span class="text-[9px] text-gray-400 leading-tight">' + priceInfo.sub + '</span>' + oldPriceHTML + '</div><button class="add-btn" onclick="event.stopPropagation(); app.addToCart(\'' + pid + '\', ' + p.step + ')">+</button></div>';
    },

    renderStepperHTML(pid, weight, p) {
        return '<div class="stepper"><button class="step-btn" onclick="event.stopPropagation(); app.changeCartWeight(\'' + pid + '\', -' + p.step + ')">−</button><span class="step-val">' + formatWeight(weight, p.unitType, p.unitLabel) + '</span><button class="step-btn" onclick="event.stopPropagation(); app.changeCartWeight(\'' + pid + '\', ' + p.step + ')">+</button></div>';
    },

    renderStalls() {
        const c = document.getElementById('stalls-grid');
        if (!c) return;
        c.innerHTML = '';
        const stalls = DB.getStallsByMarket(DB.currentMarketId);
        if (stalls.length === 0) { c.innerHTML = '<p class="col-span-full text-center text-gray-400 py-8 text-sm">Прилавки скоро появятся</p>'; return; }
        stalls.forEach(s => {
            const products = DB.getProductsByStall(s.id).filter(p => p.inStock && p.status === 'published');
            const isOpen = DB.isOpenNow(s);
            const div = document.createElement('div');
            div.className = 'stall-card';
            let miniProducts = '';
            products.slice(0, 5).forEach(p => {
                const mainImg = DB.getMainImage(p);
                miniProducts += '<div class="flex-shrink-0 w-20 bg-gray-50 rounded-lg p-2 text-center cursor-pointer" onclick="app.openProductModal(\'' + p.id + '\')"><div class="text-2xl mb-1">' + (mainImg ? '<img src="' + mainImg + '" class="w-10 h-10 rounded object-cover mx-auto">' : p.emoji) + '</div><div class="text-[10px] font-semibold truncate">' + p.name + '</div><div class="text-[10px] text-brand-700 font-bold">' + formatPriceOnCard(p).main + '</div></div>';
            });
            const legalInfo = s.legalName ? '<div class="text-[10px] text-gray-400 mt-0.5 truncate">' + s.legalName + (s.inn ? ' • ИНН ' + s.inn : '') + '</div>' : '';
            const statusHTML = isOpen ? '<span class="text-[10px] text-green-600 font-bold">Открыто до ' + s.workHours.close + '</span>' : '<span class="text-[10px] text-red-600 font-bold">Закрыто</span>';
            div.innerHTML =
                '<div class="flex items-start justify-between mb-2"><div class="flex items-center gap-2 min-w-0"><div class="stall-avatar">' + (s.photo ? '<img src="' + s.photo + '">' : '🧑‍🌾') + '</div><div class="min-w-0"><div class="font-bold text-sm text-gray-900 truncate">' + s.name + '</div><div class="text-[11px] text-gray-500">Прилавок ' + s.number + ' • ' + s.owner + '</div>' + statusHTML + legalInfo + '</div></div><div class="rating-pill flex-shrink-0">★ ' + s.rating + '</div></div>' +
                '<p class="text-[11px] text-gray-600 mb-2 line-clamp-2">' + s.description + '</p>' +
                '<div class="flex gap-2 overflow-x-auto pb-2">' + miniProducts + '</div>' +
                '<button onclick="app.showStallProducts(\'' + s.id + '\')" class="w-full mt-2 bg-brand-50 text-brand-700 py-2 rounded-lg text-xs font-bold hover:bg-brand-100">Все товары (' + products.length + ') →</button>';
            c.appendChild(div);
        });
    },

    showStallProducts(stallId) {
        const stall = DB.getStall(stallId);
        const products = DB.getProductsByStall(stallId).filter(p => p.inStock && p.status === 'published');
        const c = document.getElementById('products-grid');
        c.innerHTML = '';
        const h3 = document.getElementById('current-category-title');
        if (h3) h3.textContent = stall.name;
        this.currentViewTab = 'all';
        this.updateViewTabs();
        products.forEach(p => c.appendChild(this.createProductCard(p)));
        document.getElementById('products-grid').scrollIntoView({ behavior: 'smooth' });
    },

    switchBuyerTab(tab) {
        this.currentViewTab = tab;
        this.updateViewTabs();
        if (tab === 'all') this.renderProductsByCategory();
        else if (tab === 'stalls') this.renderStalls();
        else if (tab === 'sale') this.renderSaleProducts();
    },

    updateViewTabs() {
        const tabAll = document.getElementById('tab-all');
        const tabStalls = document.getElementById('tab-stalls');
        const tabSale = document.getElementById('tab-sale');
        const stallsView = document.getElementById('buyer-stalls-view');
        const productsGrid = document.getElementById('products-grid');
        const subcategoryChips = document.getElementById('subcategory-chips');
        
        if (tabAll) tabAll.className = 'tab-btn px-3 py-1.5 text-xs font-bold rounded-lg ' + (this.currentViewTab === 'all' ? 'bg-brand-500 text-white' : 'text-gray-500 hover:bg-gray-100');
        if (tabStalls) tabStalls.className = 'tab-btn px-3 py-1.5 text-xs font-bold rounded-lg ' + (this.currentViewTab === 'stalls' ? 'bg-brand-500 text-white' : 'text-gray-500 hover:bg-gray-100');
        if (tabSale) tabSale.className = 'tab-btn px-3 py-1.5 text-xs font-bold rounded-lg ' + (this.currentViewTab === 'sale' ? 'bg-red-500 text-white' : 'text-gray-500 hover:bg-gray-100');
        
        if (this.currentViewTab === 'stalls') {
            if (stallsView) stallsView.classList.remove('hidden');
            if (productsGrid) productsGrid.classList.add('hidden');
            if (subcategoryChips) subcategoryChips.classList.add('hidden');
        } else {
            if (stallsView) stallsView.classList.add('hidden');
            if (productsGrid) productsGrid.classList.remove('hidden');
            if (subcategoryChips) subcategoryChips.classList.remove('hidden');
        }
    },

    renderSaleProducts() {
        const c = document.getElementById('products-grid');
        const title = document.getElementById('current-category-title');
        if (!c) return;
        c.innerHTML = '';
        if (title) title.textContent = '🔥 Акции';
        const products = DB.getAvailableProducts(DB.currentMarketId).filter(p => p.isOnSale && p.salePrice);
        if (products.length === 0) { c.innerHTML = '<p class="col-span-2 md:col-span-3 lg:col-span-4 xl:col-span-5 text-center text-gray-400 py-8 text-sm">Сейчас нет акций</p>'; return; }
        products.forEach(p => c.appendChild(this.createProductCard(p)));
    },

    handleSearch(q) {
        const dd = document.getElementById('search-dropdown') || document.getElementById('search-dropdown-mobile');
        const clearBtn = document.getElementById('search-clear-btn');
        const query = q.trim().toLowerCase();
        if (clearBtn) clearBtn.classList.toggle('hidden', !q);
        if (!query) { this.showSearchSuggestions(); return; }
        
        const results = DB.getAvailableProducts(DB.currentMarketId).filter(p => p.name.toLowerCase().includes(query)).slice(0, 8);
        const subcats = DB.subcategories.filter(s => s.name.toLowerCase().includes(query)).slice(0, 4);
        const stalls = DB.getStallsByMarket(DB.currentMarketId).filter(s => s.name.toLowerCase().includes(query) || s.owner.toLowerCase().includes(query)).slice(0, 4);
        
        if (results.length === 0 && subcats.length === 0 && stalls.length === 0) {
            if (dd) { dd.classList.remove('hidden'); dd.innerHTML = '<div class="p-4 text-center text-gray-400 text-sm">Ничего не найдено по запросу "' + q + '"</div>'; }
            return;
        }
        
        if (dd) {
            dd.classList.remove('hidden');
            let html = '';
            
            if (stalls.length > 0) {
                html += '<div class="px-3 py-2 border-b border-gray-100"><div class="text-[10px] text-gray-500 uppercase font-bold mb-1.5">Лавки</div><div class="space-y-1">';
                stalls.forEach(s => {
                    html += '<button onclick="app.showStallProducts(\'' + s.id + '\'); app.hideSearchDropdown()" class="w-full flex items-center gap-2 bg-gray-50 hover:bg-brand-50 rounded-lg p-2 text-left transition"><div class="w-10 h-10 rounded-lg bg-brand-100 flex items-center justify-center text-xl flex-shrink-0">🧑‍🌾</div><div class="flex-1 min-w-0"><div class="text-xs font-semibold truncate">' + s.name + '</div><div class="text-[10px] text-gray-500">Прилавок ' + s.number + ' • ' + s.owner + '</div></div></button>';
                });
                html += '</div></div>';
            }
            
            if (subcats.length > 0) {
                html += '<div class="px-3 py-2 border-b border-gray-100"><div class="text-[10px] text-gray-500 uppercase font-bold mb-1.5">Категории</div><div class="flex flex-wrap gap-1.5">';
                subcats.forEach(sc => {
                    html += '<button onclick="app.selectCategory(\'' + sc.categoryId + '\'); app.selectSubcategory(\'' + sc.id + '\'); app.hideSearchDropdown()" class="bg-gray-100 hover:bg-brand-50 hover:text-brand-700 text-gray-700 text-xs px-3 py-1.5 rounded-full transition">' + sc.emoji + ' ' + sc.name + '</button>';
                });
                html += '</div></div>';
            }
            
            if (results.length > 0) {
                html += '<div class="p-2"><div class="text-[10px] text-gray-500 uppercase font-bold px-1 mb-1">Товары (' + results.length + ')</div>';
                html += results.map(p => {
                    const stall = DB.getStall(p.stallId);
                    const priceInfo = formatPriceOnCard(p);
                    const mainImg = DB.getMainImage(p);
                    const saleBadge = p.isOnSale && p.salePrice ? '<span class="bg-red-500 text-white text-[9px] px-1.5 py-0.5 rounded-full font-bold">АКЦИЯ</span>' : '';
                    return '<div class="flex items-center gap-3 p-2 hover:bg-gray-50 cursor-pointer rounded-lg transition" onclick="app.openProductModal(\'' + p.id + '\'); app.hideSearchDropdown();">' +
                        '<div class="w-14 h-14 rounded-lg bg-gray-100 flex items-center justify-center text-2xl flex-shrink-0 overflow-hidden">' + (mainImg ? '<img src="' + mainImg + '" class="w-full h-full object-cover">' : p.emoji) + '</div>' +
                        '<div class="flex-1 min-w-0">' +
                            '<div class="text-xs font-semibold truncate">' + p.name + ' ' + saleBadge + '</div>' +
                            '<div class="text-[10px] text-gray-500 truncate">' + (stall ? stall.name : '') + ' • ' + formatStepLabel(p) + '</div>' +
                            '<div class="text-xs font-bold text-brand-700 mt-0.5">' + priceInfo.main + ' <span class="text-[9px] text-gray-400 font-normal">' + priceInfo.sub + '</span></div>' +
                        '</div>' +
                        '<button onclick="event.stopPropagation(); app.addToCart(\'' + p.id + '\', ' + p.step + ')" class="w-8 h-8 rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-bold flex-shrink-0">+</button>' +
                    '</div>';
                }).join('');
                html += '</div>';
            }
            
            dd.innerHTML = html;
        }
    },

    showSearchSuggestions() {
        const dd = document.getElementById('search-dropdown') || document.getElementById('search-dropdown-mobile');
        if (!dd) return;
        const popularTags = ['молоко', 'сыр', 'хлеб', 'мясо', 'яйца', 'овощи', 'мёд', 'выпечка'];
        let html = '<div class="p-3">';
        html += '<div class="text-[10px] text-gray-500 uppercase font-bold mb-2">Популярные запросы</div>';
        html += '<div class="flex flex-wrap gap-1.5">';
        popularTags.forEach(tag => {
            html += '<button onclick="document.getElementById(\'search-input\').value=\'' + tag + '\'; app.handleSearch(\'' + tag + '\')" class="bg-gray-100 hover:bg-brand-50 hover:text-brand-700 text-gray-700 text-xs px-3 py-1.5 rounded-full transition">' + tag + '</button>';
        });
        html += '</div>';
        html += '<div class="text-[10px] text-gray-500 uppercase font-bold mb-2 mt-3">Категории</div>';
        html += '<div class="grid grid-cols-2 gap-1.5">';
        DB.categories.slice(0, 6).forEach(cat => {
            const count = DB.getProductsByCategory(cat.id, DB.currentMarketId).length;
            html += '<button onclick="app.selectCategory(\'' + cat.id + '\'); app.hideSearchDropdown()" class="flex items-center gap-2 bg-gray-50 hover:bg-brand-50 rounded-lg p-2 text-left transition">' +
                '<span class="text-xl">' + cat.emoji + '</span>' +
                '<div class="min-w-0"><div class="text-xs font-semibold truncate">' + cat.name + '</div><div class="text-[10px] text-gray-500">' + count + ' тов.</div></div>' +
            '</button>';
        });
        html += '</div></div>';
        dd.innerHTML = html;
        dd.classList.remove('hidden');
    },

    hideSearchDropdown() {
        const dd1 = document.getElementById('search-dropdown');
        const dd2 = document.getElementById('search-dropdown-mobile');
        if (dd1) dd1.classList.add('hidden');
        if (dd2) dd2.classList.add('hidden');
    },

    selectMarket(id) {
        const m = DB.getMarket(id);
        if (!m) return;
        if (m.status !== 'open') { this.showToast('⏳ Этот рынок скоро откроется'); return; }
        DB.currentMarketId = id;
        DB.save(DB_KEYS.CURRENT_MARKET, id);
        this.updateHeaderMarket();
        this.renderCategorySidebar();
        this.renderProductsByCategory();
        this.renderStalls();
        if (this.ymap) this.ymap.setCenter(m.coords, 14, { duration: 300 });
        this.showToast('📍 ' + m.name);
    },
    updateHeaderMarket() {
        const m = DB.getCurrentMarket();
        if (!m) return;
        const dn = document.getElementById('header-market-name');
        if (dn) dn.textContent = m.name;
        const ds = document.getElementById('map-market-status');
        if (ds) {
            const isOpen = DB.isOpenNow(m);
            ds.textContent = isOpen ? 'Открыт до ' + m.workHours.close : 'Закрыт';
            ds.className = isOpen ? 'bg-green-100 text-green-700 text-xs font-bold px-2 py-1 rounded-full' : 'bg-red-100 text-red-700 text-xs font-bold px-2 py-1 rounded-full';
        }
        const dt = document.getElementById('map-delivery-time');
        if (dt) dt.textContent = m.deliveryTime;
        const mn = document.getElementById('header-market-name-mobile');
        if (mn) mn.textContent = m.name;
    },
    openMarketPicker() {
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        content.innerHTML =
            '<div class="p-4"><div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Выберите рынок</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div><div class="space-y-2">' +
                DB.markets.map(m => {
                    const isOpen = DB.isOpenNow(m);
                    return '<button onclick="app.pickMarketFromModal(\'' + m.id + '\')" class="w-full text-left p-3 rounded-xl border ' + (m.id === DB.currentMarketId ? 'border-brand-500 bg-brand-50' : 'border-gray-200 bg-white') + ' ' + (m.status === 'open' ? '' : 'opacity-60') + '"><div class="flex items-center justify-between"><span class="font-semibold text-sm">' + m.name + '</span><span class="text-[10px] ' + (isOpen ? 'text-green-600' : 'text-red-600') + ' font-bold">' + (isOpen ? 'Открыт до ' + m.workHours.close : 'Закрыт') + '</span></div><div class="text-[11px] text-gray-500 mt-0.5">' + m.address + '</div></button>';
                }).join('') +
            '</div></div>';
        modal.classList.remove('hidden'); modal.classList.add('flex');
    },
    pickMarketFromModal(id) { this.closeProductModal(); this.selectMarket(id); },

    openProductModal(pid) {
        const p = DB.getProduct(pid);
        if (!p) return;
        const stall = DB.getStall(p.stallId);
        const priceInfo = formatPriceOnCard(p);
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        const isMeat = p.categoryId === 'cat-4';
        const images = p.images && p.images.length ? p.images : [];
        const mainImg = images.length ? images[0] : null;
        let galleryHTML = '<div class="h-56 bg-gray-100 rounded-2xl flex items-center justify-center text-6xl mb-2 overflow-hidden relative">' +
            (mainImg ? '<img id="gallery-main" src="' + mainImg + '" class="w-full h-full object-cover">' : '<span id="gallery-main-emoji">' + p.emoji + '</span>') +
            (images.length > 1 ? '<div class="absolute bottom-2 left-2 right-2 flex gap-1 justify-center">' + images.map((img, idx) => '<img src="' + img + '" class="w-12 h-12 rounded-lg object-cover cursor-pointer border-2 ' + (idx === 0 ? 'border-brand-500' : 'border-white') + '" onclick="app.switchGalleryImage(' + idx + ')">').join('') + '</div>' : '') +
        '</div>';
        const nutritionHTML = p.nutrition ? '<div class="mt-3 bg-gray-50 rounded-xl p-3"><div class="text-xs font-bold text-gray-700 mb-2">Пищевая ценность на 100 г</div><div class="grid grid-cols-4 gap-2 text-center"><div><div class="text-sm font-extrabold">' + p.nutrition.protein + ' г</div><div class="text-[10px] text-gray-500">Белки</div></div><div><div class="text-sm font-extrabold">' + p.nutrition.fat + ' г</div><div class="text-[10px] text-gray-500">Жиры</div></div><div><div class="text-sm font-extrabold">' + p.nutrition.carbs + ' г</div><div class="text-[10px] text-gray-500">Углеводы</div></div><div><div class="text-sm font-extrabold">' + p.nutrition.calories + '</div><div class="text-[10px] text-gray-500">Ккал</div></div></div></div>' : '';
        const ingredientsHTML = p.ingredients ? '<details class="mt-2 bg-gray-50 rounded-xl p-3"><summary class="text-xs font-bold text-gray-700 cursor-pointer">Состав</summary><div class="text-xs text-gray-600 mt-2">' + p.ingredients + '</div></details>' : '';
        const complianceBadges = Compliance.getProductBadges(p);
        const badgesHTML = complianceBadges.length ? '<div class="mt-2 flex flex-wrap gap-1">' + complianceBadges.map(b => '<span class="text-[10px] bg-green-100 text-green-700 px-2 py-1 rounded-full">' + b.icon + ' ' + b.label + (b.link ? ' <a href="' + b.link + '" target="_blank" class="underline">↗</a>' : '') + '</span>').join('') + '</div>' : '';
        const manufacturer = stall ? (stall.legalName || stall.name) : '';
        const detailsHTML = '<div class="mt-3 bg-gray-50 rounded-xl p-3"><div class="text-xs font-bold text-gray-700 mb-2">Характеристики</div><div class="space-y-1.5 text-xs">' +
            '<div class="flex justify-between border-b border-gray-200 pb-1"><span class="text-gray-500">Фасовка</span><span>' + formatStepLabel(p) + '</span></div>' +
            (p.shelfLife ? '<div class="flex justify-between border-b border-gray-200 pb-1"><span class="text-gray-500">Срок годности</span><span>' + p.shelfLife + '</span></div>' : '') +
            (p.storageConditions ? '<div class="flex justify-between border-b border-gray-200 pb-1"><span class="text-gray-500">Условия хранения</span><span class="text-right">' + p.storageConditions + '</span></div>' : '') +
            (manufacturer ? '<div class="flex justify-between border-b border-gray-200 pb-1"><span class="text-gray-500">Изготовитель</span><span class="text-right">' + manufacturer + '</span></div>' : '') +
            (p.country ? '<div class="flex justify-between"><span class="text-gray-500">Страна</span><span>' + p.country + '</span></div>' : '') +
        '</div></div>';
        const cuttingOptions = isMeat ? '<div class="mt-3"><label class="text-xs font-bold text-gray-700">Разделка:</label><div class="grid grid-cols-3 gap-2 mt-1.5"><label class="border rounded-lg p-2 text-center cursor-pointer"><input type="radio" name="cutting" value="whole" checked class="hidden"><div class="text-[11px]">Целым куском</div></label><label class="border rounded-lg p-2 text-center cursor-pointer"><input type="radio" name="cutting" value="steak" class="hidden"><div class="text-[11px]">На стейки</div></label><label class="border rounded-lg p-2 text-center cursor-pointer"><input type="radio" name="cutting" value="mince" class="hidden"><div class="text-[11px]">На фарш</div></label></div></div>' : '';
        const saleHTML = p.isOnSale && p.salePrice ? '<div class="flex items-baseline gap-2 mb-2"><span class="text-2xl font-extrabold text-red-600">' + Math.round(p.salePrice * (p.unitType === 'kg' ? p.step : 1)) + ' ₽</span><span class="text-sm text-gray-400 line-through">' + priceInfo.main + '</span><span class="text-xs text-red-600 font-bold bg-red-100 px-2 py-0.5 rounded-full">АКЦИЯ</span></div>' : '<div class="flex items-baseline gap-2 mb-2"><span class="text-2xl font-extrabold text-brand-700">' + priceInfo.main + '</span><span class="text-xs text-gray-500">' + priceInfo.sub + '</span></div>';
        content.innerHTML =
            '<div class="p-4"><div class="flex justify-between items-start mb-2"><div><h3 class="font-extrabold text-lg">' + p.name + '</h3><p class="text-xs text-gray-500">' + (stall ? stall.name : '') + '</p></div><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div>' +
            galleryHTML + saleHTML +
            '<p class="text-xs text-gray-600 mb-2">' + (p.description || '') + '</p>' +
            badgesHTML + nutritionHTML + ingredientsHTML + detailsHTML + cuttingOptions +
            '<div class="mt-3"><label class="text-xs font-bold text-gray-700">Количество:</label><div class="weight-control mt-1.5"><button class="weight-btn" onclick="app.changeModalWeight(-' + p.step + ')">−</button><span id="modal-weight" class="font-extrabold text-sm">' + formatWeight(p.step, p.unitType, p.unitLabel) + '</span><button class="weight-btn" onclick="app.changeModalWeight(' + p.step + ')">+</button></div></div>' +
            (p.unitType === 'kg' ? '<div class="bg-orange-50 border border-orange-100 rounded-lg p-2 mt-3 text-[11px] text-orange-800">⚖️ Точный вес может отличаться на ±10%. Неизрасходованный резерв вернётся на карту автоматически.</div>' : '') +
            '<button onclick="app.addToCartFromModal(\'' + p.id + '\')" class="btn-primary w-full mt-3 py-3 text-sm">Добавить в корзину</button></div>';
        modal.classList.remove('hidden'); modal.classList.add('flex');
        modal.dataset.productId = pid;
        modal.dataset.currentWeight = p.step;
    },

    switchGalleryImage(idx) {
        const modal = document.getElementById('product-modal');
        const p = DB.getProduct(modal.dataset.productId);
        if (!p || !p.images || !p.images[idx]) return;
        modal.dataset.currentImageIndex = idx;
        const mainImg = document.getElementById('gallery-main');
        if (mainImg) mainImg.src = p.images[idx];
        const thumbs = modal.querySelectorAll('#product-modal-content img[onclick^="app.switchGalleryImage"]');
        thumbs.forEach((t, i) => { t.className = 'w-12 h-12 rounded-lg object-cover cursor-pointer border-2 ' + (i === idx ? 'border-brand-500' : 'border-white'); });
    },

    closeProductModal() { const m = document.getElementById('product-modal'); m.classList.add('hidden'); m.classList.remove('flex'); },
    changeModalWeight(delta) {
        const m = document.getElementById('product-modal');
        const p = DB.getProduct(m.dataset.productId);
        let w = addStep(parseFloat(m.dataset.currentWeight), delta);
        if (w < p.step) w = p.step;
        m.dataset.currentWeight = w;
        document.getElementById('modal-weight').textContent = formatWeight(w, p.unitType, p.unitLabel);
    },
    addToCartFromModal(pid) {
        const m = document.getElementById('product-modal');
        this.addToCart(pid, parseFloat(m.dataset.currentWeight));
        this.closeProductModal();
    },

    addToCart(pid, weight) {
        const ex = DB.cart.find(i => i.productId === pid);
        if (ex) { ex.weight = addStep(ex.weight, weight); ex.quantity += 1; }
        else DB.cart.push({ productId: pid, weight, quantity: 1 });
        DB.saveCart(); this.updateCartBadge(); this.showToast('✅ Добавлено');
        this.renderProductsByCategory();
    },
    removeFromCart(pid) { DB.cart = DB.cart.filter(i => i.productId !== pid); DB.saveCart(); this.updateCartBadge(); this.renderCart(); this.renderProductsByCategory(); },
    changeCartWeight(pid, delta) {
        const item = DB.cart.find(i => i.productId === pid);
        if (!item) return;
        const p = DB.getProduct(pid);
        item.weight = addStep(item.weight, delta);
        if (item.weight < p.step) { this.removeFromCart(pid); return; }
        DB.saveCart(); this.renderCart(); this.updateCartBadge(); this.renderProductsByCategory();
    },
    updateCartBadge() {
        const count = DB.cart.reduce((s, i) => s + i.quantity, 0);
        const b1 = document.getElementById('cart-badge');
        if (b1) { b1.textContent = count; if (count > 0) b1.classList.remove('hidden'); else b1.classList.add('hidden'); }
        const b2 = document.getElementById('cart-badge-mobile');
        if (b2) { b2.textContent = count; if (count > 0) b2.classList.remove('hidden'); else b2.classList.add('hidden'); }
    },
    
    renderCart() {
        const c = document.getElementById('cart-items');
        const empty = document.getElementById('cart-empty');
        const sum = document.getElementById('cart-summary');
        const pay = document.getElementById('cart-pay-btn');
        const chef = document.getElementById('ai-chef-block');
        c.innerHTML = '';
        if (DB.cart.length === 0) { empty.classList.remove('hidden'); if(sum) sum.classList.add('hidden'); if(pay) pay.classList.add('hidden'); if(chef) chef.classList.add('hidden'); return; }
        empty.classList.add('hidden'); if(sum) sum.classList.remove('hidden'); if(pay) pay.classList.remove('hidden');
        let sub = 0, weightedSub = 0, totalWeight = 0;
        DB.cart.forEach(item => {
            const p = DB.getProduct(item.productId);
            if (!p) return;
            const stall = DB.getStall(p.stallId);
            const t = calcItemTotal(p, item.weight);
            sub += t; if (p.unitType === 'kg') weightedSub += t;
            totalWeight += item.weight;
            const stockInfo = (p.stock !== null && p.stock !== undefined) ? '<div class="text-[10px] text-orange-600">Осталось: ' + formatWeight(p.stock, p.unitType, p.unitLabel) + '</div>' : '';
            const saleHTML = p.isOnSale && p.salePrice ? '<div class="text-[10px] text-red-600 font-bold">АКЦИЯ: ' + Math.round(p.salePrice * item.weight) + ' ₽</div>' : '';
            const div = document.createElement('div');
            div.className = 'cart-row flex items-center gap-2';
            div.innerHTML =
                '<div class="w-14 h-14 bg-gray-50 rounded-xl flex items-center justify-center text-2xl flex-shrink-0">' + (DB.getMainImage(p) ? '<img src="' + DB.getMainImage(p) + '" class="w-full h-full object-cover rounded-xl">' : p.emoji) + '</div>' +
                '<div class="flex-1 min-w-0"><div class="font-semibold text-sm truncate">' + p.name + '</div><div class="text-[10px] text-gray-500">' + (stall ? stall.name : '') + '</div>' + saleHTML + stockInfo + '<div class="text-brand-700 font-extrabold text-sm mt-0.5">' + t + ' ₽</div></div>' +
                '<div class="flex flex-col items-end gap-1"><button onclick="app.removeFromCart(\'' + p.id + '\')" class="text-gray-400 text-xs">✕</button><div class="weight-control"><button class="weight-btn" onclick="app.changeCartWeight(\'' + p.id + '\', -' + p.step + ')">−</button><span class="text-[10px] font-bold px-1.5">' + formatWeight(item.weight, p.unitType, p.unitLabel) + '</span><button class="weight-btn" onclick="app.changeCartWeight(\'' + p.id + '\', ' + p.step + ')">+</button></div></div>';
            c.appendChild(div);
        });
        const reserve = Math.round(weightedSub * DB.settings.reservePercent / 100);
        const delivery = Delivery.calculateDeliveryCost(5, totalWeight, sub);
        const total = sub + reserve + DB.settings.assemblyFee + delivery.cost;
        const subtotalEl = document.getElementById('cart-subtotal');
        const reserveEl = document.getElementById('cart-reserve');
        const deliveryEl = document.getElementById('cart-delivery');
        const totalEl = document.getElementById('cart-total');
        if (subtotalEl) subtotalEl.textContent = Math.round(sub) + ' ₽';
        if (reserveEl) reserveEl.textContent = reserve > 0 ? reserve + ' ₽ (только весовые)' : '0 ₽';
        if (deliveryEl) deliveryEl.textContent = Delivery.formatDeliveryCost(delivery.cost);
        if (totalEl) totalEl.textContent = Math.round(total) + ' ₽';
        this.renderAIChef(DB.cart);
        this.renderDeliverySlotSelector();
        setTimeout(() => this.updatePayButtonVisibility(), 100);
    },

    renderDeliverySlotSelector() {
        const container = document.getElementById('delivery-slot-selector');
        if (!container) return;
        const slots = Delivery.getAvailableSlots(DB.currentMarketId, DB.cart);
        container.innerHTML = '<div class="text-xs font-bold text-gray-700 mb-2">Выберите время доставки:</div><div class="space-y-1.5">' +
            slots.map(s => '<label class="flex items-center gap-2 p-2 rounded-lg border ' + (s.available ? 'border-gray-200 cursor-pointer hover:bg-gray-50' : 'border-red-200 bg-red-50 cursor-not-allowed opacity-60') + '"><input type="radio" name="delivery-slot" value="' + s.id + '" ' + (s.available ? '' : 'disabled') + ' class="rounded"><div class="flex-1"><div class="text-xs font-bold">' + Delivery.getSlotIcon(s) + ' ' + s.label + '</div>' + (s.warning ? '<div class="text-[10px] text-red-600">' + s.warning + '</div>' : '') + (s.closingInfo ? '<div class="text-[10px] text-amber-600">' + s.closingInfo + '</div>' : '') + '</div></label>').join('') +
        '</div>';
    },

    updatePayButtonVisibility() {
        const pay = document.getElementById('cart-pay-btn');
        if (!pay) return;
        const slotSelected = document.querySelector('input[name="delivery-slot"]:checked');
        const warn = document.querySelector('.slot-warning');
        if (slotSelected) {
            pay.classList.remove('hidden');
            if (warn) warn.remove();
        } else {
            pay.classList.add('hidden');
            const slotContainer = document.getElementById('delivery-slot-selector');
            if (slotContainer && !slotContainer.querySelector('.slot-warning')) {
                const warnDiv = document.createElement('div');
                warnDiv.className = 'slot-warning mt-2 bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs text-amber-800';
                warnDiv.textContent = '⚠️ Выберите время доставки для оформления заказа';
                slotContainer.appendChild(warnDiv);
            }
        }
    },

    async renderAIChef(cart) {
        const block = document.getElementById('ai-chef-block');
        const rd = document.getElementById('ai-chef-recipes');
        rd.innerHTML = '';
        if (cart.length < 2) { if(block) block.classList.add('hidden'); return; }
        if(block) block.classList.remove('hidden');
        rd.innerHTML = '<div class="text-xs text-purple-700 animate-pulse">🤖 ИИ-шеф думает...</div>';
        const items = cart.map(i => { const p = DB.getProduct(i.productId); return p ? p.name + ' (' + formatWeight(i.weight, p.unitType, p.unitLabel) + ')' : ''; }).filter(Boolean);
        try {
            const res = await fetch(AI_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'chef', items }) });
            if (!res.ok) throw new Error('server');
            const data = await res.json();
            const recipes = data.parsed && data.parsed.recipes ? data.parsed.recipes : [];
            if (!recipes.length) throw new Error('empty');
            rd.innerHTML = '';
            recipes.slice(0, 2).forEach(r => {
                const div = document.createElement('div');
                div.className = 'chef-card';
                const missing = (r.missing || []).map(m => typeof m === 'string' ? m : m.name).filter(Boolean);
                div.innerHTML = '<div class="font-bold text-sm">' + r.name + '</div><div class="text-[10px] text-gray-500">⏱ ' + (r.time || '') + '</div>' + (missing.length ? '<div class="mt-1.5 text-[11px] text-purple-700">Не хватает: ' + missing.join(', ') + ' <button onclick="app.addMissingToCart(\'' + encodeURIComponent(missing.join('|')) + '\')" class="ml-1 bg-purple-600 text-white px-2 py-0.5 rounded text-[10px] font-bold">+ Добавить</button></div>' : '');
                rd.appendChild(div);
            });
        } catch (e) { rd.innerHTML = ''; this.renderAIChefFallback(cart, rd); }
    },
    renderAIChefFallback(cart, rd) {
        const ids = cart.map(i => i.productId);
        const has = (cat) => ids.some(id => DB.getProduct(id) && DB.getProduct(id).categoryId === cat);
        const recipes = [];
        if (has('cat-4') && has('cat-1')) recipes.push({ name: '🥘 Стейк с овощами гриль', time: '25 мин' });
        if (has('cat-2') && has('cat-1')) recipes.push({ name: '🥗 Сырный салат с томатами', time: '10 мин' });
        if (has('cat-4')) recipes.push({ name: '🍲 Фарш с картошкой', time: '40 мин' });
        if (!recipes.length) recipes.push({ name: '🍳 Завтрак из ваших продуктов', time: '15 мин' });
        recipes.slice(0, 2).forEach(r => { const div = document.createElement('div'); div.className = 'chef-card'; div.innerHTML = '<div class="font-bold text-sm">' + r.name + '</div><div class="text-[10px] text-gray-500">⏱ ' + r.time + '</div>'; rd.appendChild(div); });
    },
    addMissingToCart(names) {
        const list = decodeURIComponent(names).split('|');
        let added = 0;
        list.forEach(n => { const p = DB.products.find(pr => pr.inStock && pr.status === 'published' && pr.name.toLowerCase().includes(n.toLowerCase().trim())); if (p) { this.addToCart(p.id, p.step); added++; } });
        this.showToast(added ? '🛒 Добавлено: ' + added : '⚠️ Не нашёл');
    },

    processPayment() {
        if (DB.cart.length === 0) return;
        const slotRadio = document.querySelector('input[name="delivery-slot"]:checked');
        if (!slotRadio) { this.showToast('⚠️ Выберите время доставки'); return; }
        const user = DB.getCurrentUser();
        if (!user || user.role !== 'customer') {
            this.showToast('⚠️ Войдите как покупатель для оформления заказа');
            this.openCustomerAuth();
            return;
        }
        const phoneField = document.getElementById('del-phone');
        const nameField = document.getElementById('del-name');
        if (phoneField) phoneField.value = user.phone || '';
        if (nameField) nameField.value = user.name || '';
        const modal = document.getElementById('delivery-address-modal');
        if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
    },

    closeDeliveryAddressModal() {
        const modal = document.getElementById('delivery-address-modal');
        if (modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); }
    },

    confirmDeliveryAddress() {
        const phone = document.getElementById('del-phone').value.trim();
        const name = document.getElementById('del-name').value.trim();
        const address = document.getElementById('del-address').value.trim();
        const entrance = document.getElementById('del-entrance').value.trim();
        const floor = document.getElementById('del-floor').value.trim();
        const apt = document.getElementById('del-apt').value.trim();
        const intercom = document.getElementById('del-intercom').value.trim();
        const saveAddress = document.getElementById('del-save-address').checked;
        if (!phone || !name || !address) { this.showToast('⚠️ Заполните телефон, имя и адрес'); return; }
        if (saveAddress) {
            const user = DB.getCurrentUser();
            if (user) {
                Delivery.saveAddress(user.id, {
                    title: address,
                    full: address + (entrance ? ', подъезд ' + entrance : '') + (floor ? ', этаж ' + floor : '') + (apt ? ', кв. ' + apt : ''),
                    phone: phone, entrance: entrance, floor: floor, apt: apt, intercom: intercom,
                    coords: [55.72, 52.35]
                });
            }
        }
        this.closeDeliveryAddressModal();
        this.finalizeOrder({ phone, name, address, entrance, floor, apt, intercom });
    },

    finalizeOrder(deliveryInfo) {
        const slotRadio = document.querySelector('input[name="delivery-slot"]:checked');
        const slotId = slotRadio ? slotRadio.value : 'express';
        const validation = Delivery.validateOrder(DB.cart, slotId, DB.currentMarketId);
        if (!validation.valid) { this.showToast('⚠️ ' + validation.reason); return; }
        let sub = 0, weightedSub = 0, totalWeight = 0;
        const items = DB.cart.map(item => {
            const p = DB.getProduct(item.productId);
            const t = calcItemTotal(p, item.weight);
            sub += t; if (p.unitType === 'kg') weightedSub += t;
            totalWeight += item.weight;
            return { productId: item.productId, quantity: item.quantity, weight: item.weight, actualWeight: null, stallId: p.stallId };
        });
        const reserve = Math.round(weightedSub * DB.settings.reservePercent / 100);
        const delivery = Delivery.calculateDeliveryCost(5, totalWeight, sub);
        const total = Math.round(sub + reserve + DB.settings.assemblyFee + delivery.cost);
        const fullAddress = deliveryInfo.address +
            (deliveryInfo.entrance ? ', подъезд ' + deliveryInfo.entrance : '') +
            (deliveryInfo.floor ? ', этаж ' + deliveryInfo.floor : '') +
            (deliveryInfo.apt ? ', кв. ' + deliveryInfo.apt : '') +
            (deliveryInfo.intercom ? ' (домофон: ' + deliveryInfo.intercom + ')' : '');
        const order = {
            status: 'new',
            customer: { name: deliveryInfo.name, phone: deliveryInfo.phone, address: fullAddress, coords: [55.72, 52.35] },
            items, subtotal: Math.round(sub), reserve, total, actualTotal: null, refund: null,
            deliverySlot: slotId, deliveryCost: delivery.cost, totalWeight,
            courierId: null, pickerId: null, createdAt: Date.now()
        };
        DB.addOrder(order);
        items.forEach(item => DB.decrementStock(item.productId, item.weight));
        DB.clearCart(); this.updateCartBadge(); this.showOrderStatus(order); this.showToast('✅ Заказ оформлен!');
    },

    showOrderStatus(order) {
        this.showScreen('screen-order-status');
        const c = document.getElementById('order-status-content');
        c.innerHTML =
            '<div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">' +
                '<div class="flex items-center justify-between mb-2"><div class="font-extrabold">Заказ ' + order.id + '</div><span class="bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-1 rounded-full">Новый</span></div>' +
                '<div class="text-xs text-gray-600 mb-2">📍 ' + order.customer.address + '</div>' +
                '<div class="text-xs text-gray-600 mb-2">📞 ' + order.customer.phone + '</div>' +
                '<div class="text-xs text-gray-600 mb-2">🕐 Слот: ' + order.deliverySlot + '</div>' +
                '<div class="space-y-1.5 text-xs">' + order.items.map(i => { const p = DB.getProduct(i.productId); return '<div class="flex justify-between"><span>' + p.name + ' × ' + formatWeight(i.weight, p.unitType, p.unitLabel) + '</span><span class="font-bold">' + calcItemTotal(p, i.weight) + ' ₽</span></div>'; }).join('') + '</div>' +
                '<div class="border-t mt-2 pt-2 space-y-1 text-xs">' +
                    '<div class="flex justify-between"><span>Товары</span><span>' + order.subtotal + ' ₽</span></div>' +
                    '<div class="flex justify-between text-orange-600"><span>Резерв на вес (+' + DB.settings.reservePercent + '%)</span><span>' + order.reserve + ' ₽</span></div>' +
                    '<div class="flex justify-between"><span>Сборка</span><span>' + DB.settings.assemblyFee + ' ₽</span></div>' +
                    '<div class="flex justify-between"><span>Доставка</span><span>' + Delivery.formatDeliveryCost(order.deliveryCost) + '</span></div>' +
                    '<div class="flex justify-between font-extrabold text-base pt-1 border-t"><span>Оплачено (холд)</span><span>' + order.total + ' ₽</span></div>' +
                '</div>' +
                '<div class="mt-3 bg-green-50 border border-green-100 rounded-lg p-2 text-[11px] text-green-800">⏳ Сборщик взвесит товары. Точная сумма и возврат появятся здесь.</div>' +
            '</div>' +
            '<button onclick="app.showScreen(\'screen-buyer\')" class="btn-primary w-full py-3 text-sm mt-3">Вернуться к покупкам</button>';
    },

    renderPickerOrders() {
        const c = document.getElementById('picker-orders-list');
        if (!c) return;
        c.innerHTML = '';
        if (DB.orders.length === 0) { c.innerHTML = '<p class="col-span-full text-center text-gray-400 py-8 text-sm">Нет заказов</p>'; return; }
        DB.orders.forEach(order => {
            const labels = { new: 'Новый', weighed: 'Взвешен', delivered: 'Передан курьеру' };
            const colors = { new: 'bg-amber-100 text-amber-700', weighed: 'bg-blue-100 text-blue-700', delivered: 'bg-green-100 text-green-700' };
            const byStall = {};
            order.items.forEach(item => { const p = DB.getProduct(item.productId); if (!p) return; if (!byStall[p.stallId]) byStall[p.stallId] = []; byStall[p.stallId].push({ item, product: p }); });
            const div = document.createElement('div');
            div.className = 'bg-white rounded-2xl border border-gray-100 p-4 shadow-sm';
            let stallsHTML = '';
            Object.keys(byStall).forEach(sid => {
                const s = DB.getStall(sid);
                const isOpen = DB.isOpenNow(s);
                let itemsHTML = '';
                byStall[sid].forEach(({ item, product: p }) => {
                    if (p.unitType === 'kg') {
                        itemsHTML += '<div class="flex items-center gap-1.5 mb-1.5"><span class="text-lg">' + p.emoji + '</span><div class="flex-1 min-w-0"><div class="text-xs font-semibold truncate">' + p.name + '</div><div class="text-[10px] text-gray-500">Заказано: ' + formatWeight(item.weight, p.unitType, p.unitLabel) + '</div></div><input type="number" step="0.1" value="' + (item.actualWeight || item.weight) + '" onchange="app.updateOrderItemWeight(\'' + order.id + '\', \'' + p.id + '\', this.value)" class="w-16 p-1 border rounded text-xs text-right"><span class="text-[10px] text-gray-500">' + p.unitLabel + '</span></div>';
                    } else {
                        itemsHTML += '<div class="flex items-center gap-1.5 mb-1.5"><span class="text-lg">' + p.emoji + '</span><div class="flex-1 min-w-0"><div class="text-xs font-semibold truncate">' + p.name + '</div><div class="text-[10px] text-gray-500">Заказано: ' + formatWeight(item.weight, p.unitType, p.unitLabel) + '</div></div><label class="flex items-center gap-1 text-[10px]"><input type="checkbox" ' + (item.actualWeight ? 'checked' : '') + ' onchange="app.togglePickerItem(\'' + order.id + '\', \'' + p.id + '\', this.checked)" class="rounded"><span>Собрано</span></label></div>';
                    }
                });
                stallsHTML += '<div class="bg-gray-50 rounded-xl p-3 mb-2"><div class="text-[10px] font-bold text-gray-700 mb-1.5">🏪 Прилавок ' + s.number + ' • ' + s.name + ' <span class="' + (isOpen ? 'text-green-600' : 'text-red-600') + '">(' + (isOpen ? 'открыто' : 'закрыто') + ')</span></div>' + itemsHTML + '</div>';
            });
            div.innerHTML =
                '<div class="flex items-center justify-between mb-2"><div><div class="font-extrabold text-sm">' + order.id + '</div><div class="text-[10px] text-gray-500">' + order.customer.name + ' • ' + order.customer.address + '</div><div class="text-[10px] text-brand-600">🕐 ' + order.deliverySlot + '</div></div><span class="' + colors[order.status] + ' text-[10px] font-bold px-2 py-1 rounded-full">' + labels[order.status] + '</span></div>' +
                '<div class="space-y-2">' + stallsHTML + '</div>' +
                (order.refund !== null ? '<div class="mt-2 bg-green-50 border border-green-100 rounded-lg p-2 text-xs"><div class="font-bold text-green-800">💰 Возврат: ' + order.refund + ' ₽</div><div class="text-[10px] text-green-700">Точная сумма: ' + order.actualTotal + ' ₽ (из ' + order.total + ' ₽)</div></div>' : '') +
                '<div class="flex gap-1.5 mt-2">' +
                    (order.status === 'new' ? '<button onclick="app.changeOrderStatus(\'' + order.id + '\', \'weighed\')" class="flex-1 bg-blue-600 text-white py-2 rounded-lg text-[11px] font-bold">Взвешен и собран</button>' : '') +
                    (order.status === 'weighed' ? '<button onclick="app.changeOrderStatus(\'' + order.id + '\', \'delivered\')" class="flex-1 bg-green-600 text-white py-2 rounded-lg text-[11px] font-bold">Передан курьеру</button>' : '') +
                    (order.status === 'delivered' ? '<span class="flex-1 text-center text-green-600 font-bold py-2 text-xs">✅ Выполнен</span>' : '') +
                '</div>';
            c.appendChild(div);
        });
    },
    togglePickerItem(oid, pid, checked) {
        const order = DB.orders.find(o => o.id === oid); if (!order) return;
        const item = order.items.find(i => i.productId === pid); if (!item) return;
        item.actualWeight = checked ? item.weight : null;
        this.showToast(checked ? '✅ Отмечено' : '↩️ Отменено');
    },
    updateOrderItemWeight(oid, pid, val) {
        const order = DB.orders.find(o => o.id === oid); if (!order) return;
        const item = order.items.find(i => i.productId === pid); if (!item) return;
        const p = DB.getProduct(pid);
        const w = parseFloat(val); if (isNaN(w) || w < 0) return;
        if (w > item.weight * 1.15) { this.showToast('⚠️ Превышен холд +10%'); return; }
        item.actualWeight = w;
        let asub = 0; order.items.forEach(i => { const pr = DB.getProduct(i.productId); asub += calcItemTotal(pr, i.actualWeight || i.weight); });
        const aweighted = order.items.filter(i => { const pr = DB.getProduct(i.productId); return pr && pr.unitType === 'kg'; }).reduce((s, i) => { const pr = DB.getProduct(i.productId); return s + calcItemTotal(pr, i.actualWeight || i.weight); }, 0);
        const ares = Math.round(aweighted * DB.settings.reservePercent / 100);
        const adel = order.deliveryCost || 0;
        const atot = Math.round(asub + ares + DB.settings.assemblyFee + adel);
        const ref = Math.max(0, order.total - atot);
        order.actualTotal = atot; order.refund = ref;
        DB.updateOrder(oid, { actualTotal: atot, refund: ref });
        this.showToast('⚖️ ' + p.name + ': ' + formatWeight(w, p.unitType, p.unitLabel));
        this.renderPickerOrders();
    },
    changeOrderStatus(oid, status) {
        DB.updateOrder(oid, { status });
        if (status === 'weighed') this.performSplitPayment(oid);
        this.showToast('✅ Статус обновлён');
        this.renderPickerOrders();
    },
    performSplitPayment(orderId) {
        const order = DB.orders.find(o => o.id === orderId);
        if (!order || !order.actualTotal) return;
        const commission = DB.settings.commissionPercent / 100;
        const stallPayouts = {};
        order.items.forEach(item => {
            const p = DB.getProduct(item.productId);
            if (!p) return;
            const actualPrice = p.pricePerUnit * (item.actualWeight || item.weight);
            const payout = actualPrice * (1 - commission);
            if (!stallPayouts[p.stallId]) stallPayouts[p.stallId] = 0;
            stallPayouts[p.stallId] += payout;
        });
        order.splitPayouts = stallPayouts;
        order.platformProfit = order.actualTotal * commission;
        DB.updateOrder(orderId, { splitPayouts: stallPayouts, platformProfit: order.platformProfit });
        console.log('💰 Сплит-платёж заказа ' + orderId + ':', stallPayouts);
    },

    renderCourierDashboard() {
        const c = document.getElementById('courier-content');
        if (!c) return;
        const user = DB.getCurrentUser();
        if (!user) return;
        const onDuty = user.onDuty || false;
        const vehicle = user.vehicle || 'Пеший';
        const district = user.district || 'Все районы';
        const availableOrders = DB.orders.filter(o => o.status === 'weighed' && !o.courierId);
        const myActiveOrders = DB.orders.filter(o => o.courierId === user.id && o.status !== 'delivered');
        const myDoneOrders = DB.orders.filter(o => o.courierId === user.id && o.status === 'delivered');
        c.innerHTML =
            '<div class="space-y-4">' +
                '<div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">' +
                    '<div class="flex items-center justify-between mb-3"><div><div class="text-lg font-extrabold text-gray-900">👋 ' + user.name + '</div><div class="text-xs text-gray-500">' + vehicle + ' • ' + district + '</div></div><label class="toggle-switch"><input type="checkbox" ' + (onDuty ? 'checked' : '') + ' onchange="app.toggleCourierDuty(this.checked)"><span class="slider"></span></label></div>' +
                    '<div class="grid grid-cols-3 gap-2">' +
                        '<div class="bg-green-50 rounded-xl p-3"><div class="text-[10px] text-green-700 font-semibold uppercase">На линии</div><div class="text-lg font-extrabold text-green-900">' + (onDuty ? '✅' : '⏸') + '</div></div>' +
                        '<div class="bg-blue-50 rounded-xl p-3"><div class="text-[10px] text-blue-700 font-semibold uppercase">Доступно</div><div class="text-lg font-extrabold text-blue-900">' + availableOrders.length + '</div></div>' +
                        '<div class="bg-purple-50 rounded-xl p-3"><div class="text-[10px] text-purple-700 font-semibold uppercase">Выполнено</div><div class="text-lg font-extrabold text-purple-900">' + myDoneOrders.length + '</div></div>' +
                    '</div>' +
                '</div>' +
                '<div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">' +
                    '<h3 class="text-sm font-bold text-gray-900 mb-2">🎯 Доступные заказы (' + availableOrders.length + ')</h3>' +
                    (availableOrders.length === 0 ? '<p class="text-xs text-gray-400">Нет заказов для взятия</p>' :
                    availableOrders.map(o => '<div class="bg-blue-50 rounded-xl p-3 mb-2 border border-blue-100">' +
                        '<div class="flex items-center justify-between"><div class="font-bold text-sm">' + o.id + '</div>' +
                        '<span class="bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-1 rounded-full">' + o.deliverySlot + '</span></div>' +
                        '<div class="text-xs text-gray-600 mt-1">📍 ' + o.customer.address + '</div>' +
                        '<div class="text-xs text-gray-500">📦 ' + o.items.length + ' поз. • ' + Math.round(o.totalWeight) + ' кг</div>' +
                        '<button onclick="app.startCourierDelivery(\'' + o.id + '\')" class="mt-2 w-full bg-brand-500 text-white py-2 rounded-lg text-xs font-bold hover:bg-brand-600">🚀 Взять заказ</button>' +
                    '</div>').join('')) +
                '</div>' +
                '<div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">' +
                    '<h3 class="text-sm font-bold text-gray-900 mb-2">🚚 В работе (' + myActiveOrders.length + ')</h3>' +
                    (myActiveOrders.length === 0 ? '<p class="text-xs text-gray-400">Нет активных заказов</p>' :
                    myActiveOrders.map(o => '<div class="bg-amber-50 rounded-xl p-3 mb-2 border border-amber-100">' +
                        '<div class="flex items-center justify-between"><div class="font-bold text-sm">' + o.id + '</div>' +
                        '<span class="bg-amber-100 text-amber-700 text-[10px] font-bold px-2 py-1 rounded-full">В работе</span></div>' +
                        '<div class="text-xs text-gray-600 mt-1">📍 ' + o.customer.address + '</div>' +
                        '<div class="text-xs text-gray-500">📦 ' + o.items.length + ' поз. • ' + Math.round(o.totalWeight) + ' кг</div>' +
                        '<button onclick="app.completeCourierDelivery(\'' + o.id + '\')" class="mt-2 w-full bg-green-600 text-white py-2 rounded-lg text-xs font-bold hover:bg-green-700">✅ Доставлен</button>' +
                    '</div>').join('')) +
                '</div>' +
                '<div class="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">' +
                    '<h3 class="text-sm font-bold text-gray-900 mb-2">📋 История выполненных (' + myDoneOrders.length + ')</h3>' +
                    (myDoneOrders.length === 0 ? '<p class="text-xs text-gray-400">История пуста</p>' :
                    myDoneOrders.slice(0, 10).map(o => '<div class="bg-gray-50 rounded-xl p-3 mb-2">' +
                        '<div class="flex items-center justify-between"><div class="font-bold text-sm text-gray-700">' + o.id + '</div>' +
                        '<span class="bg-green-100 text-green-700 text-[10px] font-bold px-2 py-1 rounded-full">✅ Доставлен</span></div>' +
                        '<div class="text-xs text-gray-500 mt-1">📍 ' + o.customer.address + ' • ' + new Date(o.createdAt).toLocaleString('ru-RU') + '</div>' +
                    '</div>').join('')) +
                '</div>' +
            '</div>';
    },
    toggleCourierDuty(onDuty) {
        const user = DB.getCurrentUser();
        if (!user) return;
        user.onDuty = onDuty;
        const idx = DB.users.findIndex(u => u.id === user.id);
        if (idx !== -1) { DB.users[idx] = user; DB.save(DB_KEYS.USERS, DB.users); DB.currentUser = user; DB.save(DB_KEYS.CURRENT_USER, user); }
        this.showToast(onDuty ? '✅ Вы на линии' : '⏸ Вы офлайн');
        this.renderCourierDashboard();
    },
    startCourierDelivery(orderId) {
        const order = DB.orders.find(o => o.id === orderId);
        if (!order) return;
        const user = DB.getCurrentUser();
        order.courierId = user.id;
        DB.updateOrder(orderId, { courierId: user.id });
        this.showToast('🚀 Заказ ' + orderId + ' принят');
        this.renderCourierDashboard();
    },
    completeCourierDelivery(orderId) {
        const order = DB.orders.find(o => o.id === orderId);
        if (!order) return;
        if (!confirm('Подтвердить доставку заказа ' + orderId + '?')) return;
        DB.updateOrder(orderId, { status: 'delivered', deliveredAt: Date.now() });
        this.showToast('✅ Заказ ' + orderId + ' доставлен!');
        this.renderCourierDashboard();
    },

    renderVendorStallSelector() {
        const wrap = document.getElementById('vendor-stall-selector-wrap');
        if (!wrap) return;
        wrap.innerHTML = '';
        if (DB.isVendor() && !DB.isAdmin()) {
            const stall = DB.getStall(DB.currentVendorStallId);
            if (stall) wrap.innerHTML = '<div class="bg-brand-50 border border-brand-200 rounded-lg px-3 py-2 text-xs font-bold text-brand-900">🔒 ' + stall.name + ' (ваша лавка)</div>';
            return;
        }
        const s = document.createElement('select');
        s.className = 'w-full text-xs bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5';
        s.onchange = () => app.switchVendorStall(s.value);
        DB.stalls.forEach(st => {
            const opt = document.createElement('option');
            opt.value = st.id;
            opt.textContent = 'Прилавок ' + st.number + ' • ' + st.name;
            if (st.id === DB.currentVendorStallId) opt.selected = true;
            s.appendChild(opt);
        });
        wrap.appendChild(s);
    },
    switchVendorStall(id) { DB.currentVendorStallId = id; DB.save(DB_KEYS.CURRENT_VENDOR, id); this.renderVendorHeader(); this.renderVendorProducts(); },

    renderVendorHeader() {
        const stall = DB.getStall(DB.currentVendorStallId);
        if (!stall) return;
        const t = document.getElementById('stall-title');
        if (t) t.textContent = 'Прилавок ' + stall.number + ' • ' + stall.name;
        const legal = document.getElementById('stall-legal');
        if (legal) legal.textContent = (stall.legalName || '') + (stall.inn ? ' • ИНН ' + stall.inn : '');
        const r = document.getElementById('vendor-revenue');
        if (r) { const rev = DB.getVendorRevenue(stall.id); r.textContent = (isNaN(rev) ? 0 : rev) + ' ₽'; }
        const active = DB.orders.filter(o => o.status !== 'delivered').filter(o => o.items.some(i => { const p = DB.getProduct(i.productId); return p && p.stallId === stall.id; })).length;
        const ao = document.getElementById('vendor-active-orders');
        if (ao) ao.textContent = active;
        const av = document.getElementById('stall-avatar');
        if (av) av.innerHTML = stall.photo ? '<img src="' + stall.photo + '">' : '🧑‍🌾';
    },

    renderStockControls(p) {
        if (p.stock === null || p.stock === undefined) return '<div class="text-[10px] text-gray-400 italic">∞ Безлимит</div>';
        const isLow = p.stock < p.step * 2;
        return '<div class="flex items-center gap-1 mt-0.5"><span class="text-[10px] ' + (isLow ? 'text-orange-600 font-bold' : 'text-gray-600') + '">Остаток: ' + formatWeight(p.stock, p.unitType, p.unitLabel) + '</span><button onclick="app.changeStock(\'' + p.id + '\', -' + p.step + ')" class="w-5 h-5 rounded bg-gray-200 text-gray-700 text-xs font-bold flex items-center justify-center hover:bg-gray-300">−</button><button onclick="app.changeStock(\'' + p.id + '\', ' + p.step + ')" class="w-5 h-5 rounded bg-gray-200 text-gray-700 text-xs font-bold flex items-center justify-center hover:bg-gray-300">+</button></div>';
    },

    changeStock(pid, delta) {
        const p = DB.getProduct(pid);
        if (!p || p.stock === null || p.stock === undefined) return;
        p.stock = Number((p.stock + delta).toFixed(2));
        if (p.stock < p.step) { p.inStock = false; this.showToast('⚠️ ' + p.name + ' закончился'); }
        else if (p.stock >= p.step && !p.inStock) { p.inStock = true; this.showToast('✅ ' + p.name + ' вернулся'); }
        DB.save(DB_KEYS.PRODUCTS, DB.products);
        this.renderVendorProducts();
    },

    renderVendorProducts() {
        const c = document.getElementById('vendor-products-list');
        if (!c) return;
        c.innerHTML = '';
        const stall = DB.getStall(DB.currentVendorStallId);
        if (!stall) return;
        this.renderVendorHeader();
        const q = (document.getElementById('vendor-search') ? document.getElementById('vendor-search').value : '').toLowerCase().trim();
        let products = DB.getProductsByStall(stall.id);
        if (q) products = products.filter(p => p.name.toLowerCase().includes(q));
        const drafts = products.filter(p => p.status === 'draft');
        const published = products.filter(p => p.status === 'published');
        const title = document.getElementById('vendor-products-title');
        if (title) title.textContent = 'Мои товары (' + products.length + ')';
        if (drafts.length > 0) {
            const draftHeader = document.createElement('div');
            draftHeader.className = 'bg-amber-50 px-4 py-2 text-xs font-bold text-amber-800 flex items-center justify-between';
            draftHeader.innerHTML = '<span>📝 На модерации (' + drafts.length + ')</span><button onclick="app.publishAllDrafts()" class="bg-amber-600 text-white px-3 py-1 rounded text-[10px] font-bold">Опубликовать все</button>';
            c.appendChild(draftHeader);
            drafts.forEach(p => c.appendChild(this.createVendorProductRow(p, true)));
        }
        if (published.length > 0) {
            const pubHeader = document.createElement('div');
            pubHeader.className = 'bg-green-50 px-4 py-2 text-xs font-bold text-green-800';
            pubHeader.textContent = '✅ На витрине (' + published.length + ')';
            c.appendChild(pubHeader);
            published.forEach(p => c.appendChild(this.createVendorProductRow(p, false)));
        }
        if (products.length === 0) { c.innerHTML = '<p class="text-center text-gray-400 py-6 text-xs">Нет товаров. Загрузите прайс или добавьте первый!</p>'; }
    },

    createVendorProductRow(p, isDraft) {
        const cat = DB.getCategory(p.categoryId);
        const subcat = DB.getSubcategory(p.subcategoryId);
        const div = document.createElement('div');
        div.className = 'vendor-product' + (p.inStock ? '' : ' out-of-stock');
        const priceInfo = formatPriceOnCard(p);
        const mainImg = DB.getMainImage(p);
        const saleBadge = p.isOnSale ? '<span class="text-[10px] bg-red-100 text-red-700 px-1 rounded ml-1">АКЦИЯ</span>' : '';
        const stockStatusBadge = p.inStock ?
            '<span class="text-[9px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full ml-1">✓ в наличии</span>' :
            '<span class="text-[9px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full ml-1">✗ нет</span>';
        div.innerHTML =
            '<div class="vendor-product-thumb">' + (mainImg ? '<img src="' + mainImg + '">' : p.emoji) + '</div>' +
            '<div class="vendor-product-info"><div class="vendor-product-name">' + p.name + stockStatusBadge + (isDraft ? ' <span class="text-[10px] bg-amber-100 text-amber-700 px-1 rounded ml-1">draft</span>' : '') + saleBadge + '</div><div class="vendor-product-meta">' + (cat ? cat.name : '') + (subcat ? ' › ' + subcat.name : '') + ' • ' + formatStepLabel(p) + '</div><div class="vendor-product-price">' + (p.isOnSale && p.salePrice ? '<span class="text-red-600 line-through text-[10px]">' + priceInfo.main + '</span> ' + Math.round(p.salePrice * (p.unitType === 'kg' ? p.step : 1)) + ' ₽' : priceInfo.main) + ' <span class="text-[10px] text-gray-400 font-normal">' + priceInfo.sub + '</span></div>' + this.renderStockControls(p) + (!mainImg ? '<div class="text-[10px] text-orange-600 mt-0.5">⚠️ Нет фото</div>' : '') + '</div>' +
            '<div class="vendor-product-actions"><button onclick="app.editProduct(\'' + p.id + '\')" class="edit-btn">✏️</button>' + (isDraft ? '<button onclick="app.publishProduct(\'' + p.id + '\')" class="bg-green-500 text-white text-[10px] font-bold px-2 py-1 rounded">Опубликовать</button>' : '') + '<button onclick="app.toggleProductSale(\'' + p.id + '\')" class="edit-btn" title="Акция">🔥</button><div class="toggle-wrap"><label class="toggle-switch"><input type="checkbox" ' + (p.inStock ? 'checked' : '') + ' onchange="app.toggleProductStock(\'' + p.id + '\', this.checked)"><span class="slider"></span></label></div></div>';
        return div;
    },

    publishProduct(pid) { DB.updateProduct(pid, { status: 'published' }); this.showToast('✅ Опубликовано'); this.renderVendorProducts(); },
    publishAllDrafts() {
        const stallId = DB.currentVendorStallId;
        DB.products.filter(p => p.stallId === stallId && p.status === 'draft').forEach(p => p.status = 'published');
        DB.save(DB_KEYS.PRODUCTS, DB.products);
        this.showToast('✅ Все опубликованы'); this.renderVendorProducts();
    },
    toggleProductStock(pid, inStock) { DB.updateProduct(pid, { inStock }); this.showToast(inStock ? '✅ На витрине' : '⏸ Скрыт'); this.renderVendorProducts(); },
    toggleProductSale(pid) {
        const p = DB.getProduct(pid);
        if (!p) return;
        if (!p.isOnSale) {
            const salePrice = prompt('Цена по акции (₽ за ' + p.unitLabel + '):', Math.round(p.pricePerUnit * 0.8));
            if (!salePrice || isNaN(parseFloat(salePrice))) return;
            DB.updateProduct(pid, { isOnSale: true, salePrice: parseFloat(salePrice) });
            this.showToast('🔥 Акция включена');
        } else {
            DB.updateProduct(pid, { isOnSale: false, salePrice: null });
            this.showToast('Акция выключена');
        }
        this.renderVendorProducts();
    },

    editProduct(pid) {
        const p = DB.getProduct(pid);
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        this.editingImages = (p.images && p.images.length) ? [...p.images] : [];
        const currentPackaging = PACKAGING_OPTIONS.find(o => o.unitType === p.unitType && o.unitLabel === p.unitLabel && o.step === p.step);
        const currentPackagingValue = currentPackaging ? currentPackaging.value : 'kg-0.5';
        const subcats = DB.getSubcategoriesByCategory(p.categoryId);
        content.innerHTML =
            '<div class="p-4"><div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Редактирование</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div><div class="space-y-2">' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Название</label><input id="edit-prod-name" value="' + p.name + '" class="field-input"></div>' +
                '<div class="grid grid-cols-2 gap-2"><div><label class="text-[11px] text-gray-600 font-semibold">Цена за единицу (₽)</label><input id="edit-prod-price" type="number" value="' + p.pricePerUnit + '" class="field-input"></div><div><label class="text-[11px] text-gray-600 font-semibold">Фасовка / шаг</label><select id="edit-prod-packaging" class="field-select">' + PACKAGING_OPTIONS.map(o => '<option value="' + o.value + '" ' + (o.value === currentPackagingValue ? 'selected' : '') + '>' + o.label + '</option>').join('') + '</select></div></div>' +
                '<div class="grid grid-cols-2 gap-2"><div><label class="text-[11px] text-gray-600 font-semibold">Категория</label><select id="edit-prod-category" class="field-select" onchange="app.updateSubcategorySelect()">' + DB.categories.map(c => '<option value="' + c.id + '" ' + (p.categoryId === c.id ? 'selected' : '') + '>' + c.name + '</option>').join('') + '</select></div><div><label class="text-[11px] text-gray-600 font-semibold">Подкатегория</label><select id="edit-prod-subcategory" class="field-select">' + subcats.map(sc => '<option value="' + sc.id + '" ' + (p.subcategoryId === sc.id ? 'selected' : '') + '>' + sc.name + '</option>').join('') + '</select></div></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Эмодзи</label><input id="edit-prod-emoji" value="' + p.emoji + '" class="field-input"></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Описание</label><textarea id="edit-prod-desc" class="field-textarea" rows="2">' + (p.description || '') + '</textarea></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Остаток (кг/шт, пусто = безлимит)</label><input id="edit-prod-stock" type="number" step="0.1" value="' + (p.stock === null || p.stock === undefined ? '' : p.stock) + '" class="field-input" placeholder="например: 5.5"></div>' +
                '<div class="bg-red-50 rounded-xl p-3 border border-red-100"><label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="edit-prod-onsale" ' + (p.isOnSale ? 'checked' : '') + ' class="rounded"><span class="text-[11px] text-red-900 font-bold">🔥 Товар по акции</span></label><div id="edit-sale-price-wrap" class="mt-2 ' + (p.isOnSale ? '' : 'hidden') + '"><label class="text-[10px] text-gray-600">Цена по акции (₽ за ' + p.unitLabel + ')</label><input id="edit-prod-saleprice" type="number" value="' + (p.salePrice || '') + '" class="field-input"></div></div>' +
                '<div class="bg-gray-50 rounded-xl p-3"><div class="flex items-center justify-between mb-2"><label class="text-[11px] text-gray-600 font-semibold">Фотогалерея (' + this.editingImages.length + ' фото)</label><label class="bg-brand-500 text-white text-[10px] font-bold px-2 py-1 rounded cursor-pointer hover:bg-brand-600">+ Добавить<input type="file" id="edit-prod-photos" accept="image/*" multiple class="hidden" onchange="app.addEditingImages(this)"></label></div><div id="editing-images-list" class="flex flex-wrap gap-2"></div></div>' +
                '<div class="bg-purple-50 rounded-xl p-3 border border-purple-100"><div class="text-[11px] text-purple-900 font-bold mb-1">✨ Автозаполнение по ТР ТС 022/2011</div><button onclick="app.fillCardWithAI()" class="w-full bg-purple-600 text-white py-2 rounded-lg text-xs font-bold hover:bg-purple-700">✨ Заполнить КБЖУ и состав через ИИ</button></div>' +
                '<div class="bg-gray-50 rounded-xl p-3"><div class="text-[11px] text-gray-700 font-bold mb-2">КБЖУ на 100 г</div><div class="grid grid-cols-4 gap-2"><div><label class="text-[9px] text-gray-500">Белки</label><input id="edit-nutr-p" type="number" step="0.1" value="' + (p.nutrition ? p.nutrition.protein : 0) + '" class="field-input text-xs"></div><div><label class="text-[9px] text-gray-500">Жиры</label><input id="edit-nutr-f" type="number" step="0.1" value="' + (p.nutrition ? p.nutrition.fat : 0) + '" class="field-input text-xs"></div><div><label class="text-[9px] text-gray-500">Углеводы</label><input id="edit-nutr-c" type="number" step="0.1" value="' + (p.nutrition ? p.nutrition.carbs : 0) + '" class="field-input text-xs"></div><div><label class="text-[9px] text-gray-500">Ккал</label><input id="edit-nutr-k" type="number" step="1" value="' + (p.nutrition ? p.nutrition.calories : 0) + '" class="field-input text-xs"></div></div></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Состав</label><textarea id="edit-prod-ingr" class="field-textarea" rows="2">' + (p.ingredients || '') + '</textarea></div>' +
                '<div class="grid grid-cols-2 gap-2"><div><label class="text-[11px] text-gray-600 font-semibold">Срок годности</label><input id="edit-prod-shelf" value="' + (p.shelfLife || '') + '" class="field-input" placeholder="5 суток"></div><div><label class="text-[11px] text-gray-600 font-semibold">Условия хранения</label><input id="edit-prod-storage" value="' + (p.storageConditions || '') + '" class="field-input" placeholder="от 0°C до +4°C"></div></div>' +
                this.renderDocFields(p) +
                '<button onclick="app.saveEditProduct(\'' + p.id + '\')" class="btn-primary w-full py-2.5 text-sm">Сохранить</button>' +
            '</div></div>';
        modal.classList.remove('hidden'); modal.classList.add('flex');
        this.renderEditingImages();
        const onsaleCb = document.getElementById('edit-prod-onsale');
        if (onsaleCb) onsaleCb.onchange = () => { const wrap = document.getElementById('edit-sale-price-wrap'); if (wrap) wrap.classList.toggle('hidden', !onsaleCb.checked); };
    },

    renderDocFields(p) {
        const rules = Compliance.getDocsRules(p.subcategoryId);
        if (!rules) return '<div class="bg-amber-50 rounded-xl p-3 text-xs text-amber-700">⚠️ Не выбрана подкатегория</div>';
        let html = '<div class="bg-blue-50 rounded-xl p-3 border border-blue-100"><div class="text-[11px] text-blue-900 font-bold mb-2">Документы (ТР ТС 022/2011)</div><div class="space-y-2">';
        if (rules.mercury !== 'hidden') html += '<div><label class="text-[10px] text-gray-600">ФГИС «Меркурий» ' + Compliance.getDocStatusText(rules.mercury) + '</label><input id="edit-prod-mercury" value="' + (p.mercuryDoc ? p.mercuryDoc.number : '') + '" class="field-input" placeholder="Номер ВСД"></div>';
        if (rules.declaration !== 'hidden') html += '<div><label class="text-[10px] text-gray-600">Декларация Росаккредитации ' + Compliance.getDocStatusText(rules.declaration) + '</label><input id="edit-prod-declnum" value="' + (p.declarationDoc ? p.declarationDoc.number : '') + '" class="field-input" placeholder="ЕАЭС N RU..."><input id="edit-prod-decllink" value="' + (p.declarationDoc ? p.declarationDoc.link : '') + '" class="field-input mt-1" placeholder="https://pub.fsa.gov.ru/..."></div>';
        if (rules.честныйзнак !== 'hidden') html += '<div><label class="text-[10px] text-gray-600">«Честный ЗНАК» ' + Compliance.getDocStatusText(rules.честныйзнак) + '</label><input id="edit-prod-cz" value="' + (p.chestnyZnakDoc ? p.chestnyZnakDoc.code : '') + '" class="field-input" placeholder="Код маркировки"></div>';
        const templates = Compliance.getTemplatesForSubcategory(DB.currentVendorStallId, p.subcategoryId);
        if (templates.length > 0) html += '<div class="pt-2 border-t border-blue-200"><div class="text-[10px] text-gray-600 mb-1">📋 Ваши шаблоны:</div><div class="flex flex-wrap gap-1">' + templates.map(t => '<button onclick="app.applyTemplate(\'' + t.id + '\')" class="bg-white border border-blue-300 text-blue-700 text-[10px] px-2 py-1 rounded hover:bg-blue-50">' + t.name + '</button>').join('') + '</div></div>';
        html += '</div></div>';
        return html;
    },

    applyTemplate(templateId) {
        const templates = Compliance.getTemplates(DB.currentVendorStallId);
        const t = templates.find(x => x.id === templateId);
        if (!t) return;
        if (t.type === 'mercury') { const f = document.getElementById('edit-prod-mercury'); if (f) f.value = t.number; }
        if (t.type === 'declaration') { const f = document.getElementById('edit-prod-declnum'); if (f) f.value = t.number; const fl = document.getElementById('edit-prod-decllink'); if (fl) fl.value = t.link; }
        if (t.type === 'chestnyznak') { const f = document.getElementById('edit-prod-cz'); if (f) f.value = t.code; }
        this.showToast('✅ Шаблон применён: ' + t.name);
    },

    renderEditingImages() {
        const list = document.getElementById('editing-images-list');
        if (!list) return;
        list.innerHTML = '';
        if (this.editingImages.length === 0) { list.innerHTML = '<div class="text-[10px] text-gray-400 italic">Фото не добавлены</div>'; return; }
        this.editingImages.forEach((img, idx) => {
            const wrap = document.createElement('div');
            wrap.className = 'relative w-20 h-20';
            wrap.innerHTML = '<img src="' + img + '" class="w-full h-full object-cover rounded-lg border-2 ' + (idx === 0 ? 'border-brand-500' : 'border-gray-200') + '">' + (idx > 0 ? '<button onclick="app.setMainImage(' + idx + ')" class="absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full text-[10px] shadow">⭐</button>' : '<div class="absolute top-0.5 left-0.5 w-5 h-5 bg-brand-500 rounded-full text-white text-[10px] flex items-center justify-center shadow">★</div>') + '<button onclick="app.removeEditingImage(' + idx + ')" class="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full text-xs shadow">×</button>';
            list.appendChild(wrap);
        });
    },

    async addEditingImages(input) {
        if (!input.files || !input.files.length) return;
        const newImages = await compressImages(Array.from(input.files));
        this.editingImages = this.editingImages.concat(newImages).slice(0, 5);
        this.renderEditingImages();
        input.value = '';
    },
    setMainImage(idx) { if (idx <= 0 || idx >= this.editingImages.length) return; const img = this.editingImages.splice(idx, 1)[0]; this.editingImages.unshift(img); this.renderEditingImages(); },
    removeEditingImage(idx) { this.editingImages.splice(idx, 1); this.renderEditingImages(); },

    async fillCardWithAI() {
        const name = document.getElementById('edit-prod-name').value.trim();
        const category = document.getElementById('edit-prod-category').value;
        if (!name) { this.showToast('⚠️ Сначала введите название'); return; }
        this.showToast('🤖 ИИ заполняет карточку...');
        const result = await this.callAI({ mode: 'fillcard', name, category });
        if (!result) { this.showToast('⚠️ ИИ не ответил'); return; }
        if (result.nutrition) { const np = document.getElementById('edit-nutr-p'); if (np) np.value = result.nutrition.protein || 0; const nf = document.getElementById('edit-nutr-f'); if (nf) nf.value = result.nutrition.fat || 0; const nc = document.getElementById('edit-nutr-c'); if (nc) nc.value = result.nutrition.carbs || 0; const nk = document.getElementById('edit-nutr-k'); if (nk) nk.value = result.nutrition.calories || 0; }
        const ingr = document.getElementById('edit-prod-ingr'); if (ingr && result.ingredients) ingr.value = result.ingredients;
        const shelf = document.getElementById('edit-prod-shelf'); if (shelf && result.shelfLife) shelf.value = result.shelfLife;
        const storage = document.getElementById('edit-prod-storage'); if (storage && result.storageConditions) storage.value = result.storageConditions;
        const desc = document.getElementById('edit-prod-desc'); if (desc && result.description) desc.value = result.description;
        this.showToast('✅ КБЖУ, состав заполнены ИИ');
    },

    async saveEditProduct(pid) {
        const packaging = parsePackaging(document.getElementById('edit-prod-packaging').value);
        const updates = {
            name: document.getElementById('edit-prod-name').value.trim(),
            pricePerUnit: parseFloat(document.getElementById('edit-prod-price').value),
            unitType: packaging.unitType, unitLabel: packaging.unitLabel, step: packaging.step,
            categoryId: document.getElementById('edit-prod-category').value,
            subcategoryId: document.getElementById('edit-prod-subcategory').value,
            emoji: document.getElementById('edit-prod-emoji').value || '📦',
            description: document.getElementById('edit-prod-desc').value,
            images: [...this.editingImages],
            stock: (() => { const v = document.getElementById('edit-prod-stock').value.trim(); return v === '' ? null : parseFloat(v); })(),
            isOnSale: document.getElementById('edit-prod-onsale') ? document.getElementById('edit-prod-onsale').checked : false,
            salePrice: document.getElementById('edit-prod-saleprice') ? parseFloat(document.getElementById('edit-prod-saleprice').value) || null : null,
            nutrition: { protein: parseFloat(document.getElementById('edit-nutr-p').value) || 0, fat: parseFloat(document.getElementById('edit-nutr-f').value) || 0, carbs: parseFloat(document.getElementById('edit-nutr-c').value) || 0, calories: parseFloat(document.getElementById('edit-nutr-k').value) || 0 },
            ingredients: document.getElementById('edit-prod-ingr').value,
            shelfLife: document.getElementById('edit-prod-shelf').value,
            storageConditions: document.getElementById('edit-prod-storage').value,
            mercuryDoc: document.getElementById('edit-prod-mercury') ? { number: document.getElementById('edit-prod-mercury').value, date: new Date().toISOString().slice(0,10) } : null,
            declarationDoc: document.getElementById('edit-prod-declnum') ? { number: document.getElementById('edit-prod-declnum').value, link: document.getElementById('edit-prod-decllink') ? document.getElementById('edit-prod-decllink').value : '' } : null,
            chestnyZnakDoc: document.getElementById('edit-prod-cz') ? { code: document.getElementById('edit-prod-cz').value } : null
        };
        const forbidden = Compliance.checkForbidden(updates.name);
        if (forbidden.forbidden) { this.showToast('🚫 ' + forbidden.category + ' — запрещено'); return; }
        const testProduct = { ...DB.getProduct(pid), ...updates };
        const validation = Compliance.validateDocs(testProduct);
        if (!validation.canSave) { this.showToast('⚠️ ' + validation.missing.join(', ')); return; }
        DB.updateProduct(pid, updates);
        this.closeProductModal(); this.renderVendorProducts(); this.showToast('✅ Сохранено');
    },

    openAddProductModal() {
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        this.editingImages = [];
        const firstCat = DB.categories[0];
        const firstSubcats = DB.getSubcategoriesByCategory(firstCat.id);
        content.innerHTML =
            '<div class="p-4"><div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Новый товар</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div><div class="space-y-2">' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Название</label><input id="new-prod-name" class="field-input" placeholder="Например: Сыр домашний"></div>' +
                '<div class="grid grid-cols-2 gap-2"><div><label class="text-[11px] text-gray-600 font-semibold">Цена за единицу (₽)</label><input id="new-prod-price" type="number" class="field-input" placeholder="500"></div><div><label class="text-[11px] text-gray-600 font-semibold">Фасовка / шаг</label><select id="new-prod-packaging" class="field-select">' + PACKAGING_OPTIONS.map(o => '<option value="' + o.value + '">' + o.label + '</option>').join('') + '</select></div></div>' +
                '<div class="grid grid-cols-2 gap-2"><div><label class="text-[11px] text-gray-600 font-semibold">Категория</label><select id="new-prod-category" class="field-select" onchange="app.updateSubcategorySelect()">' + DB.categories.map(c => '<option value="' + c.id + '">' + c.name + '</option>').join('') + '</select></div><div><label class="text-[11px] text-gray-600 font-semibold">Подкатегория</label><select id="new-prod-subcategory" class="field-select">' + firstSubcats.map(sc => '<option value="' + sc.id + '">' + sc.name + '</option>').join('') + '</select></div></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Эмодзи</label><input id="new-prod-emoji" class="field-input" placeholder="🧀" value="📦"></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Описание</label><textarea id="new-prod-desc" class="field-textarea" rows="2"></textarea></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Остаток (кг/шт, пусто = безлимит)</label><input id="new-prod-stock" type="number" step="0.1" class="field-input" placeholder="например: 5.5"></div>' +
                '<div class="bg-red-50 rounded-xl p-3 border border-red-100"><label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" id="new-prod-onsale" class="rounded"><span class="text-[11px] text-red-900 font-bold">🔥 Товар по акции</span></label><div id="new-sale-price-wrap" class="mt-2 hidden"><label class="text-[10px] text-gray-600">Цена по акции (₽)</label><input id="new-prod-saleprice" type="number" class="field-input"></div></div>' +
                '<div class="bg-gray-50 rounded-xl p-3"><div class="flex items-center justify-between mb-2"><label class="text-[11px] text-gray-600 font-semibold">Фотогалерея (до 5 фото)</label><label class="bg-brand-500 text-white text-[10px] font-bold px-2 py-1 rounded cursor-pointer hover:bg-brand-600">+ Добавить<input type="file" id="new-prod-photos" accept="image/*" multiple class="hidden" onchange="app.addNewImages(this)"></label></div><div id="new-images-list" class="flex flex-wrap gap-2"><div class="text-[10px] text-gray-400 italic">Фото не добавлены</div></div></div>' +
                '<div class="bg-purple-50 rounded-xl p-3 border border-purple-100"><div class="text-[11px] text-purple-900 font-bold mb-1">✨ Автозаполнение по ТР ТС 022/2011</div><button onclick="app.fillNewCardWithAI()" class="w-full bg-purple-600 text-white py-2 rounded-lg text-xs font-bold hover:bg-purple-700">✨ Заполнить КБЖУ и состав через ИИ</button></div>' +
                '<div class="bg-gray-50 rounded-xl p-3"><div class="text-[11px] text-gray-700 font-bold mb-2">КБЖУ на 100 г</div><div class="grid grid-cols-4 gap-2"><div><label class="text-[9px] text-gray-500">Белки</label><input id="new-nutr-p" type="number" step="0.1" value="0" class="field-input text-xs"></div><div><label class="text-[9px] text-gray-500">Жиры</label><input id="new-nutr-f" type="number" step="0.1" value="0" class="field-input text-xs"></div><div><label class="text-[9px] text-gray-500">Углеводы</label><input id="new-nutr-c" type="number" step="0.1" value="0" class="field-input text-xs"></div><div><label class="text-[9px] text-gray-500">Ккал</label><input id="new-nutr-k" type="number" step="1" value="0" class="field-input text-xs"></div></div></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Состав</label><textarea id="new-prod-ingr" class="field-textarea" rows="2"></textarea></div>' +
                '<div class="grid grid-cols-2 gap-2"><div><label class="text-[11px] text-gray-600 font-semibold">Срок годности</label><input id="new-prod-shelf" class="field-input" placeholder="5 суток"></div><div><label class="text-[11px] text-gray-600 font-semibold">Условия хранения</label><input id="new-prod-storage" class="field-input" placeholder="от 0°C до +4°C"></div></div>' +
                '<div id="new-doc-fields"></div>' +
                '<button onclick="app.saveNewProduct()" class="btn-primary w-full py-2.5 text-sm">Добавить товар</button>' +
            '</div></div>';
        modal.classList.remove('hidden'); modal.classList.add('flex');
        this.updateNewDocFields();
        const onsaleCb = document.getElementById('new-prod-onsale');
        if (onsaleCb) onsaleCb.onchange = () => { const wrap = document.getElementById('new-sale-price-wrap'); if (wrap) wrap.classList.toggle('hidden', !onsaleCb.checked); };
    },

    updateSubcategorySelect() {
        const catId = document.getElementById('edit-prod-category') ? document.getElementById('edit-prod-category').value : document.getElementById('new-prod-category').value;
        const subcatSelect = document.getElementById('edit-prod-subcategory') || document.getElementById('new-prod-subcategory');
        if (!subcatSelect) return;
        const subcats = DB.getSubcategoriesByCategory(catId);
        subcatSelect.innerHTML = subcats.map(sc => '<option value="' + sc.id + '">' + sc.name + '</option>').join('');
        if (subcatSelect.id === 'new-prod-subcategory') this.updateNewDocFields();
    },

    updateNewDocFields() {
        const subcatId = document.getElementById('new-prod-subcategory') ? document.getElementById('new-prod-subcategory').value : null;
        const container = document.getElementById('new-doc-fields');
        if (!container || !subcatId) return;
        const rules = Compliance.getDocsRules(subcatId);
        if (!rules) { container.innerHTML = ''; return; }
        const templates = Compliance.getTemplatesForSubcategory(DB.currentVendorStallId, subcatId);
        let html = '<div class="bg-blue-50 rounded-xl p-3 border border-blue-100"><div class="text-[11px] text-blue-900 font-bold mb-2">Документы (ТР ТС 022/2011)</div><div class="space-y-2">';
        if (rules.mercury !== 'hidden') html += '<div><label class="text-[10px] text-gray-600">ФГИС «Меркурий» ' + Compliance.getDocStatusText(rules.mercury) + '</label><input id="new-prod-mercury" class="field-input" placeholder="Номер ВСД"></div>';
        if (rules.declaration !== 'hidden') html += '<div><label class="text-[10px] text-gray-600">Декларация Росаккредитации ' + Compliance.getDocStatusText(rules.declaration) + '</label><input id="new-prod-declnum" class="field-input" placeholder="ЕАЭС N RU..."><input id="new-prod-decllink" class="field-input mt-1" placeholder="https://pub.fsa.gov.ru/..."></div>';
        if (rules.честныйзнак !== 'hidden') html += '<div><label class="text-[10px] text-gray-600">«Честный ЗНАК» ' + Compliance.getDocStatusText(rules.честныйзнак) + '</label><input id="new-prod-cz" class="field-input" placeholder="Код маркировки"></div>';
        if (templates.length > 0) html += '<div class="pt-2 border-t border-blue-200"><div class="text-[10px] text-gray-600 mb-1">📋 Ваши шаблоны:</div><div class="flex flex-wrap gap-1">' + templates.map(t => '<button onclick="app.applyNewTemplate(\'' + t.id + '\')" class="bg-white border border-blue-300 text-blue-700 text-[10px] px-2 py-1 rounded hover:bg-blue-50">' + t.name + '</button>').join('') + '</div></div>';
        html += '</div></div>';
        container.innerHTML = html;
    },

    applyNewTemplate(templateId) {
        const templates = Compliance.getTemplates(DB.currentVendorStallId);
        const t = templates.find(x => x.id === templateId);
        if (!t) return;
        if (t.type === 'mercury') { const f = document.getElementById('new-prod-mercury'); if (f) f.value = t.number; }
        if (t.type === 'declaration') { const f = document.getElementById('new-prod-declnum'); if (f) f.value = t.number; const fl = document.getElementById('new-prod-decllink'); if (fl) fl.value = t.link; }
        if (t.type === 'chestnyznak') { const f = document.getElementById('new-prod-cz'); if (f) f.value = t.code; }
        this.showToast('✅ Шаблон применён: ' + t.name);
    },

    async addNewImages(input) {
        if (!input.files || !input.files.length) return;
        const newImages = await compressImages(Array.from(input.files));
        this.editingImages = this.editingImages.concat(newImages).slice(0, 5);
        this.refreshNewImagesList();
        input.value = '';
    },
    setNewMainImage(idx) { if (idx <= 0) return; const img = this.editingImages.splice(idx, 1)[0]; this.editingImages.unshift(img); this.refreshNewImagesList(); },
    removeNewImage(idx) { this.editingImages.splice(idx, 1); this.refreshNewImagesList(); },
    refreshNewImagesList() {
        const list = document.getElementById('new-images-list');
        if (!list) return;
        list.innerHTML = '';
        if (this.editingImages.length === 0) { list.innerHTML = '<div class="text-[10px] text-gray-400 italic">Фото не добавлены</div>'; return; }
        this.editingImages.forEach((img, i) => {
            const wrap = document.createElement('div');
            wrap.className = 'relative w-20 h-20';
            wrap.innerHTML = '<img src="' + img + '" class="w-full h-full object-cover rounded-lg border-2 ' + (i === 0 ? 'border-brand-500' : 'border-gray-200') + '">' + (i > 0 ? '<button onclick="app.setNewMainImage(' + i + ')" class="absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full text-[10px] shadow">⭐</button>' : '<div class="absolute top-0.5 left-0.5 w-5 h-5 bg-brand-500 rounded-full text-white text-[10px] flex items-center justify-center shadow">★</div>') + '<button onclick="app.removeNewImage(' + i + ')" class="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full text-xs shadow">×</button>';
            list.appendChild(wrap);
        });
    },

    async fillNewCardWithAI() {
        const name = document.getElementById('new-prod-name').value.trim();
        const category = document.getElementById('new-prod-category').value;
        if (!name) { this.showToast('⚠️ Сначала введите название'); return; }
        this.showToast('🤖 ИИ заполняет карточку...');
        const result = await this.callAI({ mode: 'fillcard', name, category });
        if (!result) { this.showToast('⚠️ ИИ не ответил'); return; }
        if (result.nutrition) { const np = document.getElementById('new-nutr-p'); if (np) np.value = result.nutrition.protein || 0; const nf = document.getElementById('new-nutr-f'); if (nf) nf.value = result.nutrition.fat || 0; const nc = document.getElementById('new-nutr-c'); if (nc) nc.value = result.nutrition.carbs || 0; const nk = document.getElementById('new-nutr-k'); if (nk) nk.value = result.nutrition.calories || 0; }
        const ingr = document.getElementById('new-prod-ingr'); if (ingr && result.ingredients) ingr.value = result.ingredients;
        const shelf = document.getElementById('new-prod-shelf'); if (shelf && result.shelfLife) shelf.value = result.shelfLife;
        const storage = document.getElementById('new-prod-storage'); if (storage && result.storageConditions) storage.value = result.storageConditions;
        const desc = document.getElementById('new-prod-desc'); if (desc && result.description) desc.value = result.description;
        this.showToast('✅ КБЖУ, состав заполнены ИИ');
    },

    async saveNewProduct() {
        const name = document.getElementById('new-prod-name').value.trim();
        const pricePerUnit = parseFloat(document.getElementById('new-prod-price').value);
        const packaging = parsePackaging(document.getElementById('new-prod-packaging').value);
        const categoryId = document.getElementById('new-prod-category').value;
        const subcategoryId = document.getElementById('new-prod-subcategory').value;
        const emoji = document.getElementById('new-prod-emoji').value || '📦';
        const description = document.getElementById('new-prod-desc').value;
        const stockVal = document.getElementById('new-prod-stock').value.trim();
        const stock = stockVal === '' ? null : parseFloat(stockVal);
        if (!name || isNaN(pricePerUnit)) { this.showToast('⚠️ Заполните название и цену'); return; }
        const forbidden = Compliance.checkForbidden(name);
        if (forbidden.forbidden) { this.showToast('🚫 ' + forbidden.category + ' — запрещено к продаже'); return; }
        const stall = DB.getStall(DB.currentVendorStallId);
        const newProduct = {
            stallId: DB.currentVendorStallId, categoryId, subcategoryId, name, pricePerUnit,
            unitType: packaging.unitType, unitLabel: packaging.unitLabel, step: packaging.step,
            emoji, images: [...this.editingImages], stock,
            description: description || this.generateAutoDescription(name, categoryId),
            inStock: true, status: 'draft',
            nutrition: { protein: parseFloat(document.getElementById('new-nutr-p').value) || 0, fat: parseFloat(document.getElementById('new-nutr-f').value) || 0, carbs: parseFloat(document.getElementById('new-nutr-c').value) || 0, calories: parseFloat(document.getElementById('new-nutr-k').value) || 0 },
            ingredients: document.getElementById('new-prod-ingr').value,
            shelfLife: document.getElementById('new-prod-shelf').value,
            storageConditions: document.getElementById('new-prod-storage').value,
            isOnSale: document.getElementById('new-prod-onsale') ? document.getElementById('new-prod-onsale').checked : false,
            salePrice: document.getElementById('new-prod-saleprice') ? parseFloat(document.getElementById('new-prod-saleprice').value) || null : null,
            mercuryDoc: document.getElementById('new-prod-mercury') ? { number: document.getElementById('new-prod-mercury').value, date: new Date().toISOString().slice(0,10) } : null,
            declarationDoc: document.getElementById('new-prod-declnum') ? { number: document.getElementById('new-prod-declnum').value, link: document.getElementById('new-prod-decllink') ? document.getElementById('new-prod-decllink').value : '' } : null,
            chestnyZnakDoc: document.getElementById('new-prod-cz') ? { code: document.getElementById('new-prod-cz').value } : null,
            brand: stall ? stall.name : '', country: 'Россия', productType: DB.getSubcategory(subcategoryId) ? DB.getSubcategory(subcategoryId).name : ''
        };
        const validation = Compliance.validateDocs(newProduct);
        if (!validation.canSave) { this.showToast('⚠️ ' + validation.missing.join(', ')); return; }
        const result = DB.addProduct(newProduct);
        if (result.error) { this.showToast('🚫 ' + result.error); return; }
        this.closeProductModal(); this.renderVendorProducts(); this.showToast('✅ Товар добавлен (на модерации)');
    },

    generateAutoDescription(name, categoryId) {
        const descs = { 'cat-4': 'Свежее фермерское мясо.', 'cat-2': 'Натуральный молочный продукт.', 'cat-1': 'Свежие овощи с грядки.', 'cat-6': 'Натуральный продукт.', 'cat-3': 'Свежая выпечка сегодня утром.' };
        return descs[categoryId] || 'Свежий фермерский продукт.';
    },

    openStallSettings() {
        const stall = DB.getStall(DB.currentVendorStallId);
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        content.innerHTML =
            '<div class="p-4"><div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Настроить лавку</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div><div class="space-y-2">' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Название</label><input id="stall-set-name" value="' + stall.name + '" class="field-input"></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Описание</label><textarea id="stall-set-desc" class="field-textarea" rows="3">' + (stall.description || '') + '</textarea></div>' +
                '<div class="bg-blue-50 rounded-xl p-3 border border-blue-100"><div class="text-[11px] text-blue-900 font-bold mb-2">Юридические реквизиты (289-ФЗ)</div><div class="space-y-2"><div><label class="text-[10px] text-gray-600">Юр. название</label><input id="stall-set-legal" value="' + (stall.legalName || '') + '" class="field-input"></div><div><label class="text-[10px] text-gray-600">ИНН</label><input id="stall-set-inn" value="' + (stall.inn || '') + '" class="field-input"></div><div><label class="text-[10px] text-gray-600">Система налогообложения</label><select id="stall-set-tax" class="field-select"><option value="УСН 6%" ' + (stall.taxSystem === 'УСН 6%' ? 'selected' : '') + '>УСН 6%</option><option value="УСН 15%" ' + (stall.taxSystem === 'УСН 15%' ? 'selected' : '') + '>УСН 15%</option><option value="ОСН" ' + (stall.taxSystem === 'ОСН' ? 'selected' : '') + '>ОСН</option><option value="ЕСХН" ' + (stall.taxSystem === 'ЕСХН' ? 'selected' : '') + '>ЕСХН</option><option value="НПД (самозанятый)" ' + (stall.taxSystem === 'НПД (самозанятый)' ? 'selected' : '') + '>НПД (самозанятый)</option></select></div><div><label class="text-[10px] text-gray-600">Торговое место</label><input id="stall-set-trade" value="' + (stall.tradePlace || '') + '" class="field-input"></div></div></div>' +
                '<div class="bg-orange-50 rounded-xl p-3 border border-orange-100"><div class="text-[11px] text-orange-900 font-bold mb-2">📋 Шаблоны документов</div><button onclick="app.openDocTemplatesModal()" class="w-full bg-orange-600 text-white py-2 rounded-lg text-xs font-bold">Управление шаблонами</button></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Фото прилавка</label><input id="stall-set-photo" type="file" accept="image/*" class="field-input"></div>' +
                '<button onclick="app.saveStallSettings()" class="btn-primary w-full py-2.5 text-sm">Сохранить</button>' +
            '</div></div>';
        modal.classList.remove('hidden'); modal.classList.add('flex');
    },

    openDocTemplatesModal() {
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        const templates = Compliance.getTemplates(DB.currentVendorStallId);
        content.innerHTML =
            '<div class="p-4"><div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">📋 Шаблоны документов</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div>' +
            '<div class="space-y-2 mb-3">' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Название (для себя)</label><input id="tmpl-name" class="field-input" placeholder="Декларация на всю молочку"></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Тип</label><select id="tmpl-type" class="field-select"><option value="mercury">ФГИС «Меркурий»</option><option value="declaration">Декларация Росаккредитации</option><option value="chestnyznak">«Честный ЗНАК»</option></select></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Номер / код</label><input id="tmpl-number" class="field-input" placeholder="ЕАЭС N RU..."></div>' +
                '<div><label class="text-[11px] text-gray-600 font-semibold">Ссылка (для декларации)</label><input id="tmpl-link" class="field-input" placeholder="https://pub.fsa.gov.ru/..."></div>' +
                '<button onclick="app.saveDocTemplate()" class="btn-primary w-full py-2 text-sm">💾 Сохранить шаблон</button>' +
            '</div>' +
            '<div class="border-t border-gray-200 pt-3"><div class="text-xs font-bold text-gray-700 mb-2">Сохранённые шаблоны (' + templates.length + ')</div>' +
                (templates.length === 0 ? '<p class="text-xs text-gray-400">Нет шаблонов</p>' : templates.map(t => '<div class="bg-gray-50 rounded-lg p-2 mb-1 flex items-center justify-between"><div><div class="text-xs font-bold">' + t.name + '</div><div class="text-[10px] text-gray-500">' + t.type + ' • ' + (t.number || '') + '</div></div><button onclick="app.deleteDocTemplate(\'' + t.id + '\')" class="text-red-500 text-xs">🗑️</button></div>').join('')) +
            '</div></div>';
        modal.classList.remove('hidden'); modal.classList.add('flex');
    },

    saveDocTemplate() {
        const name = document.getElementById('tmpl-name').value.trim();
        const type = document.getElementById('tmpl-type').value;
        const number = document.getElementById('tmpl-number').value.trim();
        const link = document.getElementById('tmpl-link').value.trim();
        if (!name || !number) { this.showToast('⚠️ Название и номер обязательны'); return; }
        Compliance.addTemplate(DB.currentVendorStallId, { name, type, number, link });
        this.showToast('✅ Шаблон сохранён');
        this.openDocTemplatesModal();
    },

    deleteDocTemplate(id) {
        Compliance.deleteTemplate(DB.currentVendorStallId, id);
        this.showToast('🗑️ Шаблон удалён');
        this.openDocTemplatesModal();
    },

    async saveStallSettings() {
        const stall = DB.getStall(DB.currentVendorStallId);
        const updates = {
            name: document.getElementById('stall-set-name').value.trim(),
            description: document.getElementById('stall-set-desc').value,
            legalName: document.getElementById('stall-set-legal').value.trim(),
            inn: document.getElementById('stall-set-inn').value.trim(),
            taxSystem: document.getElementById('stall-set-tax').value,
            tradePlace: document.getElementById('stall-set-trade').value.trim()
        };
        const photoInput = document.getElementById('stall-set-photo');
        if (photoInput.files[0]) updates.photo = await compressImage(photoInput.files[0]);
        const idx = DB.stalls.findIndex(s => s.id === stall.id);
        if (idx !== -1) { DB.stalls[idx] = { ...DB.stalls[idx], ...updates }; DB.save(DB_KEYS.STALLS, DB.stalls); }
        this.closeProductModal(); this.renderVendorHeader(); this.renderStalls(); this.showToast('✅ Лавка обновлена');
    },

    showVendorOrders() { this.showScreen('screen-picker'); },

    startVendorRegistration() {
        this.pendingRegistration = { step: 1 };
        this.showRegistrationModal();
    },

    showRegistrationModal() {
        const modal = document.getElementById('product-modal');
        const content = document.getElementById('product-modal-content');
        const reg = this.pendingRegistration;
        if (!reg) return;
        let stepContent = '';
        if (reg.step === 1) {
            stepContent = '<div class="p-4"><div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Регистрация лавки (1/4): Контакты</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div><div class="space-y-2"><div><label class="text-[11px] text-gray-600 font-semibold">Телефон</label><input id="reg-v-phone" value="' + (reg.phone || '') + '" class="field-input"></div><div><label class="text-[11px] text-gray-600 font-semibold">Имя владельца</label><input id="reg-v-owner" value="' + (reg.owner || '') + '" class="field-input"></div><div><label class="text-[11px] text-gray-600 font-semibold">Название лавки</label><input id="reg-v-name" value="' + (reg.name || '') + '" class="field-input"></div><button onclick="app.nextRegStep()" class="btn-primary w-full py-2.5 text-sm">Далее →</button></div></div>';
        } else if (reg.step === 2) {
            stepContent = '<div class="p-4"><div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Регистрация лавки (2/4): Юр. данные</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div><div class="space-y-2"><div><label class="text-[11px] text-gray-600 font-semibold">Юр. форма</label><select id="reg-v-legalform" class="field-select"><option value="ИП">ИП</option><option value="ООО">ООО</option><option value="КФХ">КФХ</option><option value="Самозанятый">Самозанятый</option></select></div><div><label class="text-[11px] text-gray-600 font-semibold">Юр. название</label><input id="reg-v-legalname" value="' + (reg.legalName || '') + '" class="field-input" placeholder="ИП Иванов И.И."></div><div><label class="text-[11px] text-gray-600 font-semibold">ИНН</label><input id="reg-v-inn" value="' + (reg.inn || '') + '" class="field-input" placeholder="10 или 12 цифр"></div><div><label class="text-[11px] text-gray-600 font-semibold">Система налогообложения</label><select id="reg-v-tax" class="field-select"><option value="УСН 6%">УСН 6%</option><option value="УСН 15%">УСН 15%</option><option value="ОСН">ОСН</option><option value="ЕСХН">ЕСХН</option><option value="НПД (самозанятый)">НПД (самозанятый)</option></select></div><button onclick="app.nextRegStep()" class="btn-primary w-full py-2.5 text-sm">Далее →</button></div></div>';
        } else if (reg.step === 3) {
            stepContent = '<div class="p-4"><div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Регистрация лавки (3/4): Режим работы</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div><div class="space-y-2"><div class="grid grid-cols-2 gap-2"><div><label class="text-[11px] text-gray-600 font-semibold">Открытие</label><input id="reg-v-open" type="time" value="' + (reg.open || '08:00') + '" class="field-input"></div><div><label class="text-[11px] text-gray-600 font-semibold">Закрытие</label><input id="reg-v-close" type="time" value="' + (reg.close || '20:00') + '" class="field-input"></div></div><div><label class="text-[11px] text-gray-600 font-semibold">Рабочие дни</label><div class="flex flex-wrap gap-1 mt-1" id="reg-v-days"></div></div><button onclick="app.nextRegStep()" class="btn-primary w-full py-2.5 text-sm">Далее →</button></div></div>';
        } else if (reg.step === 4) {
            stepContent = '<div class="p-4"><div class="flex justify-between items-center mb-3"><h3 class="font-extrabold text-base">Регистрация лавки (4/4): Доступ</h3><button onclick="app.closeProductModal()" class="text-gray-400 text-2xl">×</button></div><div class="space-y-2"><div><label class="text-[11px] text-gray-600 font-semibold">Логин для входа</label><input id="reg-v-login" value="' + (reg.login || '') + '" class="field-input"></div><div><label class="text-[11px] text-gray-600 font-semibold">PIN-код (4 цифры)</label><input id="reg-v-pin" type="password" maxlength="4" value="' + (reg.pin || '') + '" class="field-input"></div><div class="bg-green-50 rounded-xl p-3 text-xs text-green-800">✅ После регистрации вы сможете загружать товары.</div><button onclick="app.finishVendorRegistration()" class="btn-primary w-full py-2.5 text-sm">Зарегистрировать лавку</button></div></div>';
        }
        content.innerHTML = stepContent;
        modal.classList.remove('hidden'); modal.classList.add('flex');
        if (reg.step === 3) {
            const daysContainer = document.getElementById('reg-v-days');
            if (daysContainer) {
                const dayNames = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
                const selectedDays = reg.days || [1,2,3,4,5,6];
                daysContainer.innerHTML = dayNames.map((d, i) => '<label class="flex items-center gap-1 bg-gray-100 rounded-lg px-2 py-1 cursor-pointer"><input type="checkbox" value="' + i + '" ' + (selectedDays.includes(i) ? 'checked' : '') + ' class="reg-day-cb"><span class="text-xs">' + d + '</span></label>').join('');
            }
        }
    },

    nextRegStep() {
        const reg = this.pendingRegistration;
        if (reg.step === 1) {
            reg.phone = document.getElementById('reg-v-phone').value.trim();
            reg.owner = document.getElementById('reg-v-owner').value.trim();
            reg.name = document.getElementById('reg-v-name').value.trim();
            if (!reg.phone || !reg.owner || !reg.name) { this.showToast('⚠️ Заполните все поля'); return; }
        } else if (reg.step === 2) {
            reg.legalForm = document.getElementById('reg-v-legalform').value;
            reg.legalName = document.getElementById('reg-v-legalname').value.trim();
            reg.inn = document.getElementById('reg-v-inn').value.trim();
            reg.taxSystem = document.getElementById('reg-v-tax').value;
            if (!reg.legalName || !reg.inn) { this.showToast('⚠️ Заполните юр. данные'); return; }
        } else if (reg.step === 3) {
            reg.open = document.getElementById('reg-v-open').value;
            reg.close = document.getElementById('reg-v-close').value;
            const cbs = document.querySelectorAll('.reg-day-cb:checked');
            reg.days = Array.from(cbs).map(cb => parseInt(cb.value));
            if (reg.days.length === 0) { this.showToast('⚠️ Выберите рабочие дни'); return; }
        }
        reg.step++;
        this.showRegistrationModal();
    },

    finishVendorRegistration() {
        const reg = this.pendingRegistration;
        reg.login = document.getElementById('reg-v-login').value.trim();
        reg.pin = document.getElementById('reg-v-pin').value.trim();
        if (!reg.login || reg.pin.length !== 4) { this.showToast('⚠️ Логин и 4-значный PIN обязательны'); return; }
        if (DB.stalls.find(s => s.login === reg.login)) { this.showToast('⚠️ Логин уже занят'); return; }
        const market = DB.getCurrentMarket();
        const stallNumber = '№' + (DB.stalls.length + 1);
        const newStall = {
            id: 'stall-' + Date.now(),
            marketId: market ? market.id : 'south',
            number: stallNumber,
            name: reg.name,
            owner: reg.owner,
            rating: 5.0,
            photo: null,
            description: 'Новая лавка на рынке',
            specialization: 'mixed',
            legalName: reg.legalForm + ' ' + reg.legalName,
            inn: reg.inn,
            tradePlace: stallNumber,
            login: reg.login,
            pin: reg.pin,
            workHours: { open: reg.open, close: reg.close, days: reg.days },
            closedToday: false,
            taxSystem: reg.taxSystem,
            registered: true
        };
        DB.stalls.push(newStall);
        DB.save(DB_KEYS.STALLS, DB.stalls);
        DB.currentVendorStallId = newStall.id;
        DB.save(DB_KEYS.CURRENT_VENDOR, newStall.id);
        DB.login(reg.phone, 'vendor');
        this.closeProductModal();
        this.pendingRegistration = null;
        this.showMainApp();
        this.showToast('✅ Лавка зарегистрирована!');
    },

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
            if (msg.previewHTML) { const prev = document.createElement('div'); prev.className = 'chat-preview'; prev.innerHTML = msg.previewHTML; row.appendChild(prev); }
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
        const stallProducts = DB.getProductsByStall(DB.currentVendorStallId).map(p => ({ id: p.id, name: p.name, pricePerUnit: p.pricePerUnit, unitType: p.unitType, unitLabel: p.unitLabel }));
        const parsed = await this.callAI({ mode: 'text', text, stallProducts });
        if (!parsed || !parsed.actions) { this.chatHistory.push({ role: 'assistant', text: 'Не понял команды.' }); this.renderChat(); return; }
        const previewHTML = this.buildAIPreviewHTML(parsed.actions);
        this.chatHistory.push({ role: 'assistant', text: 'Понял ' + parsed.actions.length + ' команд(ы):', previewHTML, _actions: parsed.actions });
        this.renderChat();
    },

    buildAIPreviewHTML(actions) {
        return '<div class="space-y-1 text-xs">' + actions.map(a => {
            if (a.type === 'price') return '<div class="text-blue-700">💰 ' + a.name + ' → ' + a.value + ' ₽</div>';
            if (a.type === 'hide') return '<div class="text-orange-700">⏸ Скрыть: ' + a.name + '</div>';
            if (a.type === 'stock') return '<div class="text-green-700">✅ В наличии: ' + a.name + '</div>';
            if (a.type === 'add') return '<div class="text-green-700">➕ Новый: ' + a.name + ' — ' + a.price + ' ₽</div>';
            return '';
        }).join('') + '</div><button onclick="app.confirmAIChangesFromChat()" class="mt-2 w-full bg-brand-500 text-white py-1.5 rounded-lg text-[11px] font-bold">Применить</button>';
    },

    confirmAIChangesFromChat() {
        const lastAssistant = [...this.chatHistory].reverse().find(m => m.role === 'assistant' && m._actions);
        if (!lastAssistant) return;
        this.applyActions(lastAssistant._actions);
    },

    async callAI(payload) {
        if (this.aiBusy) return null;
        this.aiBusy = true;
        try {
            const res = await fetch(AI_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            if (!res.ok) { const errText = await res.text(); throw new Error('Сервер ИИ (' + res.status + ')'); }
            const data = await res.json();
            if (!data.ok) throw new Error(data.error || 'Ошибка ИИ');
            return data.parsed;
        } catch (e) { console.warn('ИИ:', e.message); return null; }
        finally { this.aiBusy = false; }
    },

    async handleVendorPhotoUpload(input) {
        const file = input.files[0];
        if (!file) return;
        const dataUrl = await compressImage(file);
        this.chatHistory.push({ role: 'user', text: '📷 Фото ценника' });
        this.renderChat();
        const parsed = await this.callAI({ mode: 'vision', imageBase64: dataUrl });
        if (!parsed || !parsed.products) { this.chatHistory.push({ role: 'assistant', text: 'Не удалось распознать.' }); this.renderChat(); input.value = ''; return; }
        const previewHTML = this.buildImportPreviewHTML(parsed.products);
        this.chatHistory.push({ role: 'assistant', text: 'Нашёл ' + parsed.products.length + ' товаров:', previewHTML, _products: parsed.products });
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
                if (!parsed || !parsed.products) { this.chatHistory.push({ role: 'assistant', text: 'Не удалось прочитать файл.' }); this.renderChat(); return; }
                const previewHTML = this.buildImportPreviewHTML(parsed.products);
                this.chatHistory.push({ role: 'assistant', text: 'Нашёл ' + parsed.products.length + ' товаров:', previewHTML, _products: parsed.products });
                this.renderChat();
            } catch (err) { this.showToast('⚠️ Ошибка чтения'); console.error(err); }
        };
        reader.readAsArrayBuffer(file);
        input.value = '';
    },

    buildImportPreviewHTML(products) {
        return '<div class="max-h-32 overflow-y-auto text-xs space-y-0.5">' + products.map(p => '<div class="flex justify-between border-b border-gray-100 py-0.5"><span>' + (p.emoji || '📦') + ' ' + p.name + '</span><span class="font-bold text-brand-700">' + p.price + ' ₽</span></div>').join('') + '</div><button onclick="app.importProductsFromChat()" class="mt-2 w-full bg-brand-500 text-white py-1.5 rounded-lg text-[11px] font-bold">Добавить все</button>';
    },

    importProductsFromChat() {
        const last = [...this.chatHistory].reverse().find(m => m.role === 'assistant' && m._products);
        if (!last) return;
        this.importProducts(last._products);
    },

    applyActions(actions) {
        const stallId = DB.currentVendorStallId;
        const stall = DB.getStall(stallId);
        actions.forEach(a => {
            const match = (name) => { const n = cleanName(name); return DB.products.find(p => p.stallId === stallId && cleanName(p.name).includes(n)); };
            if (a.type === 'price') { const p = match(a.name); if (p) DB.updateProduct(p.id, { pricePerUnit: a.value }); }
            if (a.type === 'hide') { const p = match(a.name); if (p) DB.updateProduct(p.id, { inStock: false }); }
            if (a.type === 'stock') { const p = match(a.name); if (p) DB.updateProduct(p.id, { inStock: true }); }
            if (a.type === 'add') {
                const forbidden = Compliance.checkForbidden(a.name);
                if (forbidden.forbidden) { this.showToast('🚫 ' + a.name + ' запрещён'); return; }
                const existing = match(a.name);
                if (existing) { DB.updateProduct(existing.id, { pricePerUnit: a.price, inStock: true }); }
                else {
                    const packaging = this.detectPackaging(a);
                    const newProduct = {
                        stallId, categoryId: a.category || 'cat-1', subcategoryId: this.guessSubcategory(a.category), name: a.name, pricePerUnit: a.price,
                        unitType: packaging.unitType, unitLabel: packaging.unitLabel, step: packaging.step,
                        emoji: a.emoji || '📦', images: [], stock: null,
                        description: a.description || this.generateAutoDescription(a.name, a.category),
                        inStock: true, status: 'draft',
                        nutrition: { protein: 0, fat: 0, carbs: 0, calories: 0 },
                        ingredients: '', shelfLife: '', storageConditions: '',
                        mercuryDoc: null, declarationDoc: null, chestnyZnakDoc: null,
                        isOnSale: false, salePrice: null,
                        brand: stall ? stall.name : '', country: 'Россия', productType: ''
                    };
                    const result = DB.addProduct(newProduct);
                    if (result.error) this.showToast('🚫 ' + result.error);
                }
            }
        });
        this.renderVendorProducts();
        this.showToast('✅ Витрина обновлена');
    },

    guessSubcategory(catId) {
        const map = { 'cat-1': 'vegs-fresh', 'cat-2': 'milk-cream', 'cat-3': 'bread-lavash', 'cat-4': 'meat-poultry-raw', 'cat-5': 'fish-raw', 'cat-6': 'chocolate-candy', 'cat-7': 'chips-crackers', 'cat-8': 'pasta-grains', 'cat-9': 'frozen-dumplings', 'cat-10': 'water', 'cat-11': 'ready-combo' };
        return map[catId] || 'vegs-fresh';
    },

    detectPackaging(a) {
        if (a.unitType === 'pcs') return { unitType: 'pcs', unitLabel: a.unitLabel || 'шт', step: 1 };
        if (a.unitType === 'kg') { const cat = a.category; if (cat === 'cat-2' || cat === 'cat-6') return { unitType: 'kg', unitLabel: 'кг', step: 0.2 }; return { unitType: 'kg', unitLabel: 'кг', step: 0.5 }; }
        if (a.unit && ['шт', 'пучок', 'уп', 'л', 'дес'].includes(a.unit)) return { unitType: 'pcs', unitLabel: a.unit, step: 1 };
        const cat = a.category;
        if (cat === 'cat-2' || cat === 'cat-6') return { unitType: 'kg', unitLabel: 'кг', step: 0.2 };
        return { unitType: 'kg', unitLabel: 'кг', step: 0.5 };
    },

    importProducts(products) {
        const stallId = DB.currentVendorStallId;
        const stall = DB.getStall(stallId);
        let created = 0, updated = 0, rejected = 0;
        products.forEach(p => {
            const forbidden = Compliance.checkForbidden(p.name);
            if (forbidden.forbidden) { rejected++; return; }
            const existing = DB.products.find(pr => pr.stallId === stallId && pr.name.toLowerCase().includes(p.name.toLowerCase()));
            const packaging = this.detectPackaging(p);
            if (existing) {
                DB.updateProduct(existing.id, { pricePerUnit: p.price, inStock: true, unitType: packaging.unitType, unitLabel: packaging.unitLabel, step: packaging.step });
                updated++;
            } else {
                const newProduct = {
                    stallId, categoryId: p.category || 'cat-1', subcategoryId: this.guessSubcategory(p.category), name: p.name, pricePerUnit: p.price,
                    unitType: packaging.unitType, unitLabel: packaging.unitLabel, step: packaging.step,
                    emoji: p.emoji || '📦', images: [], stock: null,
                    description: p.description || this.generateAutoDescription(p.name, p.category),
                    inStock: true, status: 'draft',
                    nutrition: { protein: 0, fat: 0, carbs: 0, calories: 0 },
                    ingredients: '', shelfLife: '', storageConditions: '',
                    mercuryDoc: null, declarationDoc: null, chestnyZnakDoc: null,
                    isOnSale: false, salePrice: null,
                    brand: stall ? stall.name : '', country: 'Россия', productType: ''
                };
                const result = DB.addProduct(newProduct);
                if (result.error) rejected++; else created++;
            }
        });
        this.renderVendorProducts();
        this.showToast('✅ Создано: ' + created + ', обновлено: ' + updated + (rejected > 0 ? ', отклонено: ' + rejected : ''));
    },

    renderAdmin() {
        const stats = DB.getAdminStats();
        const g = document.getElementById('admin-gmv'); if (g) g.textContent = stats.gmv + ' ₽';
        const pr = document.getElementById('admin-profit'); if (pr) pr.textContent = stats.profit + ' ₽';
        const c1 = document.getElementById('admin-commission'); if (c1) c1.value = DB.settings.commissionPercent;
        const c2 = document.getElementById('admin-reserve'); if (c2) c2.value = DB.settings.reservePercent;
        const c3 = document.getElementById('admin-delivery'); if (c3) c3.value = DB.settings.deliveryFee;
        const c4 = document.getElementById('admin-free-delivery'); if (c4) c4.value = DB.settings.freeDeliveryThreshold;
        const pd = document.getElementById('admin-payouts-list');
        if (!pd) return;
        pd.innerHTML = '';
        if (stats.payouts.length === 0) pd.innerHTML = '<p class="text-xs text-gray-400">Нет выплат</p>';
        else stats.payouts.forEach(p => { const div = document.createElement('div'); div.className = 'flex justify-between items-center bg-gray-50 rounded-lg p-2 text-xs'; div.innerHTML = '<span>' + p.stallName + '</span><span class="font-extrabold">' + p.amount + ' ₽</span>'; pd.appendChild(div); });
    },
    saveAdminSettings() {
        DB.settings.commissionPercent = parseFloat(document.getElementById('admin-commission').value) || 12;
        DB.settings.reservePercent = parseFloat(document.getElementById('admin-reserve').value) || 10;
        DB.settings.deliveryFee = parseFloat(document.getElementById('admin-delivery').value) || 120;
        DB.settings.freeDeliveryThreshold = parseFloat(document.getElementById('admin-free-delivery').value) || 2500;
        DB.settings.roadCoefficient = parseFloat(document.getElementById('admin-road-coeff').value) || 1.28;
        DB.settings.pricePerKmCity = parseFloat(document.getElementById('admin-price-km').value) || 22;
        DB.save(DB_KEYS.SETTINGS, DB.settings);
        this.showToast('✅ Настройки сохранены'); this.renderAdmin();
    },

    showToast(msg) {
        const c = document.getElementById('toast-container');
        const t = document.createElement('div');
        t.className = 'toast'; t.textContent = msg;
        c.appendChild(t);
        setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 2200);
    }
};

document.addEventListener('DOMContentLoaded', () => app.init());
