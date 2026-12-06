# MachTech Dẫn Đường (PWA)

App dẫn đường bản đồ 3D chạy trên trình duyệt điện thoại, chỉ dùng dịch vụ miễn phí:
- Bản đồ + nhà 3D: OpenFreeMap (dữ liệu OpenStreetMap), MapLibre GL JS 5.6
- Vệ tinh: Esri World Imagery
- Tìm đường: OSRM công khai (ô tô, có tốc độ giới hạn), Valhalla FOSSGIS (xe máy), routing.openstreetmap.de (đi bộ)
- Tìm địa điểm: Photon (komoot) + Nominatim
- Thời tiết: Open-Meteo
- Giọng nói: Web Speech API, giọng vi-VN có sẵn trên máy

Các máy chủ công khai miễn phí có giới hạn lượt dùng, hợp cho dùng thử/ít người. Khi bán cho nhiều người nên tự dựng OSRM/Valhalla + tile.

## 1.1.0
- Cảnh báo tốc độ (bíp, giọng, nháy đỏ), báo trước biển giới hạn mới, giới hạn mặc định, xe máy tối đa 70.
- Camera phạt nguội, đèn giao thông, biển/đoạn cấm vượt lấy từ OpenStreetMap qua Overpass (miễn phí); người dùng tự thêm camera, gửi/nhập danh sách.
- Cài đặt giọng đọc: chọn giọng, tốc độ, cao độ, âm lượng, chuông, nghe thử.
- Bản quyền: dùng thử 7 ngày, key ECDSA gắn mã máy (mã app 0x44). Khoá bí mật + công cụ tạo key KHÔNG để trong repo.

## 1.2.0
- Tìm địa chỉ: Photon (giới hạn trong VN) + Nominatim chạy song song, tự thử lại bỏ số nhà / bỏ dấu, báo rõ lỗi mạng hay không có dữ liệu; nút Tìm; khoá Goong tuỳ chọn.
- Camera: hiện số camera/đèn dọc tuyến và trạng thái tải; máy chủ camera chung (may-chu-camera-Code.gs, Google Apps Script) để mọi người cùng góp.

## Giọng miễn phí Piper (1.5.0)
Cài đặt › Giọng đọc › Nguồn giọng = "Giọng miễn phí Piper". Lần đầu tải ~63 MB (mô hình vi_VN-vais1000-medium từ Hugging Face rhasspy/piper-voices, giấy phép CC BY 4.0) + bộ phiên âm espeak (~18 MB, jsDelivr) + onnxruntime-web 1.18.0, lưu trong Cache Storage `dd_piper`. Sau đó đọc hoàn toàn trên máy, không cần mạng. Câu đã đọc lưu trong IndexedDB `dd_tts`. `vendor/piper-phonemize.js` lấy từ @diffusionstudio/vits-web 1.0.3 (MIT).
