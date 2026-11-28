// =====================================================================
//  AI City - سيرفر المدينة
//  وظيفته: يعرض ملفات الموقع + يكلّم Gemini (Google AI Studio) بدالك
//  عشان مفتاحك يبقى مخفي على السيرفر وما يشوفه أحد في المتصفح.
// =====================================================================
const express = require('express');
const path = require('path');
const fs = require('fs');

// ---------------------------------------------------------------------
//  قراءة ملف .env (بدون أي مكتبة إضافية)
// ---------------------------------------------------------------------
(function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
})();

// =====================================================================
//  ⚙️  إعدادات Gemini — هذا القسم الوحيد اللي تحتاج تعرفه
//  ضع المفتاح في ملف .env (محلياً) أو في Environment على Render:
//     GEMINI_API_KEY=مفتاحك_من_Google_AI_Studio
//  اختياري: GEMINI_MODEL=gemini-flash-latest
// =====================================================================
const AI_CONFIG = {
  apiKey: process.env.GEMINI_API_KEY || '',
  model: process.env.GEMINI_MODEL || 'gemini-flash-latest',
  fallbackModel: 'gemini-flash-lite-latest',
  maxOutputTokens: 900,
  minGapMs: 4000,          // أقل وقت بين طلبين من نفس الزائر
  dailyLimit: 600          // حد يومي للطلبات حتى ما تخلص حصتك المجانية
};

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '64kb' }));
// ملفات السيرفر نفسها ممنوعة من العرض
const BLOCKED = ['/server.js', '/package.json', '/package-lock.json', '/.env', '/env.example', '/README.md'];
app.use((req, res, next) => (BLOCKED.includes(req.path) ? res.status(404).end() : next()));
app.use(express.static(__dirname, { dotfiles: 'deny', index: 'index.html' }));

// ---------------------------------------------------------------------
//  حماية بسيطة من كثرة الطلبات
// ---------------------------------------------------------------------
const lastCall = new Map();
let dayKey = new Date().toISOString().slice(0, 10);
let dayCount = 0;

function allowRequest(ip) {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== dayKey) { dayKey = today; dayCount = 0; }
  if (dayCount >= AI_CONFIG.dailyLimit) return 'daily';
  const now = Date.now();
  const prev = lastCall.get(ip) || 0;
  if (now - prev < AI_CONFIG.minGapMs) return 'fast';
  lastCall.set(ip, now);
  dayCount++;
  return 'ok';
}

// ---------------------------------------------------------------------
//  الاتصال بـ Gemini
// ---------------------------------------------------------------------
async function callGemini(model, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = {
    systemInstruction: {
      parts: [{ text: 'أنت راوي لعبة محاكاة مدينة اسمها AI City. تكتب بالعربية بلهجة سعودية خفيفة، بجمل قصيرة ودرامية، بدون أي وصف عنيف أو دموي أو مؤذٍ. أعد النص المطلوب فقط بدون مقدمات.' }]
    },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: AI_CONFIG.maxOutputTokens }
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': AI_CONFIG.apiKey },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data && data.error && data.error.message) || ('HTTP ' + res.status);
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  const text = parts.filter(p => p.text && !p.thought).map(p => p.text).join('').trim();
  if (!text) throw new Error('رد فاضي من Gemini');
  return text;
}

app.get('/api/status', (req, res) => {
  res.json({ ai: Boolean(AI_CONFIG.apiKey), model: AI_CONFIG.model });
});

app.post('/api/ai', async (req, res) => {
  if (!AI_CONFIG.apiKey) return res.status(503).json({ error: 'no_key' });
  const prompt = (req.body && typeof req.body.prompt === 'string') ? req.body.prompt.slice(0, 4000) : '';
  if (!prompt) return res.status(400).json({ error: 'no_prompt' });
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'x';
  const allowed = allowRequest(String(ip).split(',')[0].trim());
  if (allowed !== 'ok') return res.status(429).json({ error: allowed });
  try {
    let text;
    try {
      text = await callGemini(AI_CONFIG.model, prompt);
    } catch (e) {
      if (e.status === 404 || e.status === 400) text = await callGemini(AI_CONFIG.fallbackModel, prompt);
      else throw e;
    }
    res.json({ text });
  } catch (e) {
    console.error('[Gemini]', e.message);
    res.status(502).json({ error: 'gemini_failed', detail: e.message });
  }
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

app.listen(PORT, () => {
  console.log('==========================================');
  console.log('  AI City شغالة على: http://localhost:' + PORT);
  console.log('  Gemini: ' + (AI_CONFIG.apiKey ? 'مفعّل (' + AI_CONFIG.model + ')' : 'غير مفعّل - المحاكاة تشتغل بالمحرك المحلي'));
  console.log('==========================================');
});
