const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

app.get('/health', (_req, res) => res.json({ ok: true }));
app.get('/', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.post('/api/send-request', async (req, res) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return res.status(503).json({ message: 'خدمة استقبال الطلبات لم تكتمل إعداداتها بعد.' });
  }

  const { name, phone, email, service, details = '' } = req.body || {};
  const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const safeName = clean(name, 100);
  const safePhone = clean(phone, 40);
  const safeEmail = clean(email, 160);
  const safeService = clean(service, 100);
  const safeDetails = clean(details, 3000);

  if (!safeName || !safePhone || !safeEmail || !safeService) {
    return res.status(400).json({ message: 'من فضلك املأ الاسم ورقم الهاتف والبريد الإلكتروني والخدمة المطلوبة.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) {
    return res.status(400).json({ message: 'اكتب بريدًا إلكترونيًا صحيحًا.' });
  }

  const message = [
    '📩 طلب جديد من موقع اطلبلي',
    '',
    `👤 الاسم: ${safeName}`,
    `📞 الهاتف: ${safePhone}`,
    `✉️ البريد: ${safeEmail}`,
    `🛠️ الخدمة: ${safeService}`,
    `📝 التفاصيل: ${safeDetails || 'لا توجد تفاصيل إضافية'}`
  ].join('\n');

  try {
    const telegramResponse = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: message })
    });
    const result = await telegramResponse.json();
    if (!telegramResponse.ok || !result.ok) {
      console.error('Telegram rejected a request:', result.description || telegramResponse.status);
      return res.status(502).json({ message: 'لم نتمكن من إرسال الطلب إلى فريقنا. حاول مرة أخرى بعد قليل.' });
    }
    return res.json({ ok: true });
  } catch (error) {
    console.error('Telegram request failed:', error.message);
    return res.status(502).json({ message: 'حدث خطأ مؤقت أثناء إرسال الطلب. حاول مرة أخرى.' });
  }
});

app.use((_req, res) => res.status(404).send('Not found'));

app.listen(PORT, () => console.log(`Otlobly server listening on ${PORT}`));
