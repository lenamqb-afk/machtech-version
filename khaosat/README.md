# MachTech Khảo sát

Đo vẽ hiện trạng công trình trên điện thoại: chụp ảnh, kéo nét và kích thước lên ảnh, nhập số đo (gõ tay hoặc thước laser Bluetooth), app dựng lại hình đúng kích thước và xuất file AutoCAD (.dxf, R12, mm).

- iPhone: mở link bằng app **Bluefy** (Safari không có Bluetooth). Không cần thước vẫn dùng được (gõ số tay).
- Android / máy tính: Chrome hoặc Edge.
- Thước đọc được: Bosch GLM/PLR (BLE), Leica DISTO (BLE), Mileseey/Hersch/Suaoki (FFB0/FFB2 chữ "12.345m"), Stanley TLM99s, thước gửi số dạng chữ. Hãng khác (Xiaomi, DUKA, Hoto…): chế độ "Dạy app đọc số" tự tìm vị trí số trong gói tin.
- `khaosat-core.js`: dựng hình (bình phương tối thiểu, bắt ngang/dọc, cạnh xiên có số đo), xuất DXF, giải mã gói tin thước.
- Kiểm thử: `node khaosat/test/khaosat-core.test.js`

Hỗ trợ: 0911 337 373
