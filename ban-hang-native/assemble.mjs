/* Gom bản web (../ban-hang) vào www/, gói cầu nối native và chèn vào index.html. */
import { cpSync, mkdirSync, rmSync, readdirSync, statSync, readFileSync, writeFileSync } from 'fs';
import { build } from 'esbuild';
const SRC = '../ban-hang', OUT = 'www';
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(SRC)) { const p = SRC + '/' + f; if (statSync(p).isFile() && f !== 'sw.js') cpSync(p, OUT + '/' + f); }
await build({ entryPoints: ['src/native-bridge.js'], bundle: true, format: 'iife', outfile: OUT + '/native-bridge.js', legalComments: 'none', target: 'es2019' });
let h = readFileSync(OUT + '/index.html', 'utf8');
if (!h.includes('<script>\n// Copyright')) throw new Error('Không tìm thấy chỗ chèn script');
h = h.replace('<script>\n// Copyright', '<script src="native-bridge.js"></script>\n<script>\n// Copyright');
writeFileSync(OUT + '/index.html', h);
console.log('www/ sẵn sàng');
