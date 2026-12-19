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
t('tủ áo: bóc ván, ghép tấm quá khổ, xếp tấm không chồng nhau', () => {
  const d = { code: 'T01', W: 3040, H: 2710, tpl: 'tuao', p: { fZ: -600 } }, c = T.calc(d);
  const hong = c.panels.find(x => x.name === 'Hông'); assert.strictEqual(hong.w, 2142); assert.strictEqual(hong.h, 600);
  assert.ok(c.panels.some(x => /^Nóc \(ghép 2\)/.test(x.name) && x.w === 1503));
  assert.ok(c.panels.every(x => Math.min(x.w, x.h) <= 1190 && Math.max(x.w, x.h) <= 2410));
  assert.strictEqual(c.acc.find(a => a.name === 'Bản lề giảm chấn').qty, 6 * 4 + 6 * 2);
  const P = T.project([d, { code: 'B01', W: 3040, H: 2710, tpl: 'bep' }]);
  P.van.forEach(v => { assert.strictEqual(v.xep.qua.length, 0); assert.strictEqual(v.xep.sheets.reduce((s, x) => s + x.used.length, 0), v.qty);
    v.xep.sheets.forEach(s => s.used.forEach((a, i) => { assert.ok(a.x >= 10 && a.y >= 10 && a.x + a.w <= 1210 && a.y + a.h <= 2430);
      s.used.forEach((b, j) => { if (j > i) assert.ok(a.x + a.w + 4 <= b.x + .01 || b.x + b.w + 4 <= a.x + .01 || a.y + a.h + 4 <= b.y + .01 || b.y + b.h + 4 <= a.y + .01); }); })); });
});
t('điện nước: cút, lơi, tê, cút ren tự nhận theo điểm nối; đổi tay được', () => {
  const d = { W: 3040, H: 2710, tpl: 'mep', p: { items: [{ t: 'nl', x: 500, y: 600 }, { t: 'nl', x: 2000, y: 600 }], waste: 10, fits: { 'pl@500,2400': 'van' },
    routes: [{ t: 'pl', pts: [[500, 600], [500, 2400], [2500, 2400], [2500, 300]] }, { t: 'pl', pts: [[2000, 600], [2000, 2400]] }, { t: 't60', pts: [[100, 50], [1000, 50], [1500, 550]] }] } };
  const c = T.calc(d), f = k => c.joints.find(j => j.key === k).fit;
  assert.strictEqual(f('pl@500,600'), 'ren'); assert.strictEqual(f('pl@500,2400'), 'van'); assert.strictEqual(f('pl@2500,2400'), 'co90');
  assert.strictEqual(f('pl@2000,2400'), 'te'); assert.strictEqual(f('thoat@1000,50'), 'co45');
  const q = n => (c.acc.find(a => a.name === n) || {}).qty;
  assert.strictEqual(q('Cút ren trong PPR D20'), 2); assert.strictEqual(q('Tê PPR D20'), 1); assert.strictEqual(q('Van chặn PPR D20'), 1); assert.strictEqual(q('Lơi 45° PVC D60'), 1);
});
t('ống gió vuông, tròn: côn thu, chạc ba, diện tích tôn, miệng gió', () => {
  const c = T.calc({ W: 4000, H: 3000, tpl: 'mep', p: { waste: 10, items: [{ t: 'mgc', x: 3500, y: 2650, s: '600x300' }], routes: [
    { t: 'gv', d: '600x300', pts: [[0, 2650], [2000, 2650]] }, { t: 'gv', d: '400x250', pts: [[2000, 2650], [3500, 2650]] }, { t: 'gt', d: 200, pts: [[1000, 2650], [1000, 1800]] }] } });
  const f = k => c.joints.find(j => j.key === k).fit, q = n => (c.acc.find(a => a.name.startsWith(n)) || {}).qty;
  assert.strictEqual(f('gio@2000,2650'), 'giam'); assert.strictEqual(f('gio@1000,2650'), 'te');
  assert.strictEqual(q('Ống gió vuông 600×300 · tôn mạ kẽm 0,75'), 4); assert.strictEqual(q('Chạc ba ống gió 600×300/D200'), 1); assert.strictEqual(q('Miệng gió cấp 600×300'), 1);
});
t('tủ bếp: chỉnh rộng từng khoang, * tự chia, tủ trên riêng', () => {
  const c = T.calc({ W: 3953, H: 2710, tpl: 'bep', p: { bayW: '450 900 * * *', upBayW: '900 900 *' } });
  const lb = c.boxes.find(b => b.role === 'body'), ub = c.boxes.filter(b => b.role === 'body')[1];
  assert.deepStrictEqual(lb.bayW.map(Math.round), [450, 900, 868, 868, 868]); assert.deepStrictEqual(ub.bayW.map(Math.round), [900, 900, 2153]);
  assert.strictEqual(lb.fronts.filter(f => f.type === 'drawer').length, 2); assert.ok(lb.fronts.every(f => f.x >= 0 && f.x + f.w <= 3953 + 0.01));
  const c2 = T.calc({ W: 3953, H: 2710, tpl: 'bep', p: { bayW: '600 600' } });
  assert.ok(c2.warn.some(w => /khoang cuối thành 3353/.test(w)));
  const eq = T.calc({ W: 3953, H: 2710, tpl: 'bep' }); assert.strictEqual(eq.boxes.find(b => b.role === 'body').bayW, null);
});
t('ngăn kéo chuyển sang khoang khác, bỏ hẳn', () => {
  const dr = p => T.calc({ W: 3953, H: 2710, tpl: 'bep', p }).boxes.find(b => b.role === 'body').fronts.filter(f => f.type === 'drawer').map(f => Math.round(f.x));
  assert.deepStrictEqual([...new Set(dr({ bayW: '865 350 * * *' }))], [0]);
  assert.deepStrictEqual([...new Set(dr({ bayW: '865 350 * * *', drawerBays: '3' }))], [1215]);
  assert.strictEqual(dr({ drawerBays: '-' }).length, 0);
});
t('mặt khoang: cánh ngang, kính, hút mùi, chậu rửa, thanh treo', () => {
  const c = T.calc({ W: 3953, H: 2710, tpl: 'bep', p: { bayW: '865 350 * * *', mat: { U: ['n2', 'kinh', 'hut'] }, tb: { 2: 'bep', 4: 'chau' } } });
  const ub = c.boxes.filter(b => b.role === 'body')[1];
  assert.strictEqual(ub.fronts.filter(f => f.lift).length, 2); assert.ok(ub.fronts.some(f => f.glass)); assert.ok(ub.fronts.some(f => f.type === 'hood'));
  ['Tay nâng cánh lật', 'Cánh khung nhôm kính', 'Máy hút mùi', 'Chậu rửa + vòi', 'Bếp nấu âm'].forEach(n => assert.ok(c.acc.some(a => a.name === n), n));
  assert.ok(c.panels.some(x => x.name === 'Cánh lật'));
  const ta = T.calc({ W: 2400, H: 2600, tpl: 'tuao', p: { mat: { L: ['treo'] } } }); assert.ok(ta.acc.some(a => a.name === 'Thanh treo quần áo'));
});
t('khe cánh trên/dưới/giữa, cánh trùm, hút mùi âm', () => {
  const c = T.calc({ W: 1200, H: 2710, tpl: 'bep', p: { bayW: '600 600', khe: { U: { t: 2, b: -20, g: 3 } }, mat: { U: ['c1', 'hutam'] } } });
  const ub = c.boxes.filter(b => b.role === 'body')[1], d = ub.fronts.find(f => f.type === 'door' && !f.lift);
  assert.strictEqual(Math.round(d.lh), 700 + 20 - 2); assert.strictEqual(d.lw, 597);
  assert.ok(ub.fronts.some(f => f.type === 'hoodin')); assert.ok(c.acc.some(a => a.name === 'Máy hút mùi âm tủ'));
  assert.ok(c.panels.some(x => x.name === 'Cánh' && x.h === 718 || x.w === 718));
});
t('hút mùi âm chọn 1 cánh / 2 cánh / cánh lật, chọn cỡ máy theo lòng khoang', () => {
  const f = m => T.calc({ W: 1800, H: 2710, tpl: 'bep', p: { bayW: '937 863', mat: { U: [m] } } });
  const ub = c => c.boxes.filter(b => b.role === 'body')[1].fronts.filter(x => x.x < 900);
  assert.strictEqual(ub(f('hutam2')).filter(x => x.type === 'door').length, 2); assert.strictEqual(ub(f('hutam1')).filter(x => x.type === 'door').length, 1);
  assert.ok(ub(f('hutam')).some(x => x.lift)); assert.ok(/loại 900/.test(f('hutam2').acc.find(a => a.name === 'Máy hút mùi âm tủ').size) === false);
  assert.ok(/loại 700/.test(f('hutam2').acc.find(a => a.name === 'Máy hút mùi âm tủ').size));
});
t('vân gỗ: cánh giữ vân dọc theo khổ 2440, quay vân từng chi tiết, màu trơn xoay tự do', () => {
  const d = { code: 'B1', W: 3953, H: 2710, tpl: 'bep', p: { bayW: '865 350 * * *' } };
  const P = T.project([d]), v = P.van.find(x => x.t === 17), canh = v.xep.sheets.flatMap(s => s.used).filter(u => u.name === 'Cánh');
  assert.ok(canh.length > 0 && canh.every(u => u.rot === 0 && !u.nguoc));
  const hong = v.xep.sheets.flatMap(s => s.used).filter(u => u.name === 'Hông'); assert.ok(hong.every(u => u.rot === 1));
  const c = T.calc(d), p0 = c.panels.find(x => x.name === 'Cánh'); assert.strictEqual(p0.gr, 'h');
  const c2 = T.calc({ ...d, p: { ...d.p, vanXoay: { ['Cánh|' + p0.w + '|' + p0.h]: 1 } } }); assert.strictEqual(c2.panels.find(x => x.name === 'Cánh' && x.w === p0.w && x.h === p0.h).gr, 'w');
  assert.ok(T.calc({ ...d, p: { ...d.p, fin: 'Trắng' } }).panels.every(x => !x.gr));
});
t('tủ lavabo treo + tủ gương: chậu khoang giữa, cánh gương, bỏ tủ gương khi cao 0', () => {
  const c = T.calc({ W: 1200, H: 2700, tpl: 'lavabo' });
  assert.ok(c.acc.some(a => a.name === 'Chậu lavabo + vòi')); assert.strictEqual(c.acc.find(a => a.name === 'Cánh gương').qty, 3);
  assert.strictEqual(c.boxes.find(b => b.role === 'body').y, 350);
  const c0 = T.calc({ W: 1200, H: 2700, tpl: 'lavabo', p: { gH: 0, tb: { 1: '' } } });
  assert.strictEqual(c0.boxes.filter(b => b.role === 'body').length, 1); assert.ok(!c0.acc.some(a => /Chậu/.test(a.name)));
});
t('tủ lavabo nhựa: hậu nhựa 8, bản lề inox', () => {
  const c = T.calc({ W: 1000, H: 2700, tpl: 'lavabo', p: { vanLoai: 'Nhựa PVC Picomat', vanDay: 18 } });
  assert.ok(c.panels.some(x => x.name === 'Hậu' && x.mat === 'Nhựa PVC' && x.t === 8)); assert.ok(c.panels.some(x => x.mat === 'Nhựa PVC Picomat' && x.t === 18));
  assert.ok(c.acc.some(a => a.name === 'Bản lề giảm chấn inox 304'));
});
console.log(n + ' bài kiểm tra đạt');
