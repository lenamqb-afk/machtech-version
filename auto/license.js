/* MachTech Auto – bản quyền phía máy khách.
   Kích hoạt online qua máy chủ, xác minh chữ ký ECDSA P-256 ngay trên máy (dùng offline).
   Chỉ nhúng KHÓA CÔNG KHAI ở đây; khóa riêng nằm trên máy chủ. Hotline 0911337373. */
(function (root) {
  'use strict';
  // >>> ĐỔI thành địa chỉ máy chủ key của anh sau khi đặt lên mạng. Để nguyên placeholder = tắt kiểm tra (app mở khóa).
  const SERVER = 'https://DOI-THANH-MAY-CHU-KEY-CUA-ANH';
  const PUB_SPKI_B64 = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEHeFxG40QV10voeB/uK8xlojc/oe7S53YDFkkH6BjHF1TP85ei2VfyoV1v6CD2ZhwkYYOiLW8ZJUrKsWWwVjtdg==';
  const ENABLED = !/DOI-THANH-MAY-CHU/.test(SERVER);
  const DAY = 86400, now = () => Math.floor(Date.now() / 1000);
  const dec = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };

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
      const [body, sig] = String(token).split('.');
      if (!body || !sig) return null;
      const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await getPub(), dec(sig), new TextEncoder().encode(body));
      if (!ok) return null;
      return JSON.parse(new TextDecoder().decode(dec(body)));
    } catch (e) { return null; }
  }

  async function post(path, data) {
    const r = await fetch(SERVER.replace(/\/+$/, '') + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    return r.json();
  }

  const LIC = root.LICENSE = {
    enabled: ENABLED,
    deviceId,
    payload: null,     // payload token hiện tại (sau khi check)
    // trạng thái hiện tại không gọi mạng
    async status() {
      if (!ENABLED) return { state: 'off' };
      const tok = ls.get('token'); if (!tok) return { state: 'none' };
      const p = await verify(tok);
      if (!p || p.dev !== deviceId()) return { state: 'none' };
      this.payload = p;
      if (now() > p.lic) return { state: 'expired', p };
      if (now() <= p.exp) return { state: p.plan === 'trial' ? 'trial' : 'active', p };
      return { state: 'needcheck', p };          // hết cửa sổ offline, cần kiểm lại mạng
    },
    // đảm bảo còn bản quyền để chạy tính năng trả phí (có thể gọi mạng)
    async ok() {
      if (!ENABLED) return true;
      const s = await this.status();
      if (s.state === 'active' || s.state === 'trial') {
        const lc = ls.get('lastCheck') || 0;
        if (now() - lc > DAY) this.recheck();       // làm mới ngầm, không chặn
        return true;
      }
      if (s.state === 'needcheck') return await this.recheck();
      return false;
    },
    async recheck() {
      const key = ls.get('key'); if (!key) return false;
      try {
        const r = await post('/check', { key, dev: deviceId() });
        if (r.ok && r.token) { ls.set('token', r.token); ls.set('lastCheck', now()); this.payload = await verify(r.token); return true; }
        if (r.error) { ls.set('lastError', r.error); }
        return false;
      } catch (e) { return false; }     // offline: giữ nguyên, sẽ thử lại lần sau
    },
    async activate(key) {
      try {
        const r = await post('/activate', { key: String(key).trim().toUpperCase(), dev: deviceId(), name: navigator.platform || '' });
        if (r.ok && r.token) { ls.set('token', r.token); ls.set('key', String(key).trim().toUpperCase()); ls.set('lastCheck', now()); this.payload = await verify(r.token); return { ok: true }; }
        return { ok: false, error: r.error || 'Kích hoạt thất bại' };
      } catch (e) { return { ok: false, error: 'Không kết nối được máy chủ. Kiểm tra mạng.' }; }
    },
    async trial() {
      try {
        const r = await post('/trial', { dev: deviceId() });
        if (r.ok && r.token) { ls.set('token', r.token); ls.set('key', 'TRIAL'); ls.set('lastCheck', now()); this.payload = await verify(r.token); return { ok: true }; }
        return { ok: false, error: r.error || 'Không tạo được bản dùng thử' };
      } catch (e) { return { ok: false, error: 'Không kết nối được máy chủ. Kiểm tra mạng.' }; }
    },
    daysLeft() { return this.payload ? Math.max(0, Math.ceil((this.payload.lic - now()) / DAY)) : 0; },
    deactivate() { ls.set('token', null); ls.set('key', null); ls.set('lastCheck', null); this.payload = null; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
