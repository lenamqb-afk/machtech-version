# MachTech Auto – app native (Capacitor)

Đóng gói bản web MachTech Auto (`../auto`) thành **app native iOS / Android** để bán trên
App Store / Google Play. Vì app native không có Web Bluetooth, Bluetooth đi qua plugin
**@capacitor-community/bluetooth-le** (file `src/native-bridge.js`, gói bằng esbuild thành
`www/native-bridge.js`). Khi chạy native, app tự dùng cầu nối này thay cho Web Bluetooth;
bản web vẫn chạy như cũ.

## Build APK Android (tự động trên GitHub Actions)

Workflow `.github/workflows/android-build.yml`:
- Chạy tay: vào tab **Actions → Build MachTech Auto Android APK → Run workflow**.
- Hoặc tự chạy khi có thay đổi trong `auto-native/`.
- Kết quả: tải file **MachTech-Auto-Android-debug-apk** ở phần Artifacts, cài lên điện thoại
  Android để thử Bluetooth với ELM327 thật.

APK debug để **thử nội bộ**. Để đưa lên Google Play cần ký APK/AAB bằng keystore riêng
(sẽ bổ sung khi anh tạo tài khoản Google Play – 25 USD một lần).

## Build trên máy (tùy chọn)

```bash
cd auto-native
npm install
node assemble.mjs          # gom ../auto vào www/ + gói native-bridge
npx cap add android        # hoặc: npx cap add ios  (cần máy Mac + Xcode)
npx cap sync
npx cap open android       # mở Android Studio để chạy/thử
```

## iOS / App Store

- Cần **Apple Developer Program 99 USD/năm** (hiện chưa đăng ký) và một máy **Mac + Xcode**
  (hoặc GitHub Actions macOS) để build + nộp.
- Khi có tài khoản: `npx cap add ios`, mở bằng Xcode, ký bằng tài khoản Apple, nộp App Store Connect.
- Quyền Bluetooth đã khai trong plugin; cần thêm chuỗi mô tả `NSBluetoothAlwaysUsageDescription`
  trong Info.plist (sẽ thêm khi dựng iOS).

## Bản quyền

App native dùng chung hệ thống key với bản web (xem `../auto/license-server`). Cùng một
máy chủ key, không phải làm lại.

Hotline MachTech 0911337373.
