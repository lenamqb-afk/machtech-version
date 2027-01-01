/**
 * MÁY CHỦ CHẤM CÔNG – Google Apps Script (miễn phí)
 *
 * - Máy QUẢN LÝ đồng bộ toàn bộ dữ liệu (cần MA_BI_MAT).
 * - Máy NHÂN VIÊN chấm công bằng mã NV + PIN, máy chủ kiểm tra toạ độ công trình.
 *
 * Cài đặt:
 *  1. Vào https://script.google.com > Dự án mới > xóa hết, dán toàn bộ file này.
 *  2. Đổi MA_BI_MAT bên dưới thành mã riêng của anh (dài, khó đoán). Chỉ máy quản lý dùng mã này.
 *  3. Bấm Triển khai > Tùy chọn triển khai mới > Loại: Ứng dụng web
 *       Thực thi với tư cách: Tôi
 *       Ai có quyền truy cập: Bất kỳ ai
 *     > Triển khai > cấp quyền > copy "URL ứng dụng web" (…/exec).
 *  4. Trong app Chấm công (máy quản lý): ⚙️ > dán URL + mã bí mật > Lưu & đồng bộ.
 *
 * Khi sửa file này: Triển khai > Quản lý triển khai > ✏️ > Phiên bản: Mới > Triển khai (giữ nguyên URL).
 *
 * Dữ liệu lưu thành file "cham-cong-du-lieu.json" trong Google Drive của anh,
 * mỗi ngày giữ 1 bản sao lưu trong thư mục "cham-cong-sao-luu".
 */

var MA_BI_MAT = 'doi-ma-nay-di-123';
var TEN_FILE = 'cham-cong-du-lieu.json';
var THU_MUC_SAO_LUU = 'cham-cong-sao-luu';
var TZ = 'Asia/Ho_Chi_Minh';
var THU_MUC_ANH = 'cham-cong-anh';   // ảnh khuôn mặt nhân viên chụp lúc chấm công
var NGUONG_MAT = 0.5;               // khoảng cách khuôn mặt < 0.5 = khớp

function doGet() {
  return json_({ ok: true, msg: 'May chu cham cong dang chay' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fn = API[req.action];
    if (!fn) return json_({ ok: false, err: 'Lệnh không hợp lệ' });
    return json_(fn(req));
  } catch (err) {
    return json_({ ok: false, err: String(err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

var API = {
  /* ----- máy quản lý ----- */
  dongBo: function (r) {
    kiemTraQL_(r.khoa);
    var d = doc_();
    if (r.data && r.data.v) d = gop_(d, r.data);
    ghi_(d);
    return { ok: true, data: d, gioMayChu: Date.now() };
  },

  /* Ảnh khuôn mặt lúc chấm công (máy quản lý xem lại) */
  layAnh: function (r) {
    kiemTraQL_(r.khoa);
    var f = DriveApp.getFileById(String(r.id || ''));
    var cha = f.getParents(), dung = false;
    while (cha.hasNext()) if (cha.next().getName() === THU_MUC_ANH) dung = true;
    if (!dung) throw new Error('Không phải ảnh chấm công');
    return { ok: true, anh: 'data:image/jpeg;base64,' + Utilities.base64Encode(f.getBlob().getBytes()) };
  },

  /* ----- máy nhân viên ----- */
  nvDangNhap: function (r) {
    var d = doc_(), nv = timNV_(d, r.ma, r.pin);
    return { ok: true, nv: congKhaiNV_(d, nv) };
  },

  /* ----- máy chấm công đặt cố định tại công trình (máy tính bảng / điện thoại có camera) ----- */
  tramDangNhap: function (r) {
    var d = doc_(), g = timTram_(d, r.ma);
    return { ok: true, tram: tramCongKhai_(d, g) };
  },
  tramCham: function (r) {
    var d = doc_(), g = timTram_(d, r.ma), kq = [];
    (r.ds || []).forEach(function (x) {
      var nv = (d.nv || []).filter(function (n) { return n.id === x.nvId && !n.xoa && n.nhomId === g.id; })[0];
      if (!nv || nv.tamNgung) return kq.push({ id: x.id, ok: false, err: 'Nhân viên không thuộc công trình này hoặc đã tạm ngừng' });
      var k = ghiCham_(d, nv, Object.assign({}, x, { tram: true }));
      k.nvId = nv.id; k.ten = nv.ten; kq.push(k);
    });
    ghi_(d);
    return { ok: true, kq: kq };
  },

  nvCham: function (r) {
    var d = doc_(), nv = timNV_(d, r.ma, r.pin);
    var kq = [], ds = r.ds || [];
    ds.forEach(function (x) { kq.push(ghiCham_(d, nv, x)); });
    ghi_(d);
    var loi = kq.filter(function (k) { return !k.ok; });
    return { ok: true, kq: kq, nv: congKhaiNV_(d, nv), loi: loi.length };
  },

  nvLichSu: function (r) {
    var d = doc_(), nv = timNV_(d, r.ma, r.pin), th = String(r.thang || '');
    var cc = (d.cc || []).filter(function (x) { return !x.xoa && x.nvId === nv.id && x.ngay.indexOf(th) === 0; });
    var cong = {};
    Object.keys(d.cong || {}).forEach(function (k) {
      if (k.indexOf(nv.id + '|' + th) === 0) cong[k] = d.cong[k];
    });
    var ung = (d.gd || []).filter(function (g) { return !g.xoa && g.nvId === nv.id && g.loai === 'ung' && String(g.ky || g.ngay || '').indexOf(th) === 0; })
      .map(function (g) { return { id: g.id, ngay: g.ngay, tien: g.tien, gc: g.gc || '' }; });
    return { ok: true, cc: cc, cong: cong, nv: congKhaiNV_(d, nv), dn: deNghiCua_(d, nv), ung: ung };
  },

  /* Nhân viên gửi đề nghị ứng lương / xin nghỉ (hoặc huỷ đề nghị chưa duyệt).
     x = {id, loai:'ung'|'nghi', tien, tu, den, buoi, lyDo} */
  nvDeNghi: function (r) {
    var d = doc_(), nv = timNV_(d, r.ma, r.pin);
    d.dn = d.dn || [];
    if (r.huy) {
      var h = d.dn.filter(function (x) { return x.id === r.huy && x.nvId === nv.id; })[0];
      if (!h) throw new Error('Không tìm thấy đề nghị');
      if (h.tt !== 'cho') throw new Error('Đề nghị đã được quản lý xử lý, không huỷ được');
      h.tt = 'huy'; h.upd = Date.now();
    } else {
      var x = r.x || {};
      if (x.id && d.dn.some(function (q) { return q.id === x.id; })) return { ok: true, dn: deNghiCua_(d, nv) };
      var loai = x.loai === 'nghi' ? 'nghi' : 'ung', ngay = /^\d{4}-\d\d-\d\d$/;
      var rec = { id: String(x.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 7))), nvId: nv.id, loai: loai,
        lyDo: String(x.lyDo || '').slice(0, 300), tt: 'cho', tao: Date.now(), upd: Date.now() };
      if (loai === 'ung') {
        rec.tien = Math.round(Number(x.tien) || 0);
        if (rec.tien <= 0 || rec.tien > 1e10) throw new Error('Số tiền không hợp lệ');
      } else {
        if (!ngay.test(x.tu || '') || !ngay.test(x.den || x.tu)) throw new Error('Ngày nghỉ không hợp lệ');
        rec.tu = x.tu; rec.den = x.den && x.den >= x.tu ? x.den : x.tu; rec.buoi = x.buoi === 'sang' || x.buoi === 'chieu' ? x.buoi : 'ca';
      }
      d.dn.push(rec);
    }
    ghi_(d);
    return { ok: true, dn: deNghiCua_(d, nv) };
  }
};

function deNghiCua_(d, nv) {
  return (d.dn || []).filter(function (x) { return x.nvId === nv.id && !x.xoa; })
    .sort(function (a, b) { return b.tao - a.tao; }).slice(0, 30);
}

/* Ghi 1 lần chấm của nhân viên. x = {id, loai, lat, lng, acc, tgMay, offline} */
function ghiCham_(d, nv, x) {
  d.cc = d.cc || [];
  if (x.id && d.cc.some(function (c) { return c.id === x.id; })) return { id: x.id, ok: true, trung: true };
  var g = timNhom_(d, nv.nhomId) || {};
  var lat = Number(x.lat), lng = Number(x.lng), coGps = x.lat != null && x.lat !== '' && isFinite(lat) && isFinite(lng);
  var kc = null, ok = true, gc = [];
  if (x.tram) gc.push('Máy tại công trình');
  else if (g.viDo !== undefined && g.viDo !== '' && g.viDo !== null) {
    if (!coGps) { ok = false; gc.push('Không có GPS'); }
    else {
      kc = Math.round(khoangCach_(lat, lng, Number(g.viDo), Number(g.kinhDo)));
      if (kc > Number(g.banKinh || 150)) { ok = false; gc.push('Ngoài công trình ' + kc + ' m'); }
    }
  }
  // Chấm trực tuyến ngoài vùng: từ chối, không ghi
  if (!ok && !x.offline) return { id: x.id, ok: false, err: gc.join(', ') + ' (cho phép ' + (g.banKinh || 150) + ' m). Chưa chấm công.' };

  // Nhận diện khuôn mặt: điện thoại gửi 128 số của khuôn mặt vừa quét, máy chủ so lại với mẫu
  var mats = matCua_(nv), kMat = null, coD = Array.isArray(x.d) && x.d.length === 128 && x.d.every(function (v) { return typeof v === 'number' && isFinite(v); });
  if (coD && mats.length) kMat = Math.round(khoangMat_(x.d, mats) * 1000) / 1000;
  if (x.tram || (g.batMat && mats.length)) {
    var loiMat = !mats.length ? 'Chưa có mẫu khuôn mặt' : !coD ? 'Chưa quét khuôn mặt' : (kMat >= NGUONG_MAT ? 'Khuôn mặt không khớp' : '');
    if (loiMat) {
      if (!x.offline) return { id: x.id, ok: false, err: loiMat + (coD ? '' : ' (cập nhật app bản mới)') + '. Chưa chấm công.' };
      ok = false; gc.push(loiMat);
    }
  }

  var tg;
  if (x.offline && x.tgMay) {
    tg = Utilities.formatDate(new Date(Number(x.tgMay)), TZ, 'yyyy-MM-dd HH:mm:ss');
    gc.push('Chấm khi mất mạng (giờ điện thoại)');
  } else {
    tg = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss');
  }
  if (coGps && Number(x.acc) > 150) gc.push('GPS kém ±' + Math.round(x.acc) + ' m');
  var tgMs = x.offline && x.tgMay ? Number(x.tgMay) : Date.now(), loai = x.loai === 'RA' ? 'RA' : 'VAO';
  if (x.loai === 'TU') {
    // Máy tại công trình: tự biết vào hay ra (lần chấm hợp lệ trước đó trong ngày là VÀO thì lần này là RA)
    var truoc = d.cc.filter(function (c) { return c.nvId === nv.id && !c.xoa && c.ok !== false && c.ngay === tg.slice(0, 10) && c.tg <= tg; })
      .sort(function (a, b) { return a.tg < b.tg ? -1 : 1; }).pop();
    if (truoc && ok && Math.abs(tgMs - (truoc.tgMs || 0)) < 3 * 60000) return { id: x.id, ok: true, trung: true, loai: truoc.loai, tg: truoc.tg, kc: null, gc: 'Vừa chấm rồi' };
    loai = truoc && truoc.loai === 'VAO' ? 'RA' : 'VAO';
  }
  var rec = {
    id: x.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 7)),
    nvId: nv.id, loai: loai, tg: tg, tgMs: tgMs, ngay: tg.slice(0, 10),
    lat: coGps ? lat : null, lng: coGps ? lng : null, acc: x.acc ? Math.round(x.acc) : null,
    kc: kc, ok: ok, offline: !!x.offline, gc: gc.join(', '), upd: Date.now()
  };
  if (kMat !== null) rec.mat = kMat;
  if (typeof x.anh === 'string' && x.anh.indexOf('data:image/jpeg;base64,') === 0 && x.anh.length < 120000) {
    try {
      var it = DriveApp.getFoldersByName(THU_MUC_ANH), dir = it.hasNext() ? it.next() : DriveApp.createFolder(THU_MUC_ANH);
      var ten = rec.ngay + ' ' + tg.slice(11, 16).replace(':', 'h') + ' ' + (nv.ma || '') + ' ' + rec.loai + '.jpg';
      rec.anhId = dir.createFile(Utilities.newBlob(Utilities.base64Decode(x.anh.split(',')[1]), 'image/jpeg', ten)).getId();
    } catch (e) { rec.gc = (rec.gc ? rec.gc + ', ' : '') + 'Không lưu được ảnh'; }
  }
  d.cc.push(rec);
  return { id: rec.id, ok: ok, tg: tg, kc: kc, gc: rec.gc, err: ok ? '' : rec.gc, loai: loai, mat: rec.mat };
}

/* ---------- dữ liệu ---------- */
function file_() {
  var it = DriveApp.getFilesByName(TEN_FILE);
  return it.hasNext() ? it.next() : null;
}
function doc_() {
  var f = file_();
  var d = f ? JSON.parse(f.getBlob().getDataAsString('UTF-8') || 'null') : null;
  return d && d.v ? d : { v: 1, nhom: [], nv: [], cong: {}, gd: [], cc: [], dn: [] };
}
function ghi_(d) {
  var f = file_(), s = JSON.stringify(d);
  if (f) { saoLuuTheoNgay_(f); f.setContent(s); }
  else DriveApp.createFile(TEN_FILE, s, 'application/json');
}
/** Gộp: bản ghi nào sửa sau cùng (upd lớn hơn) thì thắng. */
function gop_(a, b) {
  // Gộp mọi danh sách (nhom, nv, gd, cc, tc, hm, và các mục thêm sau này)
  Object.keys(b).forEach(function (k) { if (Array.isArray(b[k]) && !Array.isArray(a[k])) a[k] = []; });
  Object.keys(a).filter(function (k) { return Array.isArray(a[k]); }).forEach(function (k) {
    var m = {};
    (a[k] || []).forEach(function (x) { m[x.id] = x; });
    (b[k] || []).forEach(function (x) { if (!m[x.id] || (x.upd || 0) > (m[x.id].upd || 0)) m[x.id] = x; });
    a[k] = Object.keys(m).map(function (i) { return m[i]; });
  });
  a.cong = a.cong || {};
  Object.keys(b.cong || {}).forEach(function (k) {
    var x = a.cong[k], y = b.cong[k];
    if (!x || (y.upd || 0) > (x.upd || 0)) a.cong[k] = y;
  });
  return a;
}
function saoLuuTheoNgay_(f) {
  var ten = 'cham-cong-' + Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd') + '.json';
  var it = DriveApp.getFoldersByName(THU_MUC_SAO_LUU);
  var dir = it.hasNext() ? it.next() : DriveApp.createFolder(THU_MUC_SAO_LUU);
  if (!dir.getFilesByName(ten).hasNext()) dir.createFile(ten, f.getBlob().getDataAsString('UTF-8'), 'application/json');
}

/* ---------- tiện ích ---------- */
function kiemTraQL_(khoa) {
  if (String(khoa || '') !== MA_BI_MAT) { Utilities.sleep(1000); throw new Error('Sai mã bí mật'); }
}
function timNhom_(d, id) {
  return (d.nhom || []).filter(function (g) { return g.id === id && !g.xoa; })[0];
}
function timNV_(d, ma, pin) {
  ma = String(ma || '').trim().toUpperCase();
  var nv = (d.nv || []).filter(function (n) { return !n.xoa && String(n.ma || '').toUpperCase() === ma; })[0];
  if (!nv || String(nv.pin || '') === '' || String(nv.pin) !== String(pin || '').trim()) {
    Utilities.sleep(800); throw new Error('Sai mã nhân viên hoặc mã PIN');
  }
  if (nv.tamNgung) throw new Error('Tài khoản đang tạm ngừng, liên hệ quản lý');
  return nv;
}
function congKhaiNV_(d, nv) {
  var g = timNhom_(d, nv.nhomId) || {};
  return { id: nv.id, ma: nv.ma, ten: nv.ten, nhom: g.ten || '', viDo: g.viDo, kinhDo: g.kinhDo,
           banKinh: g.banKinh || 150, gioNua: g.gioNua || 5,
           batMat: !!g.batMat, mat: g.batMat ? matCua_(nv) : [], anhDD: nv.anhDD || '' };
}
function timTram_(d, ma) {
  ma = String(ma || '').trim().toUpperCase();
  var g = ma.length >= 6 ? (d.nhom || []).filter(function (x) { return !x.xoa && x.maTram && String(x.maTram).toUpperCase() === ma; })[0] : null;
  if (!g) { Utilities.sleep(1000); throw new Error('Mã máy chấm công không đúng hoặc đã bị quản lý đổi'); }
  return g;
}
function tramCongKhai_(d, g) {
  return { id: g.id, ten: g.ten, ds: (d.nv || []).filter(function (n) { return !n.xoa && !n.tamNgung && n.nhomId === g.id; })
    .map(function (n) { return { id: n.id, ma: n.ma || '', ten: n.ten, anhDD: n.anhDD || '', mat: matCua_(n) }; }) };
}
function matCua_(nv) {
  return (nv.mat || []).filter(function (m) { return Array.isArray(m) && m.length === 128; });
}
function khoangMat_(a, mats) {
  return mats.reduce(function (min, m) {
    var s = 0; for (var i = 0; i < 128; i++) { var t = Number(a[i]) - m[i]; s += t * t; }
    return Math.min(min, Math.sqrt(s));
  }, 9);
}
function khoangCach_(lat1, lng1, lat2, lng2) {
  var R = 6371000, r = Math.PI / 180;
  var dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
