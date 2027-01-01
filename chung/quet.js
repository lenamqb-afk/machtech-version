/* Liệt kê chữ tiếng Việt trong mã nguồn chưa có trong bảng dịch: node chung/quet.js <bảng.json> <file...> */
'use strict';
const fs = require('fs'), path = require('path');
const VI = /[À-ỹđĐ]/;
function chuoi(src) { // mọi chuỗi '..', "..", `..` trong mã JS, bỏ chú thích; ${} được quét đệ quy
  const out = []; let i = 0; const n = src.length; let truoc = '';
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i); i = i < 0 ? n : i + 2; continue; }
    if (c === '/' && /[(,=:[!&|?{};\n>+]|^$/.test(truoc) || c === '/' && /\b(return|typeof)\s*$/.test(src.slice(Math.max(0, i - 8), i))) { let k = i + 1, lop = false; while (k < n && src[k] !== '\n') { if (src[k] === '\\') k += 2; else { if (src[k] === '[') lop = true; else if (src[k] === ']') lop = false; else if (src[k] === '/' && !lop) break; k++; } } i = k + 1; truoc = ')'; continue; }
    if (c === "'" || c === '"') { let k = i + 1, s = ''; while (k < n && src[k] !== c) { if (src[k] === '\\') { s += src[k + 1] === 'n' ? '\n' : src[k + 1]; k += 2; } else s += src[k++]; } out.push(s); i = k + 1; truoc = c; continue; }
    if (c === '`') { let k = i + 1, s = ''; while (k < n && src[k] !== '`') { if (src[k] === '\\') { s += src[k + 1] === 'n' ? '\n' : src[k + 1]; k += 2; } else if (src[k] === '$' && src[k + 1] === '{') { let d = 1, j = k + 2; while (j < n && d) { const x = src[j]; if (x === '`') { let e = j + 1, dd = 0; while (e < n && (src[e] !== '`' || dd)) { if (src[e] === '\\') e++; else if (src[e] === '$' && src[e + 1] === '{') { dd++; e++; } else if (src[e] === '}' && dd) dd--; e++; } j = e + 1; continue; } if (x === '{') d++; else if (x === '}') d--; j++; } out.push(...chuoi(src.slice(k + 2, j - 1))); s += '\u0001'; k = j; } else s += src[k++]; } out.push(s); i = k + 1; truoc = '`'; continue; }
    if (!/\s/.test(c)) truoc = c; i++;
  }
  return out;
}
function manh(s, kq) { // tách thẻ HTML, lấy chữ + placeholder/title/aria-label/alt
  (s.match(/(?:placeholder|title|aria-label|alt)=(?:"[^"]*"|'[^']*')/g) || []).forEach(a => kq.push(a.replace(/^[\w-]+=["']|["']$/g, '')));
  s.replace(/<[^>]*(>|$)/g, '\u0001').replace(/^[^<]*?"[^<]*?>/, '\u0001').split(/\u0001|\n/).forEach(x => kq.push(x));
}
function moi(files) {
  const kq = [];
  files.forEach(f => {
    let t = fs.readFileSync(f, 'utf8');
    if (/\.html?$/.test(f)) {
      t = t.replace(/<script id="mt-(i18n|ai)">[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '');
      t = t.replace(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g, (m, js) => { chuoi(js).forEach(s => manh(s, kq)); return ''; }); manh(t, kq);
    } else chuoi(t).forEach(s => manh(s, kq));
  });
  return [...new Set(kq.map(x => x.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim()).filter(x => VI.test(x)))];
}
function dich(D) { // chạy đúng bộ dịch thật với lang=en
  const src = fs.readFileSync(path.join(__dirname, 'ngon-ngu.js'), 'utf8').replace('__TU_DIEN__', () => JSON.stringify(D));
  const w = { I18N_CANVAS: 0 }, doc = { documentElement: {}, addEventListener() { }, body: null, readyState: 'loading', title: '' };
  new Function('window', 'localStorage', 'document', 'MutationObserver', 'Document', 'location', src)(w, { getItem: () => 'en' }, doc, class { observe() { } }, class { }, {});
  return w.I18N.t;
}
module.exports = { moi, dich, VI };
if (require.main === module) {
  const [tu, ...f] = process.argv.slice(2), D = fs.existsSync(tu) ? JSON.parse(fs.readFileSync(tu, 'utf8')) : {}, T = dich(D);
  const ds = moi(f), con = ds.filter(s => VI.test(T(s)));
  console.error(ds.length + ' chuỗi, còn ' + con.length + ' chưa dịch hết');
  con.forEach(s => console.log(JSON.stringify(s)));
}
