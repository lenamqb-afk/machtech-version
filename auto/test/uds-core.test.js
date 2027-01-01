const test = require('node:test');
const assert = require('node:assert');
const O = require('../obd-core.js');
const U = require('../uds-core.js');

async function connectedElm() {
  const sim = new O.SimCar();
  const elm = new O.Elm327(sim);
  await elm.init();
  return { sim, elm };
}

test('udsDtc3 giải mã mã 3 byte', () => {
  assert.strictEqual(U.udsDtc3(0x03, 0x01, 0x08), 'P030108');
  assert.strictEqual(U.udsDtc3(0x40, 0x35, 0x11), 'C003511');
  assert.strictEqual(U.udsDtc3(0xC1, 0x00, 0x00), 'U010000');
});

test('session + đọc DTC của hộp động cơ', async () => {
  const { elm } = await connectedElm();
  const uds = new U.Uds(elm);
  await uds.setHeader('7E0', '7E8');
  const s = await uds.session(0x03);
  assert.strictEqual(s.ok, true);
  const r = await uds.readDtc();
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(r.dtcs.map(d => d.code), ['P030108', 'P017104']);
});

test('routine bị từ chối khi chưa mở phiên mở rộng', async () => {
  const { elm } = await connectedElm();
  const uds = new U.Uds(elm);
  await uds.setHeader('7E0', '7E8');
  const r = await uds.routine(0x01, 0x01A9);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.nrc, 0x7F);
  assert.ok(r.nrcText.includes('phiên'));
});

test('security access trả về cần mã PIN (0x33)', async () => {
  const { elm } = await connectedElm();
  const uds = new U.Uds(elm);
  await uds.setHeader('7E0', '7E8');
  const r = await uds.request([0x27, 0x01]);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.nrc, 0x33);
  assert.ok(r.nrcText.includes('PIN'));
});

test('quét tất cả các hộp: chỉ hộp có mặt mới hiện', async () => {
  const { elm } = await connectedElm();
  const run = new U.SpecialRunner(elm);
  const res = await run.quetHet();
  const present = res.filter(x => x.present).map(x => x.ecu.id);
  assert.deepStrictEqual(present.sort(), ['abs', 'engine', 'ipc', 'srs']);
  const eng = res.find(x => x.ecu.id === 'engine');
  assert.deepStrictEqual(eng.dtcs.map(d => d.code), ['P030108', 'P017104']);
  const abs = res.find(x => x.ecu.id === 'abs');
  assert.deepStrictEqual(abs.dtcs.map(d => d.code), ['C003511']);
  const srs = res.find(x => x.ecu.id === 'srs');
  assert.deepStrictEqual(srs.dtcs, []);
});

test('xóa lỗi tất cả các hộp', async () => {
  const { elm } = await connectedElm();
  const run = new U.SpecialRunner(elm);
  const res = await run.xoaHet();
  assert.ok(res.every(x => x.ok));
  const after = await run.quetHet();
  assert.strictEqual(after.find(x => x.ecu.id === 'engine').dtcs.length, 0);
});

test('chạy chức năng học bướm ga Toyota (có xác nhận)', async () => {
  const { elm } = await connectedElm();
  const run = new U.SpecialRunner(elm);
  const fn = U.BRANDS.toyota.functions.find(f => f.id === 'throttle');
  const steps = [];
  const fast = { ...fn, steps: fn.steps.map(s => s.s === 'delay' ? { ...s, ms: 10 } : s) };
  const r = await run.run(fast, { step: s => steps.push(s), confirm: async () => true });
  assert.strictEqual(r.ok, true);
  assert.ok(steps.some(s => s.includes('Hoàn tất')));
});

test('hủy khi người dùng không xác nhận', async () => {
  const { elm } = await connectedElm();
  const run = new U.SpecialRunner(elm);
  const fn = U.BRANDS.toyota.functions.find(f => f.id === 'throttle');
  const r = await run.run(fn, { confirm: async () => false });
  assert.strictEqual(r.aborted, true);
});

test('hãng Mazda có đủ chức năng cho tất cả các dòng', () => {
  const m = U.BRANDS.mazda;
  assert.ok(m, 'phải có hãng mazda');
  const ids = m.functions.map(f => f.id);
  for (const want of ['oil_reset', 'throttle', 'dpf', 'istop', 'sas', 'tpms', 'epb']) assert.ok(ids.includes(want), 'thiếu chức năng ' + want);
  for (const f of m.functions) { assert.ok(f.nameEn, f.id + ' thiếu tên tiếng Anh'); if (!f.kind) assert.ok(Array.isArray(f.steps) && f.steps.length, f.id + ' thiếu steps'); }
});

test('chức năng Mazda chạy được qua SpecialRunner (xử lý khi hộp từ chối)', async () => {
  const { elm } = await connectedElm();
  const run = new U.SpecialRunner(elm);
  const fn = U.BRANDS.mazda.functions.find(f => f.id === 'oil_reset');
  const r = await run.run(fn, { confirm: async () => true });
  assert.strictEqual(typeof r.ok, 'boolean');   // không ném lỗi dù hộp mô phỏng không hỗ trợ routine
});

test('mở rộng nhiều hãng với bộ chức năng đầy đủ', () => {
  for (const k of ['honda', 'nissan', 'mitsubishi', 'chevrolet', 'vwaudi', 'bmw', 'mercedes', 'subaru', 'suzuki', 'isuzu', 'mg', 'vinfast', 'other']) {
    assert.ok(U.BRANDS[k], 'thiếu hãng ' + k);
    const ids = U.BRANDS[k].functions.map(f => f.id);
    assert.ok(ids.includes('scan_all') && ids.includes('clear_all'), k + ' thiếu quét/xóa lỗi');
    for (const g of ['oil_reset', 'sas', 'bms', 'dpf', 'tpms', 'epb', 'abs_bleed']) assert.ok(ids.includes(g), k + ' thiếu ' + g);
  }
  // mọi hãng đều có Quét/Xóa đứng đầu
  for (const k of Object.keys(U.BRANDS)) {
    assert.strictEqual(U.BRANDS[k].functions[0].id, 'scan_all', k + ': scan_all phải đứng đầu');
  }
});

test('thông số hộp số TCM: catalog hợp lệ + giải mã', () => {
  assert.ok(U.TRANS_PARAMS.length >= 4, 'thiếu thông số hộp số');
  for (const p of U.TRANS_PARAMS) {
    assert.ok(p.id && p.name && p.nameEn && p.kind, 'thông số thiếu trường: ' + JSON.stringify(p));
    assert.ok(Array.isArray(p.dids) && p.dids.length, p.id + ' thiếu DID ứng viên');
    for (const d of p.dids) assert.ok(d >= 0 && d <= 0xFFFF, p.id + ' DID ngoài 16-bit');
  }
  assert.strictEqual(U.transDecode('temp', [0x64]).value, 60);        // 1 byte: 100-40
  assert.strictEqual(U.transDecode('temp', [0x02, 0xA0]).value, 27.2); // 2 byte: (672-400)/10
  assert.strictEqual(U.transDecode('rpm', [0x0A, 0x00]).value, 2560);
  assert.strictEqual(U.transDecode('gear', [0x04]).value, 4);
  assert.strictEqual(U.transDecode('pct', [0xFF]).value, 100);
  assert.strictEqual(U.transDecode('temp', []), null);
});

test('SYS_PARAMS các hộp + giải mã mở rộng', () => {
  for (const id of ['tcm', 'hvac', 'abs', 'bcm', 'eps', 'srs', 'engine']) {
    const ps = U.sysParams(id);
    assert.ok(ps && ps.length, 'thiếu danh mục ' + id);
    for (const p of ps) { assert.ok(p.id && p.name && p.kind && Array.isArray(p.dids) && p.dids.length, id + ' param lỗi'); for (const d of p.dids) assert.ok(d >= 0 && d <= 0xFFFF); }
  }
  assert.strictEqual(U.transDecode('volt', [0x80]).value, 12.8);        // 1 byte /10
  assert.strictEqual(U.transDecode('volt', [0x33, 0x14]).value, 13.1);  // 2 byte /1000 -> 13.076 ->13.1
  assert.strictEqual(U.transDecode('speed', [0x3C]).value, 60);
  assert.strictEqual(U.transDecode('press', [0x01, 0x90]).value, 400);
  assert.strictEqual(U.transDecode('angle', [0x80, 0x00]).value, 0);     // (32768-32768)/10
  assert.ok(U.SYS_STD.engine.includes(0x0C) && U.SYS_STD.tcm.includes(0xA4));
  assert.strictEqual(U.sysParams('ipc'), null);
}); 

test('EGR: tự thử nhiều RID, dừng khi gặp RID đúng hoặc bị chặn', async () => {
  const egr = U.BRANDS.chung ? null : null; // egr nằm trong GENERIC -> lấy từ 1 hãng
  const fn = U.BRANDS.other.functions.find(f => f.id === 'egr');
  assert.ok(fn, 'thiếu chức năng egr');
  function mockRunner(okRid, blockRid) {
    const r = new U.SpecialRunner({}, () => {});
    const tried = [];
    r.uds = {
      header: null,
      async setHeader() {}, async session() { return { ok: true }; }, async testerPresent() {},
      async routine(sub, rid) { tried.push(rid); if (rid === okRid) return { ok: true, sid: 0x71, data: [] }; if (rid === blockRid) return { ok: false, nrc: 0x33, nrcText: 'security' }; return { ok: false, nrc: 0x31, nrcText: 'oor' }; },
    };
    return { r, tried };
  }
  // RID thứ 3 (0x0505) đúng -> thử 0x0500,0x0203,0x0505 rồi thành công
  let { r, tried } = mockRunner(0x0505);
  let res = await r.run(fn, {});
  assert.ok(res.ok, 'phải thành công khi có RID đúng');
  assert.deepStrictEqual(tried, [0x0500, 0x0203, 0x0505]);
  // RID 0x0203 bị chặn bảo mật (NRC 33) -> dừng ngay, không thử tiếp
  ({ r, tried } = mockRunner(-1, 0x0203));
  res = await r.run(fn, {});
  assert.ok(!res.ok, 'bị chặn thì báo thất bại');
  assert.deepStrictEqual(tried, [0x0500, 0x0203]);
});
