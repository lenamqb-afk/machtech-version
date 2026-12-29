// Chép bản web (../khaosat) vào www/ cho app Android, gắn lớp nối native (src/native.js -> native.js).
// Service worker và manifest không cần trong app.
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', '..', 'khaosat'), out = path.join(__dirname, '..', 'www');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
const must = (re, what) => { if (!re.test(html)) throw new Error('Không thấy ' + what + ' trong index.html'); };
must(/<link rel="manifest"[^>]*>\n?/, 'manifest');
must(/navigator\.serviceWorker\.register/, 'service worker');
must(/fCad\.accept = '[^']*'/, 'fCad.accept');
must(/window\.ksNativeFile/, 'móc ksNativeFile trong guiFile');
html = html
  .replace('<title>', '<script src="native.js"></script>\n<title>')
  .replace(/<link rel="manifest"[^>]*>\n?/, '')
  .replace(/if \('serviceWorker' in navigator/, "if (false && 'serviceWorker' in navigator")
  // Android không biết đuôi .dxf -> bộ chọn file lọc mất file; cho chọn mọi file
  .replace(/fCad\.accept = '[^']*'/, "fCad.accept = ''");
fs.writeFileSync(path.join(out, 'index.html'), html);
for (const f of ['khaosat-core.js', 'thietke-core.js', 'thietke.js', 'icon-180.png', 'icon-192.png', 'icon-512.png']) fs.copyFileSync(path.join(src, f), path.join(out, f));
require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, '..', 'src', 'native.js')], bundle: true, format: 'iife', minify: true,
  target: ['chrome90'], outfile: path.join(out, 'native.js'), logLevel: 'warning'
});
console.log('www ready:', fs.readdirSync(out).join(', '));
