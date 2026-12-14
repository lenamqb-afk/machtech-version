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

## 2.0.3 – sửa lỗi không có cảnh báo
- Máy chủ OpenStreetMap (Overpass) hay lỗi: overpass-api.de trả 406/502, private.coffee trả trang lỗi kèm mã 200. Nay gọi song song mail.ru, kumi.systems, overpass-api.de, private.coffee và lấy kết quả hợp lệ đến trước; báo khi tất cả đều bận.
- Chạy tự do có thêm cảnh báo đèn giao thông.

## 2.0.2 – màn hình đi kèm
- Sau khi bấm 🚘 và chọn app bản đồ, điện thoại chuyển sang màn hình cảnh báo chữ to: tốc độ, biển giới hạn, camera, đèn giao thông, trạm thu phí… theo lộ trình. Tự giữ màn hình sáng, chỉ đọc cảnh báo (không đọc chỉ đường để khỏi trùng với app bản đồ trên xe). Nút Bản đồ quay về dẫn đường đầy đủ, nút Thoát kết thúc.

## 2.0.1 – mở trên màn hình xe
- Nút 🚘 trong ngăn xem tuyến: mở lộ trình đang xem trong Google Maps (giữ điểm dừng, chế độ ô tô/xe máy/đi bộ) hoặc Apple Maps (chỉ điểm đến), để hiện trên CarPlay / Android Auto.

## 2.0.0 – giao diện mới
- Giao diện làm lại: thanh tìm kiếm + nút nhanh (Nhà, Cơ quan, Đã lưu, Cây xăng, Trạm dừng), ngăn xem tuyến vuốt từ dưới, thẻ rẽ xanh lớn, đồng hồ tốc độ tròn kèm biển giới hạn, thanh dưới có giờ đến nơi.
- Cảnh báo mới dọc tuyến (OpenStreetMap): trạm thu phí, giao cắt đường sắt, sắp vào hầm, trạm dừng nghỉ. Dải cảnh báo có thanh đếm khoảng cách.
- Chạy tự do: chưa chọn điểm đến vẫn báo camera, giới hạn tốc độ, trạm thu phí, đường sắt quanh xe (bán kính ~2 km).
- Chỉ dẫn làn đường ở nút giao (dữ liệu làn của OSRM/OpenStreetMap; tuyến Vietmap được ghép làn từ OSRM).
- Tìm bằng giọng nói (micro), chế độ HUD chiếu kính lái (lật gương), tự chuyển bản đồ ban đêm 18h–6h.
- Cài đặt mới: bật/tắt từng loại cảnh báo, chạy tự do, chỉ dẫn làn, HUD lật gương, tự đổi ngày/đêm.
- Cài đặt chia mục (Bản đồ & hiển thị, Âm thanh, Cảnh báo, Dẫn đường & tìm kiếm, Bản quyền). Thêm: nền Tự động/Ngày/Đêm, độ mượt (Thấp/Trung bình/Cao), tự thu phóng thông minh, biểu tượng xe (mũi tên/ô tô/xe máy) và cỡ, 3 kiểu đồng hồ tốc độ, viền đỏ khi quá tốc, thanh làn Lớn/Gọn, tên đường (chỉ tên/đầy đủ địa chỉ), cảnh báo Smart (3 cảnh báo gần nhất) / Classic, ẩn hiện camera trên bản đồ.
- Ô danh mục tìm quanh đây (OpenStreetMap + Vietmap): cây xăng, trạm sạc, ATM, nhà hàng, cafe, đỗ xe, bệnh viện, nhà thuốc, sửa xe, rửa xe, vá lốp, cứu hộ, trạm dừng, khách sạn, vệ sinh.
- Nút Xem lộ trình (khi đang dẫn đường và ở ngăn xem tuyến): thu bản đồ thấy cả đoạn còn lại, danh sách các bước rẽ xen camera, thu phí, đường sắt, hầm, trạm dừng kèm khoảng cách; chạm một dòng để xem chỗ đó, bấm lại hoặc "Về giữa" để bám theo xe.
- Thẻ địa điểm (Xem lộ trình, Bắt đầu, Lưu, Chia sẻ, mở lại bằng link ?to=vĩ độ,kinh độ&n=tên). Màn xem lộ trình: điểm đi/điểm đến, đảo chiều, thêm tối đa 3 điểm dừng, so sánh tối đa 3 tuyến (ô tô, tuyến phụ lấy từ OSRM), nhãn thời gian/km trên tuyến.
- Báo sự cố trên đường: kẹt xe, tai nạn, thi công, vật cản, đường ngập, sai tốc độ, camera. Gửi lên máy chủ Apps Script (action `ev`, đọc `?a=evs`), tự hết hạn; cảnh báo cho người đi sau. Cần dán Code.gs mới và triển khai Phiên bản mới.
