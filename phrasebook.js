// Offline phrasebook: works with no API key. Fuzzy-matches speech to everyday phrases (work, health, travel).
const BOOK = [
  { en: 'hello', hi: 'नमस्ते', ta: 'வணக்கம்' },
  { en: 'thank you', hi: 'धन्यवाद', ta: 'நன்றி' },
  { en: 'yes', hi: 'हाँ', ta: 'ஆம்' },
  { en: 'no', hi: 'नहीं', ta: 'இல்லை' },
  { en: 'what is your name', hi: 'आपका नाम क्या है', ta: 'உங்கள் பெயர் என்ன' },
  { en: 'how are you', hi: 'आप कैसे हैं', ta: 'நீங்கள் எப்படி இருக்கிறீர்கள்' },
  { en: 'i need help', hi: 'मुझे मदद चाहिए', ta: 'எனக்கு உதவி வேண்டும்' },
  { en: 'i do not understand', hi: 'मुझे समझ नहीं आया', ta: 'எனக்குப் புரியவில்லை' },
  { en: 'please speak slowly', hi: 'कृपया धीरे बोलिए', ta: 'தயவுசெய்து மெதுவாகப் பேசுங்கள்' },
  { en: 'please wait', hi: 'कृपया प्रतीक्षा कीजिए', ta: 'தயவுசெய்து காத்திருங்கள்' },
  { en: 'when do i start work', hi: 'मुझे काम कब शुरू करना है', ta: 'நான் எப்போது வேலை தொடங்க வேண்டும்' },
  { en: 'how much is the daily wage', hi: 'दिन की मज़दूरी कितनी है', ta: 'ஒரு நாள் கூலி எவ்வளவு' },
  { en: 'come tomorrow at nine', hi: 'कल नौ बजे आइए', ta: 'நாளை ஒன்பது மணிக்கு வாருங்கள்' },
  { en: 'where is the bus station', hi: 'बस स्टेशन कहाँ है', ta: 'பேருந்து நிலையம் எங்கே இருக்கிறது' },
  { en: 'where is the hospital', hi: 'अस्पताल कहाँ है', ta: 'மருத்துவமனை எங்கே இருக்கிறது' },
  { en: 'i need a doctor', hi: 'मुझे डॉक्टर चाहिए', ta: 'எனக்கு மருத்துவர் வேண்டும்' },
  { en: 'i have a fever', hi: 'मुझे बुखार है', ta: 'எனக்கு காய்ச்சல் இருக்கிறது' },
  { en: 'where does it hurt', hi: 'कहाँ दर्द हो रहा है', ta: 'எங்கே வலிக்கிறது' },
  { en: 'how much does this cost', hi: 'यह कितने का है', ta: 'இது எவ்வளவு' }
];
const OFFLINE = ['en', 'hi', 'ta'];
const norm = s => s.normalize('NFC').toLowerCase().replace(/[.!?।,•]/g, '').replace(/\s+/g, ' ').trim();
const toks = s => norm(s).split(' ').filter(Boolean);

function score(a, b) {
  const A = new Set(toks(a)), B = new Set(toks(b));
  if (!A.size || !B.size) return 0;
  let n = 0; A.forEach(w => B.has(w) && n++);
  return n / Math.max(A.size, B.size);
}

// Character-bigram similarity: tolerates spelling variants, e.g. Tamil "எனக்குப் புரியவில்லை" vs "எனக்கு புரியவில்லை".
function dice(a, b) {
  const bg = x => { const t = norm(x).replace(/\s/g, ''), m = new Map(); for (let i = 0; i < t.length - 1; i++) m.set(t.slice(i, i + 2), (m.get(t.slice(i, i + 2)) || 0) + 1); return m; };
  const A = bg(a), B = bg(b); let n = 0, ta = 0, tb = 0;
  A.forEach(v => ta += v); B.forEach(v => tb += v);
  A.forEach((v, k) => { if (B.has(k)) n += Math.min(v, B.get(k)); });
  return ta + tb ? (2 * n) / (ta + tb) : 0;
}

function lookup(sentence, from, to) {
  let best = null, bs = 0;
  for (const r of BOOK) {
    const t = score(sentence, r[from]), d = dice(sentence, r[from]);
    const sc = Math.max(t >= 0.8 ? t : 0, d >= 0.85 ? d : 0);
    if (sc > bs) { bs = sc; best = r; }
  }
  return bs > 0 ? { text: best[to], score: bs } : null;
}

function translateLocal(text, from, to) {
  if (from === to) return { text, missing: 0, score: 1 };
  let missing = 0, total = 0;
  const parts = text.split(/\n|(?<=[.!?।])\s+/).filter(Boolean);
  const out = parts.map(s => {
    const hit = lookup(s, from, to);
    if (hit) { total += hit.score; return hit.text; }
    missing++; return '[' + s.replace(/[.!?]$/, '') + ']';
  });
  return { text: out.join(' '), missing, score: parts.length ? total / parts.length : 0 };
}

function examples(lang) { return OFFLINE.includes(lang) ? BOOK.map(r => r[lang]) : []; }
module.exports = { translateLocal, examples, OFFLINE };
