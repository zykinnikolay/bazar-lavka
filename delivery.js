// ============================================================
// МОДУЛЬ DELIVERY — расчёт доставки, слоты, геолокация
// Бесплатный расчёт через Яндекс.Карты (без платного Router API)
// ============================================================

const Delivery = {

    // ---------- КОНСТАНТЫ ----------
    ASSEMBLY_TIME_MIN: 45, // время сборки заказа в минутах
    MIN_SLOT_DURATION_MIN: 120, // длительность слота в минутах
    MAX_WEIGHT_PER_COURIER: {
        'Пеший': 8,
        'Вело': 15,
        'Авто': 50
    },

    // ---------- 1. ГЕОЛОКАЦИЯ ПОКУПАТЕЛЯ ----------

    // Получить текущую геопозицию
    async getCurrentPosition() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error('Геолокация не поддерживается браузером'));
                return;
            }
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    resolve({
                        lat: position.coords.latitude,
                        lon: position.coords.longitude,
                        accuracy: position.coords.accuracy
                    });
                },
                (error) => {
                    reject(new Error('Ошибка геолокации: ' + error.message));
                },
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
            );
        });
    },

    // Получить адрес по координатам через Яндекс.Карты (геокодер)
    async getAddressByCoords(lat, lon) {
        if (typeof ymaps === 'undefined') {
            return { formatted: 'Координаты: ' + lat.toFixed(4) + ', ' + lon.toFixed(4) };
        }
        try {
            const result = await ymaps.geocode([lat, lon]);
            const firstGeoObject = result.geoObjects.get(0);
            if (firstGeoObject) {
                return {
                    formatted: firstGeoObject.getAddressLine(),
                    city: firstGeoObject.getLocalities().length ? firstGeoObject.getLocalities()[0] : firstGeoObject.getAdministrativeAreas()[0],
                    street: firstGeoObject.getThoroughfare() || '',
                    house: firstGeoObject.getPremiseNumber() || '',
                    lat, lon
                };
            }
        } catch (e) {
            console.warn('Ошибка геокодера:', e);
        }
        return { formatted: 'Координаты: ' + lat.toFixed(4) + ', ' + lon.toFixed(4), lat, lon };
    },

    // Получить координаты по адресу через Яндекс.Карты (геокодер)
    async getCoordsByAddress(address) {
        if (typeof ymaps === 'undefined') {
            return null;
        }
        try {
            const result = await ymaps.geocode(address);
            const firstGeoObject = result.geoObjects.get(0);
            if (firstGeoObject) {
                const coords = firstGeoObject.geometry.getCoordinates();
                return { lat: coords[0], lon: coords[1] };
            }
        } catch (e) {
            console.warn('Ошибка геокодера:', e);
        }
        return null;
    },

    // ---------- 2. РАСЧЁТ ДИСТАНЦИИ ----------

    // Расстояние по прямой (формула гаверсинуса) в км
    getDistanceKm(lat1, lon1, lat2, lon2) {
        const R = 6371; // радиус Земли в км
        const dLat = this.toRad(lat2 - lat1);
        const dLon = this.toRad(lon2 - lon1);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) *
                  Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    },

    toRad(deg) {
        return deg * (Math.PI / 180);
    },

    // Расчётная дистанция с учётом дорожного коэффициента
    getEstimatedDistanceKm(fromCoords, toCoords) {
        const straight = this.getDistanceKm(fromCoords[0], fromCoords[1], toCoords[0], toCoords[1]);
        const coeff = DB.settings.roadCoefficient || 1.28;
        return Number((straight * coeff).toFixed(2));
    },

    // ---------- 3. РАСЧЁТ СТОИМОСТИ ДОСТАВКИ ----------

    calculateDeliveryCost(distanceKm, totalWeightKg, orderTotalRub) {
        const settings = DB.settings;
        let cost = 0;

        // Базовая подача за первые 2 км
        const baseDistance = 2;
        if (distanceKm <= baseDistance) {
            cost = settings.baseDeliveryFee || 120;
        } else {
            cost = settings.baseDeliveryFee || 120;
            const extraKm = distanceKm - baseDistance;

            // Город vs пригород (порог 10 км)
            const suburbThreshold = 10;
            if (distanceKm <= suburbThreshold) {
                cost += extraKm * (settings.pricePerKmCity || 22);
            } else {
                const cityPart = suburbThreshold - baseDistance;
                const suburbPart = extraKm - cityPart;
                cost += cityPart * (settings.pricePerKmCity || 22);
                cost += suburbPart * (settings.pricePerKmSuburb || 30);
            }
        }

        // Коэффициент спроса/погоды
        const demandCoeff = settings.demandCoefficient || 1.0;
        cost *= demandCoeff;

        // Надбавка за тяжёлый вес
        const weightThreshold = settings.extraWeightThreshold || 10;
        if (totalWeightKg > weightThreshold) {
            const extraWeight = totalWeightKg - weightThreshold;
            const extraFee = Math.ceil(extraWeight / 10) * (settings.extraWeightFee || 50);
            cost += extraFee;
        }

        // Бесплатная доставка при определённой сумме заказа и расстоянии
        const freeThreshold = settings.freeDeliveryThreshold || 2500;
        const freeDistance = 5; // км
        if (orderTotalRub >= freeThreshold && distanceKm <= freeDistance) {
            cost = 0;
        }

        // Округление до 5 ₽
        cost = Math.round(cost / 5) * 5;

        return {
            cost: Math.max(0, cost),
            distance: distanceKm,
            free: cost === 0,
            breakdown: {
                base: settings.baseDeliveryFee || 120,
                perKm: distanceKm > 2 ? (distanceKm <= 10 ? settings.pricePerKmCity || 22 : settings.pricePerKmSuburb || 30) : 0,
                demandCoeff,
                weightFee: totalWeightKg > weightThreshold ? Math.ceil((totalWeightKg - weightThreshold) / 10) * (settings.extraWeightFee || 50) : 0,
                freeReason: cost === 0 ? 'Заказ от ' + freeThreshold + ' ₽ в радиусе ' + freeDistance + ' км' : null
            }
        };
    },

    // ---------- 4. СОХРАНЁННЫЕ АДРЕСА ПОКУПАТЕЛЯ ----------

    getSavedAddresses(userId) {
        const key = 'bazar_addresses_' + userId;
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : [];
        } catch (e) { return []; }
    },

    saveAddress(userId, address) {
        const addresses = this.getSavedAddresses(userId);
        address.id = 'addr_' + Date.now();
        address.createdAt = new Date().toISOString();
        addresses.push(address);
        localStorage.setItem('bazar_addresses_' + userId, JSON.stringify(addresses));
        return address;
    },

    deleteAddress(userId, addressId) {
        const addresses = this.getSavedAddresses(userId).filter(a => a.id !== addressId);
        localStorage.setItem('bazar_addresses_' + userId, JSON.stringify(addresses));
    },

    updateAddress(userId, addressId, updates) {
        const addresses = this.getSavedAddresses(userId);
        const idx = addresses.findIndex(a => a.id === addressId);
        if (idx !== -1) {
            addresses[idx] = { ...addresses[idx], ...updates };
            localStorage.setItem('bazar_addresses_' + userId, JSON.stringify(addresses));
            return addresses[idx];
        }
        return null;
    },

    // ---------- 5. СЛОТЫ ДОСТАВКИ ----------

    // Получить доступные слоты на сегодня и завтра
    getAvailableSlots(marketId, cartItems) {
        const market = DB.getMarket(marketId);
        if (!market) return [];

        const now = new Date();
        const slots = [];

        // Собираем лавки из корзины
        const stallIds = [...new Set(cartItems.map(item => {
            const p = DB.getProduct(item.productId);
            return p ? p.stallId : null;
        }).filter(Boolean))];
        const stalls = stallIds.map(id => DB.getStall(id)).filter(Boolean);

        // Находим самое раннее закрытие среди лавок и рынка
        const marketClose = this.parseTime(market.workHours.close);
        const earliestClose = stalls.reduce((min, stall) => {
            const stallClose = this.parseTime(stall.workHours.close);
            return stallClose < min ? stallClose : min;
        }, marketClose);

        const earliestClosingStall = stalls.find(s => this.parseTime(s.workHours.close) === earliestClose);

        // Экспресс-доставка "Как можно быстрее"
        const expressAvailable = this.isExpressAvailable(now, earliestClose, marketClose);
        slots.push({
            id: 'express',
            label: 'Как можно быстрее (~45–60 мин)',
            time: this.formatTimeRange(now, new Date(now.getTime() + 60 * 60 * 1000)),
            available: expressAvailable,
            warning: !expressAvailable ? 'Рынок или одна из лавок скоро закрывается' : null,
            closingInfo: earliestClosingStall ? 'Лавка ' + earliestClosingStall.name + ' закрывается в ' + earliestClosingStall.workHours.close : null
        });

        // Двухчасовые слоты на сегодня
        const todaySlots = this.generateTimeSlots(now, earliestClose, marketClose, true);
        slots.push(...todaySlots);

        // Двухчасовые слоты на завтра
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowSlots = this.generateTimeSlots(tomorrow, marketClose, marketClose, false);
        slots.push(...tomorrowSlots);

        return slots;
    },

    // Проверка: доступен ли экспресс-слот
    isExpressAvailable(now, earliestCloseMin, marketCloseMin) {
        const nowMin = now.getHours() * 60 + now.getMinutes();
        const timeToClose = earliestCloseMin - nowMin;
        return timeToClose >= this.ASSEMBLY_TIME_MIN;
    },

    // Генерация двухчасовых слотов
    generateTimeSlots(date, earliestCloseMin, marketCloseMin, isToday) {
        const slots = [];
        const slotStarts = [10, 12, 14, 16, 18, 20];
        const now = new Date();
        const nowMin = now.getHours() * 60 + now.getMinutes();

        slotStarts.forEach(startHour => {
            const startMin = startHour * 60;
            const endMin = startMin + this.MIN_SLOT_DURATION_MIN;

            // Проверка: слот должен быть в будущем (для сегодня)
            if (isToday && startMin <= nowMin) return;

            // Проверка: слот должен укладываться в время работы рынка и самой ранней лавки
            if (endMin > earliestCloseMin) {
                // Слот частично или полностью после закрытия — блокируем
                slots.push({
                    id: 'slot-' + startHour + '-' + (isToday ? 'today' : 'tomorrow'),
                    label: this.formatSlotLabel(startHour, startHour + 2, isToday),
                    time: this.formatSlotTime(startHour, startHour + 2),
                    available: false,
                    warning: 'Недоступно: рынок/лавки закрываются раньше',
                    closingInfo: null
                });
                return;
            }

            slots.push({
                id: 'slot-' + startHour + '-' + (isToday ? 'today' : 'tomorrow'),
                label: this.formatSlotLabel(startHour, startHour + 2, isToday),
                time: this.formatSlotTime(startHour, startHour + 2),
                available: true,
                warning: null,
                closingInfo: null
            });
        });

        return slots;
    },

    parseTime(timeStr) {
        const [h, m] = timeStr.split(':').map(Number);
        return h * 60 + m;
    },

    formatTimeRange(start, end) {
        const fmt = (d) => d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
        return fmt(start) + ' – ' + fmt(end);
    },

    formatSlotTime(startHour, endHour) {
        return startHour.toString().padStart(2, '0') + ':00 – ' + endHour.toString().padStart(2, '0') + ':00';
    },

    formatSlotLabel(startHour, endHour, isToday) {
        const dayLabel = isToday ? 'Сегодня' : 'Завтра';
        return dayLabel + ', ' + this.formatSlotTime(startHour, endHour);
    },

    // ---------- 6. ПРОВЕРКА ДОСТУПНОСТИ ЗАКАЗА ----------

    // Проверить, можно ли оформить заказ с выбранным слотом
    validateOrder(cartItems, slotId, marketId) {
        const market = DB.getMarket(marketId);
        if (!market) return { valid: false, reason: 'Рынок не найден' };

        // Проверка: открыт ли рынок
        if (!DB.isOpenNow(market)) {
            // Если рынок закрыт, проверяем есть ли слоты на завтра
            const isTomorrowSlot = slotId && slotId.includes('tomorrow');
            if (!isTomorrowSlot) {
                return { valid: false, reason: 'Рынок сейчас закрыт. Выберите слот на завтра.' };
            }
        }

        // Проверка: все ли лавки из корзины работают в выбранное время
        const stallIds = [...new Set(cartItems.map(item => {
            const p = DB.getProduct(item.productId);
            return p ? p.stallId : null;
        }).filter(Boolean))];

        const problematicStalls = [];
        stallIds.forEach(stallId => {
            const stall = DB.getStall(stallId);
            if (!stall) return;
            if (!DB.isOpenNow(stall)) {
                problematicStalls.push(stall.name + ' (закрыто до ' + stall.workHours.open + ')');
            }
        });

        if (problematicStalls.length > 0 && slotId === 'express') {
            return { valid: false, reason: 'Некоторые лавки сейчас закрыты: ' + problematicStalls.join(', ') };
        }

        return { valid: true };
    },

    // ---------- 7. РАСЧЁТ ВРЕМЕНИ ДОСТАВКИ ----------

    estimateDeliveryTime(distanceKm) {
        // Базовое время: 45 мин сборка + 2 мин/км дорога + 10 мин на адресе
        const assemblyTime = this.ASSEMBLY_TIME_MIN;
        const roadTime = Math.ceil(distanceKm * 2);
        const addressTime = 10;
        const total = assemblyTime + roadTime + addressTime;
        return Math.ceil(total / 5) * 5; // округление до 5 минут
    },

    // ---------- 8. ОПРЕДЕЛЕНИЕ РАЙОНА ----------

    getDistrictByCoords(lat, lon) {
        const districts = DB.settings.districts || [];
        let closest = null;
        let minDist = Infinity;

        districts.forEach(d => {
            const dist = this.getDistanceKm(lat, lon, d.coords[0], d.coords[1]);
            if (dist < minDist) {
                minDist = dist;
                closest = d;
            }
        });

        // Если ближайший район дальше 5 км — считаем пригородом
        if (minDist > 5) {
            return { name: 'Пригород', distance: minDist };
        }

        return { name: closest ? closest.name : 'Неизвестный район', distance: minDist };
    },

    // ---------- 9. БАТЧИНГ ЗАКАЗОВ ДЛЯ КУРЬЕРА ----------

    // Найти заказы, которые можно объединить в один маршрут
    findBatchableOrders(orders, courierDistrict) {
        const batchable = [];
        const now = new Date();

        orders.forEach(order => {
            if (order.status !== 'weighed') return; // только собранные заказы
            if (order.courierId) return; // уже назначен курьер

            const orderDistrict = order.customer.district;
            const orderSlot = order.deliverySlot;

            // Проверка: тот же район и тот же слот
            const sameDistrict = !courierDistrict || orderDistrict === courierDistrict;
            const sameSlot = orderSlot && orderSlot.includes(now.toISOString().slice(0, 10));

            if (sameDistrict && sameSlot) {
                batchable.push(order);
            }
        });

        return batchable.slice(0, 3); // максимум 3 заказа в батче
    },

    // Рассчитать бонус за батчинг
    calculateBatchingBonus(orderCount) {
        if (orderCount <= 1) return 0;
        if (orderCount === 2) return 50;
        if (orderCount >= 3) return 100;
        return 0;
    },

    // ---------- 10. РАСЧЁТ ВЫПЛАТЫ КУРЬЕРУ ----------

    calculateCourierPayout(deliveryCost, orderWeight, batchCount) {
        const settings = DB.settings;
        const courierShare = settings.courierShare || 0.85;
        const basePayout = deliveryCost * courierShare;

        // Бонус за вес
        const weightBonus = orderWeight > 10 ? 50 : 0;

        // Бонус за батчинг
        const batchBonus = this.calculateBatchingBonus(batchCount);

        return {
            base: Math.round(basePayout),
            weightBonus,
            batchBonus,
            total: Math.round(basePayout) + weightBonus + batchBonus,
            platformFee: Math.round(deliveryCost * (1 - courierShare))
        };
    },

    // ---------- 11. УТИЛИТЫ ДЛЯ UI ----------

    // Получить текст статуса доставки
    getDeliveryStatusText(status) {
        const map = {
            'calculating': '🔄 Рассчитываем стоимость...',
            'ready': '✅ Доставка рассчитана',
            'free': '🎉 Бесплатная доставка!',
            'error': '❌ Ошибка расчёта'
        };
        return map[status] || status;
    },

    // Получить иконку для слота
    getSlotIcon(slot) {
        if (!slot.available) return '🔒';
        if (slot.id === 'express') return '⚡';
        return '🕐';
    },

    // Форматировать стоимость доставки
    formatDeliveryCost(cost) {
        if (cost === 0) return 'Бесплатно';
        return cost + ' ₽';
    },

    // Получить предупреждение для слота
    getSlotWarning(slot) {
        if (!slot.available) return slot.warning;
        if (slot.closingInfo) return '⚠️ ' + slot.closingInfo;
        return null;
    }
};

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Delivery;
}
