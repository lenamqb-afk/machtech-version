const test = require('node:test');
const assert = require('node:assert');
const O = require('../obd-core.js');

const h2 = n => n.toString(16).toUpperCase().padStart(2, '0');
// tự mã hóa ISO-TP độc lập với SimCar
function isotp(hdr, payload) {
  if (payload.length <= 7) return hdr + [payload.length, ...payload].map(h2).join('');
  const out = [hdr + [0x10 | (payload.length >> 8), payload.length & 255, ...payload.slice(0, 6)].map(h2).join('')];
  let seq = 0;
  for (let i = 6; i < payload.length; i += 7) {
    seq = (seq + 1) & 15; const c = payload.slice(i, i + 7); while (c.length < 7) c.push(0xAA);
    out.push(hdr + [0x20 | seq, ...c].map(h2).join(''));
  }
  return out.join('\r');
}
const asc = s => s.split('').map(c => c.charCodeAt(0));

test('mã DTC từ 2 byte', () => {
  assert.strictEqual(O.dtcFromBytes(0x01, 0x33), 'P0133');
  assert.strictEqual(O.dtcFromBytes(0xC1, 0x00), 'U0100');
  assert.strictEqual(O.dtcFromBytes(0x41, 0x23), 'C0123');
  assert.strictEqual(O.dtcFromBytes(0x81, 0x23), 'B0123');
  assert.strictEqual(O.dtcFromBytes(0x12, 0xAB), 'P12AB');
  for (const c of ['P0301', 'U0121', 'C0035', 'B1A2F', 'P2135']) assert.strictEqual(O.dtcFromBytes(...O.dtcToBytes(c)), c);
});

test('CAN 11 bit nhiều ECU trả lời 0100', () => {
  const r = O.parseResponse('SEARCHING...\r7E8064100BE3FA813\r7E906410098180001\r\r', '6');
  assert.deepStrictEqual(Object.keys(r.ecus).sort(), ['7E8', '7E9']);
  assert.deepStrictEqual(r.ecus['7E8'][0], [0x41, 0x00, 0xBE, 0x3F, 0xA8, 0x13]);
  const sup = O.decodeSupported(0, r.ecus['7E8'][0].slice(2));
  assert.ok(sup.includes(0x0C) && sup.includes(0x0D) && sup.includes(0x05) && sup.includes(0x20));
  assert.ok(!sup.includes(0x02));
});

test('có dấu cách và câu trả lời lỗi', () => {
  assert.ok(O.parseResponse('NO DATA', '6').error);
  assert.ok(O.parseResponse('UNABLE TO CONNECT', '0').error.includes('chìa khóa'));
  const r = O.parseResponse('7E8 03 41 0D 32', '6');
  assert.strictEqual(O.decodePid(0x0D, r.ecus['7E8'][0].slice(2)), 50);
});

test('VIN qua CAN nhiều khung', () => {
  const vin = '1G1JC5444R7252367';
  const raw = isotp('7E8', [0x49, 0x02, 0x01, ...asc(vin)]);
  const r = O.parseResponse(raw, '6');
  assert.strictEqual(O.decodeVinPayloads(r.ecus['7E8'], '6'), vin);
  const info = O.vinInfo(vin, 2026);
  assert.strictEqual(info.valid, true);
  assert.strictEqual(info.checkOk, true);
  assert.strictEqual(info.year, 1994);
  assert.match(info.maker, /General Motors/);
});

test('VIN qua ISO 9141 (không CAN)', () => {
  const vin = '1G1JC5444R7252367';
  const b = [0, 0, 0, ...asc(vin)]; // 20 byte, 5 dòng x 4
  const lines = [];
  for (let s = 1; s <= 5; s++) lines.push('486B10' + [0x49, 0x02, s, ...b.slice((s - 1) * 4, s * 4)].map(h2).join('') + '00');
  lines.reverse();
  const r = O.parseResponse(lines.join('\r'), '3');
  assert.strictEqual(O.decodeVinPayloads(r.ecus['10'], '3'), vin);
});

test('DTC CAN và không CAN', () => {
  let r = O.parseResponse(isotp('7E8', [0x43, 3, 0x03, 0x01, 0x01, 0x71, 0x04, 0x20]), '6');
  assert.deepStrictEqual(O.decodeDtcs(r.ecus['7E8'], '6'), ['P0301', 'P0171', 'P0420']);
  r = O.parseResponse('486B104301330000000000F1\r486B10430000000000000000', '3');
  assert.deepStrictEqual(O.decodeDtcs(r.ecus['10'], '3'), ['P0133']);
  r = O.parseResponse('7E8024300', '6');
  assert.deepStrictEqual(O.decodeDtcs(r.ecus['7E8'], '6'), []);
});

test('tách câu trả lời nhiều PID', () => {
  const m = O.splitMulti([0x41, 0x0C, 0x1A, 0xF8, 0x0D, 0x3C, 0x05, 0x7B], 0x41);
  assert.strictEqual(O.decodePid(0x0C, m[0x0C]), 1726);
  assert.strictEqual(O.decodePid(0x0D, m[0x0D]), 60);
  assert.strictEqual(O.decodePid(0x05, m[0x05]), 83);
});

test('readiness', () => {
  const s = O.decodeMonitorStatus([0x82, 0x07, 0x65, 0x01]);
  assert.strictEqual(s.mil, true); assert.strictEqual(s.dtcCount, 2); assert.strictEqual(s.diesel, false);
  const cat = s.monitors.find(m => m[0] === 'Bầu xúc tác');
  assert.strictEqual(cat[1], 'chua');
  assert.strictEqual(s.monitors.find(m => m[0].startsWith('Thu hồi'))[1], 'xong');
  assert.strictEqual(s.monitors.find(m => m[0] === 'Bơm khí phụ')[1], 'khong');
});

test('mô tả mã lỗi tiếng Việt', () => {
  assert.match(O.dtcDescribe('P0301').text, /máy số 1/);
  assert.match(O.dtcDescribe('P1234').group, /riêng của hãng/);
  assert.match(O.dtcDescribe('P0399').group, /đánh lửa/);
});

test('ELM327 + xe mô phỏng từ đầu đến cuối', async () => {
  const sim = new O.SimCar();
  const elm = new O.Elm327(sim);
  const info = await elm.init();
  assert.match(info.version, /ELM327 v2.3/);
  assert.strictEqual(info.proto, '6');
  assert.deepStrictEqual(info.ecus.sort(), ['7E8', '7E9']);
  assert.ok(elm.supported.has(0x0C) && elm.supported.has(0x42) && elm.supported.has(0x5C));
  const v = await elm.readPids([0x0C, 0x0D, 0x05, 0x04, 0x11, 0x0F, 0x42, 0x2F]);
  assert.ok(v[0x0C] > 700 && v[0x0C] < 4000, 'rpm ' + v[0x0C]);
  assert.ok(v[0x42] > 13 && v[0x42] < 15);
  assert.strictEqual(Object.keys(v).length, 8);
  assert.strictEqual(elm.multiOk, true);
  const d = await elm.readDtcs();
  assert.deepStrictEqual(d.stored.map(x => x.code), ['P0301', 'P0171']);
  assert.deepStrictEqual(d.pending.map(x => x.code), ['P0420']);
  assert.deepStrictEqual(d.permanent.map(x => x.code), ['P0301']);
  const mon = await elm.readMonitor();
  assert.strictEqual(mon.mil, true); assert.strictEqual(mon.dtcCount, 2);
  const ff = await elm.readFreezeFrame();
  assert.strictEqual(ff.dtc, 'P0301'); assert.strictEqual(ff.values[0x0C], 1830); assert.strictEqual(ff.values[0x05], 88);
  const vi = await elm.readVehicleInfo();
  assert.strictEqual(vi.vin, sim.vin); assert.strictEqual(O.vinInfo(vi.vin).checkOk, true);
  assert.match(O.vinInfo(vi.vin).maker, /Toyota/);
  assert.strictEqual(vi.obdStd, 'EOBD (châu Âu)'); assert.strictEqual(vi.fuel, 'Xăng');
  assert.strictEqual(vi.ecuNames.length, 2);
  const c = await elm.clearDtcs();
  assert.strictEqual(c.ok, true);
  const d2 = await elm.readDtcs();
  assert.strictEqual(d2.stored.length, 0); assert.strictEqual(d2.permanent.length, 1);
  assert.strictEqual((await elm.readMonitor()).mil, false);
});

test('ELM327 không hỗ trợ nhiều PID thì tự đọc từng PID', async () => {
  const sim = new O.SimCar();
  const orig = sim.respond.bind(sim);
  sim.respond = cmd => (/^01[0-9A-F]{4,}$/i.test(cmd.trim()) ? 'NO DATA' : orig(cmd));
  const elm = new O.Elm327(sim);
  await elm.init();
  const v = await elm.readPids([0x0C, 0x0D]);
  assert.strictEqual(elm.multiOk, false);
  assert.ok(v[0x0C] > 0 && v[0x0D] !== undefined);
});

test('ELM bỏ qua ATH1 (không header)', () => {
  let r = O.parseResponse('41 00 BE 3F A8 13\r41 00 98 18 00 01', '6');
  assert.strictEqual(r.ecus.ECU.length, 2);
  assert.ok(O.decodeSupported(0, r.ecus.ECU[0].slice(2)).includes(0x0C));
  r = O.parseResponse('014\r0: 49 02 01 31 47 31\r1: 4A 43 35 34 34 34\r2: 52 37 32 35 32 33 36\r3: 37', '6');
  assert.strictEqual(O.decodeVinPayloads(r.ecus.ECU, '6'), '1G1JC5444R7252367');
  r = O.parseResponse('43 03 03 01 01 71 04 20', '6');
  assert.deepStrictEqual(O.decodeDtcs(r.ecus.ECU, '6'), ['P0301', 'P0171', 'P0420']);
  r = O.parseResponse('41 6B 10 41 0C 1A F8 00', '1'); // J1850 PWM có header 41 6B
  assert.deepStrictEqual(r.ecus['10'][0], [0x41, 0x0C, 0x1A, 0xF8]);
  r = O.parseResponse('41 01 82 07 65 01', '3');
  assert.strictEqual(O.decodeMonitorStatus(r.ecus.ECU[0].slice(2)).dtcCount, 2);
});

test('ELM nhái bỏ qua ATH1 + xe mô phỏng', async () => {
  const sim = new O.SimCar();
  const orig = sim.respond.bind(sim);
  sim.respond = cmd => (/^ATH1/i.test(cmd.trim()) ? 'OK' : orig(cmd)); // giữ headers=false
  const elm = new O.Elm327(sim);
  await elm.init();
  assert.ok(elm.supported.has(0x0C));
  const v = await elm.readPids([0x0C, 0x0D, 0x05]);
  assert.ok(v[0x0C] > 0);
  assert.strictEqual((await elm.readMonitor()).dtcCount, 2);
  assert.deepStrictEqual((await elm.readDtcs()).stored.map(x => x.code), ['P0301', 'P0171']);
  assert.strictEqual((await elm.readVehicleInfo()).vin, sim.vin);
});

test('ELM treo khi đọc gộp thì chuyển sang đọc từng PID', async () => {
  const sim = new O.SimCar();
  const w = sim.write.bind(sim);
  sim.write = s => { if (/^01[0-9A-F]{4,}\r$/i.test(s)) return; w(s); };
  const elm = new O.Elm327(sim);
  await elm.init();
  const v = await elm.readPids([0x0C, 0x0D, 0x05]);
  assert.strictEqual(elm.multiOk, false);
  assert.ok(v[0x0C] > 0 && v[0x05] !== undefined);
});

test('BUS INIT: ERROR là lỗi, không coi là kết nối được', () => {
  const r = O.parseResponse('BUS INIT: ...ERROR', '5');
  assert.ok(r.error);
  assert.strictEqual(Object.keys(r.ecus).length, 0);
});

test('dò lần lượt tới ISO 9141 khi CAN lỗi và KWP lỗi', async () => {
  const sim = new O.SimCar();
  const orig = sim.respond.bind(sim);
  let p = '0';
  sim.respond = cmd => {
    const c = cmd.trim().toUpperCase();
    if (/^ATSP/.test(c)) { p = c[4]; return 'OK'; }
    if (c === 'ATDPN') return p;
    if (c === '0100') {
      if (p === '0') return 'SEARCHING...\rUNABLE TO CONNECT';
      if (/[6-9]/.test(p)) return 'CAN ERROR';
      if (p === '5' || p === '4') return 'BUS INIT: ...ERROR';
      if (p === '3') return 'BUS INIT: ...OK\r48 6B 10 41 00 BE 3E B8 11 C9';
    }
    return orig(cmd);
  };
  const elm = new O.Elm327(sim);
  const info = await elm.init();
  assert.strictEqual(info.proto, '3');
  assert.ok(elm.supported.has(0x0C));
});
