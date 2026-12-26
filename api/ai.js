// Vercel Serverless Function — прокси к Yandex AI Studio (OpenAI-совместимый API)
// Node.js runtime.

const API_URL = 'https://ai.api.cloud.yandex.net/v1/chat/completions';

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

async function callYandex(messages, model) {
  const key = process.env.YANDEX_API_KEY;
  const folder = process.env.YANDEX_FOLDER_ID;
  
  // Диагностика
  console.log('=== AI DEBUG ===');
  console.log('Key length:', key ? key.length : 'EMPTY');
  console.log('Key head:', key ? key.substring(0, 6) : '-');
  console.log('Key tail:', key ? key.substring(key.length - 6) : '-');
  console.log('Folder:', folder || 'EMPTY');
  console.log('Model:', model);
  console.log('================');
  
  if (!key || !folder) {
    throw new Error('Не заданы YANDEX_API_KEY или YANDEX_FOLDER_ID в Vercel');
  }
  
  const resp = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt://' + folder + '/' + model,
      messages,
      temperature: 0.2,
      max_tokens: 2000,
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

// Промпты
const SYS_TEXT = `Ты — помощник продавца на маркетплейсе «БазарЛавка».
Распознай команды из сообщения продавца и верни ТОЛЬКО валидный JSON:
{"actions":[{"type":"price","name":"название","value":число},{"type":"hide","name":"название"},{"type":"add","name":"название","price":число,"unit":"кг|шт|л","category":"meat|dairy|vegs|honey|bakery","emoji":"эмодзи","description":"короткое продающее описание"},{"type":"stock","name":"название"}]}
Правила: "закончилось/нет" → hide. "появилось/в наличии" → stock. "название ЧИСЛО" → если похоже на существующий товар → price, иначе add.
Сопоставляй названия нестрого (без падежей).`;

const SYS_VISION = `Ты — распознаватель прайс-листов и ценников. Тебе дано фото.
Извлеки ВСЕ товары с ценами и верни ТОЛЬКО валидный JSON:
{"products":[{"name":"название","price":число,"unit":"кг|шт|л|пучок","category":"meat|dairy|vegs|honey|bakery","emoji":"эмодзи","description":"короткое продающее описание"}]}
Игнорируй шапки, логотипы, телефон, адрес, мусорные строки.
Если цена за кг/шт не указана — ставь unit "кг".
category по смыслу названия. Для каждого товара подбери emoji и напиши description (1 предложение).
Если не уверен в цене — пропускай товар. Верни только JSON.`;

const SYS_FILE = `Ты — структуризатор прайс-листов из Excel/CSV. Тебе даны строки таблицы.
Найди товары и цены, верни ТОЛЬКО валидный JSON:
{"products":[{"name":"название","price":число,"unit":"кг|шт|л","category":"meat|dairy|vegs|honey|bakery","emoji":"эмодзи","description":"короткое продающее описание"}]}
Игнорируй строки без цены, заголовки, пустые строки, итоги, НДС.
Определяй единицы по контексту. category по смыслу названия.
Для каждого товара подбери emoji и напиши description (1 предложение).
Верни только JSON.`;

const SYS_CHEF = `Ты — шеф-повар маркетплейса «БазарЛавка». Из продуктов в корзине составь 2 простых рецепта.
Верни ТОЛЬКО валидный JSON:
{"recipes":[{"name":"название с эмодзи","time":"время","missing":[{"name":"продукт","emoji":"эмодзи"}]}]}
missing — чего не хватает (пустой массив если хватает).`;

// Главный обработчик
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Метод не поддерживается' });

  const VISION_MODEL = process.env.YANDEX_VISION_MODEL || 'qwen4-35b-a3b/latest';
  const TEXT_MODEL = process.env.YANDEX_TEXT_MODEL || 'yandexgpt-4-lite/latest';

  try {
    const body = req.body;
    const { mode, text, imageBase64, fileRows, stallProducts, items } = body;

    let content;

    if (mode === 'vision') {
      if (!imageBase64) throw new Error('Нет изображения');
      const dataUrl = imageBase64.startsWith('data:')
        ? imageBase64
        : 'data:image/jpeg;base64,' + imageBase64;
      content = await callYandex([
        { role: 'system', content: SYS_VISION },
        { role: 'user', content: [
          { type: 'text', text: 'Распознай товары с фото прайса. Верни JSON.' },
          { type: 'image_url', image_url: { url: dataUrl } },
        ]},
      ], VISION_MODEL);

    } else if (mode === 'file') {
      const rowsText = Array.isArray(fileRows)
        ? fileRows.map(r => Array.isArray(r) ? r.join(' | ') : String(r)).join('\n')
        : String(fileRows || '');
      content = await callYandex([
        { role: 'system', content: SYS_FILE },
        { role: 'user', content: 'Строки таблицы:\n' + rowsText.slice(0, 6000) },
      ], TEXT_MODEL);

    } else if (mode === 'chef') {
      const itemsList = (items || []).join(', ');
      content = await callYandex([
        { role: 'system', content: SYS_CHEF },
        { role: 'user', content: 'Продукты в корзине: ' + itemsList },
      ], TEXT_MODEL);

    } else {
      content = await callYandex([
        { role: 'system', content: SYS_TEXT },
        { role: 'user', content: 'СООБЩЕНИЕ ПРОДАВЦА:\n' + (text || '') + '\n\nТЕКУЩИЕ ТОВАРЫ:\n' + JSON.stringify(stallProducts || []) },
      ], TEXT_MODEL);
    }

    const parsed = extractJson(content);
    if (!parsed) return res.status(200).json({ ok: true, raw: content, parsed: null });
    return res.status(200).json({ ok: true, parsed });

  } catch (e) {
    console.error('AI handler error:', e);
    return res.status(500).json({ ok: false, error: e.message });
  }
}
