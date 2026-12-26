// ============================================================
// Vercel Serverless Function — прокси к YandexGPT (AI Studio)
// Ключи хранятся в Environment Variables Vercel, не в браузере.
// Поддерживает: текст, vision (фото прайса), структурирование Excel/CSV, ИИ-шеф.
// ============================================================

export const config = { runtime: 'edge' };

const API_URL = 'https://llm.api.cloud.yandex.net/v1/chat/completions';
const MODEL_TEXT = 'yandexgpt-5-pro';
const MODEL_VISION = 'yandexgpt-5-pro';

// ---------- CORS ----------
function cors(res) {
  res.headers.set('Access-Control-Allow-Origin', '*');
  res.headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.headers.set('Access-Control-Allow-Headers', 'Content-Type');
}

// ---------- Вытаскиваем JSON из ответа модели ----------
function extractJson(text) {
  if (!text) return null;
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const first = t.indexOf('{');
  const last = t.lastIndexOf('}');
  if (first !== -1 && last !== -1) t = t.slice(first, last + 1);
  try { return JSON.parse(t); } catch (e) { return null; }
}

// ---------- Вызов YandexGPT ----------
async function callYandex(messages, model) {
  const key = process.env.YANDEX_API_KEY;
  const folder = process.env.YANDEX_FOLDER_ID;
  if (!key || !folder) {
    throw new Error('Не заданы YANDEX_API_KEY / YANDEX_FOLDER_ID в Vercel Environment Variables');
  }
  const resp = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Authorization': 'Api-Key ' + key,
      'Content-Type': 'application/json',
      'x-folder-id': folder,
    },
    body: JSON.stringify({
      model: 'gpt://' + folder + '/' + model,
      messages,
      temperature: 0.2,
      max_tokens: 2000,
      stream: false,
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error('Yandex API ' + resp.status + ': ' + errText.slice(0, 300));
  }
  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Пустой ответ модели');
  return content;
}

// ---------- Системные промпты ----------
const SYS_TEXT = `Ты — помощник продавца на маркетплейсе «БазарЛавка».
Тебе даётся свободное сообщение продавца (как голосовое или чат) и список его текущих товаров в JSON.
Распознай команды и верни ТОЛЬКО валидный JSON без пояснений:
{"actions":[{"type":"price","name":"название","value":число},{"type":"hide","name":"название"},{"type":"add","name":"название","price":число,"unit":"кг|шт|л","category":"meat|dairy|vegs|honey|bakery","emoji":"эмодзи"},{"type":"stock","name":"название"}]}
Правила:
- "закончилось/не осталось/нет" → hide. "появилось/в наличии/привёз" → stock.
- "название ЧИСЛО" → если название похоже на существующий товар → price, иначе add.
- category: мясо/говядина/курица/фарш=meat, молоко/сыр/творог/сметана=dairy, овощи/фрукты/зелень=vegs, мёд/орехи=honey, хлеб/выпечка/пирожки=bakery.
- emoji подбери подходящий.
- Сопоставляй названия нестрого (без падежей).`;

const SYS_VISION = `Ты — распознаватель прайс-листов. Тебе дано фото (вывеска, ценник, таблица, чек).
Извлеки ВСЕ товары с ценами и верни ТОЛЬКО валидный JSON:
{"products":[{"name":"название","price":число,"unit":"кг|шт|л|пучок","category":"meat|dairy|vegs|honey|bakery","emoji":"эмодзи"}]}
Игнорируй шапки, логотипы, телефон, адрес, мусорные строки.
Если цена за кг/шт не указана — ставь unit "кг".
Если не уверен в цене — пропускай товар. Верни только JSON.`;

const SYS_FILE = `Ты — структуризатор прайс-листов из Excel/CSV. Тебе даны строки таблицы (возможно с мусором).
Найди товары и цены, верни ТОЛЬКО валидный JSON:
{"products":[{"name":"название","price":число,"unit":"кг|шт|л","category":"meat|dairy|vegs|honey|bakery","emoji":"эмодзи"}]}
Игнорируй строки без цены, заголовки колонок, пустые строки, номера.
Определяй единицы по контексту (кг/шт/л). category по смыслу названия.`;

const SYS_CHEF = `Ты — шеф-повар маркетплейса «БазарЛавка».
Из предложенных продуктов в корзине составь 2 простых и вкусных рецепта.
Верни ТОЛЬКО валидный JSON без пояснений:
{"recipes":[{"name":"название рецепта с эмодзи","time":"время готовки","missing":[{"name":"название недостающего продукта","emoji":"эмодзи"}]}]}
missing — чего не хватает из списка (пустой массив если хватает).
Если продуктов мало — всё равно придумай 2 рецепта.`;

// ---------- Главный обработчик ----------
export default async function handler(req, res) {
  if (req.method === 'OPTIONS') { cors(res); return res.status(200).end(); }
  cors(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Метод не поддерживается' });

  try {
    const body = await req.json();
    const { mode, text, imageBase64, fileRows, stallProducts, items } = body;

    let content;

    if (mode === 'vision') {
      // Распознавание фото прайса
      if (!imageBase64) throw new Error('Нет изображения');
      const dataUrl = imageBase64.startsWith('data:') ? imageBase64 : 'data:image/jpeg;base64,' + imageBase64;
      content = await callYandex([
        { role: 'system', content: SYS_VISION },
        { role: 'user', content: [
          { type: 'text', text: 'Распознай товары с фото прайса. Верни JSON.' },
          { type: 'image_url', image_url: { url: dataUrl } },
        ]},
      ], MODEL_VISION);

    } else if (mode === 'file') {
      // Структурирование Excel/CSV через ИИ
      const rowsText = Array.isArray(fileRows) ? fileRows.map(r => r.join(' | ')).join('\n') : String(fileRows || '');
      content = await callYandex([
        { role: 'system', content: SYS_FILE },
        { role: 'user', content: 'Строки таблицы:\n' + rowsText.slice(0, 6000) },
      ], MODEL_TEXT);

    } else if (mode === 'chef') {
      // ИИ-шеф: рецепты из корзины
      const itemsList = (items || []).join(', ');
      content = await callYandex([
        { role: 'system', content: SYS_CHEF },
        { role: 'user', content: 'Продукты в корзине: ' + itemsList },
      ], MODEL_TEXT);

    } else {
      // Свободный текст продавца
      content = await callYandex([
        { role: 'system', content: SYS_TEXT },
        { role: 'user', content: 'СООБЩЕНИЕ ПРОДАВЦА:\n' + (text || '') + '\n\nТЕКУЩИЕ ТОВАРЫ:\n' + JSON.stringify(stallProducts || []) },
      ], MODEL_TEXT);
    }

    const parsed = extractJson(content);
    if (!parsed) return res.status(200).json({ ok: true, raw: content, parsed: null });
    return res.status(200).json({ ok: true, parsed });

  } catch (e) {
    console.error('AI handler error:', e);
    return res.status(500).json({ ok: false, error: e.message });
  }
}
