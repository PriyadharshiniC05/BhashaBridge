// BhashaBridge speech cleanup engine. Runs in the browser (live preview) and in Node (server).
(function (root) {
  const FILLERS = {
    en: ['um+', 'uh+', 'erm', 'hmm+', 'you know', 'i mean,', 'basically', 'kind of', 'sort of', 'like,'],
    hi: ['उम्म', 'मतलब', 'यानी', 'वो क्या है', 'matlab', 'yaani', 'umm'],
    ta: ['அது வந்து', 'ம்ம்', 'என்னன்னா', 'appadiye', 'umm']
  };
  const MARKERS = ['no wait', 'wait no', 'scratch that', 'sorry,', 'actually no', 'I mean', 'नहीं रुको', 'nahi ruko', 'இல்லை இல்லை'];
  const CONTRACT = [[/\bdon't\b/gi, 'do not'], [/\bcan't\b/gi, 'cannot'], [/\bwon't\b/gi, 'will not'], [/\bgonna\b/gi, 'going to'],
    [/\bwanna\b/gi, 'want to'], [/\bgotta\b/gi, 'have to'], [/\bi'm\b/gi, 'I am'], [/\bit's\b/gi, 'it is'], [/\bhey\b/gi, 'Hello'], [/\bthanks\b/gi, 'thank you']];
  const Q = /^(what|why|how|when|where|who|can|could|will|would|is|are|do|does|kya|kab|kahan|kaise|क्या|कब|कहाँ|कैसे|என்ன|எப்போது|எப்படி)\b/i;

  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const words = s => s.trim().split(/\s+/).filter(Boolean);

  function removeFillers(t, lang) {
    const list = (FILLERS[lang] || []).concat(lang === 'en' ? [] : FILLERS.en);
    for (const f of list) t = t.replace(new RegExp('(^|\\s)' + f + '(?=\\s|$|[,.])', 'gi'), ' ');
    return t.replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ').trim();
  }

  // "meet at 3 pm no wait 4 pm" -> "meet at 4 pm"
  function applyCorrections(t) {
    for (let guard = 0; guard < 5; guard++) {
      let hit = null;
      for (const m of MARKERS) {
        const i = t.toLowerCase().indexOf(m.toLowerCase());
        if (i >= 0 && (!hit || i < hit.i)) hit = { i, m };
      }
      if (!hit) break;
      const before = words(t.slice(0, hit.i).replace(/[,.]\s*$/, ''));
      const after = t.slice(hit.i + hit.m.length).replace(/^[\s,.]+/, '');
      const fix = words(after.split(/[.!?]/)[0]);
      const rest = after.slice(fix.join(' ').length);
      const k = fix.length <= 3 ? fix.length : 0;
      const kept = k ? before.slice(0, Math.max(0, before.length - k)) : [];
      t = kept.concat(fix).join(' ') + rest;
    }
    return t;
  }

  function dedupe(t) { return t.replace(/\b([\p{L}\p{N}']+)(\s+\1\b)+/giu, '$1'); }

  function applyDictionary(t, dict) {
    for (const [spoken, written] of Object.entries(dict || {}))
      if (spoken.trim()) t = t.replace(new RegExp('\\b' + esc(spoken.trim()) + '\\b', 'gi'), written);
    return t;
  }

  function sentences(t) {
    return t.split(/(?<=[.!?।])\s+|\s+(?=and then\b)/i).map(s => s.trim()).filter(Boolean);
  }

  function polish(s) {
    s = s.replace(/^(and then|so|then)\s+/i, '').trim();
    if (!s) return '';
    s = s.charAt(0).toUpperCase() + s.slice(1);
    if (!/[.!?।]$/.test(s)) s += Q.test(s) ? '?' : '.';
    return s;
  }

  function clean(raw, opts) {
    opts = opts || {};
    const lang = opts.lang || 'en', mode = opts.mode || 'clean';
    let t = applyCorrections(String(raw || ''));
    t = removeFillers(t, lang);
    t = dedupe(t);
    t = applyDictionary(t, opts.dict);
    let parts = sentences(t).map(polish).filter(Boolean);
    if (mode === 'formal' && lang === 'en') parts = parts.map(s => CONTRACT.reduce((a, [r, v]) => a.replace(r, v), s));
    if (mode === 'bullets') return parts.map(s => '• ' + s).join('\n');
    return parts.join(' ');
  }

  const api = { clean, applyCorrections, removeFillers };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BBClean = api;
})(typeof self !== 'undefined' ? self : this);
