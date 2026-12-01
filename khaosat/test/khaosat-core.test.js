// chạy: node khaosat/test/khaosat-core.test.js
const assert = require('assert');
const KS = require('../khaosat-core.js');
let n = 0;
function t(name, f) { f(); n++; console.log('ok  ' + name); }
const near = (a, b, e = 0.5) => assert.ok(Math.abs(a - b) <= e, a + ' ≠ ' + b);

// ảnh chụp chéo một bức tường hình chữ nhật (nét hơi lệch góc, tỉ lệ ảnh sai)
const rect = {
  pts: [{ id: 'a', x: 100, y: 500 }, { id: 'b', x: 703, y: 490 }, { id: 'c', x: 700, y: 210 }, { id: 'd', x: 104, y: 200 }],
  segs: [{ id: 's1', a: 'a', b: 'b', type: 'net', val: 3600 }, { id: 's2', a: 'b', b: 'c', type: 'net', val: 2700 },
    { id: 's3', a: 'c', b: 'd', type: 'net', val: null }, { id: 's4', a: 'd', b: 'a', type: 'net', val: null }],
};

t('dựng hình chữ nhật đúng kích thước đo', () => {
  const r = KS.solvePage(rect);
  const p = r.pos;
  near(p.b.x - p.a.x, 3600, 2); near(p.b.y - p.a.y, 0, 0.01);
  near(p.c.y - p.b.y, 2700, 2); near(p.c.x - p.b.x, 0, 0.01);
  near(p.d.x - p.c.x, -3600, 3); near(p.a.y - p.d.y, -2700, 3);
  assert.strictEqual(r.warn.length, 0);
});

t('cảnh báo khi số đo mâu thuẫn', () => {
  const pg = JSON.parse(JSON.stringify(rect)); pg.segs[2].val = 3500; // cạnh đối diện đo lệch 100
  const r = KS.solvePage(pg);
  assert.ok(r.warn.length >= 1, 'phải có cảnh báo');
});

t('bắt góc 90° và 45°', () => {
  assert.ok(KS.snapAngle(3 * Math.PI / 180, 8).snapped);
  near(KS.snapAngle(47 * Math.PI / 180, 8, true).ang, Math.PI / 4, 1e-9);
  assert.ok(!KS.snapAngle(25 * Math.PI / 180, 8, true).snapped);
});

t('DXF có đủ phần và lớp', () => {
  const dxf = KS.pagesToDxf([Object.assign({ name: 'Mặt đứng A', texts: [{ x: 400, y: 350, s: 'Cửa sổ' }] }, rect)]);
  assert.ok(dxf.startsWith('0\r\nSECTION\r\n2\r\nHEADER'));
  assert.ok(dxf.includes('AC1009'));
  assert.ok(dxf.includes('KICH_THUOC'));
  assert.ok(dxf.includes('\r\n3600\r\n'));
  assert.ok(dxf.includes('M\\U+1EB7t \\U+0111\\U+1EE9ng A'));
  assert.ok(dxf.trim().endsWith('EOF'));
  require('fs').writeFileSync(require('path').join(__dirname, 'mau.dxf'), dxf);
});

t('Bosch: gói C0 55 10 ...', () => {
  const b = 'C0551006083C0815FBBF3F0000000000000000A0'.match(/../g).map(h => parseInt(h, 16));
  const r = KS.decodePacket(b, { profile: 'bosch' }); near(r.mm, 1500, 1);
  const b2 = 'C0551004086F08DA1BDC3F0000000000000000CC'.match(/../g).map(h => parseInt(h, 16));
  near(KS.decodePacket(b2, {}).mm, 1720, 1);
});

t('Leica: float32 LE mét', () => {
  const dv = new DataView(new ArrayBuffer(4)); dv.setFloat32(0, 2.345, true);
  const r = KS.decodePacket(Array.from(new Uint8Array(dv.buffer)), { chr: '3ab10101-f831-4395-b29d-570977d5bf94' });
  near(r.mm, 2345, 0.1);
});

t('Mileseey / chữ', () => {
  const enc = s => Array.from(Buffer.from(s));
  near(KS.decodePacket(enc(' 12.345m'), {}).mm, 12345);
  near(KS.decodePacket(enc('1234mm'), {}).mm, 1234);
  near(KS.decodePacket(enc('[10010002393005]'), {}).mm, 0x3039);
});

t('chế độ học tìm được vị trí số', () => {
  const mk = mm => { const b = [0xAA, 0x01, 0, 0, 0, 0, 0x55]; const v = Math.round(mm * 10); b[2] = v & 255; b[3] = (v >> 8) & 255; b[4] = (v >> 16) & 255; return b; };
  const rules = KS.learnRule([{ bytes: mk(1523.4), mm: 1523.4 }, { bytes: mk(2875), mm: 2875 }]);
  assert.ok(rules.length >= 1);
  const r = rules.find(x => x.off === 2);
  assert.ok(r, KS.ruleText(rules[0]));
  near(KS.decodePacket(mk(4321), { rule: r }).mm, 4321, 0.2);
});

t('tam giác: cạnh chéo đo được dựng đúng góc', () => {
  // ảnh chụp lệch: góc tại b thật ra không vuông nhưng hai cạnh a-b (ngang) và a-c (chéo) + b-c (chéo) đều đo
  const pg = { pts: [{ id: 'a', x: 0, y: 400 }, { id: 'b', x: 500, y: 400 }, { id: 'c', x: 300, y: 50 }],
    segs: [{ id: 'ab', a: 'a', b: 'b', val: 5000 }, { id: 'bc', a: 'b', b: 'c', val: 4000 }, { id: 'ca', a: 'c', b: 'a', val: 3000 }] };
  const r = KS.solvePage(pg);
  const d = (u, v) => Math.hypot(r.pos[u].x - r.pos[v].x, r.pos[u].y - r.pos[v].y);
  near(d('a', 'b'), 5000, 1); near(d('b', 'c'), 4000, 1); near(d('c', 'a'), 3000, 1);
  assert.strictEqual(r.warn.length, 0, r.warn.join());
});

t('diện tích vòng khép kín', () => {
  const r = KS.solvePage(rect);
  assert.strictEqual(r.areas.length, 1);
  near(r.areas[0].area / 1e6, 3.6 * 2.7, 0.02);
});

t('điểm bắt vào nét nằm đúng trên nét sau khi dựng', () => {
  const pg = JSON.parse(JSON.stringify(rect));
  // cửa sổ: điểm e nằm trên cạnh đáy a-b, đo a-e = 1000
  pg.pts.push({ id: 'e', x: 260, y: 497, on: 's1' }, { id: 'f', x: 262, y: 300 });
  pg.segs.push({ id: 'k1', a: 'a', b: 'e', type: 'dim', val: 1000 }, { id: 'k2', a: 'e', b: 'f', type: 'dim', val: 2000 });
  const r = KS.solvePage(pg), p = r.pos;
  near(p.e.y, p.a.y, 0.05); near(p.e.x - p.a.x, 1000, 1); near(p.f.y - p.e.y, 2000, 1); near(p.f.x, p.e.x, 0.05);
  assert.strictEqual(r.warn.length, 0, r.warn.join());
});

t('phòng chữ nhật: diện tích, chu vi, thể tích', () => {
  const r = { walls: KS.roomRect(4000, 3000), cao: 3000 };
  const st = KS.roomStats(r);
  near(st.dienTich, 12, 1e-6); near(st.chuVi, 14, 1e-6); near(st.theTich, 36, 1e-6); near(st.closeErr, 0, 1e-6);
});

t('phòng chữ L và tự khép kín tường cuối', () => {
  const L = KS.roomL(5000, 4000, 2000, 1500);
  near(KS.roomStats({ walls: L }).dienTich, 20 - 3, 1e-6);
  const c = KS.closeRoom([{ len: 4000, turn: 90 }, { len: 3000, turn: 90 }, { len: 4000, turn: 90 }, { len: 1, turn: 90 }]);
  near(c[3].len, 3000, 0.1); near(KS.roomStats({ walls: c }).closeErr, 0, 0.5);
  // tứ giác lệch: tường cuối tự tính
  const q = KS.closeRoom([{ len: 4000, turn: 90 }, { len: 3000, turn: 80 }, { len: 3500, turn: 0 }, { len: 0 }]);
  near(KS.roomStats({ walls: q }).closeErr, 0, 0.5);
});

t('mặt bằng xuất DXF có tường, cửa (ARC), tên phòng', () => {
  const rooms = [{ id: 'p1', ten: 'Phòng khách', x: 0, y: 0, rot: 0, walls: KS.roomRect(4000, 3000), mo: [{ wall: 0, loai: 'cua', cach: 500, rong: 900, cao: 2100 }, { wall: 2, loai: 'cuaso', cach: 1000, rong: 1200, cao: 1400 }] },
    { id: 'p2', ten: 'Bếp', x: 4100, y: 0, rot: 0, walls: KS.roomRect(3000, 3000), mo: [] }];
  const D = KS.planDrawing(rooms, { day: 100, title: 'Tầng 1' });
  assert.strictEqual(D.arcs.length, 1);
  near(D.arcs[0].r, 900, 1e-6);
  const dxf = KS.toDxf(D);
  assert.ok(dxf.includes('\r\nARC\r\n'.replace(/\\r\\n/g, '\r\n')) || dxf.includes('ARC'));
  assert.ok(dxf.includes('12.00 m2'));
  require('fs').writeFileSync(require('path').join(__dirname, 'mat-bang.dxf'), dxf);
});

console.log(n + ' bài kiểm tra đạt');
