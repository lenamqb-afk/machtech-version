/* MachTech Auto – máy chủ bản quyền (license server).
   Kích hoạt online, ký số ECDSA P-256; app dùng offline nhiều ngày sau khi kích hoạt.
   Không phụ thuộc thư viện ngoài — chạy bằng Node >= 16. Hotline 0911337373. */
'use strict';
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8787;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'doi-mat-khau-nay';        // mật khẩu quản trị để tạo key
const GRACE_DAYS = +(process.env.GRACE_DAYS || 10);                        // số ngày dùng offline trước khi phải kết nối lại
const TRIAL_DAYS = +(process.env.TRIAL_DAYS || 7);                         // số ngày dùng thử
const STORE = process.env.STORE || path.join(__dirname, 'licenses.json');

// khóa riêng: ưu tiên biến môi trường LICENSE_PRIVATE_KEY (PEM), nếu không thì file private.pem
let PRIV_PEM = process.env.LICENSE_PRIVATE_KEY;
if (!PRIV_PEM) { try { PRIV_PEM = fs.readFileSync(path.join(__dirname, 'private.pem'), 'utf8'); } catch (e) {} }
if (!PRIV_PEM) { console.error('THIẾU khóa riêng: đặt biến LICENSE_PRIVATE_KEY hoặc để file private.pem cạnh server.js'); process.exit(1); }
const PRIV = crypto.createPrivateKey(PRIV_PEM);

// ---------------------------------------------------------- kho dữ liệu (JSON)
function load() { try { return JSON.parse(fs.readFileSync(STORE, 'utf8')); } catch (e) { return { keys: {}, trials: {} }; } }
function save(db) { fs.writeFileSync(STORE, JSON.stringify(db, null, 2)); }

const b64u = buf => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const now = () => Math.floor(Date.now() / 1000);
const DAY = 86400;

// tạo token đã ký: payload base64url + '.' + chữ ký base64url (raw r||s để WebCrypto đọc được)
function sign(payload) {
  const body = b64u(JSON.stringify(payload));
  const sig = crypto.sign('sha256', Buffer.from(body), { key: PRIV, dsaEncoding: 'ieee-p1363' });
  return body + '.' + b64u(sig);
}

function genKey() {
  const alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';           // bỏ ký tự dễ nhầm
  const grp = () => Array.from({ length: 4 }, () => alpha[crypto.randomInt(alpha.length)]).join('');
  return 'MTA-' + grp() + '-' + grp() + '-' + grp() + '-' + grp();
}

// cấp token cho 1 thiết bị đã được phép của 1 key
function issue(key, rec, dev) {
  const lic = rec.expDate || (rec.devices.find(d => d.dev === dev) || {}).end || (now() + rec.days * DAY);
  const exp = Math.min(lic, now() + (GRACE_DAYS + 1) * DAY);    // token hết hạn sớm để buộc kiểm lại định kỳ
  return sign({ k: key, dev, plan: rec.plan || 'full', lic, exp, grace: GRACE_DAYS, iat: now() });
}

// ---------------------------------------------------------- HTTP
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Token', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' });
  res.end(JSON.stringify(obj));
}
function body(req) { return new Promise(r => { let d = ''; req.on('data', c => { d += c; if (d.length > 1e5) req.destroy(); }); req.on('end', () => { try { r(JSON.parse(d || '{}')); } catch (e) { r({}); } }); }); }

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return json(res, 204, {});
  const url = new URL(req.url, 'http://x');
  const p = url.pathname.replace(/\/+$/, '') || '/';
  try {
    if (p === '/' || p === '/health') return json(res, 200, { ok: true, service: 'MachTech Auto License', grace: GRACE_DAYS });

    // ----- kích hoạt bằng key
    if (p === '/activate' && req.method === 'POST') {
      const { key, dev, name } = await body(req);
      if (!key || !dev) return json(res, 400, { ok: false, error: 'Thiếu key hoặc mã thiết bị' });
      const db = load(); const rec = db.keys[String(key).trim().toUpperCase()];
      if (!rec) return json(res, 404, { ok: false, error: 'Key không tồn tại' });
      if (rec.status === 'revoked') return json(res, 403, { ok: false, error: 'Key đã bị thu hồi' });
      if (rec.expDate && rec.expDate < now()) return json(res, 403, { ok: false, error: 'Key đã hết hạn' });
      let d = rec.devices.find(x => x.dev === dev);
      if (!d) {
        if (rec.devices.length >= (rec.maxDevices || 1)) return json(res, 403, { ok: false, error: 'Key đã dùng hết số máy cho phép (' + (rec.maxDevices || 1) + ')' });
        d = { dev, name: name || '', activated: now(), end: rec.expDate || (now() + rec.days * DAY) };
        rec.devices.push(d);
        save(db);
      }
      return json(res, 200, { ok: true, token: issue(String(key).trim().toUpperCase(), rec, dev) });
    }

    // ----- kiểm tra lại định kỳ (gia hạn token / phát hiện thu hồi)
    if (p === '/check' && req.method === 'POST') {
      const { key, dev } = await body(req);
      if (!key || !dev) return json(res, 400, { ok: false, error: 'Thiếu dữ liệu' });
      const db = load(); const rec = db.keys[String(key).trim().toUpperCase()];
      if (!rec || rec.status === 'revoked') return json(res, 403, { ok: false, error: 'Key không còn hiệu lực' });
      if (!rec.devices.find(x => x.dev === dev)) return json(res, 403, { ok: false, error: 'Thiết bị chưa được kích hoạt' });
      if (rec.expDate && rec.expDate < now()) return json(res, 403, { ok: false, error: 'Key đã hết hạn' });
      return json(res, 200, { ok: true, token: issue(String(key).trim().toUpperCase(), rec, dev) });
    }

    // ----- dùng thử (mỗi thiết bị 1 lần)
    if (p === '/trial' && req.method === 'POST') {
      const { dev } = await body(req);
      if (!dev) return json(res, 400, { ok: false, error: 'Thiếu mã thiết bị' });
      const db = load();
      if (db.trials[dev]) {
        const end = db.trials[dev] + TRIAL_DAYS * DAY;
        if (end < now()) return json(res, 403, { ok: false, error: 'Thiết bị đã hết thời gian dùng thử' });
        return json(res, 200, { ok: true, token: sign({ k: 'TRIAL', dev, plan: 'trial', lic: end, exp: Math.min(end, now() + (GRACE_DAYS + 1) * DAY), grace: GRACE_DAYS, iat: now() }) });
      }
      db.trials[dev] = now(); save(db);
      const end = now() + TRIAL_DAYS * DAY;
      return json(res, 200, { ok: true, token: sign({ k: 'TRIAL', dev, plan: 'trial', lic: end, exp: Math.min(end, now() + (GRACE_DAYS + 1) * DAY), grace: GRACE_DAYS, iat: now() }) });
    }

    // ----- quản trị (cần header X-Admin-Token)
    const admin = req.headers['x-admin-token'] === ADMIN_TOKEN;
    if (p.startsWith('/admin')) {
      if (!admin) return json(res, 401, { ok: false, error: 'Sai mật khẩu quản trị' });
      const db = load();
      if (p === '/admin/keys' && req.method === 'GET') {
        return json(res, 200, { ok: true, keys: Object.entries(db.keys).map(([k, v]) => ({ key: k, plan: v.plan, days: v.days, expDate: v.expDate, maxDevices: v.maxDevices, status: v.status, note: v.note, devices: v.devices.length })) });
      }
      if (p === '/admin/create' && req.method === 'POST') {
        const { days, maxDevices, plan, note, expDate, count } = await body(req);
        const made = [];
        for (let i = 0; i < Math.max(1, Math.min(200, +count || 1)); i++) {
          let k; do { k = genKey(); } while (db.keys[k]);
          db.keys[k] = { plan: plan || 'full', days: +days || 365, maxDevices: +maxDevices || 1, expDate: expDate || null, note: note || '', status: 'active', created: now(), devices: [] };
          made.push(k);
        }
        save(db);
        return json(res, 200, { ok: true, keys: made });
      }
      if (p === '/admin/revoke' && req.method === 'POST') {
        const { key } = await body(req); const rec = db.keys[String(key).trim().toUpperCase()];
        if (!rec) return json(res, 404, { ok: false, error: 'Không có key' });
        rec.status = 'revoked'; save(db); return json(res, 200, { ok: true });
      }
      if (p === '/admin/unrevoke' && req.method === 'POST') {
        const { key } = await body(req); const rec = db.keys[String(key).trim().toUpperCase()];
        if (!rec) return json(res, 404, { ok: false, error: 'Không có key' });
        rec.status = 'active'; save(db); return json(res, 200, { ok: true });
      }
    }
    return json(res, 404, { ok: false, error: 'Không có đường dẫn này' });
  } catch (e) { return json(res, 500, { ok: false, error: String(e && e.message || e) }); }
});
server.listen(PORT, () => console.log('MachTech Auto License server chạy ở cổng ' + PORT + ' (grace ' + GRACE_DAYS + ' ngày, trial ' + TRIAL_DAYS + ' ngày)'));
module.exports = { sign, genKey };
