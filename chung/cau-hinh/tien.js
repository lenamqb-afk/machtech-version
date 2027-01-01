MTAI.setup({
  id: 'tien', app: 'MachTech Tiện', appEn: 'MachTech Wood Lathe', mau: '#9a5a1c',
  gioiThieu: 'Hỏi về biên dạng, đường dao, thông số cắt hoặc G-code đang có.',
  gioiThieuEn: 'Ask about the profile, tool paths, cutting settings or the current G-code.',
  goiY: [['Thông số này có chạy an toàn không?', 'Are these settings safe to run?'], ['Làm sao tiện nhanh hơn mà vẫn đẹp?', 'How do I turn faster and keep a good finish?'], ['Giải thích cảnh báo đang hiện', 'Explain the warnings shown'], ['Cách vẽ DXF cho đúng', 'How should I draw the DXF?'], ['Giải thích đoạn G-code này', 'Explain this G-code']],
  huongDan: 'Phần mềm máy tiện gỗ CNC 2 dao. Dao 1 (X) phá, dao 2 (Z) tinh, trục Y chạy dọc phôi, phôi quay bằng trục A hoặc biến tần. Các thẻ: Tiện (Sản phẩm: chọn mẫu, Tạo từ mẫu, Mở DXF, bảng điểm Z và R; Phôi và dao; Máy), Tiện ren, Tiện xoắn. Cuối trang: ⚙ Tạo G-code, Tải .nc, Sao chép.\n' +
    'DXF: X = dọc phôi, Y = bán kính, vẽ cả hình hoặc nửa trên. Dao 2 lệch âm là nằm phía đầu phôi so với dao 1. X+ / Z+ là dao đi ra xa phôi. Luôn nhắc chạy thử không phôi hoặc nâng dao trước khi cắt thật.',
  duLieu: 'App gửi nội dung đang hiện trên màn hình: biên dạng, phôi, dao, thông số máy, cảnh báo và đoạn đầu G-code.',
  duLieuEn: 'The app sends what is shown on screen: profile, stock, tools, machine settings, warnings and the start of the G-code.',
  nguCanh: function () { var g = document.getElementById('gc'); return { manHinhDangMo: MTAI.manHinh(document.body, 14000), gcodeDoanDau: g ? g.textContent.slice(0, 6000) : '' }; }
});
