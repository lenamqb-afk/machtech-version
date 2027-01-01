/* MachTech Auto – bản quyền phía máy khách.
   2 chế độ: 'offline' (khóa dán tay, không cần máy chủ) và 'server' (kích hoạt online).
   Xác minh chữ ký ECDSA P-256 ngay trên máy. Chỉ nhúng KHÓA CÔNG KHAI ở đây;
   khóa riêng do chủ phần mềm giữ (tạo key bằng keygen.html). Hotline 0911337373. */
(function (root) {
  'use strict';
  // >>> CHẾ ĐỘ: 'offline' = bán key offline, không máy chủ. 'server' = dùng máy chủ (đổi SERVER bên dưới).
  const MODE = 'offline';
  // Chỉ dùng cho MODE 'server': địa chỉ máy chủ key.
  const SERVER = 'https://DOI-THANH-MAY-CHU-KEY-CUA-ANH';
  const PUB_SPKI_B64 = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEHeFxG40QV10voeB/uK8xlojc/oe7S53YDFkkH6BjHF1TP85ei2VfyoV1v6CD2ZhwkYYOiLW8ZJUrKsWWwVjtdg==';
  const ENABLED = MODE === 'offline' ? true : !/DOI-THANH-MAY-CHU/.test(SERVER);
  const DAY = 86400, now = () => Math.floor(Date.now() / 1000);
  const dec = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };

  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem('mtauto_lic_' + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('mtauto_lic_' + k, JSON.stringify(v)); } catch (e) {} },
  };
  function deviceId() {
    let d = null; try { d = localStorage.getItem('mtauto_dev'); } catch (e) {}
    if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2)); try { localStorage.setItem('mtauto_dev', d); } catch (e) {} }
    return d;
  }

  let pubKey = null;
  async function getPub() {
    if (pubKey) return pubKey;
    pubKey = await crypto.subtle.importKey('spki', dec(PUB_SPKI_B64), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return pubKey;
  }
  async function verify(token) {
    try {
      const [bodyPart, sig] = String(token).trim().split('.');
      if (!bodyPart || !sig) return null;
      const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await getPub(), dec(sig), new TextEncoder().encode(bodyPart));
      if (!ok) return null;
      return JSON.parse(new TextDecoder().decode(dec(bodyPart)));
    } catch (e) { return null; }
  }

  async function post(path, data) {
    const r = await fetch(SERVER.replace(/\/+$/, '') + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    return r.json();
  }

  // chống chỉnh lùi đồng hồ: lưu mốc thời gian lớn nhất từng thấy
  function touchClock() { const seen = ls.get('seen') || 0; if (now() > seen) ls.set('seen', now()); }
  function clockRolledBack() { const seen = ls.get('seen') || 0; return seen && now() + 2 * DAY < seen; }

  // khóa bản quyền theo CẢ mã máy VÀ cục ELM. Rút gọn thành mã ngắn dễ đọc.
  async function shortCode(prefix, s) {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    const hex = [...new Uint8Array(h)].slice(0, 6).map(b => b.toString(16).toUpperCase().padStart(2, '0')).join('');
    return prefix + '-' + hex.slice(0, 4) + '-' + hex.slice(4, 8) + '-' + hex.slice(8, 12);
  }
  let hwCode = null, bindCode = null;
  async function setAdapter(sig) {
    sig = String(sig || '').trim();
    if (!sig) { hwCode = null; bindCode = null; return null; }
    try {
      hwCode = await shortCode('ELM', sig);
      // mã cấp key = gắn chặt vào CẢ máy này VÀ cục này
      bindCode = await shortCode('MT', deviceId() + '|' + sig);
    } catch (e) { hwCode = null; bindCode = null; }
    return bindCode;
  }

  const LIC = root.LICENSE = {
    enabled: ENABLED,
    mode: MODE,
    deviceId,
    setAdapter,
    hasAdapter() { return !!hwCode; },
    elmCode() { return hwCode; },
    // mã để cấp key: khóa theo CẢ máy và cục (bindCode) khi đã có cục; chưa có cục thì tạm dùng mã máy
    code() { return bindCode || deviceId(); },
    payload: null,
    async status() {
      if (!ENABLED) return { state: 'off' };
      const tok = ls.get('token'); if (!tok) return { state: 'none' };
      const p = await verify(tok);
      if (!p || p.dev !== this.code()) return { state: 'none' };
      this.payload = p;
      if (MODE === 'offline') {
        if (clockRolledBack()) return { state: 'expired', p };   // đồng hồ bị chỉnh lùi
        if (p.lic && now() > p.lic) return { state: 'expired', p };
        touchClock();
        return { state: p.plan === 'trial' ? 'trial' : 'active', p };
      }
      // MODE server
      if (now() > p.lic) return { state: 'expired', p };
      if (now() <= p.exp) return { state: p.plan === 'trial' ? 'trial' : 'active', p };
      return { state: 'needcheck', p };
    },
    async ok() {
      if (!ENABLED) return true;
      const s = await this.status();
      if (s.state === 'active' || s.state === 'trial') {
        if (MODE === 'server') { const lc = ls.get('lastCheck') || 0; if (now() - lc > DAY) this.recheck(); }
        return true;
      }
      if (s.state === 'needcheck') return await this.recheck();
      return false;
    },
    async recheck() {
      if (MODE === 'offline') { const s = await this.status(); return s.state === 'active' || s.state === 'trial'; }
      const key = ls.get('key'); if (!key) return false;
      try {
        const r = await post('/check', { key, dev: deviceId() });
        if (r.ok && r.token) { ls.set('token', r.token); ls.set('lastCheck', now()); this.payload = await verify(r.token); return true; }
        if (r.error) { ls.set('lastError', r.error); }
        return false;
      } catch (e) { return false; }
    },
    // kích hoạt: offline = dán key (chính là token đã ký); server = gọi máy chủ
    async activate(key) {
      key = String(key || '').trim();
      if (!key) return { ok: false, error: 'Chưa nhập key' };
      if (MODE === 'offline') {
        const p = await verify(key);
        if (!p) return { ok: false, error: 'Key không hợp lệ (sai hoặc bị sửa)' };
        if (p.dev && p.dev !== this.code()) return { ok: false, error: 'Key này cấp cho cục/máy khác. Kiểm tra lại mã cục.' };
        if (p.lic && now() > p.lic) return { ok: false, error: 'Key đã hết hạn' };
        ls.set('token', key); ls.set('key', 'OFFLINE'); ls.set('seen', now()); this.payload = p;
        return { ok: true };
      }
      try {
        const r = await post('/activate', { key: key.toUpperCase(), dev: deviceId(), name: navigator.platform || '' });
        if (r.ok && r.token) { ls.set('token', r.token); ls.set('key', key.toUpperCase()); ls.set('lastCheck', now()); this.payload = await verify(r.token); return { ok: true }; }
        return { ok: false, error: r.error || 'Kích hoạt thất bại' };
      } catch (e) { return { ok: false, error: 'Không kết nối được máy chủ. Kiểm tra mạng.' }; }
    },
    async trial() {
      if (MODE === 'offline') return { ok: false, error: 'Bản này dùng key offline — liên hệ 0911 337 373 để lấy key dùng thử.' };
      try {
        const r = await post('/trial', { dev: deviceId() });
        if (r.ok && r.token) { ls.set('token', r.token); ls.set('key', 'TRIAL'); ls.set('lastCheck', now()); this.payload = await verify(r.token); return { ok: true }; }
        return { ok: false, error: r.error || 'Không tạo được bản dùng thử' };
      } catch (e) { return { ok: false, error: 'Không kết nối được máy chủ. Kiểm tra mạng.' }; }
    },
    // true = bản quyền vĩnh viễn (không hết hạn)
    perpetual() { return !!(this.payload && !this.payload.lic); },
    daysLeft() { if (!this.payload) return 0; if (!this.payload.lic) return Infinity; return Math.max(0, Math.ceil((this.payload.lic - now()) / DAY)); },
    deactivate() { ls.set('token', null); ls.set('key', null); ls.set('lastCheck', null); this.payload = null; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
