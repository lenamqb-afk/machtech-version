/* MachTech Auto – trợ lý AI trong app.
   Mỗi máy dùng API key riêng (Gemini miễn phí, hoặc Claude). Key lưu tại máy (localStorage),
   không gửi đi đâu ngoài nhà cung cấp AI. Hotline 0911337373. */
(function (root) {
  'use strict';
  const ls = {
    get(k, d) { try { const v = localStorage.getItem('mtauto_ai_' + k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('mtauto_ai_' + k, v); } catch (e) {} },
  };
  const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];

  function provider(key) {
    key = (key || '').trim();
    if (/^sk-ant-/.test(key)) return 'claude';
    if (/^AIza/.test(key)) return 'gemini';
    return key ? 'gemini' : null;   // mặc định coi là Gemini
  }

  async function callGemini(key, model, system, history) {
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: history.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] })),
      generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
    };
    const models = model ? [model, ...GEMINI_MODELS] : GEMINI_MODELS;
    let lastErr = 'Lỗi không rõ';
    for (const m of models) {
      try {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key.trim() }, body: JSON.stringify(body),
        });
        const j = await r.json();
        if (!r.ok) { lastErr = (j.error && j.error.message) || ('HTTP ' + r.status); if (/not found|not supported|NOT_FOUND|models\//i.test(lastErr)) continue; throw new Error(lastErr); }
        const t = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts.map(p => p.text || '').join('');
        if (t) return t;
        if (j.candidates && j.candidates[0] && j.candidates[0].finishReason) { lastErr = 'Bị chặn: ' + j.candidates[0].finishReason; continue; }
        lastErr = 'Trả lời rỗng'; continue;
      } catch (e) { lastErr = e.message || String(e); }
    }
    throw new Error(lastErr);
  }

  async function callClaude(key, model, system, history) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key.trim(), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: model || 'claude-haiku-4-5', max_tokens: 1024, system, messages: history.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.text })) }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status));
    return (j.content || []).map(c => c.text || '').join('') || 'Trả lời rỗng';
  }

  const AI = root.AI = {
    getKey() { return ls.get('key', ''); },
    setKey(k) { ls.set('key', (k || '').trim()); },
    getModel() { return ls.get('model', ''); },
    setModel(m) { ls.set('model', (m || '').trim()); },
    hasKey() { return !!this.getKey(); },
    provider() { return provider(this.getKey()); },
    async ask(system, history) {
      const key = this.getKey();
      if (!key) throw new Error('Chưa nhập API key');
      return provider(key) === 'claude' ? callClaude(key, this.getModel(), system, history) : callGemini(key, this.getModel(), system, history);
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
