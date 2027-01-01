/* MachTech Auto – lõi OBD-II / ELM327 (chạy trong trình duyệt và Node).
   Hotline 0911337373. */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- tiện ích
  const hex2 = n => (n & 0xff).toString(16).toUpperCase().padStart(2, '0');
  function hexToBytes(s) {
    const out = [];
    for (let i = 0; i + 1 < s.length; i += 2) out.push(parseInt(s.substr(i, 2), 16));
    return out;
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ---------------------------------------------------------------- bảng PID mode 01
  // [pid, tên, đơn vị, số byte, công thức(a,b,c,d), min, max]
  const P = [
    [0x04, 'Tải động cơ', '%', 1, a => a * 100 / 255, 0, 100],
    [0x05, 'Nhiệt độ nước làm mát', '°C', 1, a => a - 40, -40, 130],
    [0x06, 'Bù nhiên liệu ngắn hạn B1', '%', 1, a => (a - 128) * 100 / 128, -25, 25],
    [0x07, 'Bù nhiên liệu dài hạn B1', '%', 1, a => (a - 128) * 100 / 128, -25, 25],
    [0x08, 'Bù nhiên liệu ngắn hạn B2', '%', 1, a => (a - 128) * 100 / 128, -25, 25],
    [0x09, 'Bù nhiên liệu dài hạn B2', '%', 1, a => (a - 128) * 100 / 128, -25, 25],
    [0x0A, 'Áp suất nhiên liệu', 'kPa', 1, a => a * 3, 0, 765],
    [0x0B, 'Áp suất đường nạp (MAP)', 'kPa', 1, a => a, 0, 255],
    [0x0C, 'Vòng tua máy', 'v/ph', 2, (a, b) => (a * 256 + b) / 4, 0, 8000],
    [0x0D, 'Tốc độ xe', 'km/h', 1, a => a, 0, 220],
    [0x0E, 'Góc đánh lửa sớm', '°', 1, a => a / 2 - 64, -64, 64],
    [0x0F, 'Nhiệt độ khí nạp', '°C', 1, a => a - 40, -40, 100],
    [0x10, 'Lưu lượng khí nạp (MAF)', 'g/s', 2, (a, b) => (a * 256 + b) / 100, 0, 300],
    [0x11, 'Vị trí bướm ga', '%', 1, a => a * 100 / 255, 0, 100],
    [0x14, 'Cảm biến oxy B1S1', 'V', 2, a => a / 200, 0, 1.275],
    [0x15, 'Cảm biến oxy B1S2', 'V', 2, a => a / 200, 0, 1.275],
    [0x16, 'Cảm biến oxy B1S3', 'V', 2, a => a / 200, 0, 1.275],
    [0x17, 'Cảm biến oxy B1S4', 'V', 2, a => a / 200, 0, 1.275],
    [0x18, 'Cảm biến oxy B2S1', 'V', 2, a => a / 200, 0, 1.275],
    [0x19, 'Cảm biến oxy B2S2', 'V', 2, a => a / 200, 0, 1.275],
    [0x1F, 'Thời gian chạy từ khi nổ máy', 's', 2, (a, b) => a * 256 + b, 0, 65535],
    [0x21, 'Quãng đường khi đèn lỗi sáng', 'km', 2, (a, b) => a * 256 + b, 0, 65535],
    [0x22, 'Áp suất ray nhiên liệu (tương đối)', 'kPa', 2, (a, b) => 0.079 * (a * 256 + b), 0, 5177],
    [0x23, 'Áp suất ray nhiên liệu', 'kPa', 2, (a, b) => 10 * (a * 256 + b), 0, 655350],
    [0x2C, 'EGR lệnh', '%', 1, a => a * 100 / 255, 0, 100],
    [0x2D, 'Sai số EGR', '%', 1, a => (a - 128) * 100 / 128, -100, 100],
    [0x2E, 'Lệnh xả bay hơi (EVAP)', '%', 1, a => a * 100 / 255, 0, 100],
    [0x2F, 'Mức nhiên liệu', '%', 1, a => a * 100 / 255, 0, 100],
    [0x30, 'Số lần hâm máy từ khi xóa lỗi', 'lần', 1, a => a, 0, 255],
    [0x31, 'Quãng đường từ khi xóa lỗi', 'km', 2, (a, b) => a * 256 + b, 0, 65535],
    [0x33, 'Áp suất khí quyển', 'kPa', 1, a => a, 0, 255],
    [0x3C, 'Nhiệt độ bầu xúc tác B1S1', '°C', 2, (a, b) => (a * 256 + b) / 10 - 40, -40, 1000],
    [0x3D, 'Nhiệt độ bầu xúc tác B2S1', '°C', 2, (a, b) => (a * 256 + b) / 10 - 40, -40, 1000],
    [0x42, 'Điện áp hộp ECU', 'V', 2, (a, b) => (a * 256 + b) / 1000, 0, 16],
    [0x43, 'Tải tuyệt đối', '%', 2, (a, b) => (a * 256 + b) * 100 / 255, 0, 100],
    [0x44, 'Tỷ lệ hòa khí lệnh (λ)', '', 2, (a, b) => 2 * (a * 256 + b) / 65536, 0, 2],
    [0x45, 'Bướm ga tương đối', '%', 1, a => a * 100 / 255, 0, 100],
    [0x46, 'Nhiệt độ môi trường', '°C', 1, a => a - 40, -40, 60],
    [0x47, 'Vị trí bướm ga B', '%', 1, a => a * 100 / 255, 0, 100],
    [0x49, 'Bàn đạp ga D', '%', 1, a => a * 100 / 255, 0, 100],
    [0x4A, 'Bàn đạp ga E', '%', 1, a => a * 100 / 255, 0, 100],
    [0x4C, 'Bướm ga lệnh', '%', 1, a => a * 100 / 255, 0, 100],
    [0x4D, 'Thời gian chạy khi đèn lỗi sáng', 'phút', 2, (a, b) => a * 256 + b, 0, 65535],
    [0x4E, 'Thời gian từ khi xóa lỗi', 'phút', 2, (a, b) => a * 256 + b, 0, 65535],
    [0x52, 'Tỷ lệ ethanol', '%', 1, a => a * 100 / 255, 0, 100],
    [0x59, 'Áp suất ray nhiên liệu tuyệt đối', 'kPa', 2, (a, b) => 10 * (a * 256 + b), 0, 655350],
    [0x5A, 'Bàn đạp ga tương đối', '%', 1, a => a * 100 / 255, 0, 100],
    [0x5B, 'Pin hybrid còn lại', '%', 1, a => a * 100 / 255, 0, 100],
    [0x5C, 'Nhiệt độ dầu máy', '°C', 1, a => a - 40, -40, 160],
    [0x5E, 'Tiêu hao nhiên liệu', 'L/h', 2, (a, b) => (a * 256 + b) / 20, 0, 100],
    [0x61, 'Mô-men xoắn yêu cầu', '%', 1, a => a - 125, -125, 130],
    [0x62, 'Mô-men xoắn thực', '%', 1, a => a - 125, -125, 130],
    [0x63, 'Mô-men xoắn tham chiếu', 'Nm', 2, (a, b) => a * 256 + b, 0, 65535],
    [0xA6, 'Tổng quãng đường (ODO)', 'km', 4, (a, b, c, d) => ((a * 16777216) + (b << 16) + (c << 8) + d) / 10, 0, 1e7],
    [0xA4, 'Cấp số đang gài', '', 4, (a, b, c, d) => b, 0, 10],
  ];
  const PIDS = {};
  for (const [pid, name, unit, len, f, min, max] of P) PIDS[pid] = { pid, name, unit, len, f, min, max };

  // tên tiếng Anh của các thông số (song ngữ)
  const PID_EN = {
    0x04: 'Engine load', 0x05: 'Coolant temperature', 0x06: 'Short fuel trim B1', 0x07: 'Long fuel trim B1',
    0x08: 'Short fuel trim B2', 0x09: 'Long fuel trim B2', 0x0A: 'Fuel pressure', 0x0B: 'Intake MAP',
    0x0C: 'Engine RPM', 0x0D: 'Vehicle speed', 0x0E: 'Timing advance', 0x0F: 'Intake air temperature',
    0x10: 'Mass air flow (MAF)', 0x11: 'Throttle position', 0x14: 'O2 sensor B1S1', 0x15: 'O2 sensor B1S2',
    0x16: 'O2 sensor B1S3', 0x17: 'O2 sensor B1S4', 0x18: 'O2 sensor B2S1', 0x19: 'O2 sensor B2S2',
    0x1F: 'Run time since start', 0x21: 'Distance with MIL on', 0x22: 'Fuel rail pressure (rel.)', 0x23: 'Fuel rail pressure',
    0x2C: 'Commanded EGR', 0x2D: 'EGR error', 0x2E: 'Commanded evap purge', 0x2F: 'Fuel level',
    0x30: 'Warm-ups since clear', 0x31: 'Distance since clear', 0x33: 'Barometric pressure',
    0x3C: 'Cat temp B1S1', 0x3D: 'Cat temp B2S1', 0x42: 'Control module voltage', 0x43: 'Absolute load',
    0x44: 'Commanded λ', 0x45: 'Relative throttle', 0x46: 'Ambient temperature', 0x47: 'Throttle B',
    0x49: 'Accelerator pedal D', 0x4A: 'Accelerator pedal E', 0x4C: 'Commanded throttle', 0x4D: 'Time with MIL on',
    0x4E: 'Time since clear', 0x52: 'Ethanol percentage', 0x59: 'Fuel rail pressure (abs.)', 0x5A: 'Relative pedal',
    0x5B: 'Hybrid battery remaining', 0x5C: 'Engine oil temperature', 0x5E: 'Fuel rate', 0x61: 'Demanded torque',
    0x62: 'Actual torque', 0x63: 'Reference torque', 0xA6: 'Odometer', 0xA4: 'Transmission gear',
  };
  function pidName(pid) { return (api.lang === 'en' && PID_EN[pid]) ? PID_EN[pid] : (PIDS[pid] ? PIDS[pid].name : ''); }

  // số byte dữ liệu của các PID không hiển thị (để tách câu trả lời nhiều PID)
  const EXTRA_LEN = { 0x00: 4, 0x20: 4, 0x40: 4, 0x60: 4, 0x80: 4, 0xA0: 4, 0xC0: 4, 0x01: 4, 0x02: 2, 0x03: 2, 0x12: 1,
    0x13: 1, 0x1A: 2, 0x1B: 2, 0x1C: 1, 0x1D: 1, 0x1E: 1, 0x3E: 2, 0x3F: 2, 0x41: 4, 0x48: 1, 0x4B: 1, 0x4F: 4,
    0x50: 4, 0x51: 1, 0x53: 2, 0x54: 2, 0x55: 2, 0x56: 2, 0x57: 2, 0x58: 2, 0x5D: 2, 0x5F: 1 };
  for (let p = 0x24; p <= 0x2B; p++) EXTRA_LEN[p] = 4;
  for (let p = 0x34; p <= 0x3B; p++) EXTRA_LEN[p] = 4;
  function pidLen(pid) { return PIDS[pid] ? PIDS[pid].len : EXTRA_LEN[pid]; }

  function decodePid(pid, d) {
    const def = PIDS[pid];
    if (!def || d.length < def.len) return null;
    return def.f(d[0], d[1], d[2], d[3]);
  }

  const OBD_STD = { 1: 'OBD-II (CARB)', 2: 'OBD (EPA)', 3: 'OBD và OBD-II', 4: 'OBD-I', 5: 'Không theo chuẩn OBD',
    6: 'EOBD (châu Âu)', 7: 'EOBD và OBD-II', 8: 'EOBD và OBD', 9: 'EOBD, OBD và OBD-II', 10: 'JOBD (Nhật)',
    11: 'JOBD và OBD-II', 12: 'JOBD và EOBD', 13: 'JOBD, EOBD và OBD-II', 17: 'EMD', 18: 'EMD+', 19: 'HD OBD-C',
    20: 'HD OBD', 21: 'WWH OBD', 23: 'HD EOBD-I', 24: 'HD EOBD-I N', 25: 'HD EOBD-II', 26: 'HD EOBD-II N',
    28: 'OBDBr-1', 29: 'OBDBr-2', 30: 'KOBD (Hàn Quốc)', 31: 'IOBD I (Ấn Độ)', 32: 'IOBD II', 33: 'HD EOBD-IV' };
  const FUEL = { 1: 'Xăng', 2: 'Methanol', 3: 'Ethanol', 4: 'Dầu diesel', 5: 'LPG', 6: 'CNG', 7: 'Propane', 8: 'Điện',
    9: 'Xăng/xăng sinh học', 17: 'Hybrid xăng', 18: 'Hybrid ethanol', 19: 'Hybrid diesel', 20: 'Hybrid điện' };

  // ---------------------------------------------------------------- giao thức
  const PROTOCOLS = {
    '0': 'Tự động', '1': 'SAE J1850 PWM (41.6 kbps)', '2': 'SAE J1850 VPW (10.4 kbps)', '3': 'ISO 9141-2',
    '4': 'ISO 14230-4 KWP (5 baud)', '5': 'ISO 14230-4 KWP (nhanh)', '6': 'ISO 15765-4 CAN 11 bit 500 kbps',
    '7': 'ISO 15765-4 CAN 29 bit 500 kbps', '8': 'ISO 15765-4 CAN 11 bit 250 kbps', '9': 'ISO 15765-4 CAN 29 bit 250 kbps',
    'A': 'SAE J1939 CAN', 'B': 'CAN người dùng 1', 'C': 'CAN người dùng 2' };
  const isCan = p => /^[6-9ABC]$/.test(p);
  const hdrLen = p => (p === '7' || p === '9' || p === 'A') ? 8 : (isCan(p) ? 3 : 6);

  const ERRORS = [
    [/NO DATA/, 'Xe không trả lời lệnh này (NO DATA)'],
    [/UNABLE TO CONNECT/, 'Không kết nối được với xe: kiểm tra đã bật chìa khóa ON chưa'],
    [/CAN ERROR/, 'Lỗi đường CAN'], [/BUS ERROR/, 'Lỗi đường truyền'], [/BUS BUSY/, 'Đường truyền bận'],
    [/BUFFER FULL/, 'Bộ đệm ELM327 đầy'], [/DATA ERROR/, 'Dữ liệu lỗi'], [/FB ERROR/, 'Lỗi phản hồi'],
    [/STOPPED/, 'Lệnh bị dừng'], [/LV RESET/, 'Điện áp thấp, ELM327 khởi động lại'], [/ACT ALERT/, 'ELM327 ngủ do không có hoạt động'],
    [/^\?$/, 'ELM327 không hiểu lệnh (?)'], [/^ERROR$/, 'Lỗi'],
  ];

  /* Tách câu trả lời ELM327 (đã bật ATH1, ATS0) theo từng hộp ECU.
     Trả về { ecus: { '7E8': [payload...], ... }, error, lines } – mỗi payload là mảng byte
     bắt đầu bằng byte dịch vụ (0x41, 0x43...). */
  function parseResponse(raw, proto) {
    proto = (proto || '6').toUpperCase().replace(/^A(?=.)/, '');
    const res = { ecus: {}, error: null, lines: [] };
    if (/BUS INIT[^\r\n]*ERROR/i.test(raw)) res.error = 'Khởi tạo đường K (KWP/ISO 9141) thất bại';
    const lines = String(raw).split(/[\r\n]+/).map(s => s.trim()).filter(Boolean)
      .filter(s => !/^SEARCHING/.test(s) && !/^BUS INIT/.test(s) && s !== '>');
    res.lines = lines;
    const can = isCan(proto), hl = hdrLen(proto);
    const pending = {}; // ISO-TP đang ghép
    const SIDS = ['41', '42', '43', '44', '46', '47', '49', '4A'];
    let nh = null; // khung nhiều dòng không có header: {len, data}
    const push = (k, p) => (res.ecus[k] = res.ecus[k] || []).push(p);
    for (const line0 of lines) {
      for (const [re, msg] of ERRORS) if (re.test(line0)) { res.error = res.error || msg; }
      // ELM tắt header (ATH0 hoặc bản nhái bỏ qua ATH1): "014" rồi "0: 49 02 01 ..", hoặc "41 0C 1A F8"
      const m = line0.replace(/\s+/g, '').toUpperCase().match(/^([0-9A-F]):([0-9A-F]+)$/);
      if (m) { if (nh) { nh.data.push(...hexToBytes(m[2])); } continue; }
      const line = line0.replace(/\s+/g, '').toUpperCase();
      if (!/^[0-9A-F]+$/.test(line)) continue;
      if (/^[0-9A-F]{3}$/.test(line) && can) { if (nh) push('ECU', nh.data.slice(0, nh.len)); nh = { len: parseInt(line, 16), data: [] }; continue; }
      if (SIDS.includes(line.substr(0, 2)) && line.length >= 4 && (can || line.substr(2, 2) !== '6B')) {
        const b = hexToBytes(line); // không header: không có PCI/checksum
        push('ECU', b);
        res.noHeaders = true;
        continue;
      }
      if (line.length <= hl) continue;
      const hdr = line.substr(0, hl);
      const b = hexToBytes(line.substr(hl));
      if (can) {
        if (!b.length) continue;
        const t = b[0] >> 4;
        if (t === 0) { push(hdr, b.slice(1, 1 + (b[0] & 15))); }
        else if (t === 1) { pending[hdr] = { len: ((b[0] & 15) << 8) | b[1], data: b.slice(2) }; }
        else if (t === 2 && pending[hdr]) {
          const pd = pending[hdr]; pd.data.push(...b.slice(1));
          if (pd.data.length >= pd.len) { push(hdr, pd.data.slice(0, pd.len)); delete pending[hdr]; }
        }
      } else {
        // J1850 / ISO9141 / KWP: 3 byte header (ưu tiên, đích, nguồn), cuối là checksum
        const ecu = hdr.substr(4, 2);
        if (b.length < 2) continue;
        push(ecu, b.slice(0, -1));
      }
    }
    if (nh) { res.noHeaders = true; push('ECU', nh.data.slice(0, nh.len)); }
    for (const hdr in pending) { // khung thiếu: vẫn trả phần đã nhận
      (res.ecus[hdr] = res.ecus[hdr] || []).push(pending[hdr].data);
    }
    if (Object.keys(res.ecus).length && !/BUS INIT[^\r\n]*ERROR/i.test(raw)) res.error = null;
    return res;
  }

  function ecuName(hdr) {
    const en = api.lang === 'en';
    const h = hdr.toUpperCase();
    if (h === 'ECU') return en ? 'ECU' : 'Hộp ECU';
    const mapV = { '7E8': 'Động cơ', '7E9': 'Hộp số', '7EA': 'Hộp ECU 3', '7EB': 'Hộp ECU 4', '7EC': 'Hybrid/Pin', '7ED': 'Hộp ECU 6',
      '10': 'Động cơ', '11': 'Động cơ 2', '18': 'Hộp số', '19': 'Hộp số 2', '28': 'Phanh ABS' };
    const mapE = { '7E8': 'Engine', '7E9': 'Transmission', '7EA': 'ECU 3', '7EB': 'ECU 4', '7EC': 'Hybrid/Battery', '7ED': 'ECU 6',
      '10': 'Engine', '11': 'Engine 2', '18': 'Transmission', '19': 'Transmission 2', '28': 'ABS brakes' };
    const map = en ? mapE : mapV;
    const eng = en ? 'Engine' : 'Động cơ', trans = en ? 'Transmission' : 'Hộp số';
    let k = h;
    if (h.length === 8) k = h.substr(6, 2); // 18DAF110 -> 10
    if (h.length === 8 && k === '10') return eng + ' (' + h + ')';
    if (h.length === 8 && k === '18') return trans + ' (' + h + ')';
    return (map[k] || 'ECU') + ' (' + h + ')';
  }

  // ---------------------------------------------------------------- mã lỗi DTC
  function dtcFromBytes(a, b) {
    const letter = 'PCBU'[a >> 6];
    return letter + ((a >> 4) & 3) + (a & 15).toString(16).toUpperCase() + hex2(b);
  }
  // payloads: danh sách payload của 1 ECU cho mode 03/07/0A
  function decodeDtcs(payloads, proto) {
    const can = isCan((proto || '6').replace(/^A(?=.)/, ''));
    const out = [];
    for (const p of payloads) {
      if (![0x43, 0x47, 0x4A].includes(p[0])) continue;
      const start = can ? 2 : 1; // CAN có byte số lượng
      for (let i = start; i + 1 < p.length; i += 2) {
        if (p[i] === 0 && p[i + 1] === 0) continue;
        const code = dtcFromBytes(p[i], p[i + 1]);
        if (!out.includes(code)) out.push(code);
      }
    }
    return out;
  }
  function dtcToBytes(code) {
    const l = 'PCBU'.indexOf(code[0].toUpperCase());
    const n = parseInt(code.substr(1), 16);
    return [(l << 6) | ((n >> 12) & 3) << 4 | ((n >> 8) & 15), n & 255];
  }

  const DTC_VI = {
    P0010: 'Mạch điều khiển van cam (VVT) nạp B1', P0011: 'Cam nạp B1 sớm quá mức / sai vị trí', P0012: 'Cam nạp B1 trễ quá mức',
    P0013: 'Mạch van cam xả B1', P0014: 'Cam xả B1 sớm quá mức', P0016: 'Lệch pha trục khuỷu và trục cam B1 (kiểm tra xích cam)',
    P0017: 'Lệch pha trục khuỷu và cam xả B1', P0020: 'Mạch van cam nạp B2', P0021: 'Cam nạp B2 sớm quá mức',
    P0030: 'Mạch sấy cảm biến oxy B1S1', P0031: 'Mạch sấy oxy B1S1 điện áp thấp', P0032: 'Mạch sấy oxy B1S1 điện áp cao',
    P0036: 'Mạch sấy cảm biến oxy B1S2', P0037: 'Mạch sấy oxy B1S2 điện áp thấp', P0038: 'Mạch sấy oxy B1S2 điện áp cao',
    P0087: 'Áp suất ray nhiên liệu quá thấp', P0088: 'Áp suất ray nhiên liệu quá cao', P0089: 'Van điều áp nhiên liệu hoạt động sai',
    P0100: 'Mạch cảm biến lưu lượng khí nạp (MAF)', P0101: 'Cảm biến MAF sai phạm vi (bẩn hoặc rò khí)', P0102: 'Cảm biến MAF tín hiệu thấp',
    P0103: 'Cảm biến MAF tín hiệu cao', P0105: 'Mạch cảm biến áp suất đường nạp (MAP)', P0106: 'Cảm biến MAP sai phạm vi',
    P0107: 'Cảm biến MAP tín hiệu thấp', P0108: 'Cảm biến MAP tín hiệu cao', P0110: 'Mạch cảm biến nhiệt độ khí nạp',
    P0111: 'Cảm biến nhiệt độ khí nạp sai phạm vi', P0112: 'Cảm biến nhiệt độ khí nạp tín hiệu thấp', P0113: 'Cảm biến nhiệt độ khí nạp tín hiệu cao (đứt dây)',
    P0115: 'Mạch cảm biến nhiệt độ nước làm mát', P0116: 'Cảm biến nhiệt độ nước sai phạm vi', P0117: 'Cảm biến nhiệt độ nước tín hiệu thấp',
    P0118: 'Cảm biến nhiệt độ nước tín hiệu cao (đứt dây)', P0120: 'Mạch cảm biến vị trí bướm ga A', P0121: 'Cảm biến bướm ga A sai phạm vi',
    P0122: 'Cảm biến bướm ga A tín hiệu thấp', P0123: 'Cảm biến bướm ga A tín hiệu cao', P0125: 'Nhiệt độ nước chậm đạt để điều khiển kín',
    P0128: 'Nhiệt độ nước thấp hơn mức van hằng nhiệt (van hằng nhiệt kẹt mở)', P0130: 'Mạch cảm biến oxy B1S1', P0131: 'Cảm biến oxy B1S1 điện áp thấp',
    P0132: 'Cảm biến oxy B1S1 điện áp cao', P0133: 'Cảm biến oxy B1S1 phản hồi chậm', P0134: 'Cảm biến oxy B1S1 không hoạt động',
    P0135: 'Mạch sấy cảm biến oxy B1S1', P0136: 'Mạch cảm biến oxy B1S2', P0137: 'Cảm biến oxy B1S2 điện áp thấp', P0138: 'Cảm biến oxy B1S2 điện áp cao',
    P0139: 'Cảm biến oxy B1S2 phản hồi chậm', P0140: 'Cảm biến oxy B1S2 không hoạt động', P0141: 'Mạch sấy cảm biến oxy B1S2',
    P0150: 'Mạch cảm biến oxy B2S1', P0151: 'Cảm biến oxy B2S1 điện áp thấp', P0152: 'Cảm biến oxy B2S1 điện áp cao', P0155: 'Mạch sấy oxy B2S1',
    P0171: 'Hỗn hợp quá nghèo B1 (rò khí nạp, MAF bẩn, bơm xăng yếu)', P0172: 'Hỗn hợp quá giàu B1', P0174: 'Hỗn hợp quá nghèo B2', P0175: 'Hỗn hợp quá giàu B2',
    P0190: 'Mạch cảm biến áp suất ray nhiên liệu', P0191: 'Cảm biến áp suất ray sai phạm vi', P0192: 'Cảm biến áp suất ray tín hiệu thấp',
    P0193: 'Cảm biến áp suất ray tín hiệu cao', P0200: 'Mạch kim phun', P0201: 'Mạch kim phun máy 1', P0202: 'Mạch kim phun máy 2',
    P0203: 'Mạch kim phun máy 3', P0204: 'Mạch kim phun máy 4', P0205: 'Mạch kim phun máy 5', P0206: 'Mạch kim phun máy 6',
    P0217: 'Động cơ quá nhiệt', P0219: 'Động cơ vượt tốc độ cho phép', P0220: 'Mạch cảm biến bướm ga B', P0221: 'Cảm biến bướm ga B sai phạm vi',
    P0222: 'Cảm biến bướm ga B tín hiệu thấp', P0223: 'Cảm biến bướm ga B tín hiệu cao', P0230: 'Mạch rơ-le bơm nhiên liệu',
    P0234: 'Tăng áp quá mức (turbo)', P0299: 'Tăng áp thiếu (turbo yếu hoặc rò đường hơi)', P0300: 'Bỏ máy ngẫu nhiên nhiều máy',
    P0301: 'Bỏ máy máy số 1', P0302: 'Bỏ máy máy số 2', P0303: 'Bỏ máy máy số 3', P0304: 'Bỏ máy máy số 4', P0305: 'Bỏ máy máy số 5',
    P0306: 'Bỏ máy máy số 6', P0307: 'Bỏ máy máy số 7', P0308: 'Bỏ máy máy số 8', P0325: 'Mạch cảm biến kích nổ 1', P0326: 'Cảm biến kích nổ 1 sai phạm vi',
    P0327: 'Cảm biến kích nổ 1 tín hiệu thấp', P0328: 'Cảm biến kích nổ 1 tín hiệu cao', P0330: 'Mạch cảm biến kích nổ 2',
    P0335: 'Mạch cảm biến vị trí trục khuỷu (CKP)', P0336: 'Cảm biến trục khuỷu sai phạm vi', P0340: 'Mạch cảm biến vị trí trục cam (CMP)',
    P0341: 'Cảm biến trục cam sai phạm vi', P0345: 'Mạch cảm biến trục cam B2', P0351: 'Mạch bô-bin đánh lửa 1', P0352: 'Mạch bô-bin đánh lửa 2',
    P0353: 'Mạch bô-bin đánh lửa 3', P0354: 'Mạch bô-bin đánh lửa 4', P0355: 'Mạch bô-bin đánh lửa 5', P0356: 'Mạch bô-bin đánh lửa 6',
    P0380: 'Mạch bugi sấy (diesel)', P0400: 'Lưu lượng hồi khí xả (EGR)', P0401: 'Lưu lượng EGR không đủ (tắc đường EGR)', P0402: 'Lưu lượng EGR quá lớn',
    P0403: 'Mạch điều khiển van EGR', P0404: 'Van EGR sai phạm vi', P0405: 'Cảm biến vị trí EGR tín hiệu thấp', P0406: 'Cảm biến vị trí EGR tín hiệu cao',
    P0410: 'Hệ thống bơm khí phụ', P0420: 'Hiệu suất bầu xúc tác B1 dưới ngưỡng', P0421: 'Hâm nóng bầu xúc tác B1 dưới ngưỡng', P0430: 'Hiệu suất bầu xúc tác B2 dưới ngưỡng',
    P0440: 'Hệ thống thu hồi hơi xăng (EVAP)', P0441: 'Lưu lượng xả EVAP sai', P0442: 'EVAP rò nhỏ (kiểm tra nắp bình xăng)', P0443: 'Mạch van xả EVAP',
    P0446: 'Mạch van thông hơi EVAP', P0449: 'Mạch van thông hơi EVAP', P0451: 'Cảm biến áp suất EVAP sai phạm vi', P0455: 'EVAP rò lớn (nắp bình xăng hở)',
    P0456: 'EVAP rò rất nhỏ', P0460: 'Mạch cảm biến mức nhiên liệu', P0461: 'Cảm biến mức nhiên liệu sai phạm vi', P0462: 'Cảm biến mức nhiên liệu tín hiệu thấp',
    P0463: 'Cảm biến mức nhiên liệu tín hiệu cao', P0480: 'Mạch điều khiển quạt làm mát 1', P0481: 'Mạch điều khiển quạt làm mát 2',
    P0500: 'Cảm biến tốc độ xe (VSS)', P0501: 'Cảm biến tốc độ xe sai phạm vi', P0505: 'Hệ thống điều khiển chạy không tải', P0506: 'Chạy không tải thấp hơn mức',
    P0507: 'Chạy không tải cao hơn mức (rò khí nạp)', P0520: 'Mạch cảm biến/công tắc áp suất dầu', P0521: 'Áp suất dầu sai phạm vi', P0522: 'Áp suất dầu tín hiệu thấp',
    P0530: 'Mạch cảm biến áp suất ga điều hòa', P0560: 'Điện áp hệ thống', P0562: 'Điện áp hệ thống thấp (kiểm tra ắc quy, máy phát)',
    P0563: 'Điện áp hệ thống cao', P0571: 'Mạch công tắc phanh', P0600: 'Lỗi đường truyền nối tiếp', P0601: 'Bộ nhớ hộp ECU lỗi checksum',
    P0602: 'Hộp ECU chưa lập trình', P0603: 'Bộ nhớ duy trì hộp ECU lỗi (mất điện ắc quy)', P0604: 'RAM hộp ECU lỗi', P0605: 'ROM hộp ECU lỗi',
    P0606: 'Bộ xử lý hộp ECU lỗi', P0620: 'Mạch điều khiển máy phát', P0625: 'Cực F máy phát tín hiệu thấp', P0627: 'Mạch điều khiển bơm nhiên liệu',
    P0641: 'Nguồn tham chiếu cảm biến A', P0651: 'Nguồn tham chiếu cảm biến B', P0700: 'Hộp số có lỗi (đọc thêm hộp TCM)',
    P0705: 'Cảm biến vị trí cần số (PRNDL)', P0710: 'Cảm biến nhiệt độ dầu hộp số', P0711: 'Cảm biến nhiệt độ dầu hộp số sai phạm vi',
    P0715: 'Cảm biến tốc độ trục sơ cấp hộp số', P0720: 'Cảm biến tốc độ trục thứ cấp hộp số', P0725: 'Tín hiệu vòng tua vào hộp số',
    P0730: 'Sai tỉ số truyền', P0731: 'Sai tỉ số số 1', P0732: 'Sai tỉ số số 2', P0733: 'Sai tỉ số số 3', P0734: 'Sai tỉ số số 4', P0735: 'Sai tỉ số số 5',
    P0740: 'Mạch ly hợp biến mô (TCC)', P0741: 'Ly hợp biến mô kẹt mở / trượt', P0742: 'Ly hợp biến mô kẹt đóng', P0750: 'Van điện từ chuyển số A',
    P0755: 'Van điện từ chuyển số B', P0760: 'Van điện từ chuyển số C', P0765: 'Van điện từ chuyển số D', P0770: 'Van điện từ chuyển số E',
    P0850: 'Công tắc vị trí đỗ/trung gian (P/N)', P2002: 'Hiệu suất lọc hạt DPF B1 dưới ngưỡng', P2003: 'Hiệu suất lọc hạt DPF B2 dưới ngưỡng',
    P2096: 'Bù nhiên liệu sau xúc tác quá nghèo B1', P2097: 'Bù nhiên liệu sau xúc tác quá giàu B1', P2101: 'Mô-tơ bướm ga điện sai phạm vi',
    P2111: 'Bướm ga kẹt mở', P2112: 'Bướm ga kẹt đóng', P2118: 'Dòng mô-tơ bướm ga', P2119: 'Thân bướm ga điện hoạt động sai',
    P2122: 'Cảm biến bàn đạp ga D tín hiệu thấp', P2123: 'Cảm biến bàn đạp ga D tín hiệu cao', P2127: 'Cảm biến bàn đạp ga E tín hiệu thấp',
    P2135: 'Hai cảm biến bướm ga A/B lệch nhau', P2138: 'Hai cảm biến bàn đạp ga D/E lệch nhau', P2177: 'Hỗn hợp nghèo khi không chạy không tải B1',
    P2187: 'Hỗn hợp nghèo khi chạy không tải B1', P2195: 'Cảm biến oxy B1S1 kẹt nghèo', P2196: 'Cảm biến oxy B1S1 kẹt giàu',
    P2270: 'Cảm biến oxy B1S2 kẹt nghèo', P2271: 'Cảm biến oxy B1S2 kẹt giàu', P2279: 'Rò khí đường nạp', P2463: 'Lọc hạt DPF tích muội quá mức',
    C0035: 'Cảm biến tốc độ bánh trước trái', C0040: 'Cảm biến tốc độ bánh trước phải', C0045: 'Cảm biến tốc độ bánh sau trái',
    C0050: 'Cảm biến tốc độ bánh sau phải', C0110: 'Mô-tơ bơm ABS', C0121: 'Rơ-le van ABS', C0265: 'Rơ-le mô-tơ ABS',
    B0001: 'Mạch kích nổ túi khí lái tầng 1', B0002: 'Mạch kích nổ túi khí lái tầng 2', B0010: 'Mạch kích nổ túi khí phụ', B0100: 'Cảm biến va chạm trước',
    U0001: 'Đường CAN tốc độ cao', U0073: 'Đường CAN điều khiển tắt (bus off)', U0100: 'Mất liên lạc với hộp động cơ ECM/PCM',
    U0101: 'Mất liên lạc với hộp số TCM', U0121: 'Mất liên lạc với hộp ABS', U0140: 'Mất liên lạc với hộp thân xe BCM',
    U0151: 'Mất liên lạc với hộp túi khí', U0155: 'Mất liên lạc với cụm đồng hồ', U0164: 'Mất liên lạc với hộp điều hòa',
  };
  function dtcGroup(code) {
    const L = code[0], d1 = code[1], d2 = code[2];
    const sys = { P: 'Động cơ, hộp số', C: 'Khung gầm (ABS, lái, treo)', B: 'Thân xe (túi khí, điều hòa, khóa, đèn)', U: 'Mạng giao tiếp giữa các hộp' }[L] || '';
    const maker = (d1 === '1' || d1 === '3') ? 'Mã riêng của hãng' : 'Mã chuẩn';
    let sub = '';
    if (L === 'P' && (d1 === '0' || d1 === '2')) {
      sub = { '0': 'Nhiên liệu, khí nạp, khí thải phụ', '1': 'Đo nhiên liệu và khí nạp', '2': 'Đo nhiên liệu và khí nạp (kim phun)',
        '3': 'Hệ thống đánh lửa / bỏ máy', '4': 'Kiểm soát khí thải', '5': 'Tốc độ xe, chạy không tải, đầu vào phụ',
        '6': 'Hộp ECU và mạch đầu ra', '7': 'Hộp số', '8': 'Hộp số', '9': 'Hộp số', 'A': 'Hệ thống hybrid', 'B': 'Hệ thống hybrid', 'C': 'Hệ thống hybrid' }[d2] || '';
    }
    return [sys, sub, maker].filter(Boolean).join(' · ');
  }
  function dtcDescribe(code) {
    return { code, text: DTC_VI[code] || null, group: dtcGroup(code) };
  }

  // ---------------------------------------------------------------- VIN
  function decodeVinPayloads(payloads, proto) {
    const can = isCan((proto || '6').replace(/^A(?=.)/, ''));
    let bytes = [];
    const ps = payloads.filter(p => p[0] === 0x49 && p[1] === 0x02);
    if (can) { for (const p of ps) bytes.push(...p.slice(3)); }
    else { ps.sort((a, b) => a[2] - b[2]); for (const p of ps) bytes.push(...p.slice(3)); }
    const s = bytes.filter(b => b >= 0x20 && b < 0x7f).map(b => String.fromCharCode(b)).join('').trim();
    return s.length > 17 ? s.slice(-17) : s;
  }
  function decodeAsciiPayloads(payloads, svc, pid) {
    const ps = payloads.filter(p => p[0] === svc && p[1] === pid);
    let bytes = [];
    for (const p of ps) bytes.push(...p.slice(3));
    return bytes.filter(b => b >= 0x20 && b < 0x7f).map(b => String.fromCharCode(b)).join('').replace(/\s+/g, ' ').trim();
  }
  const VIN_VAL = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9 };
  const VIN_W = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
  function vinCheckDigit(vin) {
    let s = 0;
    for (let i = 0; i < 17; i++) { const c = vin[i]; const v = /\d/.test(c) ? +c : VIN_VAL[c]; if (v === undefined) return null; s += v * VIN_W[i]; }
    const r = s % 11; return r === 10 ? 'X' : String(r);
  }
  const WMI = {
    JT: 'Toyota (Nhật)', JTD: 'Toyota (Nhật)', JTE: 'Toyota (Nhật)', JTM: 'Toyota (Nhật)', MR0: 'Toyota (Thái Lan)', MHF: 'Toyota (Indonesia)', RL4: 'Toyota (Việt Nam)',
    JH: 'Honda (Nhật)', MRH: 'Honda (Thái Lan)', RLH: 'Honda (Việt Nam)', '1HG': 'Honda (Mỹ)', JN: 'Nissan (Nhật)', MNT: 'Nissan (Thái Lan)', JM: 'Mazda (Nhật)',
    MM: 'Mazda (Thái Lan)', RP8: 'Mazda (Việt Nam - Thaco)', JMB: 'Mitsubishi (Nhật)', MMB: 'Mitsubishi (Thái Lan)', MMC: 'Mitsubishi (Thái Lan)', JS: 'Suzuki (Nhật)',
    MA3: 'Suzuki (Ấn Độ)', JF: 'Subaru (Nhật)', JA: 'Isuzu (Nhật)', MPA: 'Isuzu (Thái Lan)', KMH: 'Hyundai (Hàn Quốc)', KMF: 'Hyundai (Hàn Quốc)', RLL: 'Hyundai (Việt Nam - Thành Công)',
    KNA: 'Kia (Hàn Quốc)', KND: 'Kia (Hàn Quốc)', KNM: 'Renault Samsung', KL: 'GM Daewoo / Chevrolet (Hàn Quốc)', RLA: 'VinFast (Việt Nam)', RLV: 'VinFast (Việt Nam)',
    MNB: 'Ford (Thái Lan)', RL0: 'Ford (Việt Nam)', '1F': 'Ford (Mỹ)', '3F': 'Ford (Mexico)', WF0: 'Ford (Đức)', '1G': 'General Motors (Mỹ)', '1C': 'Chrysler (Mỹ)',
    '1N': 'Nissan (Mỹ)', '4T': 'Toyota (Mỹ)', '5YJ': 'Tesla (Mỹ)', LRW: 'Tesla (Trung Quốc)', WBA: 'BMW (Đức)', WBS: 'BMW M (Đức)', WDB: 'Mercedes-Benz (Đức)', WDD: 'Mercedes-Benz (Đức)',
    W1K: 'Mercedes-Benz (Đức)', WMX: 'Mercedes-AMG (Đức)', WAU: 'Audi (Đức)', WVW: 'Volkswagen (Đức)', WV1: 'Volkswagen thương mại', WV2: 'Volkswagen (Đức)', WP0: 'Porsche (Đức)',
    TMB: 'Skoda (Séc)', VF1: 'Renault (Pháp)', VF3: 'Peugeot (Pháp)', VF7: 'Citroen (Pháp)', ZFA: 'Fiat (Ý)', SAL: 'Land Rover (Anh)', SAJ: 'Jaguar (Anh)', YV1: 'Volvo (Thụy Điển)',
    LSV: 'SAIC Volkswagen (Trung Quốc)', LVS: 'Ford Changan (Trung Quốc)', LGW: 'Great Wall (Trung Quốc)', LB3: 'Geely (Trung Quốc)', LS5: 'Changan (Trung Quốc)', LFV: 'FAW-VW (Trung Quốc)',
    LSG: 'SAIC GM (Trung Quốc)', LZW: 'SAIC GM Wuling', LVV: 'Chery (Trung Quốc)', LNB: 'BAIC (Trung Quốc)', LGX: 'BYD (Trung Quốc)', LC0: 'BYD (Trung Quốc)', MAL: 'Hyundai (Ấn Độ)',
  };
  const YEAR_CH = 'ABCDEFGHJKLMNPRSTVWXY123456789';
  function vinInfo(vin, nowYear) {
    vin = (vin || '').toUpperCase().trim();
    const info = { vin, valid: /^[A-HJ-NPR-Z0-9]{17}$/.test(vin) };
    if (!info.valid) return info;
    info.wmi = vin.substr(0, 3);
    info.maker = WMI[vin.substr(0, 3)] || WMI[vin.substr(0, 2)] || null;
    info.region = { A: 'Châu Phi', B: 'Châu Phi', C: 'Châu Phi', J: 'Châu Á', K: 'Châu Á', L: 'Châu Á', M: 'Châu Á', N: 'Châu Á', P: 'Châu Á', R: 'Châu Á',
      S: 'Châu Âu', T: 'Châu Âu', U: 'Châu Âu', V: 'Châu Âu', W: 'Châu Âu', X: 'Châu Âu', Y: 'Châu Âu', Z: 'Châu Âu', '1': 'Bắc Mỹ', '2': 'Bắc Mỹ', '3': 'Bắc Mỹ',
      '4': 'Bắc Mỹ', '5': 'Bắc Mỹ', '6': 'Châu Đại Dương', '7': 'Châu Đại Dương', '8': 'Nam Mỹ', '9': 'Nam Mỹ' }[vin[0]] || '';
    const yi = YEAR_CH.indexOf(vin[9]);
    if (yi >= 0) {
      // quy ước Bắc Mỹ: ký tự thứ 7 là số -> 1980-2009, là chữ -> 2010-2039
      const ny = nowYear || new Date().getFullYear();
      let y = 1980 + yi + (/[A-Z]/.test(vin[6]) ? 30 : 0);
      if (y > ny + 1) y -= 30;
      info.year = y;
    }
    info.vds = vin.substr(3, 6); info.serial = vin.substr(11);
    const cd = vinCheckDigit(vin);
    info.checkOk = cd === vin[8];
    return info;
  }

  // ---------------------------------------------------------------- readiness (PID 01 01)
  function decodeMonitorStatus(d) {
    const [A, B, C, D] = d;
    const diesel = !!(B & 8);
    const st = (avail, incomplete) => avail ? (incomplete ? 'chua' : 'xong') : 'khong';
    const en = api.lang === 'en';
    const list = en ? [
      ['Misfire', st(B & 1, B & 16)], ['Fuel system', st(B & 2, B & 32)], ['Comprehensive components', st(B & 4, B & 64)],
    ] : [
      ['Bỏ máy (misfire)', st(B & 1, B & 16)], ['Hệ thống nhiên liệu', st(B & 2, B & 32)], ['Linh kiện tổng hợp', st(B & 4, B & 64)],
    ];
    const names = en
      ? (diesel ? ['NMHC catalyst', 'NOx / SCR', null, 'Boost pressure', null, 'Exhaust gas sensor', 'Particulate filter (DPF)', 'EGR / VVT']
        : ['Catalyst', 'Heated catalyst', 'Evaporative system (EVAP)', 'Secondary air', null, 'Oxygen sensor', 'Oxygen sensor heater', 'EGR / VVT'])
      : (diesel ? ['Xúc tác NMHC', 'Xử lý NOx / SCR', null, 'Áp suất tăng áp', null, 'Cảm biến khí xả', 'Lọc hạt DPF', 'EGR / VVT']
        : ['Bầu xúc tác', 'Sấy bầu xúc tác', 'Thu hồi hơi xăng (EVAP)', 'Bơm khí phụ', null, 'Cảm biến oxy', 'Sấy cảm biến oxy', 'EGR / VVT']);
    names.forEach((n, i) => { if (n) list.push([n, st(C & (1 << i), D & (1 << i))]); });
    return { mil: !!(A & 128), dtcCount: A & 127, diesel, monitors: list };
  }

  function decodeSupported(base, d) {
    const out = [];
    for (let i = 0; i < 32; i++) if (d[i >> 3] & (0x80 >> (i & 7))) out.push(base + i + 1);
    return out;
  }

  // tách câu trả lời mode 01 nhiều PID: [0x41, pid, data..., pid, data...]
  function splitMulti(payload, svc) {
    const out = {};
    if (!payload || payload[0] !== svc) return out;
    let i = 1;
    while (i < payload.length) {
      const pid = payload[i]; const n = pidLen(pid);
      if (n === undefined) break;
      out[pid] = payload.slice(i + 1, i + 1 + n);
      i += 1 + n;
    }
    return out;
  }

  // ---------------------------------------------------------------- driver ELM327
  class Elm327 {
    constructor(transport, log) {
      this.t = transport; this.log = log || (() => {});
      this.buf = ''; this.waiter = null; this.queue = Promise.resolve();
      this.proto = '0'; this.version = ''; this.ecus = []; this.supported = new Set(); this.multiOk = true;
      transport.onData = s => this._data(s);
    }
    _data(s) {
      this.buf += s;
      const i = this.buf.indexOf('>');
      if (i >= 0 && this.waiter) {
        const txt = this.buf.slice(0, i); this.buf = this.buf.slice(i + 1);
        const w = this.waiter; this.waiter = null; clearTimeout(w.timer); w.resolve(txt);
      }
    }
    // gửi 1 lệnh, chờ dấu nhắc '>'
    send(cmd, timeout) {
      const run = async () => {
        if (this.dirty) { this.dirty = false; await sleep(700); } // chờ câu trả lời muộn của lệnh trước trôi qua
        return runNow();
      };
      const runNow = () => new Promise((resolve, reject) => {
        this.buf = '';
        const timer = setTimeout(() => { this.waiter = null; this.dirty = true; reject(new Error('Hết thời gian chờ trả lời lệnh ' + cmd)); }, timeout || 4000);
        this.waiter = { resolve: txt => { this.log('<', txt.trim()); resolve(txt); }, timer };
        this.log('>', cmd);
        Promise.resolve(this.t.write(cmd + '\r')).catch(e => { clearTimeout(timer); this.waiter = null; reject(e); });
      });
      const p = this.queue.then(run, run);
      this.queue = p.catch(() => {});
      return p;
    }
    async query(cmd, timeout) {
      const raw = await this.send(cmd, timeout || 5000);
      return parseResponse(raw, this.proto);
    }
    // trả ELM về trạng thái hỏi OBD thường (sau khi làm UDS theo từng hộp)
    async setHeaderDefault() { try { await this.send('ATCRA', 1500); await this.send('ATSH7DF', 1500); } catch (e) {} }
    async init(progress, info) {
      const step = progress || (() => {}), note = info || (() => {});
      const short = t => String(t).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || '(trống)';
      step('Khởi động lại ELM327 (ATZ)');
      let r = '';
      try { r = await this.send('ATZ', 6000); } catch (e) { r = await this.send('ATZ', 6000); }
      this.version = (r.match(/ELM327\s*v?[\d.]+\w*/i) || [r.trim()])[0];
      note('ATZ → ' + short(r));
      await sleep(300);
      for (const c of ['ATE0', 'ATL0', 'ATS0', 'ATH1', 'ATAT1', 'ATST96']) await this.send(c, 3000).catch(() => {});
      // nhận diện chip STN (OBDLink CX/MX+/EX) qua lệnh STI — ELM327 nhái trả '?' nên bỏ qua
      this.stn = false; this.stnVersion = ''; this.canFd = false;
      try {
        const sti = (await this.send('STI', 2500)).replace(/[\r\n]+/g, ' ').trim();
        if (/STN\w*/i.test(sti)) {
          this.stn = true;
          this.stnVersion = (sti.match(/STN\w*\s*v?[\d.]+\w*/i) || [sti])[0].trim();
          note('Chip STN (OBDLink): ' + this.stnVersion);
          // STN22xx (OBDLink CX) hỗ trợ CAN-FD
          if (/STN2\d{3}/i.test(this.stnVersion)) this.canFd = true;
        }
      } catch (e) {}
      // mã phần cứng của cục ELM (để khóa bản quyền theo cục). STN/OBDLink có serial riêng;
      // ELM327 nhái thường chỉ có AT@1/AT@2. Đọc sớm, trước khi dò xe, để luôn lấy được.
      this.adapterSig = '';
      try {
        const parts = [];
        const clean = t => String(t).replace(/[\r\n>]+/g, ' ').replace(/\s+/g, ' ').trim();
        const okv = v => v && !/^\?|unable|error|no data|searching/i.test(v) && v.length <= 60;
        if (this.version) parts.push('V:' + this.version);
        for (const [tag, cmd] of [['D1', 'AT@1'], ['D2', 'AT@2']]) {
          try { const v = clean(await this.send(cmd, 2500)); if (okv(v)) parts.push(tag + ':' + v); } catch (e) {}
        }
        if (this.stn) for (const [tag, cmd] of [['HW', 'STDI'], ['SN', 'STSN']]) {
          try { const v = clean(await this.send(cmd, 2500)); if (okv(v)) parts.push(tag + ':' + v); } catch (e) {}
        }
        this.adapterSig = parts.join('|');
        if (this.adapterSig) note('Mã cục: ' + this.adapterSig.slice(0, 60));
      } catch (e) {}
      try { this.voltage = (await this.send('ATRV', 3000)).trim(); } catch (e) { this.voltage = ''; }
      note('Điện áp: ' + (this.voltage || '?'));
      const tryProto = async (sp, timeout) => {
        await this.send('ATSP' + sp, 3000).catch(() => {});
        const t0 = Date.now();
        let raw;
        try { raw = await this.send('0100', timeout); } catch (e) { note('ATSP' + sp + ' 0100 → không trả lời sau ' + Math.round((Date.now() - t0) / 1000) + ' giây'); return null; }
        const res = parseResponse(raw, sp === '0' ? '6' : sp);
        note((sp === '0' ? 'Tự dò' : PROTOCOLS[sp]) + ' → ' + short(raw));
        if (res.error || !Object.keys(res.ecus).length) return null;
        return raw;
      };
      step('Dò giao thức với xe (có thể mất 15 giây)');
      let raw = await tryProto('0', 15000);
      if (!raw) {
        step('Thử từng giao thức');
        for (const p of ['6', '8', '7', '9', '5', '4', '3', '1', '2']) { raw = await tryProto(p, p === '4' || p === '3' ? 12000 : 6000); if (raw) break; }
      }
      if (!raw) throw new Error('Xe không trả lời ở giao thức nào. Kiểm tra: chìa khóa đã bật ON (đèn táp-lô sáng), ELM327 cắm chặt, xe có cổng OBD-II (xe xăng từ khoảng 2001, dầu từ 2004).');
      const dpn = (await this.send('ATDPN', 3000).catch(() => '')).trim().toUpperCase();
      const pm = dpn.match(/A?([0-9A-C])\s*$/);
      this.proto = pm ? pm[1] : (raw.match(/^\s*(7E[89A-F]|18DA)/m) ? (/18DA/.test(raw) ? '7' : '6') : '6');
      note('Giao thức: ' + this.proto + ' ' + (PROTOCOLS[this.proto] || ''));
      const res = parseResponse(raw, this.proto);
      this.ecus = Object.keys(res.ecus);
      step('Đọc danh sách PID xe hỗ trợ');
      await this.readSupported(res);
      return { version: this.version, voltage: this.voltage, proto: this.proto, protoName: PROTOCOLS[this.proto] || this.proto, ecus: this.ecus, stn: this.stn, stnVersion: this.stnVersion, canFd: this.canFd, adapterSig: this.adapterSig };
    }
    async readSupported(first) {
      this.supported = new Set();
      let base = 0, res = first;
      while (true) {
        if (!res) res = await this.query('01' + hex2(base));
        let next = false;
        for (const h in res.ecus) for (const p of res.ecus[h]) {
          if (p[0] === 0x41 && p[1] === base) {
            const list = decodeSupported(base, p.slice(2, 6));
            list.forEach(x => this.supported.add(x));
            if (list.includes(base + 0x20)) next = true;
          }
        }
        if (!next || base >= 0xC0) break;
        base += 0x20; res = null;
      }
      return this.supported;
    }
    // đọc nhiều PID; trả {pid: value} (ECU trả lời đầu tiên, ưu tiên động cơ)
    async readPids(pids) {
      const out = {};
      const can = isCan(this.proto);
      const groups = [];
      if (can && this.multiOk) { for (let i = 0; i < pids.length; i += 6) groups.push(pids.slice(i, i + 6)); }
      else pids.forEach(p => groups.push([p]));
      for (const g of groups) {
        let res;
        try { res = await this.query('01' + g.map(hex2).join(''), g.length > 1 ? 2500 : 4000); }
        catch (e) {
          if (g.length > 1) { this.multiOk = false; this.log('!', 'ELM không đọc gộp được, chuyển sang đọc từng thông số'); Object.assign(out, await this.readPids(g)); continue; }
          this.lastError = e.message; continue;
        }
        if (res.error) this.lastError = res.error;
        else if (!Object.keys(res.ecus).length) this.lastError = 'không hiểu câu trả lời: ' + res.lines.join(' | ').slice(0, 60);
        let got = false;
        const hdrs = Object.keys(res.ecus).sort();
        for (const h of hdrs) for (const p of res.ecus[h]) {
          const m = splitMulti(p, 0x41);
          for (const k in m) { const pid = +k; if (out[pid] === undefined && PIDS[pid]) { const v = decodePid(pid, m[k]); if (v !== null) { out[pid] = v; got = true; } } }
        }
        if (!got && g.length > 1) { this.multiOk = false; Object.assign(out, await this.readPids(g)); }
      }
      return out;
    }
    async readDtcs() {
      const result = { stored: [], pending: [], permanent: [] };
      for (const [mode, key] of [['03', 'stored'], ['07', 'pending'], ['0A', 'permanent']]) {
        let res; try { res = await this.query(mode, 8000); } catch (e) { continue; }
        for (const h in res.ecus) for (const code of decodeDtcs(res.ecus[h], this.proto)) result[key].push({ code, ecu: h, ecuName: ecuName(h) });
      }
      return result;
    }
    async clearDtcs() {
      const res = await this.query('04', 8000);
      let ok = false;
      for (const h in res.ecus) if (res.ecus[h].some(p => p[0] === 0x44)) ok = true;
      return { ok, error: res.error };
    }
    async readMonitor() {
      const res = await this.query('0101');
      for (const h of Object.keys(res.ecus).sort()) for (const p of res.ecus[h]) if (p[0] === 0x41 && p[1] === 0x01) return decodeMonitorStatus(p.slice(2));
      return null;
    }
    async readFreezeFrame() {
      const res = await this.query('020200');
      let dtc = null;
      for (const h in res.ecus) for (const p of res.ecus[h]) if (p[0] === 0x42 && p[1] === 0x02 && (p[3] || p[4])) dtc = dtcFromBytes(p[3], p[4]);
      if (!dtc) return null;
      const values = {};
      for (const pid of [0x04, 0x05, 0x06, 0x07, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10, 0x11, 0x1F, 0x42]) {
        if (this.supported.size && !this.supported.has(pid)) continue;
        try {
          const r = await this.query('02' + hex2(pid) + '00');
          for (const h in r.ecus) for (const p of r.ecus[h]) if (p[0] === 0x42 && p[1] === pid && values[pid] === undefined) {
            const v = decodePid(pid, p.slice(3)); if (v !== null) values[pid] = v;
          }
        } catch (e) { /* bỏ qua */ }
      }
      return { dtc, values };
    }
    async readVehicleInfo() {
      const info = {};
      try { const r = await this.query('0902', 8000); for (const h in r.ecus) { const v = decodeVinPayloads(r.ecus[h], this.proto); if (v.length >= 11) { info.vin = v; break; } } } catch (e) {}
      try { const r = await this.query('0904', 8000); const a = []; for (const h in r.ecus) { const v = decodeAsciiPayloads(r.ecus[h], 0x49, 0x04); if (v) a.push(v); } info.calid = a.join(', '); } catch (e) {}
      try { const r = await this.query('090A', 8000); const a = []; for (const h in r.ecus) { const v = decodeAsciiPayloads(r.ecus[h], 0x49, 0x0A); if (v) a.push(h + ': ' + v); } info.ecuNames = a; } catch (e) {}
      try {
        const r = await this.query('011C51'.substr(0, this.multiOk && isCan(this.proto) ? 6 : 4));
        for (const h in r.ecus) for (const p of r.ecus[h]) { const m = splitMulti(p, 0x41); if (m[0x1C]) info.obdStd = OBD_STD[m[0x1C][0]] || ('Mã ' + m[0x1C][0]); if (m[0x51]) info.fuel = FUEL[m[0x51][0]] || ('Mã ' + m[0x51][0]); }
      } catch (e) {}
      return info;
    }
  }

  // ---------------------------------------------------------------- xe mô phỏng
  class SimCar {
    constructor() {
      this.echo = true; this.headers = false; this.spaces = true; this.lf = true; this.proto = '0'; this.connected = false;
      this.t0 = Date.now(); this.onData = null;
      this.stored = ['P0301', 'P0171']; this.pending = ['P0420']; this.permanent = ['P0301'];
      this.freeze = { dtc: 'P0301', 0x04: 46, 0x05: 88, 0x0C: 1830, 0x0D: 42, 0x0F: 34, 0x11: 18 };
      const v = 'MR0EX3CD0E0123456'; this.vin = v.slice(0, 8) + vinCheckDigit(v) + v.slice(9);
      this.distSinceClear = 1240; this.milDist = 86;
      this.txHeader = '7DF';
      // các hộp có mặt trên "xe mô phỏng" và lỗi UDS của chúng (mã 3 byte: 2 byte chuẩn + loại hư)
      this.udsEcus = {
        '7E0': { resp: '7E8', session: 1, dtcs: [[0x03, 0x01, 0x08], [0x01, 0x71, 0x04]] }, // động cơ: P030108, P017104
        '7E2': { resp: '7EA', session: 1, dtcs: [[0x40, 0x35, 0x11]] }, // ABS: C003511
        '7E3': { resp: '7EB', session: 1, dtcs: [] }, // túi khí: không lỗi
        '7E5': { resp: '7ED', session: 1, dtcs: [] }, // đồng hồ
      };
    }
    name() { return 'Xe mô phỏng'; }
    udsRespond(hdr, b) {
      const ecu = this.udsEcus[hdr];
      if (!ecu) return []; // hộp không có mặt -> im lặng
      const R = ecu.resp, mode = b[0];
      const neg = nrc => [this.single(R, [0x7F, mode, nrc])];
      if (mode === 0x10) { ecu.session = b[1]; return [this.single(R, [0x50, b[1], 0x00, 0x32, 0x01, 0xF4])]; }
      if (mode === 0x3E) return [this.single(R, [0x7E, b[1] || 0])];
      if (mode === 0x11) return [this.single(R, [0x51, b[1] || 1])];
      if (mode === 0x14) { ecu.dtcs = []; return [this.single(R, [0x54])]; }
      if (mode === 0x19) {
        if (b[1] !== 0x02) return neg(0x12);
        const data = [0x59, 0x02, 0xFF];
        ecu.dtcs.forEach(d => data.push(d[0], d[1], d[2], 0x09));
        return data.length <= 7 ? [this.single(R, data)] : this.frames(R, data);
      }
      if (mode === 0x31) {
        if (ecu.session < 2 && ecu.session !== 3) return neg(0x7F); // cần phiên mở rộng
        return [this.single(R, [0x71, b[1], b[2], b[3], 0x00])];
      }
      if (mode === 0x22) return [this.single(R, [0x62, b[1], b[2], 0x00, 0x00])];
      if (mode === 0x2E) { if (ecu.session < 2 && ecu.session !== 3) return neg(0x7F); return [this.single(R, [0x6E, b[1], b[2]])]; }
      if (mode === 0x27) return neg(0x33); // cần mã bảo mật hãng
      return neg(0x11);
    }
    async connect() { this.connected = true; }
    async close() { this.connected = false; }
    state() {
      const t = (Date.now() - this.t0) / 1000;
      const drive = (Math.sin(t / 9) + 1) / 2; // 0..1
      const rpm = 780 + drive * 2600 + Math.sin(t * 3) * 40;
      const speed = Math.max(0, drive * 95 - 8);
      const thr = 12 + drive * 45;
      return { rpm, speed, thr, load: 18 + drive * 55, ect: Math.min(91, 40 + t * 1.5), iat: 33, maf: 2.5 + drive * 38,
        map: 32 + drive * 60, fuel: 63, volt: 14.1 - drive * 0.2, adv: 8 + drive * 18, stft: Math.sin(t) * 4, ltft: 7.8,
        o2: 0.45 + Math.sin(t * 5) * 0.4, runtime: t + 300, oil: Math.min(96, 35 + t * 1.2), amb: 31 };
    }
    pidBytes(pid) {
      const s = this.state(); const u8 = v => Math.max(0, Math.min(255, Math.round(v)));
      const u16 = v => { v = Math.max(0, Math.min(65535, Math.round(v))); return [v >> 8, v & 255]; };
      const pct = v => u8(v * 255 / 100), trim = v => u8(v * 128 / 100 + 128);
      switch (pid) {
        case 0x00: return [0xBE, 0x3F, 0xB8, 0x13];
        case 0x20: return [0xA0, 0x17, 0xB0, 0x11];
        case 0x40: return [0xFE, 0xDC, 0x80, 0x15];
        case 0x60: return [0x00, 0x00, 0x00, 0x00];
        case 0x01: { const n = this.stored.length; return [(n ? 0x80 : 0) | n, 0x07, 0xE5, n ? 0x81 : 0x01]; }
        case 0x03: return [0x02, 0x00];
        case 0x04: return [pct(s.load)];
        case 0x05: return [u8(s.ect + 40)];
        case 0x06: return [trim(s.stft)];
        case 0x07: return [trim(s.ltft)];
        case 0x0B: return [u8(s.map)];
        case 0x0C: return u16(s.rpm * 4);
        case 0x0D: return [u8(s.speed)];
        case 0x0E: return [u8((s.adv + 64) * 2)];
        case 0x0F: return [u8(s.iat + 40)];
        case 0x10: return u16(s.maf * 100);
        case 0x11: return [pct(s.thr)];
        case 0x13: return [0x03];
        case 0x14: return [u8(s.o2 * 200), 0x80];
        case 0x15: return [u8(0.7 * 200), 0xFF];
        case 0x1C: return [6];
        case 0x1F: return u16(s.runtime);
        case 0x21: return u16(this.stored.length ? this.milDist : 0);
        case 0x23: return u16(3800 + s.rpm);
        case 0x2C: return [pct(10)];
        case 0x2E: return [pct(0)];
        case 0x2F: return [pct(s.fuel)];
        case 0x30: return [27];
        case 0x31: return u16(this.distSinceClear);
        case 0x33: return [101];
        case 0x3C: return u16((480 + s.rpm / 20 + 40) * 10);
        case 0x41: return [0x00, 0x07, 0xE5, 0x01];
        case 0x42: return u16(s.volt * 1000);
        case 0x43: return u16(s.load * 255 / 100);
        case 0x44: return u16(32768);
        case 0x45: return [pct(s.thr - 10)];
        case 0x46: return [u8(s.amb + 40)];
        case 0x47: return [pct(s.thr + 2)];
        case 0x49: return [pct(s.thr * 0.9)];
        case 0x4A: return [pct(s.thr * 0.45)];
        case 0x4C: return [pct(s.thr)];
        case 0x4D: return u16(this.stored.length ? 95 : 0);
        case 0x4E: return u16(2380);
        case 0x51: return [1];
        case 0x5C: return [u8(s.oil + 40)];
        case 0x5E: return u16((0.7 + s.maf * 0.09) * 20);
        default: return null;
      }
    }
    supportedSet() {
      const sup = new Set();
      for (const base of [0, 0x20, 0x40, 0x60]) decodeSupported(base, this.pidBytes(base)).forEach(x => sup.add(x));
      return sup;
    }
    fmt(hdr, bytes) {
      const parts = [];
      if (this.headers) parts.push(hdr);
      bytes.forEach(b => parts.push(hex2(b)));
      return parts.join(this.spaces ? ' ' : '');
    }
    frames(hdr, payload) {
      const lines = [];
      if (payload.length <= 7) return [this.single(hdr, payload)];
      else {
        if (!this.headers) lines.push(payload.length.toString(16).toUpperCase().padStart(3, '0'));
        let seq = 0;
        const ff = [0x10 | (payload.length >> 8), payload.length & 255, ...payload.slice(0, 6)];
        lines.push((this.headers ? '' : '0: ') + this.fmt(hdr, this.headers ? ff : ff.slice(2)));
        for (let i = 6; i < payload.length; i += 7) {
          seq = (seq + 1) & 15;
          const chunk = payload.slice(i, i + 7); while (chunk.length < 7) chunk.push(0);
          lines.push((this.headers ? '' : seq.toString(16).toUpperCase() + ': ') + this.fmt(hdr, this.headers ? [0x20 | seq, ...chunk] : chunk));
        }
      }
      return lines;
    }
    single(hdr, payload) { // khung đơn, không đệm 00
      return this.fmt(hdr, this.headers ? [payload.length, ...payload] : payload);
    }
    respond(cmd) {
      const c = cmd.toUpperCase().replace(/\s+/g, '');
      if (!c) return '';
      if (c.startsWith('AT')) {
        const a = c.slice(2);
        if (a === 'Z' || a === 'WS') { this.echo = true; this.headers = false; this.spaces = true; return '\r\rELM327 v2.3'; }
        if (a === 'I') return 'ELM327 v2.3';
        if (a === '@1') return 'MachTech Auto SIM';
        if (a === 'RV') return (this.state().volt).toFixed(1) + 'V';
        if (/^E[01]$/.test(a)) { this.echo = a[1] === '1'; return 'OK'; }
        if (/^H[01]$/.test(a)) { this.headers = a[1] === '1'; return 'OK'; }
        if (/^S[01]$/.test(a)) { this.spaces = a[1] === '1'; return 'OK'; }
        if (/^L[01]$/.test(a)) { this.lf = a[1] === '1'; return 'OK'; }
        if (/^SP[0-9A-C]$/.test(a) || /^TP[0-9A-C]$/.test(a)) { this.proto = a[2] === '0' ? '0' : a[2]; return 'OK'; }
        if (a === 'DPN') return this.proto === '0' || this.proto === 'A6' ? 'A6' : this.proto;
        if (a === 'DP') return 'AUTO, ISO 15765-4 (CAN 11/500)';
        if (/^SH/.test(a)) { this.txHeader = a.slice(2); return 'OK'; }
        if (/^CRA/.test(a)) { this.rxFilter = a.length > 3 ? a.slice(3) : null; return 'OK'; }
        if (/^(AT[0-2]|ST..|D|PC|M[01]|CAF[01]|CFC[01]|AL|NL|R[01]|FC.*)$/.test(a)) return 'OK';
        return '?';
      }
      if (!/^[0-9A-F]+$/.test(c) || c.length % 2) return '?';
      let pre = '';
      if (this.proto === '0') { pre = 'SEARCHING...\r'; this.proto = 'A6'; }
      const b = hexToBytes(c); const mode = b[0];
      const E = '7E8', T = '7E9';
      const lines = [];
      // UDS (chẩn đoán hộp riêng) khi app đã đặt ATSH tới địa chỉ hộp
      if ([0x10, 0x11, 0x14, 0x19, 0x22, 0x27, 0x2E, 0x31, 0x3E].includes(mode)) {
        const u = this.udsRespond(this.txHeader || '7DF', b);
        return pre + (u.length ? u.join('\r') : 'NO DATA');
      }
      if (mode === 0x01) {
        const pids = b.slice(1);
        if (!pids.length) return pre + '?';
        const data = [0x41];
        for (const pid of pids) { const v = this.pidBytes(pid); if (v) data.push(pid, ...v); }
        if (data.length > 1) lines.push(...(data.length <= 7 ? [this.single(E, data)] : this.frames(E, data)));
        if (pids.length === 1 && pids[0] === 0x00) lines.push(this.single(T, [0x41, 0x00, 0x98, 0x18, 0x00, 0x01]));
      } else if (mode === 0x02) {
        const pid = b[1];
        if (pid === 0x02) lines.push(this.single(E, [0x42, 0x02, 0x00, ...(this.freeze ? dtcToBytes(this.freeze.dtc) : [0, 0])]));
        else if (pid === 0x00) lines.push(this.single(E, [0x42, 0x00, 0x00, 0x7F, 0xB8, 0x00, 0x00]));
        else if (this.freeze && this.freeze[pid] !== undefined) {
          const v = this.freeze[pid];
          const fake = { 0x04: [Math.round(v * 2.55)], 0x05: [v + 40], 0x0C: [(v * 4) >> 8, (v * 4) & 255], 0x0D: [v], 0x0F: [v + 40], 0x11: [Math.round(v * 2.55)] }[pid];
          if (fake) lines.push(this.single(E, [0x42, pid, 0x00, ...fake]));
        }
      } else if (mode === 0x03 || mode === 0x07 || mode === 0x0A) {
        const list = mode === 0x03 ? this.stored : mode === 0x07 ? this.pending : this.permanent;
        const data = [mode + 0x40, list.length]; list.forEach(code => data.push(...dtcToBytes(code)));
        lines.push(...(data.length <= 7 ? [this.single(E, data)] : this.frames(E, data)));
        lines.push(this.single(T, [mode + 0x40, 0]));
      } else if (mode === 0x04) {
        this.stored = []; this.pending = []; this.freeze = null; this.distSinceClear = 0;
        lines.push(this.single(E, [0x44])); lines.push(this.single(T, [0x44]));
      } else if (mode === 0x09) {
        const pid = b[1];
        const ascii = s => s.split('').map(ch => ch.charCodeAt(0));
        if (pid === 0x00) lines.push(this.single(E, [0x49, 0x00, 0x55, 0x40, 0x00, 0x00]));
        else if (pid === 0x02) lines.push(...this.frames(E, [0x49, 0x02, 0x01, ...ascii(this.vin)]));
        else if (pid === 0x04) lines.push(...this.frames(E, [0x49, 0x04, 0x01, ...ascii('MT8961A0000000000'.padEnd(16, '\0').slice(0, 16))]));
        else if (pid === 0x0A) { lines.push(...this.frames(E, [0x49, 0x0A, 0x01, ...ascii('ECM\0-EngineControl\0'.padEnd(20, '\0'))])); lines.push(...this.frames(T, [0x49, 0x0A, 0x01, ...ascii('TCM\0-TransmissionCtl'.padEnd(20, '\0'))])); }
      }
      if (!lines.length) return pre + 'NO DATA';
      return pre + lines.join('\r');
    }
    write(str) {
      const cmds = String(str).split('\r');
      for (const cmd of cmds) {
        if (!cmd.trim() && cmds.length > 1) continue;
        const delay = 25 + Math.random() * 30;
        setTimeout(() => {
          const out = (this.echo ? cmd + '\r' : '') + this.respond(cmd) + '\r\r>';
          if (this.onData) this.onData(out);
        }, delay);
      }
    }
  }

  // ---------------------------------------------------------------- kết nối BLE (Web Bluetooth)
  // các cặp kênh đã biết của ELM327 BLE: [service, notify, write]
  const BLE_KNOWN = [
    ['e7810a71-73ae-499d-8c15-faa9aef0c3f2', 'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f', 'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f'], // Vgate / IOS-Vlink
    ['0000fff0-0000-1000-8000-00805f9b34fb', '0000fff1-0000-1000-8000-00805f9b34fb', '0000fff2-0000-1000-8000-00805f9b34fb'],
    ['0000ffe0-0000-1000-8000-00805f9b34fb', '0000ffe1-0000-1000-8000-00805f9b34fb', '0000ffe1-0000-1000-8000-00805f9b34fb'],
    ['000018f0-0000-1000-8000-00805f9b34fb', '00002af0-0000-1000-8000-00805f9b34fb', '00002af1-0000-1000-8000-00805f9b34fb'],
    ['0000ffb0-0000-1000-8000-00805f9b34fb', '0000ffb2-0000-1000-8000-00805f9b34fb', '0000ffb2-0000-1000-8000-00805f9b34fb'],
    ['0000ae30-0000-1000-8000-00805f9b34fb', '0000ae02-0000-1000-8000-00805f9b34fb', '0000ae01-0000-1000-8000-00805f9b34fb'],
    ['6e400001-b5a3-f393-e0a9-e50e24dcca9e', '6e400003-b5a3-f393-e0a9-e50e24dcca9e', '6e400002-b5a3-f393-e0a9-e50e24dcca9e'], // Nordic UART
  ];
  const BLE_SERVICES = BLE_KNOWN.map(k => k[0]);
  const fullUuid = u => { u = String(u).toLowerCase(); if (/^[0-9a-f]{4}$/.test(u)) return '0000' + u + '-0000-1000-8000-00805f9b34fb'; if (/^[0-9a-f]{8}$/.test(u)) return u + '-0000-1000-8000-00805f9b34fb'; return u; };
  const errText = e => { if (!e) return 'lỗi không rõ'; const n = e.name && e.name !== 'Error' ? e.name + ': ' : ''; return n + (e.message || String(e)) + (e.code !== undefined && !String(e.message).includes(String(e.code)) ? ' (mã ' + e.code + ')' : ''); };
  const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('Quá thời gian: ' + what)), ms))]);
  class BleTransport {
    constructor(log) { this.onData = null; this.dev = null; this.tx = null; this.rx = null; this.label = 'Bluetooth BLE'; this.log = log || (() => {}); }
    name() { return this.dev ? (this.dev.name || 'ELM327 BLE') : 'Bluetooth BLE'; }
    async connect(onDisconnect) {
      if (!root.navigator || !navigator.bluetooth) throw new Error('Trình duyệt này không hỗ trợ Bluetooth. Trên iPhone hãy mở bằng app Bluefy; trên Android/máy tính dùng Chrome.');
      const L = this.log;
      try { this.dev = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: BLE_SERVICES }); }
      catch (e) { throw new Error('Chọn thiết bị: ' + errText(e)); }
      L('Thiết bị: ' + (this.dev.name || '(không tên)') + ' · id ' + (this.dev.id || ''));
      if (onDisconnect) this.dev.addEventListener('gattserverdisconnected', onDisconnect);
      let server;
      try { server = await withTimeout(this.dev.gatt.connect(), 15000, 'kết nối GATT'); }
      catch (e) { throw new Error('Kết nối GATT: ' + errText(e)); }
      // gom các cặp (notify, write) ứng viên: kênh đã biết trước, sau đó dò tổng quát
      const cands = [];
      const svcs = [];
      for (const u of BLE_SERVICES) {
        try { svcs.push(await withTimeout(server.getPrimaryService(u), 5000, 'service ' + u)); L('Có service ' + u.substr(0, 8)); } catch (e) { /* không có */ }
      }
      if (!svcs.length) {
        try { (await server.getPrimaryServices()).forEach(s => svcs.push(s)); } catch (e) { L('Không liệt kê được service: ' + errText(e)); }
      }
      for (const svc of svcs) {
        let chars = [];
        try { chars = await withTimeout(svc.getCharacteristics(), 5000, 'characteristics'); } catch (e) { L('Service ' + svc.uuid.substr(0, 8) + ': ' + errText(e)); continue; }
        L('Service ' + svc.uuid.substr(0, 8) + ': ' + chars.map(c => c.uuid.substr(0, 8) + '[' + ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'].filter(p => c.properties[p]).map(p => ({ read: 'r', write: 'w', writeWithoutResponse: 'W', notify: 'n', indicate: 'i' })[p]).join('') + ']').join(' '));
        const known = BLE_KNOWN.find(k => k[0] === fullUuid(svc.uuid));
        if (known) {
          const rx = chars.find(c => fullUuid(c.uuid) === known[1]), tx = chars.find(c => fullUuid(c.uuid) === known[2]);
          if (rx && tx) cands.push([svc, rx, tx]);
        }
        const rxs = chars.filter(c => c.properties.notify || c.properties.indicate);
        const txs = chars.filter(c => c.properties.write || c.properties.writeWithoutResponse);
        for (const rx of rxs) for (const tx of txs) if (!cands.some(c => c[1] === rx && c[2] === tx)) cands.push([svc, rx, tx]);
      }
      if (!cands.length) throw new Error('Không tìm thấy kênh dữ liệu ELM327 trên thiết bị "' + (this.dev.name || '') + '". Có thể đã chọn nhầm thiết bị.');
      const dec = new TextDecoder();
      const handler = ev => { const v = ev.target.value; this._emit(); if (this.onData) this.onData(dec.decode(new Uint8Array(v.buffer, v.byteOffset, v.byteLength))); };
      let lastErr = null;
      for (const [svc, rx, tx] of cands) {
        try {
          await withTimeout(rx.startNotifications(), 6000, 'bật nhận dữ liệu');
          rx.addEventListener('characteristicvaluechanged', handler);
          this.rx = rx; this.tx = tx; this.service = svc.uuid;
          L('Dùng kênh ' + svc.uuid.substr(0, 8) + ' nhận ' + rx.uuid.substr(0, 8) + ' gửi ' + tx.uuid.substr(0, 8));
          // thử gửi để chắc kênh đúng
          this.buf = ''; const got = new Promise(r => { this._probe = r; });
          await this.write('ATI\r');
          const ok = await Promise.race([got.then(() => true), new Promise(r => setTimeout(() => r(false), 2500))]);
          this._probe = null;
          if (ok) { L('ELM327 trả lời trên kênh này'); return; }
          L('Kênh này không trả lời, thử kênh khác');
          rx.removeEventListener('characteristicvaluechanged', handler);
          try { await rx.stopNotifications(); } catch (e) {}
        } catch (e) { lastErr = e; L('Kênh ' + rx.uuid.substr(0, 8) + '/' + tx.uuid.substr(0, 8) + ' lỗi: ' + errText(e)); }
      }
      if (this.rx && !lastErr) { L('Không kênh nào trả lời ATI, vẫn dùng kênh đầu'); const [svc, rx, tx] = cands[0]; this.rx = rx; this.tx = tx; try { await rx.startNotifications(); rx.addEventListener('characteristicvaluechanged', handler); } catch (e) {} return; }
      throw new Error('Không mở được kênh dữ liệu: ' + errText(lastErr));
    }
    _emit(s) { if (this._probe) { const p = this._probe; this._probe = null; p(); } }
    async write(str) {
      const enc = new TextEncoder().encode(str);
      for (let i = 0; i < enc.length; i += 20) {
        const chunk = enc.slice(i, i + 20);
        if (this.tx.properties.write && this.tx.writeValueWithResponse) await this.tx.writeValueWithResponse(chunk);
        else if (this.tx.properties.writeWithoutResponse && this.tx.writeValueWithoutResponse) await this.tx.writeValueWithoutResponse(chunk);
        else await this.tx.writeValue(chunk);
      }
    }
    async close() { try { if (this.dev && this.dev.gatt.connected) this.dev.gatt.disconnect(); } catch (e) {} }
  }

  // ---------------------------------------------------------------- cổng COM (Web Serial, máy tính)
  class SerialTransport {
    constructor(baud) { this.baud = baud || 38400; this.onData = null; this.port = null; }
    name() { return 'Cổng COM ' + this.baud; }
    async connect() {
      if (!root.navigator || !navigator.serial) throw new Error('Trình duyệt không hỗ trợ cổng COM. Dùng Chrome hoặc Edge trên máy tính.');
      this.port = await navigator.serial.requestPort();
      await this.port.open({ baudRate: this.baud });
      this.writer = this.port.writable.getWriter();
      const reader = this.port.readable.getReader(); this.reader = reader;
      const dec = new TextDecoder();
      (async () => { try { while (true) { const { value, done } = await reader.read(); if (done) break; if (this.onData) this.onData(dec.decode(value)); } } catch (e) {} })();
    }
    async write(str) { await this.writer.write(new TextEncoder().encode(str)); }
    async close() { try { await this.reader.cancel(); this.writer.releaseLock(); await this.port.close(); } catch (e) {} }
  }

  const api = { lang: 'vi', PID_EN, pidName, PIDS, PROTOCOLS, OBD_STD, FUEL, DTC_VI, hex2, hexToBytes, parseResponse, ecuName, dtcFromBytes, dtcToBytes, decodeDtcs,
    dtcDescribe, decodeVinPayloads, decodeAsciiPayloads, vinCheckDigit, vinInfo, decodeMonitorStatus, decodeSupported, splitMulti, decodePid,
    errText, Elm327, SimCar, BleTransport, SerialTransport, isCan };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OBD = api;
})(typeof window !== 'undefined' ? window : globalThis);
