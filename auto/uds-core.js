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
  const NRC_EN = {
    0x10: 'General reject', 0x11: 'Service not supported by this unit', 0x12: 'Sub-function not supported',
    0x13: 'Wrong message length or format', 0x21: 'Unit busy, retry', 0x22: 'Conditions not correct (key on/off, car stopped…)',
    0x24: 'Wrong request sequence', 0x31: 'Parameter out of range', 0x33: 'Security locked (needs maker PIN)',
    0x35: 'Invalid unlock key', 0x36: 'Too many wrong keys, unit locked', 0x37: 'Must wait before retry',
    0x70: 'Memory write error', 0x72: 'Programming error', 0x78: 'Unit processing, please wait…',
    0x7E: 'Sub-function not available in current session', 0x7F: 'Service not available in current session',
    0x81: 'RPM too high', 0x83: 'Engine running', 0x85: 'Conditions not met (voltage/speed)', 0x92: 'Voltage too high', 0x93: 'Voltage too low',
  };
  const en = () => api.lang === 'en';
  const nrcText = n => (en() && NRC_EN[n] ? NRC_EN[n] : NRC[n]) || ('Mã ' + hex2(n));
  const tx = (o, f) => (en() && o[f + 'En'] !== undefined) ? o[f + 'En'] : o[f];
  const M = {
    ask: ['Hỏi ', 'Querying '], cleared: [': đã xóa', ': cleared'], noClear: ['không xóa được', 'could not clear'],
    conn: ['Kết nối ', 'Connecting '], wait: ['Chờ ', 'Waiting '], sec: [' giây…', ' s…'],
    openSession: ['Mở phiên chẩn đoán', 'Opening diagnostic session'], runProc: ['Chạy thủ tục', 'Running routine'],
    writeData: ['Ghi dữ liệu', 'Writing data'], resetEcu: ['Khởi động lại hộp', 'Resetting unit'],
    sendCmd: ['Gửi lệnh', 'Sending command'], failed: ['thất bại', 'failed'], done: ['✓ Hoàn tất', '✓ Done'],
  };
  const m = k => M[k][en() ? 1 : 0];
  const stepName = st => tx(st, 'name');
  const confirmText = st => tx(st, 'text');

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
      if (payload[0] === 0x7F) { const nrc = payload[2]; return { ok: false, sid: payload[1], nrc, nrcText: nrcText(nrc), raw }; }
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
    { id: 'engine', name: 'Động cơ (ECM)', nameEn: 'Engine (ECM)', req: '7E0', resp: '7E8' },
    { id: 'tcm', name: 'Hộp số (TCM)', nameEn: 'Transmission (TCM)', req: '7E1', resp: '7E9' },
    { id: 'abs', name: 'Phanh ABS/ESP', nameEn: 'ABS/ESP brakes', req: '7E2', resp: '7EA' },
    { id: 'srs', name: 'Túi khí (SRS)', nameEn: 'Airbag (SRS)', req: '7E3', resp: '7EB' },
    { id: 'bcm', name: 'Điều khiển thân xe', nameEn: 'Body control (BCM)', req: '7E4', resp: '7EC' },
    { id: 'ipc', name: 'Đồng hồ táp-lô', nameEn: 'Instrument cluster', req: '7E5', resp: '7ED' },
    { id: 'eps', name: 'Trợ lực lái (EPS)', nameEn: 'Power steering (EPS)', req: '7E6', resp: '7EE' },
    { id: 'hvac', name: 'Điều hòa', nameEn: 'Air conditioning', req: '7E7', resp: '7EF' },
  ];
  const ecuName = e => tx(e, 'name');

  // ------------------------------------------------- gói dữ liệu hãng (khai báo)
  // Mỗi function: {id, name, note, danger, ecu|req/resp, steps:[...]}
  // step kiểu: {s:'session',sub} {s:'request',bytes,name} {s:'routine',sub,rid,data}
  //   {s:'write',did,data} {s:'reset'} {s:'delay',ms} {s:'confirm',text} {s:'checkEngineOff'|'checkRunning'}
  const BRANDS = {
    chung: {
      name: 'Chung (OBD-II / UDS chuẩn)', nameEn: 'Generic (standard OBD-II / UDS)',
      functions: [
        { id: 'scan_all', name: 'Quét lỗi tất cả các hộp', nameEn: 'Scan faults in all units', note: 'Hỏi lần lượt các hộp chuẩn trên đường CAN, đọc mã lỗi của từng hộp.', noteEn: 'Queries each standard unit on the CAN bus and reads its fault codes.', kind: 'scan' },
        { id: 'clear_all', name: 'Xóa lỗi tất cả các hộp', nameEn: 'Clear faults in all units', note: 'Xóa mã lỗi đã lưu ở mọi hộp trả lời. Sửa xong hư hỏng rồi mới xóa.', noteEn: 'Clears stored faults in every responding unit. Repair first, then clear.', kind: 'clearAll' },
      ],
    },
    toyota: {
      name: 'Toyota / Lexus', nameEn: 'Toyota / Lexus',
      note: 'Reset bảo dưỡng nhiều đời Toyota làm bằng nút trên táp-lô; mục dưới chỉ chạy được trên đời hỗ trợ qua OBD.',
      noteEn: 'On many Toyota models the service reset is done with dashboard buttons; the item below only works on models that support it over OBD.',
      functions: [
        { id: 'oil_reset', name: 'Reset nhắc bảo dưỡng', nameEn: 'Reset service reminder', note: 'Thử qua hộp đồng hồ. Nếu báo lỗi, làm theo cách nút bấm của đời xe.', noteEn: 'Tried via the cluster. If it fails, use the button method for your model.', ecu: 'ipc',
          steps: [{ s: 'session', sub: 0x03 }, { s: 'routine', sub: 0x01, rid: 0x0100, name: 'Xóa nhắc bảo dưỡng', nameEn: 'Clear service reminder' }] },
        { id: 'throttle', name: 'Học lại bướm ga', nameEn: 'Throttle body relearn', note: 'Vệ sinh họng ga xong, tắt điều hòa, đạp hết phanh. Giữ máy nổ không tải.', noteEn: 'After cleaning the throttle body, A/C off, brake pressed. Keep engine idling.', ecu: 'engine', needRunning: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'confirm', text: 'Để máy nổ không tải, KHÔNG đạp ga. Nhiệt độ nước > 60°C.', textEn: 'Keep the engine idling, do NOT press the gas. Coolant > 60°C.' },
            { s: 'routine', sub: 0x01, rid: 0x01A9, name: 'Khởi tạo lại bướm ga', nameEn: 'Reinitialise throttle' }, { s: 'delay', ms: 12000 }] },
      ],
    },
    hyundaikia: {
      name: 'Hyundai / Kia', nameEn: 'Hyundai / Kia',
      functions: [
        { id: 'oil_reset', name: 'Reset nhắc thay dầu', nameEn: 'Reset oil reminder', note: 'Chìa khóa ON, máy không nổ.', noteEn: 'Key ON, engine off.', ecu: 'ipc', needKeyOn: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'routine', sub: 0x01, rid: 0x0203, name: 'Đặt lại chu kỳ bảo dưỡng', nameEn: 'Reset service interval' }] },
        { id: 'throttle', name: 'Học lại bướm ga (ETC)', nameEn: 'Throttle (ETC) relearn', note: 'Vệ sinh họng ga xong. Máy nổ không tải, đã đạt nhiệt độ.', noteEn: 'After cleaning the throttle. Engine idling, up to temperature.', ecu: 'engine', needRunning: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'confirm', text: 'Máy nổ không tải, tắt điều hòa và phụ tải.', textEn: 'Engine idling, A/C and loads off.' },
            { s: 'routine', sub: 0x01, rid: 0xF060, name: 'Khởi tạo ETC', nameEn: 'Initialise ETC' }, { s: 'delay', ms: 10000 }] },
      ],
    },
    ford: {
      name: 'Ford', nameEn: 'Ford',
      functions: [
        { id: 'oil_reset', name: 'Reset nhắc thay dầu', nameEn: 'Reset oil reminder', note: 'Chìa khóa ON, máy không nổ.', noteEn: 'Key ON, engine off.', ecu: 'ipc', needKeyOn: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'routine', sub: 0x01, rid: 0xDF00, name: 'Đặt lại nhắc dầu', nameEn: 'Reset oil reminder' }] },
      ],
    },
    mazda: {
      name: 'Mazda (tất cả các dòng)', nameEn: 'Mazda (all models)',
      note: 'Dùng cho Mazda2/3/6, CX-3/5/8/30/60… đời CAN (SkyActiv). Mã thủ tục bên dưới là theo UDS tiêu chuẩn và CÓ THỂ khác theo đời xe — nếu một mục báo lỗi, hãy chụp lại gửi em để chỉnh đúng cho dòng đó.',
      noteEn: 'For CAN-era Mazda (SkyActiv): Mazda2/3/6, CX-3/5/8/30/60… The routines below follow standard UDS and MAY differ by model — if one fails, screenshot it so it can be corrected for that model.',
      functions: [
        { id: 'oil_reset', name: 'Reset nhắc bảo dưỡng / thay dầu', nameEn: 'Reset service / oil reminder', note: 'Chìa khóa ON, máy không nổ. Thử qua đồng hồ táp-lô.', noteEn: 'Key ON, engine off. Via the instrument cluster.', ecu: 'ipc', needKeyOn: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'routine', sub: 0x01, rid: 0x0203, name: 'Đặt lại chu kỳ bảo dưỡng', nameEn: 'Reset service interval' }] },
        { id: 'throttle', name: 'Học lại bướm ga (ETB)', nameEn: 'Throttle body (ETB) relearn', note: 'Vệ sinh họng ga xong. Để máy nổ không tải, đã đạt nhiệt độ, tắt điều hòa và phụ tải.', noteEn: 'After cleaning the throttle. Engine idling, warm, A/C and loads off.', ecu: 'engine', needRunning: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'confirm', text: 'Máy nổ không tải, KHÔNG đạp ga, nhiệt độ nước đủ.', textEn: 'Engine idling, do NOT press the gas, coolant warm.' },
            { s: 'routine', sub: 0x01, rid: 0x0309, name: 'Khởi tạo lại bướm ga', nameEn: 'Throttle initialise' }, { s: 'delay', ms: 12000 }] },
        { id: 'dpf', name: 'Tái sinh lọc muội DPF (máy dầu)', nameEn: 'DPF forced regeneration (diesel)', note: 'CHỈ xe máy dầu. Làm nơi thoáng, ngoài trời, tránh vật dễ cháy — khí xả rất nóng. Theo hướng dẫn trên màn hình xe.', noteEn: 'Diesel only. Do it outdoors, away from flammables — exhaust gets very hot. Follow the car screen prompts.', ecu: 'engine', needRunning: true, danger: 'Khí xả rất nóng khi tái sinh DPF. Không làm trong nhà kín.', dangerEn: 'Exhaust is very hot during DPF regen. Never do it indoors.',
          steps: [{ s: 'session', sub: 0x03 }, { s: 'confirm', text: 'Xe đứng yên, phanh tay kéo, máy nổ, nhiên liệu > 1/4 bình. Bắt đầu tái sinh DPF?', textEn: 'Car parked, handbrake on, engine running, fuel > 1/4. Start DPF regen?' },
            { s: 'routine', sub: 0x01, rid: 0x5000, name: 'Bắt đầu tái sinh DPF', nameEn: 'Start DPF regeneration' }, { s: 'delay', ms: 20000 }] },
        { id: 'istop', name: 'Reset ắc quy / i-stop (sau khi thay bình)', nameEn: 'Battery / i-stop reset (after battery change)', note: 'Làm sau khi thay ắc quy để hệ thống i-stop và sạc thông minh học lại bình mới. Chìa khóa ON.', noteEn: 'Run after a battery change so i-stop and smart charging relearn the new battery. Key ON.', ecu: 'engine', needKeyOn: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'routine', sub: 0x01, rid: 0x6001, name: 'Khai báo ắc quy mới', nameEn: 'Register new battery' }] },
        { id: 'sas', name: 'Cân chỉnh cảm biến góc lái (SAS)', nameEn: 'Steering angle sensor (SAS) calibration', note: 'Đỗ xe trên mặt phẳng, bánh lái thẳng. Làm sau khi chỉnh thước lái / cân bằng động.', noteEn: 'Park level, wheels straight. Do it after an alignment.', ecu: 'abs', needKeyOn: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'confirm', text: 'Vô-lăng để THẲNG, xe đứng yên trên mặt phẳng.', textEn: 'Steering wheel STRAIGHT, car stationary on level ground.' },
            { s: 'routine', sub: 0x01, rid: 0x0201, name: 'Cân chỉnh góc lái về 0', nameEn: 'Zero the steering angle' }] },
        { id: 'tpms', name: 'Học lại cảm biến áp suất lốp (TPMS)', nameEn: 'TPMS sensor relearn', note: 'Dùng khi đảo lốp / thay cảm biến. Bơm đúng áp suất 4 bánh trước khi học.', noteEn: 'Use after tyre rotation / sensor change. Inflate all 4 tyres correctly first.', ecu: 'bcm', needKeyOn: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'routine', sub: 0x01, rid: 0x0401, name: 'Bắt đầu học TPMS', nameEn: 'Start TPMS relearn' }] },
        { id: 'epb', name: 'Mở chế độ bảo dưỡng phanh tay điện tử (EPB)', nameEn: 'Electronic parking brake (EPB) service mode', note: 'Mở để thay má phanh sau. Nhớ ĐÓNG lại chế độ bảo dưỡng sau khi lắp xong má phanh.', noteEn: 'Open to replace rear brake pads. Remember to CLOSE service mode after refitting pads.', ecu: 'abs', needKeyOn: true,
          steps: [{ s: 'session', sub: 0x03 }, { s: 'confirm', text: 'Mở chế độ bảo dưỡng EPB (nhả piston phanh sau)?', textEn: 'Open EPB service mode (retract rear caliper pistons)?' },
            { s: 'routine', sub: 0x01, rid: 0x7001, name: 'Nhả piston phanh (mở bảo dưỡng)', nameEn: 'Retract pistons (open service)' }] },
      ],
    },
  };

  // ------------------------------------------------- danh mục chức năng kiểu Launch/Autel
  // Áp dụng chung cho xe CAN. Mã thủ tục (RID) theo UDS tiêu chuẩn và là GIÁ TRỊ THAM KHẢO,
  // có thể khác theo hãng/đời xe — mục nào báo lỗi thì xác minh lại trên xe thật.
  const GEN_NOTE = ' (theo chuẩn UDS — xác minh theo đời xe)';
  const GEN_NOTE_EN = ' (standard UDS — verify per model)';
  function routineFn(o) {
    const steps = [{ s: 'session', sub: o.sess || 0x03 }];
    if (o.confirm) steps.push({ s: 'confirm', text: o.confirm, textEn: o.confirmEn });
    if (o.svc === 'reset') steps.push({ s: 'reset', sub: o.sub || 0x01 });
    else if (o.svc === 'write') steps.push({ s: 'write', did: o.did, data: o.data || [], name: o.action, nameEn: o.actionEn });
    else steps.push({ s: 'routine', sub: o.sub || 0x01, rid: o.rid, rids: o.rids, data: o.data, name: o.action, nameEn: o.actionEn });
    if (o.delay) steps.push({ s: 'delay', ms: o.delay });
    const f = { id: o.id, name: o.name, nameEn: o.nameEn, note: (o.note || '') + GEN_NOTE, noteEn: (o.noteEn || '') + GEN_NOTE_EN, ecu: o.ecu || 'engine', steps };
    if (o.needRunning) f.needRunning = true;
    if (o.needKeyOn) f.needKeyOn = true;
    if (o.danger) { f.danger = o.danger; f.dangerEn = o.dangerEn; }
    return f;
  }
  // Bộ chức năng đặc biệt đầy đủ (giống Launch/Autel) dùng chung cho mọi hãng
  const GENERIC = [
    routineFn({ id: 'oil_reset', name: 'Reset nhắc bảo dưỡng / thay dầu', nameEn: 'Oil / service reset', ecu: 'ipc', needKeyOn: true, rid: 0x0203, note: 'Chìa khóa ON, máy không nổ.', noteEn: 'Key ON, engine off.', action: 'Đặt lại chu kỳ bảo dưỡng', actionEn: 'Reset service interval' }),
    routineFn({ id: 'throttle', name: 'Học lại bướm ga (ETC)', nameEn: 'Throttle (ETC) relearn', ecu: 'engine', needRunning: true, rid: 0x0309, delay: 12000, confirm: 'Máy nổ không tải, KHÔNG đạp ga, nhiệt độ nước đủ.', confirmEn: 'Engine idling, do NOT press gas, warm.', note: 'Vệ sinh họng ga xong, tắt điều hòa và phụ tải.', noteEn: 'After cleaning the throttle, A/C and loads off.', action: 'Khởi tạo bướm ga', actionEn: 'Throttle init' }),
    routineFn({ id: 'sas', name: 'Cân chỉnh cảm biến góc lái (SAS)', nameEn: 'Steering angle (SAS) calibration', ecu: 'abs', needKeyOn: true, rid: 0x0201, confirm: 'Vô-lăng để THẲNG, xe đứng yên trên mặt phẳng.', confirmEn: 'Steering STRAIGHT, car on level ground.', note: 'Làm sau khi chỉnh thước lái / cân bằng động.', noteEn: 'After an alignment.', action: 'Đưa góc lái về 0', actionEn: 'Zero steering angle' }),
    routineFn({ id: 'bms', name: 'Khai báo ắc quy mới (BMS)', nameEn: 'Battery registration (BMS)', ecu: 'engine', needKeyOn: true, rid: 0x6001, note: 'Làm sau khi thay ắc quy để hệ thống sạc / i-stop học bình mới.', noteEn: 'After a battery change so charging / i-stop relearn.', action: 'Khai báo ắc quy', actionEn: 'Register battery' }),
    routineFn({ id: 'dpf', name: 'Tái sinh lọc muội DPF (máy dầu)', nameEn: 'DPF forced regeneration (diesel)', ecu: 'engine', needRunning: true, rid: 0x5000, delay: 20000, danger: 'Khí xả rất nóng khi tái sinh. Làm ngoài trời, tránh vật dễ cháy, KHÔNG làm trong nhà kín.', dangerEn: 'Exhaust very hot during regen. Outdoors only, never indoors.', confirm: 'Xe đứng yên, phanh tay kéo, máy nổ, nhiên liệu > 1/4. Bắt đầu tái sinh DPF?', confirmEn: 'Parked, handbrake, engine on, fuel > 1/4. Start DPF regen?', note: 'CHỈ xe máy dầu.', noteEn: 'Diesel only.', action: 'Bắt đầu tái sinh DPF', actionEn: 'Start DPF regen' }),
    routineFn({ id: 'gpf', name: 'Tái sinh lọc muội GPF (máy xăng phun trực tiếp)', nameEn: 'GPF regeneration (GDI petrol)', ecu: 'engine', needRunning: true, rid: 0x5002, delay: 20000, danger: 'Khí xả rất nóng. Làm ngoài trời.', dangerEn: 'Exhaust very hot. Outdoors only.', confirm: 'Xe đứng yên, máy nổ. Bắt đầu tái sinh GPF?', confirmEn: 'Parked, engine on. Start GPF regen?', note: 'Xe xăng phun trực tiếp có lọc hạt GPF.', noteEn: 'GDI petrol cars with a GPF.', action: 'Bắt đầu tái sinh GPF', actionEn: 'Start GPF regen' }),
    routineFn({ id: 'tpms', name: 'Học cảm biến áp suất lốp (TPMS)', nameEn: 'TPMS relearn', ecu: 'bcm', needKeyOn: true, rid: 0x0401, note: 'Bơm đúng áp suất 4 bánh trước khi học.', noteEn: 'Inflate all 4 tyres correctly first.', action: 'Bắt đầu học TPMS', actionEn: 'Start TPMS relearn' }),
    routineFn({ id: 'epb', name: 'Bảo dưỡng phanh tay điện tử (EPB)', nameEn: 'Electronic parking brake (EPB) service', ecu: 'abs', needKeyOn: true, rid: 0x7001, danger: 'Nhớ ĐÓNG lại chế độ bảo dưỡng sau khi lắp má phanh, nếu không phanh tay không hoạt động.', dangerEn: 'Remember to CLOSE service mode after refitting pads.', confirm: 'Mở chế độ bảo dưỡng EPB (nhả piston phanh sau)?', confirmEn: 'Open EPB service mode (retract rear pistons)?', note: 'Nhả piston để thay má phanh sau.', noteEn: 'Retract pistons to replace rear pads.', action: 'Nhả piston phanh', actionEn: 'Retract pistons' }),
    routineFn({ id: 'abs_bleed', name: 'Xả gió phanh ABS', nameEn: 'ABS brake bleeding', ecu: 'abs', needKeyOn: true, rid: 0x0203, danger: 'Bơm/van ABS sẽ hoạt động. Làm đúng quy trình xả gió, có bình dầu phanh đầy đủ.', dangerEn: 'ABS pump/valves will cycle. Follow bleed procedure, keep reservoir full.', confirm: 'Kích hoạt bơm ABS để xả gió?', confirmEn: 'Activate ABS pump for bleeding?', note: 'Dùng khi thay dầu phanh / có khí trong hệ ABS.', noteEn: 'When changing brake fluid / air in ABS.', action: 'Chạy xả gió ABS', actionEn: 'Run ABS bleed' }),
    routineFn({ id: 'gear_learn', name: 'Học lại hộp số (reset thích nghi)', nameEn: 'Transmission adaptation reset', ecu: 'tcm', needKeyOn: true, rid: 0x0301, note: 'Xóa giá trị thích nghi để hộp số học lại. Chạy thử nhẹ nhàng sau khi reset.', noteEn: 'Clears adaptation so the gearbox relearns. Drive gently afterwards.', action: 'Xóa thích nghi hộp số', actionEn: 'Clear transmission adaptation' }),
    routineFn({ id: 'injector', name: 'Reset giá trị học kim phun', nameEn: 'Injector learned-value reset', ecu: 'engine', needKeyOn: true, rid: 0x0410, note: 'Xóa giá trị học của kim phun (dùng sau khi vệ sinh/đổi kim). Mã hiệu chỉnh riêng từng kim nhập ở mục Nâng cao.', noteEn: 'Clears injector learned values. Per-injector trim codes go in Advanced.', action: 'Reset học kim phun', actionEn: 'Reset injector learning' }),
    routineFn({ id: 'egr', name: 'Reset / học lại van EGR', nameEn: 'EGR valve relearn', ecu: 'engine', needKeyOn: true, rids: [0x0500, 0x0203, 0x0505, 0x0301, 0xDF03, 0x5003, 0x0401, 0x0A01], note: 'Sau khi vệ sinh / thay van EGR. App tự thử nhiều mã thủ tục, hợp với nhiều dòng xe.', noteEn: 'After cleaning / replacing the EGR valve. The app tries several routine IDs to fit more models.', action: 'Học lại EGR', actionEn: 'Relearn EGR' }),
    routineFn({ id: 'adblue', name: 'Reset AdBlue / SCR (máy dầu)', nameEn: 'AdBlue / SCR reset (diesel)', ecu: 'engine', needKeyOn: true, rid: 0x5100, note: 'Sau khi đổ AdBlue / sửa hệ SCR. CHỈ xe máy dầu có AdBlue.', noteEn: 'After refilling AdBlue / SCR repair. Diesel with AdBlue only.', action: 'Reset SCR/AdBlue', actionEn: 'Reset SCR/AdBlue' }),
    routineFn({ id: 'startstop', name: 'Reset hệ thống Start/Stop', nameEn: 'Start/Stop system reset', ecu: 'engine', needKeyOn: true, rid: 0x6002, note: 'Dùng kèm với khai báo ắc quy mới.', noteEn: 'Use together with battery registration.', action: 'Reset Start/Stop', actionEn: 'Reset Start/Stop' }),
    routineFn({ id: 'afs', name: 'Khởi tạo đèn pha tự động (AFS)', nameEn: 'Adaptive headlight (AFS) init', ecu: 'bcm', needKeyOn: true, rid: 0x0700, note: 'Sau khi thay cụm đèn / cảm biến độ cao.', noteEn: 'After replacing a headlight / level sensor.', action: 'Khởi tạo AFS', actionEn: 'Init AFS' }),
  ];

  // các hãng phổ biến ở VN — dùng bộ chức năng chung (xác minh theo đời xe khi thử thực tế)
  const MORE_BRANDS = {
    honda: ['Honda / Acura', 'Honda / Acura'],
    nissan: ['Nissan / Infiniti', 'Nissan / Infiniti'],
    mitsubishi: ['Mitsubishi', 'Mitsubishi'],
    chevrolet: ['Chevrolet / GM', 'Chevrolet / GM'],
    vwaudi: ['Volkswagen / Audi / Škoda', 'Volkswagen / Audi / Škoda'],
    bmw: ['BMW / Mini', 'BMW / Mini'],
    mercedes: ['Mercedes-Benz', 'Mercedes-Benz'],
    subaru: ['Subaru', 'Subaru'],
    suzuki: ['Suzuki', 'Suzuki'],
    isuzu: ['Isuzu', 'Isuzu'],
    mg: ['MG / SAIC', 'MG / SAIC'],
    vinfast: ['VinFast', 'VinFast'],
    other: ['Hãng khác (UDS chuẩn)', 'Other brand (standard UDS)'],
  };
  for (const [k, nm] of Object.entries(MORE_BRANDS)) {
    if (!BRANDS[k]) BRANDS[k] = { name: nm[0], nameEn: nm[1], functions: [] };
  }
  // gắn Quét/Xóa lỗi tất cả các hộp + bộ chức năng chung cho MỌI hãng (giữ nguyên chức năng đã tinh chỉnh)
  const SCAN = BRANDS.chung.functions.find(f => f.id === 'scan_all');
  const CLEAR = BRANDS.chung.functions.find(f => f.id === 'clear_all');
  for (const k of Object.keys(BRANDS)) {
    const b = BRANDS[k];
    const tuned = b.functions.filter(f => f.id !== 'scan_all' && f.id !== 'clear_all');
    const have = new Set(tuned.map(f => f.id));
    const gen = GENERIC.filter(g => !have.has(g.id));
    b.functions = [SCAN, CLEAR, ...tuned, ...gen];
  }

  // ------------------------------------------------- bộ chạy chức năng
  class SpecialRunner {
    constructor(elm, log) { this.elm = elm; this.uds = new Uds(elm, log); this.log = log || (() => {}); }
    ecuAddr(id) { return STD_ECUS.find(e => e.id === id) || STD_ECUS[0]; }
    async quetHet(progress) {
      const out = [];
      for (const e of STD_ECUS) {
        progress && progress(m('ask') + ecuName(e) + '…');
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
        try { const r = await this.uds.clearDtc(); res.push({ ecu: e, ok: r.ok, nrcText: r.nrcText }); progress && progress(ecuName(e) + (r.ok ? m('cleared') : ': ' + (r.nrcText || m('noClear')))); } catch (err) {}
      }
      return res;
    }
    async run(fn, opt) {
      opt = opt || {}; const log = s => { this.log('!', s); opt.step && opt.step(s); };
      if (fn.kind === 'scan') return { kind: 'scan', result: await this.quetHet(opt.step) };
      if (fn.kind === 'clearAll') return { kind: 'clearAll', result: await this.xoaHet(opt.step) };
      const e = this.ecuAddr(fn.ecu);
      await this.uds.setHeader(e.req, e.resp);
      log(m('conn') + ecuName(e));
      for (const st of fn.steps) {
        if (st.s === 'confirm') { if (opt.confirm) { const ok = await opt.confirm(confirmText(st)); if (!ok) return { ok: false, aborted: true }; } continue; }
        if (st.s === 'delay') { log(m('wait') + Math.round(st.ms / 1000) + m('sec')); await sleep(st.ms); continue; }
        let r;
        if (st.s === 'session') { log(m('openSession')); r = await this.uds.session(st.sub); }
        else if (st.s === 'routine') {
          log(stepName(st) || m('runProc'));
          const rids = (st.rids && st.rids.length) ? st.rids : [st.rid];
          const WRONG = new Set([0x11, 0x12, 0x31, 0x7E, 0x7F]); // mã sai / không hỗ trợ -> thử RID khác
          r = null;
          for (const rid of rids) {
            r = await this.uds.routine(st.sub || 0x01, rid, st.data);
            if (r.ok || (r.nrc !== undefined && !WRONG.has(r.nrc))) break; // thành công, hoặc RID có thật nhưng bị chặn
            await this.uds.testerPresent().catch(() => {});
          }
        }
        else if (st.s === 'write') { log(stepName(st) || m('writeData')); r = await this.uds.writeDataById(st.did, st.data); }
        else if (st.s === 'reset') { log(m('resetEcu')); r = await this.uds.ecuReset(st.sub); }
        else if (st.s === 'request') { log(stepName(st) || m('sendCmd')); r = await this.uds.request(st.bytes); }
        else continue;
        if (!r.ok) { log('✗ ' + (r.nrcText || r.error || m('failed'))); return { ok: false, step: st, detail: r.nrcText || r.error }; }
        await this.uds.testerPresent().catch(() => {});
      }
      log(m('done'));
      return { ok: true };
    }
  }

  // ------------------------------------------------- thông số hộp số (TCM)
  // DID là BEST-GUESS theo chuẩn UDS, KHÁC theo hãng/đời. App đọc thử nhiều mã
  // ứng viên, hiện giá trị ĐOÁN + byte thô để kỹ thuật viên xác minh.
  const TRANS_PARAMS = [
    { id: 'gear', name: 'Cấp số đang gài', nameEn: 'Current gear', kind: 'gear', unit: '', dids: [0xF40C, 0x1901, 0x02A4, 0xD001] },
    { id: 'atf', name: 'Nhiệt độ dầu hộp số (ATF)', nameEn: 'ATF temperature', kind: 'temp', unit: '°C', dids: [0x1935, 0x02A1, 0xF446, 0x1E1C, 0xD010] },
    { id: 'in', name: 'Vòng tua trục sơ cấp (vào)', nameEn: 'Input shaft speed', kind: 'rpm', unit: 'v/p', dids: [0x1902, 0x02A2, 0xD002] },
    { id: 'out', name: 'Vòng tua trục thứ cấp (ra)', nameEn: 'Output shaft speed', kind: 'rpm', unit: 'v/p', dids: [0x1903, 0x02A3, 0xD003] },
    { id: 'tps', name: 'Tải / bướm ga (TCM thấy)', nameEn: 'Throttle/load (seen by TCM)', kind: 'pct', unit: '%', dids: [0x1121, 0x02A5] },
    { id: 'tcc', name: 'Ly hợp biến mô (lockup)', nameEn: 'Torque-converter clutch', kind: 'pct', unit: '%', dids: [0x1940, 0x02A6] },
  ];
  // bytes = phần dữ liệu sau 2 byte DID. Trả {value, unit} đoán theo kind.
  function transDecode(kind, bytes, unit) {
    if (!bytes || !bytes.length) return null;
    const b = bytes, n2 = (b[0] << 8) + (b[1] || 0), r1 = x => Math.round(x * 10) / 10;
    if (kind === 'gear' || kind === 'byte') return { value: b[0], unit: unit || '' };
    if (kind === 'temp') { const v = b.length >= 2 && b[0] <= 3 ? (n2 - 400) / 10 : b[0] - 40; return { value: r1(v), unit: '°C' }; }
    if (kind === 'rpm') return { value: n2, unit: 'v/p' };
    if (kind === 'pct') return { value: Math.round(b[0] * 100 / 255), unit: '%' };
    if (kind === 'volt') return { value: r1(b.length >= 2 ? n2 / 1000 : b[0] / 10), unit: 'V' };
    if (kind === 'speed') return { value: b.length >= 2 ? n2 : b[0], unit: 'km/h' };
    if (kind === 'press') return { value: b.length >= 2 ? n2 : b[0], unit: 'kPa' };
    if (kind === 'angle') return { value: r1((n2 - 32768) / 10), unit: '°' };
    return { value: b.map(hex2).join(' '), unit: unit || '' };
  }
  const transName = p => tx(p, 'name');

  // ------------------------------------------------- thông số theo từng hộp (DID best-guess)
  // dùng cho tab "Hệ thống". Mỗi hộp một danh mục; app đọc thử + hiện byte thô để xác minh.
  const SYS_PARAMS = {
    tcm: TRANS_PARAMS,
    hvac: [
      { id: 'cabin', name: 'Nhiệt độ trong xe', nameEn: 'In-car temperature', kind: 'temp', unit: '°C', dids: [0x1121, 0x02C1, 0xD120] },
      { id: 'ambient', name: 'Nhiệt độ ngoài trời', nameEn: 'Ambient temperature', kind: 'temp', unit: '°C', dids: [0x1122, 0x02C2, 0xD121] },
      { id: 'evap', name: 'Nhiệt độ giàn lạnh', nameEn: 'Evaporator temperature', kind: 'temp', unit: '°C', dids: [0x1123, 0x02C3] },
      { id: 'set', name: 'Nhiệt độ cài đặt', nameEn: 'Set temperature', kind: 'temp', unit: '°C', dids: [0x1124, 0x02C4] },
      { id: 'blower', name: 'Quạt gió (mức/điện áp)', nameEn: 'Blower level/voltage', kind: 'volt', unit: 'V', dids: [0x1125, 0x02C5] },
      { id: 'comp', name: 'Lốc lạnh (ON/tải)', nameEn: 'A/C compressor (on/duty)', kind: 'pct', unit: '%', dids: [0x1126, 0x02C6] },
      { id: 'press', name: 'Áp suất ga lạnh', nameEn: 'Refrigerant pressure', kind: 'press', unit: 'kPa', dids: [0x1127, 0x02C7] },
    ],
    abs: [
      { id: 'fl', name: 'Tốc độ bánh trước trái', nameEn: 'Wheel speed FL', kind: 'speed', unit: 'km/h', dids: [0x1801, 0x02B1] },
      { id: 'fr', name: 'Tốc độ bánh trước phải', nameEn: 'Wheel speed FR', kind: 'speed', unit: 'km/h', dids: [0x1802, 0x02B2] },
      { id: 'rl', name: 'Tốc độ bánh sau trái', nameEn: 'Wheel speed RL', kind: 'speed', unit: 'km/h', dids: [0x1803, 0x02B3] },
      { id: 'rr', name: 'Tốc độ bánh sau phải', nameEn: 'Wheel speed RR', kind: 'speed', unit: 'km/h', dids: [0x1804, 0x02B4] },
      { id: 'bp', name: 'Áp suất phanh', nameEn: 'Brake pressure', kind: 'press', unit: 'kPa', dids: [0x1805, 0x02B5] },
      { id: 'yaw', name: 'Cảm biến xoay thân (yaw)', nameEn: 'Yaw rate', kind: 'raw', unit: '', dids: [0x1806, 0x02B6] },
      { id: 'sas', name: 'Góc vô-lăng', nameEn: 'Steering angle', kind: 'angle', unit: '°', dids: [0x1807, 0x02B7] },
    ],
    bcm: [
      { id: 'batt', name: 'Điện áp ắc quy', nameEn: 'Battery voltage', kind: 'volt', unit: 'V', dids: [0x1141, 0x02E1, 0xD100] },
      { id: 'ign', name: 'Trạng thái chìa (IGN)', nameEn: 'Ignition state', kind: 'byte', unit: '', dids: [0x1142, 0x02E2] },
      { id: 'doors', name: 'Trạng thái cửa', nameEn: 'Door status', kind: 'raw', unit: '', dids: [0x1143, 0x02E3] },
      { id: 'lights', name: 'Trạng thái đèn', nameEn: 'Lights status', kind: 'raw', unit: '', dids: [0x1144, 0x02E4] },
    ],
    eps: [
      { id: 'torque', name: 'Mô-men đánh lái', nameEn: 'Steering torque', kind: 'raw', unit: '', dids: [0x1161, 0x02F1] },
      { id: 'angle', name: 'Góc vô-lăng', nameEn: 'Steering angle', kind: 'angle', unit: '°', dids: [0x1162, 0x02F2] },
      { id: 'motor', name: 'Dòng mô-tơ trợ lực', nameEn: 'Assist motor current', kind: 'raw', unit: 'A', dids: [0x1163, 0x02F3] },
      { id: 'temp', name: 'Nhiệt độ hộp lái', nameEn: 'EPS temperature', kind: 'temp', unit: '°C', dids: [0x1164, 0x02F4] },
    ],
    srs: [
      { id: 'crash', name: 'Số lần va chạm ghi nhận', nameEn: 'Recorded crash count', kind: 'byte', unit: '', dids: [0x1151, 0x02D1] },
      { id: 'ign', name: 'Số lần bật chìa (IGN cycle)', nameEn: 'Ignition cycle count', kind: 'raw', unit: '', dids: [0x1152, 0x02D2] },
    ],
    engine: [
      { id: 'maf', name: 'Lưu lượng khí nạp (MAF)', nameEn: 'MAF', kind: 'raw', unit: '', dids: [0x1171, 0x02A7] },
      { id: 'rail', name: 'Áp suất ray nhiên liệu', nameEn: 'Fuel rail pressure', kind: 'press', unit: 'kPa', dids: [0x1172, 0x02A8] },
      { id: 'oilt', name: 'Nhiệt độ dầu máy', nameEn: 'Engine oil temperature', kind: 'temp', unit: '°C', dids: [0x1173, 0x02A9] },
    ],
  };
  // các hộp có thể đọc thông số chuẩn OBD (PID mode 01)
  const SYS_STD = { engine: [0x0C, 0x05, 0x04, 0x11, 0x0F, 0x10, 0x5C], tcm: [0xA4, 0x0C, 0x0D], hvac: [0x46] };
  const sysParams = id => SYS_PARAMS[id] || null;

  const api = { lang: 'vi', Uds, SpecialRunner, BRANDS, STD_ECUS, NRC, udsDtc3, ecuName, tx, brandName: b => tx(b, 'name'), brandNote: b => tx(b, 'note'), fnName: f => tx(f, 'name'), fnNote: f => tx(f, 'note'), TRANS_PARAMS, SYS_PARAMS, SYS_STD, sysParams, transDecode, transName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.UDS = api;
})(typeof window !== 'undefined' ? window : globalThis);
