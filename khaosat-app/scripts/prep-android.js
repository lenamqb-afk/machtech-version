// Chỉnh dự án android/ sau "cap add android": phiên bản theo PHIEN_BAN của web, quyền quét BLE không cần vị trí (Android 12+).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, '..', 'khaosat', 'index.html'), 'utf8');
const ver = (html.match(/PHIEN_BAN = '([\d.]+)'/) || [])[1];
if (!ver) throw new Error('Không thấy PHIEN_BAN');
const [a, b, c] = ver.split('.').map(Number);
const code = a * 10000 + b * 100 + c;
const gradle = path.join(root, 'android', 'app', 'build.gradle');
let g = fs.readFileSync(gradle, 'utf8');
g = g.replace(/versionCode \d+/, 'versionCode ' + code).replace(/versionName "[^"]*"/, 'versionName "' + ver + '"');
fs.writeFileSync(gradle, g);
const mf = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
let m = fs.readFileSync(mf, 'utf8');
if (!m.includes('xmlns:tools')) m = m.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
if (!m.includes('BLUETOOTH_SCAN')) m = m.replace('</manifest>',
  '    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" tools:targetApi="s" />\n</manifest>');
fs.writeFileSync(mf, m);
console.log('android: version', ver, 'code', code);
