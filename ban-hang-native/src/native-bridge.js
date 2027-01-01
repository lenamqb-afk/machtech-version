/* Bán Hàng MachTech – cầu nối native (Android/iOS qua Capacitor).
   WebView không có Web Bluetooth, không mở được cổng TCP và không tải file như trình duyệt,
   nên app gọi các hàm dưới đây khi chạy trong app cài đặt. */
import { Capacitor } from '@capacitor/core';
import { BleClient } from '@capacitor-community/bluetooth-le';
import { TcpSocket, DataEncoding } from 'capacitor-tcp-socket';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';

const DV = ['000018f0-0000-1000-8000-00805f9b34fb', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb', '0000fee7-0000-1000-8000-00805f9b34fb', '0000ae30-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb', '0000ff80-0000-1000-8000-00805f9b34fb', '0000ae00-0000-1000-8000-00805f9b34fb'];
const UU = ['00002af1', 'bef8d6c9', '49535343-8841', '0000ff02', '0000ae01', '0000ffe1'];  // cổng ghi hay gặp
const sleep = ms => new Promise(r => setTimeout(r, ms));
function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }

const may = { dev: null, svc: null, chr: null, wwr: false, noi: false, mtu: 23, khoiTao: false };
async function khoiTao() { if (!may.khoiTao) { await BleClient.initialize({ androidNeverForLocation: false }); may.khoiTao = true; } }
async function ketNoi() {
  await BleClient.connect(may.dev.deviceId, () => { may.noi = false; });
  try { await BleClient.requestConnectionPriority?.(may.dev.deviceId, 1); } catch (e) {}
  try { may.mtu = (await BleClient.getMtu(may.dev.deviceId)) || 23; } catch (e) { may.mtu = 23; }
  const svs = await BleClient.getServices(may.dev.deviceId), ung = [];
  for (const s of svs) for (const c of s.characteristics || []) if (c.properties && (c.properties.write || c.properties.writeWithoutResponse)) ung.push([s, c]);
  if (!ung.length) throw new Error('Không tìm thấy cổng in trên thiết bị này.');
  ung.sort((a, b) => (UU.some(u => String(b[1].uuid).startsWith(u)) ? 1 : 0) - (UU.some(u => String(a[1].uuid).startsWith(u)) ? 1 : 0));
  may.svc = ung[0][0].uuid; may.chr = ung[0][1].uuid; may.wwr = !!ung[0][1].properties.writeWithoutResponse; may.noi = true;
}
window.NativePrinter = {
  async chon(moi) {
    await khoiTao();
    if (!may.dev || moi) {
      if (may.dev && may.noi) { try { await BleClient.disconnect(may.dev.deviceId); } catch (e) {} may.noi = false; }
      may.dev = await BleClient.requestDevice({ optionalServices: DV });
    }
    if (!may.noi) await ketNoi();
    return may.dev.name || 'Máy in Bluetooth';
  },
  async ghi(bytes) {
    if (!may.noi) await this.chon(false);
    const n = Math.max(20, Math.min(may.wwr ? 240 : 500, may.mtu - 3));
    for (let i = 0; i < bytes.length; i += n) {
      const p = bytes.slice(i, i + n), dv = new DataView(p.buffer, p.byteOffset, p.byteLength);
      if (may.wwr) { await BleClient.writeWithoutResponse(may.dev.deviceId, may.svc, may.chr, dv); if ((i / n) % 8 === 7) await sleep(15); }
      else await BleClient.write(may.dev.deviceId, may.svc, may.chr, dv);
    }
  },
  daNoi() { return may.noi; }
};
window.NativeTcp = {
  async gui(ip, port, bytes) {
    const { client } = await TcpSocket.connect({ ipAddress: ip, port: +port || 9100, timeout: 6 });
    try { for (let i = 0; i < bytes.length; i += 16384) await TcpSocket.send({ client, data: b64(bytes.subarray(i, i + 16384)), encoding: DataEncoding.BASE64 }); await sleep(300); }
    finally { try { await TcpSocket.disconnect({ client }); } catch (e) {} }
  }
};
/* Lưu file tạm rồi mở hộp chia sẻ (Zalo, Drive, Lưu vào máy…). data = base64 */
window.NativeShare = async function ({ data, ten, text }) {
  if (data) {
    const r = await Filesystem.writeFile({ path: ten, data, directory: Directory.Cache });
    return Share.share({ files: [r.uri], text: text || undefined, title: ten, dialogTitle: 'Gửi / lưu file' });
  }
  return Share.share({ text });
};
window.MT_NATIVE = true;
window.MT_NATIVE_OS = Capacitor.getPlatform();  // 'android' | 'ios'
