# MachTech Khảo sát

Đo vẽ hiện trạng công trình trên điện thoại: chụp ảnh, kéo nét và kích thước lên ảnh, nhập số đo (gõ tay hoặc thước laser Bluetooth), app dựng lại hình đúng kích thước và xuất file AutoCAD (.dxf, R12, mm).

- iPhone: mở link bằng app **Bluefy** (Safari không có Bluetooth). Không cần thước vẫn dùng được (gõ số tay).
- Android / máy tính: Chrome hoặc Edge.
- Thước đọc được: Bosch GLM/PLR (BLE), Leica DISTO (BLE), Mileseey/Hersch/Suaoki (FFB0/FFB2 chữ "12.345m"), Stanley TLM99s, thước gửi số dạng chữ. Hãng khác (Xiaomi, DUKA, Hoto…): chế độ "Dạy app đọc số" tự tìm vị trí số trong gói tin.
- `khaosat-core.js`: dựng hình (bình phương tối thiểu, bắt ngang/dọc, cạnh xiên có số đo), xuất DXF, giải mã gói tin thước.
- `thietke-core.js`, `thietke.js` (1.7.0): tab TK Cửa, TK Nội thất, TK Điện nước, Vật tư trong màn công trình. Lấy ảnh, rộng × cao và 4 góc từ nét đo của trang khảo sát; bảng cắt, xếp cây 6 m, phiếu kính, tem QR, PDF bản vẽ, 3D. Dữ liệu lưu trong công trình (`CT.tk`), đi kèm file sao lưu. PDF, 3D, tem cần mạng lần đầu để tải thư viện.
- Vật tư (1.7.1): 5 phần Tổng hợp · Sắt · Kính · Ván · Phụ kiện & điện nước, mỗi phần xuất PDF/CSV riêng. Phiếu đặt kính gửi nhà máy. Ván: bóc tách thùng, cánh, hộc kéo, nẹp chỉ; xếp tấm 1220 × 2440 (đổi được khổ, mạch cưa, viền).
- Kiểm thử: `node khaosat/test/khaosat-core.test.js` và `node khaosat/test/thietke-core.test.js`

- Đọc ảnh có ghi kích thước (đường kích thước xanh, nhãn số, chấm vàng góc, ghi chú vàng kiểu "Cửa mở 30*60"): tự ghi thành nét đo của trang và nạp vào thiết kế. Đọc chữ bằng Tesseract.js ngay trên máy (cần mạng lần đầu).
- `tao-key.html`: trang tạo key kích hoạt cho người bán. Nạp file khóa bí mật một lần trên máy (khóa chỉ lưu trên trình duyệt, không có trong repo), nhập mã máy khách, chọn hạn. App 1.7.0 nhận key của cả khóa cũ và khóa mới.

Hỗ trợ: 0911 337 373
