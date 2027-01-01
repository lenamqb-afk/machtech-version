MTAI.setup({
  id: 'thephinh', app: 'MachTech Thép hình', appEn: 'MachTech Profile Cutting', mau: '#b4481e',
  gioiThieu: 'Hỏi về phôi, đường cắt, xếp cây, G-code hoặc thông số plasma, laser.',
  gioiThieuEn: 'Ask about the stock, cuts, nesting, G-code or plasma and laser settings.',
  goiY: [['Giải thích các đường cắt đang có', 'Explain the current cuts'], ['Kiểm tra cảnh báo và cách sửa', 'Check the warnings and how to fix them'], ['Tốc độ cắt và khe cắt này có hợp lý không?', 'Are this cutting speed and kerf reasonable?'], ['Cách nhập file STEP rồi xếp cây phôi', 'How do I import STEP files and nest them?'], ['Giải thích đoạn G-code này', 'Explain this G-code']],
  huongDan: 'Phần mềm cắt thép hình plasma / laser 5 trục: Y dọc phôi, X ngang, Z lên xuống, A quay phôi, B nghiêng mỏ dọc phôi. Bên trái: loại phôi (hộp, ống, U, I, L), kích thước, thông số cắt. Giữa: các thẻ 3D (có Mô phỏng máy), Bản trải phẳng, Xếp cây phôi, G-code. Bên phải: thêm Cắt đầu, Cắt cuối, Cắt giao ống, Lỗ tròn, Lỗ ô van / chữ nhật, Nhập DXF, Mũi V (ngàm), Lỗ giao ống, Rãnh ngàm V; đổi thứ tự bằng ▲ ▼. Trên cùng: Nhập STEP, Lô mẫu, Lô mới.\n' +
    'Điểm 0: Y0 = mặt chặn đầu thanh, X0 Z0 = tâm mâm cặp, A0 = mặt 1 hướng lên. Thông số cắt phụ thuộc nguồn plasma / laser thật: nhắc cắt thử trên thanh ngắn trước.',
  duLieu: 'App gửi nội dung đang hiện trên màn hình: phôi, thông số cắt, danh sách đường cắt, cảnh báo và đoạn đầu G-code.',
  duLieuEn: 'The app sends what is shown on screen: stock, cutting settings, cut list, warnings and the start of the G-code.',
  nguCanh: function () { var g = document.getElementById('gcode'); return { manHinhDangMo: MTAI.manHinh(document.querySelector('.app'), 14000), gcodeDoanDau: g ? g.value.slice(0, 6000) : '' }; }
});
