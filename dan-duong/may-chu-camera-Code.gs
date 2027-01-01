/**
 * MÁY CHỦ CAMERA CHUNG – MachTech Dẫn Đường (Google Apps Script, miễn phí)
 *
 * Người dùng bấm nút 📷 trong app -> camera gửi lên đây -> mọi máy cùng thấy.
 *
 * Cài đặt:
 *  1. Vào https://script.google.com > Dự án mới > xóa hết, dán toàn bộ file này.
 *  2. Bấm Triển khai > Tùy chọn triển khai mới > Loại: Ứng dụng web
 *       Thực thi với tư cách: Tôi
 *       Ai có quyền truy cập: Bất kỳ ai
 *     > Triển khai > cấp quyền > copy "URL ứng dụng web" (…/exec).
 *  3. Trong app Dẫn Đường: ⚙ Cài đặt > Camera chung > dán URL.
 *     (Gửi URL này cho em để em gắn sẵn vào app cho mọi khách.)
 *
 * Dữ liệu lưu trong file "danduong-camera.json" ở Google Drive của anh.
 * Muốn xoá camera sai: mở file đó sửa tay, hoặc gọi action 'del' kèm MA_QUAN_LY.
 */
var TEN_FILE = 'danduong-camera.json';
var MA_QUAN_LY = 'doi-ma-nay-di-456';
var GAN = 30; // mét: 2 camera gần hơn thế coi là một
// sự cố người dùng báo: số phút còn hiệu lực (speed = báo sai tốc độ, chỉ lưu để kiểm tra)
var HAN = { jam: 60, acc: 180, work: 4320, obst: 180, flood: 720, speed: 0 };
var FPT_KEY = 'DAN_KHOA_FPT_AI_VAO_DAY'; // khoá FPT.AI (console.fpt.ai) cho giọng đọc
var VM_KEY = '4b9fbed5b9daff175b6557943fa961237423ec5ec2f8514c'; // khoá Vietmap của MachTech

function doGet(e) {
  var a = (e && e.parameter && e.parameter.a) || 'list';
  if (a === 'vm') { // chuyển tiếp lời gọi Vietmap (app trên web bị chặn gọi thẳng)
    var p = String(e.parameter.p || '');
    if (['autocomplete/v4', 'place/v4', 'route/v4', 'reverse/v4', 'search/v4'].indexOf(p) < 0) return json_({ ok: false, err: 'API không cho phép' });
    var k = e.parameter.k || VM_KEY;
    var r = UrlFetchApp.fetch('https://maps.vietmap.vn/api/' + p + '?apikey=' + encodeURIComponent(k) + '&' + String(e.parameter.q || ''), { muteHttpExceptions: true });
    var t = r.getContentText();
    try { JSON.parse(t); } catch (x) { return json_({ ok: false, err: 'Vietmap tra ve loi ' + r.getResponseCode() + ': ' + t.slice(0, 150) }); }
    return ContentService.createTextOutput(t).setMimeType(ContentService.MimeType.JSON);
  }
  if (a === 'link') { // mở link rút gọn Google Maps (maps.app.goo.gl) để app đọc toạ độ
    var u = String(e.parameter.u || '');
    if (!/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//.test(u)) return json_({ ok: false, err: 'Link không hợp lệ' });
    for (var i = 0; i < 5; i++) {
      var r = UrlFetchApp.fetch(u, { followRedirects: false, muteHttpExceptions: true });
      var loc = r.getHeaders()['Location'] || r.getHeaders()['location'];
      if (!loc) break; u = loc;
      if (/!3d|@-?\d/.test(u)) break;
    }
    return json_({ ok: true, url: u });
  }
  if (a === 'evs') { // sự cố người dùng báo (kẹt xe, tai nạn...) còn hiệu lực
    var d0 = doc_(), now = Date.now();
    var L = (d0.e || []).filter(function (x) { return x.k !== 'speed' && now - x.t < (HAN[x.k] || 0) * 60000; });
    return json_({ ok: true, e: L.map(function (x) { return [x.k, x.lon, x.lat, x.h == null ? -1 : x.h, x.t, x.n || 1]; }) });
  }
  if (a === 'list') {
    var d = doc_();
    return json_({ ok: true, n: d.c.length, c: d.c.map(function (x) { return [x.lon, x.lat, x.h == null ? -1 : x.h, x.n]; }) });
  }
  return json_({ ok: true, msg: 'May chu camera dang chay' });
}

function doPost(e) {
  try { var r0 = JSON.parse((e && e.postData && e.postData.contents) || '{}'); if (r0.a === 'tts') return tts_(r0); } catch (x) { }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var r = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var d = doc_();
    if (r.a === 'add') {
      var lon = +r.p[0], lat = +r.p[1];
      if (!(lon > 100 && lon < 112 && lat > 7 && lat < 24)) return json_({ ok: false, err: 'Ngoài Việt Nam' });
      var cu = d.c.filter(function (x) { return kc_(x, lon, lat) < GAN; })[0];
      if (cu) {
        if (cu.ai.indexOf(r.dev) < 0) { cu.ai.push(r.dev); cu.n = cu.ai.length; }
      } else {
        d.c.push({ lon: lon, lat: lat, h: r.h == null ? null : +r.h, n: 1, ai: [String(r.dev || '')], t: Date.now() });
      }
      save_(d);
      return json_({ ok: true });
    }
    if (r.a === 'ev') { // báo sự cố trên đường
      var k = String(r.k || ''), lo = +r.p[0], la = +r.p[1], now = Date.now();
      if (!(k in HAN)) return json_({ ok: false, err: 'Loại sự cố không hợp lệ' });
      if (!(lo > 100 && lo < 112 && la > 7 && la < 24)) return json_({ ok: false, err: 'Ngoài Việt Nam' });
      d.e = (d.e || []).filter(function (x) { return x.k === 'speed' ? now - x.t < 90 * 864e5 : now - x.t < (HAN[x.k] || 0) * 60000; });
      var cu2 = d.e.filter(function (x) { return x.k === k && kc_(x, lo, la) < 80; })[0];
      if (cu2) { cu2.t = now; if (cu2.ai.indexOf(r.dev) < 0) { cu2.ai.push(r.dev); cu2.n = cu2.ai.length; } }
      else d.e.push({ k: k, lon: lo, lat: la, h: r.h == null ? null : +r.h, v: r.v || null, t: now, n: 1, ai: [String(r.dev || '')] });
      save_(d); return json_({ ok: true });
    }
    if (r.a === 'sai') { // báo camera không còn / sai chỗ
      d.c.forEach(function (x) { if (kc_(x, +r.p[0], +r.p[1]) < GAN) { x.sai = (x.sai || 0) + 1; } });
      d.c = d.c.filter(function (x) { return !(x.sai >= 3 && x.sai > x.n); });
      save_(d); return json_({ ok: true });
    }
    if (r.a === 'del' && r.ma === MA_QUAN_LY) {
      d.c = d.c.filter(function (x) { return kc_(x, +r.p[0], +r.p[1]) >= GAN; });
      save_(d); return json_({ ok: true });
    }
    return json_({ ok: false, err: 'Lệnh không hợp lệ' });
  } catch (err) {
    return json_({ ok: false, err: String(err.message || err) });
  } finally { lock.releaseLock(); }
}

function tts_(r) {
  // giọng đọc FPT.AI: trả file mp3 dạng base64
      var key = r.k || FPT_KEY, text = String(r.text || '').slice(0, 300);
      if (!key || key.indexOf('DAN_KHOA') === 0) return json_({ ok: false, err: 'Máy chủ chưa có khoá FPT.AI' });
      if (text.length < 2) return json_({ ok: false, err: 'Câu quá ngắn' });
      var cache = CacheService.getScriptCache(), ck = 'tts' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, r.voice + '|' + r.speed + '|' + text));
      var hit = cache.get(ck); if (hit) return json_({ ok: true, b64: hit });
      var res = UrlFetchApp.fetch('https://api.fpt.ai/hmi/tts/v5', { method: 'post', payload: text, muteHttpExceptions: true,
        headers: { 'api_key': key, 'voice': String(r.voice || 'banmai'), 'speed': String(r.speed || 0), 'format': 'mp3' } });
      var j = JSON.parse(res.getContentText() || '{}');
      if (j.error !== 0 || !j.async) return json_({ ok: false, err: 'FPT: ' + (j.message || res.getResponseCode()) });
      for (var i = 0; i < 25; i++) {
        Utilities.sleep(i < 5 ? 400 : 800);
        var m = UrlFetchApp.fetch(j.async, { muteHttpExceptions: true });
        if (m.getResponseCode() === 200 && m.getBlob().getBytes().length > 500) {
          var b64 = Utilities.base64Encode(m.getBlob().getBytes());
          if (b64.length < 95000) cache.put(ck, b64, 21600);
          return json_({ ok: true, b64: b64 });
        }
      }
      return json_({ ok: false, err: 'FPT chưa trả file, thử lại sau' });
}

function kc_(x, lon, lat) {
  var k = Math.cos(lat * Math.PI / 180) * 111320;
  return Math.sqrt(Math.pow((x.lon - lon) * k, 2) + Math.pow((x.lat - lat) * 110540, 2));
}
function file_() {
  var it = DriveApp.getFilesByName(TEN_FILE);
  return it.hasNext() ? it.next() : DriveApp.createFile(TEN_FILE, '{"c":[]}', 'application/json');
}
function doc_() { try { return JSON.parse(file_().getBlob().getDataAsString()); } catch (e) { return { c: [] }; } }
function save_(d) { file_().setContent(JSON.stringify(d)); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
