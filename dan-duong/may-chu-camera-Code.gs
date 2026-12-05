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
var VM_KEY = '5b37dca5f1ce5a5e0ce66d2ac90adc7711ccc7169c81574d'; // khoá Vietmap của MachTech

function doGet(e) {
  var a = (e && e.parameter && e.parameter.a) || 'list';
  if (a === 'vm') { // chuyển tiếp lời gọi Vietmap (app trên web bị chặn gọi thẳng)
    var p = String(e.parameter.p || '');
    if (['autocomplete/v4', 'place/v4', 'route/v4', 'reverse/v4', 'search/v4'].indexOf(p) < 0) return json_({ ok: false, err: 'API không cho phép' });
    var k = e.parameter.k || VM_KEY;
    var r = UrlFetchApp.fetch('https://maps.vietmap.vn/api/' + p + '?apikey=' + encodeURIComponent(k) + '&' + String(e.parameter.q || ''), { muteHttpExceptions: true });
    return ContentService.createTextOutput(r.getContentText()).setMimeType(ContentService.MimeType.JSON);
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
  if (a === 'list') {
    var d = doc_();
    return json_({ ok: true, n: d.c.length, c: d.c.map(function (x) { return [x.lon, x.lat, x.h == null ? -1 : x.h, x.n]; }) });
  }
  return json_({ ok: true, msg: 'May chu camera dang chay' });
}

function doPost(e) {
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
