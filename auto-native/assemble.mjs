/* Gom bản web (../auto) vào www/ và gói cầu nối Bluetooth native. */
import { cpSync, mkdirSync, rmSync, readdirSync, existsSync, statSync } from 'fs';
import { build } from 'esbuild';

const SRC = '../auto', OUT = 'www';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

let n = 0;
for (const f of readdirSync(SRC)) {
  const p = SRC + '/' + f;
  if (!statSync(p).isFile()) continue;                 // bỏ qua thư mục (test/, license-server/, banquyen/)
  if (!/\.(html|js|json|png|svg|webmanifest)$/.test(f)) continue;
  if (f === 'package.json' || f === 'package-lock.json') continue;
  cpSync(p, OUT + '/' + f);
  n++;
}
if (!existsSync(OUT + '/index.html')) throw new Error('Thiếu index.html trong ' + SRC);

await build({ entryPoints: ['src/native-bridge.js'], bundle: true, format: 'iife', outfile: OUT + '/native-bridge.js', legalComments: 'none' });
console.log('Đã gom ' + n + ' file web + native-bridge.js vào ' + OUT + '/');
