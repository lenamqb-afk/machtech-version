/* MachTech song ngữ Việt / Anh cho web app: giao diện viết bằng tiếng Việt, khi chọn English thì mọi chữ hiện lên
   (kể cả chữ vẽ lại lúc chạy, alert/confirm) được dịch qua bảng D (tiếng Việt → tiếng Anh). Lựa chọn lưu ở
   localStorage 'machtech_lang' (dùng chung các app MachTech cùng địa chỉ). Đổi ngôn ngữ thì tải lại trang. */
(function () {
  var KEY = 'machtech_lang', L = 'vi';
  try { L = localStorage.getItem(KEY) === 'en' ? 'en' : 'vi'; } catch (e) {}
  var D = __TU_DIEN__;
  var VI = /[À-ỹđĐ]/, LET = /[0-9A-Za-zÀ-ỹđĐ]/;
  var idx = {}, cache = {};
  Object.keys(D).forEach(function (k) {
    if (k.length < 3) return;
    var c = k.charAt(0).toLowerCase();
    (idx[c] = idx[c] || []).push(k);
  });
  Object.keys(idx).forEach(function (c) { idx[c].sort(function (a, b) { return b.length - a.length; }); });
  function cap(src, en) {
    var a = src.charAt(0), b = en.charAt(0);
    if (a !== a.toLowerCase() && b === b.toLowerCase()) return b.toUpperCase() + en.slice(1);
    if (a !== a.toUpperCase() && b !== b.toLowerCase() && en.charAt(1) === en.charAt(1).toLowerCase()) return b.toLowerCase() + en.slice(1);
    return en;
  }
  function phrase(s) {
    var out = '', i = 0, n = s.length, hit = false;
    while (i < n) {
      var ch = s.charAt(i), list = (i === 0 || !LET.test(s.charAt(i - 1))) ? idx[ch.toLowerCase()] : null, done = false;
      if (list) for (var j = 0; j < list.length; j++) {
        var k = list[j], seg = s.substr(i, k.length);
        if (seg.length !== k.length) continue;
        if (k.length < 5 && k.indexOf(' ') < 0 && !(window.I18N_CANVAS && seg === k) && !/\d\s*$/.test(out) && !/^\s*\d/.test(s.substr(i + k.length))) continue; /* từ ngắn đơn lẻ (có, vào, ngày...) chỉ dịch khi đứng sau số */
        if (seg !== k && (seg.charAt(0).toLowerCase() !== k.charAt(0).toLowerCase() || seg.slice(1) !== k.slice(1))) continue;
        var after = s.charAt(i + k.length);
        if (after && LET.test(after) && LET.test(k.charAt(k.length - 1))) continue;
        out += cap(seg, D[k]); i += k.length; done = hit = true; break;
      }
      if (!done) { out += ch; i++; }
    }
    return hit ? out : s;
  }
  function T(s) {
    if (L !== 'en' || !s) return s;
    if (!VI.test(s)) { /* chữ Việt không dấu (Thu chi, Xem 3D): chỉ dịch khi khớp trọn */ var k0 = s.trim(); return D.hasOwnProperty(k0) ? s.replace(k0, D[k0]) : s; }
    if (cache.hasOwnProperty(s)) return cache[s];
    var t = s.trim(), r = s;
    var m = /^([^0-9A-Za-zÀ-ỹđĐ]*)([\s\S]*?)([^0-9A-Za-zÀ-ỹđĐ]*)$/.exec(t);
    if (D.hasOwnProperty(t)) r = s.replace(t, D[t]);
    else if (m && m[2] && D.hasOwnProperty(m[2])) r = s.replace(m[2], D[m[2]]);
    else r = phrase(s);
    cache[s] = r;
    return r;
  }
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CODE: 1 };
  var ATTR = ['placeholder', 'title', 'aria-label', 'alt'];
  function okEl(el) {
    for (var p = el; p && p.nodeType === 1; p = p.parentNode) {
      if (SKIP[p.tagName] || p.isContentEditable || (p.hasAttribute && p.hasAttribute('data-noi18n'))) return false;
    }
    return true;
  }
  function doText(n) { if (n.parentNode && okEl(n.parentNode)) { var v = n.nodeValue, t = T(v); if (t !== v) n.nodeValue = t; } }
  function doEl(el) {
    if (!okEl(el)) return;
    for (var i = 0; i < ATTR.length; i++) { var a = el.getAttribute(ATTR[i]); if (a) { var t = T(a); if (t !== a) el.setAttribute(ATTR[i], t); } }
    if (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type) && el.value) { var v = T(el.value); if (v !== el.value) el.value = v; }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (SKIP[root.tagName]) return; doEl(root); }
    var w = document.createTreeWalker(root, 5, null), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }
  window.I18N = {
    lang: L, t: T,
    set: function (l) { l = l === 'en' ? 'en' : 'vi'; var ok = 0; try { localStorage.setItem(KEY, l); ok = localStorage.getItem(KEY) === l; } catch (e) {}
      if (ok || l === 'vi') location.reload(); /* trang không được lưu (khung artifact): dịch ngay tại chỗ, tải lại là về tiếng Việt */
      else if (L !== 'en') { L = window.I18N.lang = 'en'; cache = {}; bat(); } },
    /* nút chọn ngôn ngữ để chèn vào màn hình cài đặt */
    html: function (cls) {
      return '<div data-noi18n class="' + (cls || '') + '" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
        '<span>🌐 Ngôn ngữ / Language</span>' +
        '<button type="button" onclick="I18N.set(\'vi\')" style="padding:6px 12px;border-radius:8px;border:1px solid #8884;' + (L === 'vi' ? 'background:#1976d2;color:#fff' : 'background:transparent;color:inherit') + '">Tiếng Việt</button>' +
        '<button type="button" onclick="I18N.set(\'en\')" style="padding:6px 12px;border-radius:8px;border:1px solid #8884;' + (L === 'en' ? 'background:#1976d2;color:#fff' : 'background:transparent;color:inherit') + '">English</button></div>';
    }
  };
  if (L === 'en') bat();
  function bat() {
  try { document.documentElement.lang = 'en'; } catch (e) {}
  var A = window.alert, C = window.confirm, P = window.prompt;
  window.alert = function (m) { return A.call(window, T(String(m))); };
  window.confirm = function (m) { return C.call(window, T(String(m))); };
  window.prompt = function (m, d) { return P.call(window, T(String(m)), d); };
  /* chữ vẽ trên canvas (bản vẽ, tem) chỉ dịch ở app bật I18N_CANVAS; hóa đơn của khách thì giữ nguyên */
  if (window.I18N_CANVAS && window.CanvasRenderingContext2D) ['fillText', 'strokeText', 'measureText'].forEach(function (k) {
    var g = CanvasRenderingContext2D.prototype[k];
    CanvasRenderingContext2D.prototype[k] = function () { arguments[0] = T(String(arguments[0])); return g.apply(this, arguments); };
  });
  var busy = false;
  var mo = new MutationObserver(function (ms) {
    if (busy) return; busy = true;
    try {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'childList') for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
        else if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes' && m.target.nodeType === 1) doEl(m.target);
      }
      if (document.title && VI.test(document.title)) document.title = T(document.title);
    } finally { busy = false; }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR.concat(['value']) });
  function first() { walk(document.body); if (document.title) document.title = T(document.title); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', first); else first();
  }
})();
