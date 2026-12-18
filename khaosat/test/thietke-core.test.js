// chạy: node khaosat/test/thietke-core.test.js
const assert = require('assert');
const T = require('../thietke-core.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ' + name); };
t('cửa bếp 3040 × 2710 lùa 4 cánh: 35 chi tiết, cánh 775 × 2660', () => {
  const c = T.calc({ W: 3040, H: 2710, tpl: 'lua4' });
  assert.strictEqual(c.count, 35); assert.strictEqual(c.leafW, 775); assert.strictEqual(c.leafH, 2660);
  assert.deepStrictEqual([c.glass[0].w, c.glass[0].h], [651, 2536]);
});
t('xếp cây 6 m mạch cưa 3: 7 cây hộp, 5 cây nẹp', () => {
  const P = T.project([{ W: 3040, H: 2710, tpl: 'lua4' }]);
  assert.deepStrictEqual(P.mats.map(m => m.nBars), [7, 5]);
});
t('khung 2530: mỗi cánh 647,5', () => assert.strictEqual(T.calc({ W: 2530, H: 2710, tpl: 'lua4' }).leafW, 647.5));
t('khung chung 2640 × 2400, ô đi 827 gồm trụ: còn 1813, bệ 1015', () => {
  const c = T.calc({ W: 2640, H: 2400, tpl: 'chung_lua' }); assert.strictEqual(c.combo.rest, 1813); assert.strictEqual(c.combo.sill, 1015);
});
t('35 tem, tem 4 là cánh đứng cánh 1 bên trái', () => {
  const d = { code: 'D01', W: 3040, H: 2710, tpl: 'lua4' }, L = T.labels(d, T.calc(d), 'CT');
  assert.strictEqual(L.length, 35); assert.strictEqual(L[3].name, 'Cánh đứng'); assert.strictEqual(L[3].leaf, 'Cánh 1');
});
t('điện nước: dây theo tuyến + hao hụt', () => {
  const c = T.calc({ W: 3040, H: 2710, tpl: 'mep', p: { items: [{ t: 'oc', x: 500, y: 300 }], routes: [{ t: 'd25', pts: [[500, 300], [500, 2600]] }] } });
  assert.strictEqual(c.acc.find(a => a.name.startsWith('Dây')).qty, 2.6);
});
t('camera: dựng lại tiêu cự từ ảnh chụp xiên', () => {
  const f = 1000, iw = 1600, ih = 1200, a = .5, R = [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], tt = [-1200, -800, 4000];
  const P = (X, Y) => { const c = R.map(r => r[0] * X + r[1] * Y); const q = [c[0] + tt[0], c[1] + tt[1], c[2] + tt[2]]; return [(f * q[0] / q[2] + iw / 2) / iw, (f * q[1] / q[2] + ih / 2) / ih]; };
  const cam = T.makeCam([P(0, 0), P(3000, 0), P(0, 2500), P(3000, 2500)], iw, ih, 3000, 2500);
  assert.ok(Math.abs(cam.f - f) < 1);
});
console.log(n + ' bài kiểm tra đạt');
