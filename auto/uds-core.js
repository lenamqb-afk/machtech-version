/* MachTech Auto – lớp UDS (ISO 14229) + chức năng đặc biệt theo hãng.
   Gửi lệnh tới từng hộp ECU/ABS/túi khí/hộp số qua ELM327 (chỉ xe CAN).
   Hotline 0911337373. */
(function (root) {
  'use strict';
  const OBD = (typeof module !== 'undefined' && module.exports) ? require('./obd-core.js') : root.OBD;
  const hex2 = OBD.hex2, hexToBytes = OBD.hexToBytes;
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ------------------------------------------------- mã lỗi trả về của UDS (NRC)
  const NRC = {
    0x10: 'Từ chối chung', 0x11: 'Hộp không hỗ trợ dịch vụ này', 0x12: 'Hộp không hỗ trợ chức năng con này',
    0x13: 'Sai độ dài hoặc định dạng lệnh', 0x21: 'Hộp đang bận, thử lại', 0x22: 'Điều kiện chưa đúng (cần bật/tắt máy, xe đứng yên…)',
    0x24: 'Sai thứ tự lệnh', 0x31: 'Sai tham số (ngoài phạm vi)', 0x33: 'Chưa mở khóa bảo mật (cần mã PIN hãng)',
    0x35: 'Sai mã mở khóa', 0x36: 'Nhập sai mã quá nhiều lần, hộp bị khóa tạm', 0x37: 'Phải chờ trước khi thử lại',
    0x70: 'Lỗi ghi bộ nhớ', 0x72: 'Lỗi lập trình bộ nhớ', 0x78: 'Hộp đang xử lý, chờ…',
    0x7E: 'Chức năng con không dùng được ở phiên hiện tại', 0x7F: 'Dịch vụ không dùng được ở phiên hiện tại',
    0x81: 'Vòng tua quá cao', 0x83: 'Động cơ đang nổ', 0x85: 'Chưa đủ điều kiện (điện áp/tốc độ)', 0x92: 'Điện áp quá cao', 0x93: 'Điện áp quá thấp',
  };

  // DTC 3 byte của UDS (0x19) -> mã P/C/B/U
  function udsDtc3(a, b, c) {
    const letter = 'PCBU'[a >> 6];
    return letter + ((a >> 4) & 3) + (a & 15).toString(16).toUpperCase() + hex2(b) + hex2(c);
  }

  // ------------------------------------------------- lớp UDS trên ELM327
  class Uds {
    constructor(elm, log) { this.elm = elm; this.log = log || (() => {}); this.header = null; }
    async setHeader(req, resp) {
      if (this.header !== req) { await this.elm.send('ATSH' + req, 2000); this.header = req; }
      if (resp) await this.elm.send('ATCRA' + resp, 2000).catch(() => {});
    }
    // gửi 1 yêu cầu UDS (mảng byte), trả {ok, sid, data, nrc, nrcText, raw}
    async request(bytes, timeout) {
      const cmd = bytes.map(hex2).join('');
      let raw = await this.elm.send(cmd, timeout || 5000);
      // chờ khi hộp trả 0x78 (đang xử lý)
      for (let i = 0; i < 6 && /7F..78/i.test(raw.replace(/\s/g, '')); i++) {
        raw = await this.elm.send('', timeout || 5000).catch(() => raw); // đọc thêm khung
        if (!/7F..78/i.test(raw.replace(/\s/g, ''))) break;
        await sleep(200);
      }
      const res = OBD.parseResponse(raw, this.elm.proto);
      let payload = null;
      for (const h in res.ecus) for (const p of res.ecus[h]) if (p.length && (payload === null || p.length > payload.length)) payload = p;
      if (!payload) return { ok: false, raw, error: res.error || 'Hộp không trả lời' };
      if (payload[0] === 0x7F) { const nrc = payload[2]; return { ok: false, sid: payload[1], nrc, nrcText: NRC[nrc] || ('Mã ' + hex2(nrc)), raw }; }
      if (payload[0] === (bytes[0] | 0x40)) return { ok: true, sid: payload[0], data: payload.slice(1), raw };
      return { ok: false, raw, data: payload, error: 'Trả lời không khớp' };
    }
    session(sub) { return this.request([0x10, sub], 3000); }
    testerPresent() { return this.request([0x3E, 0x00], 2000); }
    ecuReset(sub) { return this.request([0x11, sub || 0x01], 5000); }
    readDataById(id) { return this.request([0x22, (id >> 8) & 255, id & 255], 4000); }
    writeDataById(id, data) { return this.request([0x2E, (id >> 8) & 255, id & 255, ...data], 6000); }
    routine(sub, rid, data) { return this.request([0x31, sub, (rid >> 8) & 255, rid & 255, ...(data || [])], 8000); }
    clearDtc(group) { const g = group === undefined ? 0xFFFFFF : group; return this.request([0x14, (g >> 16) & 255, (g >> 8) & 255, g & 255], 6000); }
    async readDtc() {
      const r = await this.request([0x19, 0x02, 0xFF], 6000); // report by status mask, tất cả
      if (!r.ok) return r;
      const out = []; const d = r.data.slice(2); // bỏ byte chức năng con + availabilityMask
      for (let i = 0; i + 3 < d.length; i += 4) { if (!(d[i] || d[i + 1] || d[i + 2])) continue; out.push({ code: udsDtc3(d[i], d[i + 1], d[i + 2]), status: d[i + 3] }); }
      return { ok: true, dtcs: out };
    }
  }

  // ------------------------------------------------- hộp ECU chuẩn trên CAN
  // địa chỉ vật lý 11 bit: yêu cầu 7E0..7E7, trả lời +8
  const STD_ECUS = [
    { id: 'engine', name: 'Động cơ (ECM)', req: '7E0', resp: '7E8' },
    { id: 'tcm', name: 'Hộp số (TCM)', req: '7E1', resp: '7E9' },
    { id: 'abs', name: 'Phanh ABS/ESP', req: '7E2', resp: '7EA' },
    { id: 'srs', name: 'Túi khí (SRS)', req: '7E3', resp: '7EB' },
    { id: 'bcm', name: 'Điều khiển thân xe', req: '7E4', resp: '7EC' },
    { id: 'ipc', name: 'Đồng hồ táp-lô', req: '7E5', resp: '7ED' },
    { id: 'eps', name: 'Trợ lực lái (EPS)', req: '7E6', resp: '7EE' },
    { id: 'hvac', name: 'Điều hòa', req: '7E7', resp: '7EF' },
  ];

  // ------------------------------------------------- gói dữ liệu hãng (khai báo)
  // Mỗi function: {id, name, note, danger, ecu|req/resp, steps:[...]}
  // step kiểu: {s:'session',sub} {s:'request',bytes,name} {s:'routine',sub,rid,data}
  //   {s:'write',did,data} {s:'reset'} {s:'delay',ms} {s:'confirm',text} {s:'checkEngineOff'|'checkRunning'}
  const BRANDS = {
    chung: {
      name: 'Chung (OBD-II / UDS chuẩn)',
      functions: [
        { id: 'scan_all', name: 'Quét lỗi tất cả các hộp', note: 'Hỏi lần lượt các hộp chuẩn trên đường CAN, đọc mã lỗi của từng hộp.', kind: 'scan' },
        { id: 'clear_all', name: 'Xóa lỗi tất cả các hộp', note: 'Xóa mã lỗi đã lưu ở mọi hộp trả lời. Sửa xong hư hỏng rồi mới xóa.', kind: 'clearAll' },
      ],
    },
    toyota: {
      name: 'Toyota / Lexus',
      note: 'Reset bảo dưỡng nhiều đời Toyota làm bằng nút trên táp-lô; mục dưới chỉ chạy được trên đời hỗ trợ qua OBD.',
      functions: [
        { id: 'oil_reset', name: 'Reset nhắc bảo dưỡng', note: 'Thử qua hộp đồng hồ. Nếu báo lỗi, làm theo cách nút bấm của đời xe.', ecu: 'ipc',
          steps: [{ s: 'session', sub: 0x03 }, { s: 'routine', sub: 0x01, rid: 0x0100, name: 'Xóa nhắc bảo dưỡng' }] },
        { id: 'throttle', name: 'Học lại bướm ga', note: 'Vệ sinh họng ga xong, tắt điều hòa, đạp hết phanh. Giữ máy nổ không tải.', ecu: 'engine', needRunning: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'confirm', text: 'Để máy nổ không tải, KHÔNG đạp ga. Nhiệt độ nước > 60°C.' },
            { s: 'routine', sub: 0x01, rid: 0x01A9, name: 'Khởi tạo lại bướm ga' }, { s: 'delay', ms: 12000 }] },
      ],
    },
    hyundaikia: {
      name: 'Hyundai / Kia',
      functions: [
        { id: 'oil_reset', name: 'Reset nhắc thay dầu', note: 'Chìa khóa ON, máy không nổ.', ecu: 'ipc', needKeyOn: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'routine', sub: 0x01, rid: 0x0203, name: 'Đặt lại chu kỳ bảo dưỡng' }] },
        { id: 'throttle', name: 'Học lại bướm ga (ETC)', note: 'Vệ sinh họng ga xong. Máy nổ không tải, đã đạt nhiệt độ.', ecu: 'engine', needRunning: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'confirm', text: 'Máy nổ không tải, tắt điều hòa và phụ tải.' },
            { s: 'routine', sub: 0x01, rid: 0xF060, name: 'Khởi tạo ETC' }, { s: 'delay', ms: 10000 }] },
      ],
    },
    fordmazda: {
      name: 'Ford / Mazda',
      functions: [
        { id: 'oil_reset', name: 'Reset nhắc thay dầu', note: 'Chìa khóa ON, máy không nổ.', ecu: 'ipc', needKeyOn: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'routine', sub: 0x01, rid: 0xDF00, name: 'Đặt lại nhắc dầu' }] },
      ],
    },
  };

  // ------------------------------------------------- bộ chạy chức năng
  class SpecialRunner {
    constructor(elm, log) { this.elm = elm; this.uds = new Uds(elm, log); this.log = log || (() => {}); }
    ecuAddr(id) { return STD_ECUS.find(e => e.id === id) || STD_ECUS[0]; }
    async quetHet(progress) {
      const out = [];
      for (const e of STD_ECUS) {
        progress && progress('Hỏi ' + e.name + '…');
        await this.uds.setHeader(e.req, e.resp);
        let present = false;
        try { const s = await this.uds.session(0x03); present = s.ok || (s.nrc !== undefined); } catch (err) { present = false; }
        if (!present) { out.push({ ecu: e, present: false }); continue; }
        await this.uds.testerPresent().catch(() => {});
        let dtcs = [];
        try { const r = await this.uds.readDtc(); if (r.ok) dtcs = r.dtcs; } catch (err) {}
        out.push({ ecu: e, present: true, dtcs });
      }
      return out;
    }
    async xoaHet(progress) {
      const res = [];
      for (const e of STD_ECUS) {
        await this.uds.setHeader(e.req, e.resp);
        try { const s = await this.uds.session(0x03); if (!(s.ok || s.nrc !== undefined)) { continue; } } catch (err) { continue; }
        try { const r = await this.uds.clearDtc(); res.push({ ecu: e, ok: r.ok, nrcText: r.nrcText }); progress && progress(e.name + (r.ok ? ': đã xóa' : ': ' + (r.nrcText || 'không xóa được'))); } catch (err) {}
      }
      return res;
    }
    async run(fn, opt) {
      opt = opt || {}; const log = s => { this.log('!', s); opt.step && opt.step(s); };
      if (fn.kind === 'scan') return { kind: 'scan', result: await this.quetHet(opt.step) };
      if (fn.kind === 'clearAll') return { kind: 'clearAll', result: await this.xoaHet(opt.step) };
      const e = this.ecuAddr(fn.ecu);
      await this.uds.setHeader(e.req, e.resp);
      log('Kết nối ' + e.name);
      for (const st of fn.steps) {
        if (st.s === 'confirm') { if (opt.confirm) { const ok = await opt.confirm(st.text); if (!ok) return { ok: false, aborted: true }; } continue; }
        if (st.s === 'delay') { log('Chờ ' + Math.round(st.ms / 1000) + ' giây…'); await sleep(st.ms); continue; }
        let r;
        if (st.s === 'session') { log('Mở phiên chẩn đoán'); r = await this.uds.session(st.sub); }
        else if (st.s === 'routine') { log(st.name || 'Chạy thủ tục'); r = await this.uds.routine(st.sub || 0x01, st.rid, st.data); }
        else if (st.s === 'write') { log(st.name || 'Ghi dữ liệu'); r = await this.uds.writeDataById(st.did, st.data); }
        else if (st.s === 'reset') { log('Khởi động lại hộp'); r = await this.uds.ecuReset(st.sub); }
        else if (st.s === 'request') { log(st.name || 'Gửi lệnh'); r = await this.uds.request(st.bytes); }
        else continue;
        if (!r.ok) { log('✗ ' + (r.nrcText || r.error || 'thất bại')); return { ok: false, step: st, detail: r.nrcText || r.error }; }
        await this.uds.testerPresent().catch(() => {});
      }
      log('✓ Hoàn tất');
      return { ok: true };
    }
  }

  const api = { Uds, SpecialRunner, BRANDS, STD_ECUS, NRC, udsDtc3 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.UDS = api;
})(typeof window !== 'undefined' ? window : globalThis);
