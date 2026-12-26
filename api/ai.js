// Vercel Serverless Function — прокси к YandexGPT (AI Studio)
// Ключи хранятся в Environment Variables Vercel.

export const config = { runtime: 'edge' };

const API_URL = 'https://llm.api.cloud.yandex.net/foundationModels/v1/completion';
const MODEL = 'yandexgpt-lite'; // стабильная бесплатная модель

function cors(res) {
  res.headers.set('Access-Control-Allow-Origin', '*');
  res.headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.headers.set('Access-Control-Allow-Headers', 'Content-Type');
}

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

async function callYandex(promptText, imageBase64) {
  const key = process.env.YANDEX_API_KEY;
  const folder = process.env.YANDEX_FOLDER_ID;
  if (!key || !folder) {
    throw new Error('Не заданы YANDEX_API_KEY / YANDEX_FOLDER_ID в Vercel');
  }

  const messages = [];
  if (imageBase64) {
    messages.push({
      role: 'user',
      parts: [
        { text: promptText },
        { inlineData: { mimeType: 'image/jpeg', data: imageBase64.replace(/^data:image\/\w+;base64,/, '') } }
      ]
    });
  } else {
    messages.push({ role: 'user', parts: [{ text: promptText }] });
  }

  const modelUri = `gpt://${folder}/${MODEL}/latest`;

  const resp = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Authorization': 'Api-Key ' + key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      modelUri,
      completionOptions: { stream: false, maxTokens: '2000', temperature: 0.2 },
      messages,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error('Yandex API ' + resp.status + ': ' + errText.slice(0, 200));
  }

  const data = await resp.json();
  const content = data?.result?.alternatives?.[0]?.message?.text;
  if (!content) throw new Error('Пустой ответ модели');
  return content;
}

// Промпты
const SYS_TEXT = `Ты — помощник продавца на маркетплейсе «БазарЛавка».
Распознай команды из сообщения продавца и верни ТОЛЬКО валидный JSON:
{"actions":[{"type":"price","name":"название","value":число},{"type":"hide","name":"название"},{"type":"add","name":"название","price":число,"unit":"кг|шт|л","category":"meat|dairy|vegs|honey|bakery","emoji":"эмодзи"},{"type":"stock","name":"название"}]}
Правила: "закончилось/нет" → hide. "появилось/в наличии" → stock. "название ЧИСЛО" → если похоже на существующий товар → price, иначе add.
Сопоставляй названия нестрого (без падежей).`;

const SYS_VISION = `Ты — распознаватель прайс-листов. Извлеки ВСЕ товары с ценами и верни ТОЛЬКО JSON:
{"products":[{"name":"название","price":число,"unit":"кг|шт|л|пучок","category":"meat|dairy|vegs|honey|bakery","emoji":"эмодзи"}]}
Игнорируй шапки, логотипы, телефон, адрес. Если не уверен в цене — пропускай.`;

const SYS_FILE = `Ты — структуризатор прайс-листов. Найди товары и цены, верни ТОЛЬКО JSON:
{"products":[{"name":"название","price":число,"unit":"кг|шт|л","category":"meat|dairy|vegs|honey|bakery","emoji":"эмодзи"}]}
Игнорируй строки без цены, заголовки, пустые строки.`;

const SYS_CHEF = `Ты — шеф-повар. Из продуктов составь 2 простых рецепта. Верни ТОЛЬКО JSON:
{"recipes":[{"name":"название с эмодзи","time":"время","missing":[{"name":"продукт","emoji":"эмодзи"}]}]}
missing — чего не хватает (пустой массив если хватает).`;

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') { cors(res); return res.status(200).end(); }
  cors(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Метод не поддерживается' });

  try {
    const body = await req.json();
    const { mode, text, imageBase64, fileRows, stallProducts, items } = body;

    let prompt;

    if (mode === 'vision') {
      if (!imageBase64) throw new Error('Нет изображения');
      prompt = SYS_VISION + '\n\nРаспознай товары с фото прайса. Верни JSON.';
      const content = await callYandex(prompt, imageBase64);
      const parsed = extractJson(content);
      return res.status(200).json({ ok: true, parsed: parsed || { products: [] } });

    } else if (mode === 'file') {
      const rowsText = Array.isArray(fileRows) ? fileRows.map(r => r.join(' | ')).join('\n') : String(fileRows || '');
      prompt = SYS_FILE + '\n\nСтроки таблицы:\n' + rowsText.slice(0, 6000);
      const content = await callYandex(prompt);
      const parsed = extractJson(content);
      return res.status(200).json({ ok: true, parsed: parsed || { products: [] } });

    } else if (mode === 'chef') {
      const itemsList = (items || []).join(', ');
      prompt = SYS_CHEF + '\n\nПродукты в корзине: ' + itemsList;
      const content = await callYandex(prompt);
      const parsed = extractJson(content);
      return res.status(200).json({ ok: true, parsed: parsed || { recipes: [] } });

    } else {
      // text
      prompt = SYS_TEXT + '\n\nСООБЩЕНИЕ ПРОДАВЦА: ' + (text || '') + '\n\nТЕКУЩИЕ ТОВАРЫ: ' + JSON.stringify(stallProducts || []);
      const content = await callYandex(prompt);
      const parsed = extractJson(content);
      return res.status(200).json({ ok: true, parsed: parsed || { actions: [] } });
    }

  } catch (e) {
    console.error('AI handler error:', e);
    return res.status(500).json({ ok: false, error: e.message });
  }
}
