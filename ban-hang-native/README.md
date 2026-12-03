# Bán Hàng MachTech – app Android

Vỏ app Capacitor 7 bọc bản web `../ban-hang`. Thêm in Bluetooth (BLE) và in WiFi (cổng 9100) bằng plugin native, chia sẻ file qua hộp chia sẻ Android.

Build trên GitHub Actions: `.github/workflows/ban-hang-android.yml` tạo `app-release-unsigned.apk`.
APK được ký bằng khóa riêng của MachTech ngoài repo (không đưa khóa lên GitHub). Giữ đúng một khóa để cài bản mới đè bản cũ mà không mất dữ liệu.
