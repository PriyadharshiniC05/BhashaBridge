// BhashaBridge server: zero dependencies. Static files + /api/health + /api/process.
const http = require('http'), fs = require('fs'), path = require('path');
const { clean } = require('./public/cleanup.js');
const { translateLocal, examples, OFFLINE } = require('./phrasebook.js');

const PORT = process.env.PORT || 3000;
const KEY = process.env.ANTHROPIC_API_KEY || '';
const MODEL = process.env.MODEL || 'claude-sonnet-4-6';
const STT_KEY = process.env.STT_API_KEY || '';
const STT_BASE = (process.env.STT_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
const STT_MODEL = process.env.STT_MODEL || 'whisper-large-v3';
const WHISPER = { english: 'en', hindi: 'hi', tamil: 'ta', telugu: 'te', bengali: 'bn', marathi: 'mr', kannada: 'kn', malayalam: 'ml', gujarati: 'gu', punjabi: 'pa', urdu: 'hi' };
const LANG = { en: 'English', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', bn: 'Bengali', mr: 'Marathi', kn: 'Kannada', ml: 'Malayalam', gu: 'Gujarati', pa: 'Punjabi' };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

async function translateAI(text, from, to) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: MODEL, max_tokens: 1000,
      system: 'You translate spoken messages. Keep meaning and tone, keep names and numbers. Reply with the translation only.',
      messages: [{ role: 'user', content: `Translate from ${LANG[from]} to ${LANG[to]}:\n\n${text}` }]
    })
  });
  if (!r.ok) throw new Error('AI service returned ' + r.status);
  const d = await r.json();
  return d.content.map(c => c.text || '').join('').trim();
}

function readBody(req, max = 1e5) {
  return new Promise((ok, fail) => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > max) { fail(new Error('too large')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { fail(e); } });
  });
}

const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };

async function process_(req, res) {
  let body;
  try { body = await readBody(req); } catch { return send(res, 400, { error: 'Send valid JSON.' }); }
  const { text = '', from = 'en', to = 'hi', mode = 'clean', dict = {} } = body;
  if (!LANG[from] || !LANG[to]) return send(res, 400, { error: 'Choose supported languages for both people.' });
  if (!text.trim()) return send(res, 400, { error: 'Say or type something first.' });
  const cleaned = clean(text, { lang: from, mode, dict });
  const out = { cleaned, translated: '', engine: 'none', note: '', confidence: null };
  if (KEY) {
    try { out.translated = await translateAI(cleaned, from, to); out.engine = 'claude'; }
    catch (e) { out.note = 'AI translation failed (' + e.message + '). Showing offline phrasebook.'; }
  }
  if (!out.translated) {
    if (!OFFLINE.includes(from) || !OFFLINE.includes(to)) {
      out.engine = 'none'; out.translated = '';
      out.note = 'ANTHROPIC_API_KEY is not set. Offline mode supports English, Hindi and Tamil only.';
      return send(res, 200, out);
    }
    const t = translateLocal(cleaned, from, to);
    out.translated = t.text; out.engine = 'phrasebook'; out.confidence = t.score;
    if (t.missing) out.note = KEY ? 'Some text is not in the offline phrasebook.' : 'ANTHROPIC_API_KEY is not set. Offline mode knows common phrases only; [bracketed] text was not translated.';
  }
  send(res, 200, out);
}

// Speech to text with automatic language detection (any OpenAI-compatible Whisper endpoint, e.g. Groq or OpenAI).
async function transcribe(req, res) {
  if (!STT_KEY) return send(res, 501, { error: 'Speech key not set (STT_API_KEY). Auto-detect from voice needs it. The per-person mics and typed detection still work.' });
  let body; try { body = await readBody(req, 6e6); } catch { return send(res, 400, { error: 'Audio too large or invalid.' }); }
  try {
    const buf = Buffer.from(body.audio || '', 'base64');
    if (!buf.length) return send(res, 400, { error: 'No audio received.' });
    const form = new FormData();
    form.append('file', new Blob([buf], { type: body.mime || 'audio/webm' }), 'speech.webm');
    form.append('model', STT_MODEL); form.append('response_format', 'verbose_json');
    const r = await fetch(STT_BASE + '/audio/transcriptions', { method: 'POST', headers: { authorization: 'Bearer ' + STT_KEY }, body: form });
    if (!r.ok) throw new Error('speech service returned ' + r.status);
    const d = await r.json();
    send(res, 200, { text: (d.text || '').trim(), lang: WHISPER[String(d.language || '').toLowerCase()] || null, detected: d.language || '' });
  } catch (e) { send(res, 502, { error: 'Speech recognition failed: ' + e.message }); }
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/health') return send(res, 200, { ok: true, aiKey: !!KEY, sttKey: !!STT_KEY, model: MODEL });
  if (url.pathname === '/api/examples') return send(res, 200, { phrases: examples(url.searchParams.get('lang')) });
  if (url.pathname === '/api/transcribe' && req.method === 'POST') return transcribe(req, res);
  if (url.pathname === '/api/process' && req.method === 'POST') return process_(req, res);
  const file = path.join(__dirname, 'public', url.pathname === '/' ? 'index.html' : path.normalize(url.pathname).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(path.join(__dirname, 'public'))) return send(res, 403, { error: 'Forbidden' });
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, '0.0.0.0', () => console.log('BhashaBridge on http://localhost:' + PORT + (KEY ? ' (AI on)' : ' (no API key: offline mode)')));
