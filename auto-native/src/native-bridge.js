/* MachTech Auto – cầu nối Bluetooth native cho app Capacitor (iOS/Android).
   App native không có Web Bluetooth, nên dùng plugin @capacitor-community/bluetooth-le.
   File này được esbuild gói thành www/native-bridge.js và chỉ nạp khi chạy trong app native. */
import { BleClient } from '@capacitor-community/bluetooth-le';

const BLE_KNOWN = [
  ['e7810a71-73ae-499d-8c15-faa9aef0c3f2', 'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f', 'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f'],
  ['0000fff0-0000-1000-8000-00805f9b34fb', '0000fff1-0000-1000-8000-00805f9b34fb', '0000fff2-0000-1000-8000-00805f9b34fb'],
  ['0000ffe0-0000-1000-8000-00805f9b34fb', '0000ffe1-0000-1000-8000-00805f9b34fb', '0000ffe1-0000-1000-8000-00805f9b34fb'],
  ['000018f0-0000-1000-8000-00805f9b34fb', '00002af0-0000-1000-8000-00805f9b34fb', '00002af1-0000-1000-8000-00805f9b34fb'],
  ['0000ffb0-0000-1000-8000-00805f9b34fb', '0000ffb2-0000-1000-8000-00805f9b34fb', '0000ffb2-0000-1000-8000-00805f9b34fb'],
  ['0000ae30-0000-1000-8000-00805f9b34fb', '0000ae02-0000-1000-8000-00805f9b34fb', '0000ae01-0000-1000-8000-00805f9b34fb'],
  ['6e400001-b5a3-f393-e0a9-e50e24dcca9e', '6e400003-b5a3-f393-e0a9-e50e24dcca9e', '6e400002-b5a3-f393-e0a9-e50e24dcca9e'],
];
const BLE_SERVICES = BLE_KNOWN.map(k => k[0]);
const full = u => { u = String(u).toLowerCase(); if (/^[0-9a-f]{4}$/.test(u)) return '0000' + u + '-0000-1000-8000-00805f9b34fb'; if (/^[0-9a-f]{8}$/.test(u)) return u + '-0000-1000-8000-00805f9b34fb'; return u; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

class NativeBleTransport {
  constructor(log) { this.onData = null; this.log = log || (() => {}); this.deviceId = null; this.dev = null; this.svc = null; this.rx = null; this.tx = null; this.txWwr = false; this.label = 'Bluetooth BLE'; }
  name() { return this.dev ? (this.dev.name || 'ELM327 BLE') : 'Bluetooth BLE'; }
  async connect(onDisconnect) {
    const L = this.log;
    await BleClient.initialize({ androidNeverForLocation: true });
    try { this.dev = await BleClient.requestDevice({ optionalServices: BLE_SERVICES }); }
    catch (e) { throw new Error('Chọn thiết bị: ' + (e && e.message || e)); }
    this.deviceId = this.dev.deviceId;
    L('Thiết bị: ' + (this.dev.name || '(không tên)'));
    await BleClient.connect(this.deviceId, () => { if (onDisconnect) onDisconnect(); });
    let services = [];
    try { services = await BleClient.getServices(this.deviceId); } catch (e) { L('Không đọc được service: ' + (e && e.message || e)); }
    const cands = [];
    for (const s of services) {
      const chars = s.characteristics || [];
      L('Service ' + String(s.uuid).slice(0, 8) + ': ' + chars.map(c => String(c.uuid).slice(0, 8) + '[' + ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'].filter(p => c.properties && c.properties[p]).map(p => ({ read: 'r', write: 'w', writeWithoutResponse: 'W', notify: 'n', indicate: 'i' })[p]).join('') + ']').join(' '));
      const known = BLE_KNOWN.find(k => full(k[0]) === full(s.uuid));
      if (known) { const rx = chars.find(c => full(c.uuid) === full(known[1])); const tx = chars.find(c => full(c.uuid) === full(known[2])); if (rx && tx) cands.push([s, rx, tx]); }
      const rxs = chars.filter(c => c.properties && (c.properties.notify || c.properties.indicate));
      const txs = chars.filter(c => c.properties && (c.properties.write || c.properties.writeWithoutResponse));
      for (const rx of rxs) for (const tx of txs) if (!cands.some(c => c[1] === rx && c[2] === tx)) cands.push([s, rx, tx]);
    }
    if (!cands.length) throw new Error('Không tìm thấy kênh dữ liệu ELM327 trên thiết bị này.');
    const dec = new TextDecoder();
    let lastErr = null;
    for (const [s, rx, tx] of cands) {
      try {
        const got = new Promise(r => { this._probe = r; });
        await BleClient.startNotifications(this.deviceId, s.uuid, rx.uuid, value => {
          if (this._probe) { const p = this._probe; this._probe = null; p(); }
          if (this.onData) this.onData(dec.decode(value));
        });
        this.svc = s.uuid; this.rx = rx.uuid; this.tx = tx.uuid;
        this.txWwr = !!(tx.properties.writeWithoutResponse && !tx.properties.write);
        L('Dùng kênh ' + String(s.uuid).slice(0, 8) + ' nhận ' + String(rx.uuid).slice(0, 8) + ' gửi ' + String(tx.uuid).slice(0, 8));
        await this.write('ATI\r');
        const ok = await Promise.race([got.then(() => true), sleep(2500).then(() => false)]);
        this._probe = null;
        if (ok) { L('ELM327 trả lời trên kênh này'); return; }
        L('Kênh này không trả lời, thử kênh khác');
        try { await BleClient.stopNotifications(this.deviceId, s.uuid, rx.uuid); } catch (e) {}
      } catch (e) { lastErr = e; L('Kênh lỗi: ' + (e && e.message || e)); }
    }
    if (this.rx) { L('Không kênh nào trả lời ATI, vẫn dùng kênh đầu'); return; }
    throw new Error('Không mở được kênh dữ liệu BLE: ' + (lastErr && lastErr.message || lastErr || ''));
  }
  async write(str) {
    const enc = new TextEncoder().encode(str);
    for (let i = 0; i < enc.length; i += 20) {
      const chunk = enc.slice(i, i + 20);
      const dv = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength);
      if (this.txWwr) await BleClient.writeWithoutResponse(this.deviceId, this.svc, this.tx, dv);
      else await BleClient.write(this.deviceId, this.svc, this.tx, dv);
    }
  }
  async close() { try { if (this.deviceId) await BleClient.disconnect(this.deviceId); } catch (e) {} }
}

window.NativeBleTransport = NativeBleTransport;
window.MT_NATIVE = true;
