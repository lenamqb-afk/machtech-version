// Lớp nối cho bản app Android (Capacitor).
// - navigator.bluetooth: giả lập đúng phần Web Bluetooth mà LaserBle (khaosat-core.js) dùng, chạy bằng plugin BLE gốc.
// - window.ksNativeFile: lưu file xuất (DXF/CSV/JSON/ảnh) rồi mở bảng Chia sẻ của Android.
import { Capacitor } from '@capacitor/core';
import { BleClient } from '@capacitor-community/bluetooth-le';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const native = Capacitor.isNativePlatform();

function toDataView(v) {
  if (v instanceof DataView) return v;
  if (v instanceof ArrayBuffer) return new DataView(v);
  if (ArrayBuffer.isView(v)) return new DataView(v.buffer, v.byteOffset, v.byteLength);
  return new DataView(new Uint8Array(v).buffer);
}
const lower = u => String(u).toLowerCase();

class Emitter {
  constructor() { this._l = {}; }
  addEventListener(t, f) { (this._l[t] = this._l[t] || []).push(f); }
  removeEventListener(t, f) { this._l[t] = (this._l[t] || []).filter(x => x !== f); }
  _emit(t, ev) { (this._l[t] || []).slice().forEach(f => { try { f(ev); } catch (e) { console.error(e); } }); }
}

class Characteristic extends Emitter {
  constructor(dev, svc, c) { super(); this._dev = dev; this.service = svc; this.uuid = lower(c.uuid); this.properties = Object.assign({}, c.properties); this.value = null; }
  async startNotifications() {
    await BleClient.startNotifications(this._dev.id, this.service.uuid, this.uuid, dv => {
      this.value = dv; this._emit('characteristicvaluechanged', { target: this, currentTarget: this });
    });
    return this;
  }
  async stopNotifications() { await BleClient.stopNotifications(this._dev.id, this.service.uuid, this.uuid); return this; }
  async readValue() { this.value = await BleClient.read(this._dev.id, this.service.uuid, this.uuid); return this.value; }
  writeValueWithResponse(v) { return BleClient.write(this._dev.id, this.service.uuid, this.uuid, toDataView(v)); }
  writeValueWithoutResponse(v) { return BleClient.writeWithoutResponse(this._dev.id, this.service.uuid, this.uuid, toDataView(v)); }
  writeValue(v) { return this.properties.write || !this.properties.writeWithoutResponse ? this.writeValueWithResponse(v) : this.writeValueWithoutResponse(v); }
}

class Service {
  constructor(dev, s) { this.device = dev; this.uuid = lower(s.uuid); this.isPrimary = true; this._c = (s.characteristics || []).map(c => new Characteristic(dev, this, c)); }
  async getCharacteristics(u) { return u ? this._c.filter(c => c.uuid === lower(u)) : this._c.slice(); }
  async getCharacteristic(u) { const c = this._c.find(c => c.uuid === lower(u)); if (!c) throw new Error('Không có kênh ' + u); return c; }
}

class Gatt {
  constructor(dev) { this.device = dev; this.connected = false; this._s = null; }
  async connect() {
    await BleClient.connect(this.device.id, () => { this.connected = false; this.device._emit('gattserverdisconnected', { target: this.device }); });
    this.connected = true; this._s = null; return this;
  }
  disconnect() { this.connected = false; BleClient.disconnect(this.device.id).catch(() => { }); }
  async _list() { if (!this._s) this._s = (await BleClient.getServices(this.device.id)).map(s => new Service(this.device, s)); return this._s; }
  async getPrimaryServices(u) { const s = await this._list(); return u ? s.filter(x => x.uuid === lower(u)) : s; }
  async getPrimaryService(u) { const s = (await this._list()).find(x => x.uuid === lower(u)); if (!s) throw new Error('Không có service ' + u); return s; }
}

class Device extends Emitter {
  constructor(d) { super(); this.id = d.deviceId; this.name = d.name || ''; this.gatt = new Gatt(this); }
}

let ready = null;
const bluetooth = {
  async getAvailability() { try { await (ready = ready || BleClient.initialize({ androidNeverForLocation: true })); return await BleClient.isEnabled(); } catch (e) { return false; } },
  async requestDevice() {
    try { await (ready = ready || BleClient.initialize({ androidNeverForLocation: true })); }
    catch (e) { ready = null; throw new Error('Chưa cho phép Bluetooth: ' + (e.message || e)); }
    if (!(await BleClient.isEnabled())) {
      try { await BleClient.requestEnable(); } catch (e) { }
      if (!(await BleClient.isEnabled())) throw new Error('Bluetooth đang tắt, hãy bật Bluetooth rồi thử lại');
    }
    // Không lọc theo service: hiện mọi thiết bị BLE quanh đây, giống acceptAllDevices
    const d = await BleClient.requestDevice({});
    return new Device(d);
  }
};

async function blobBase64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}
async function ksNativeFile(blob, ten) {
  const path = 'xuat/' + ten;
  const r = await Filesystem.writeFile({ path, data: await blobBase64(blob), directory: Directory.Cache, recursive: true });
  try { await Share.share({ title: ten, files: [r.uri], dialogTitle: 'Gửi ' + ten }); }
  catch (e) { if (!/cancel/i.test(String(e && (e.message || e)))) throw e; }
}

if (native) {
  try { Object.defineProperty(navigator, 'bluetooth', { value: bluetooth, configurable: true }); } catch (e) { window.ksBluetooth = bluetooth; }
  window.ksNativeFile = ksNativeFile;
  window.KS_APP = { platform: Capacitor.getPlatform() };
}
