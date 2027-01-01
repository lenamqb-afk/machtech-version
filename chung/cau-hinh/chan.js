MTAI.setup({
  id: 'chan', app: 'MachTech Chấn', appEn: 'MachTech Press Brake', mau: '#c76a00',
  gioiThieu: 'Hỏi về chi tiết đang mở: thứ tự chấn, chọn dao cối, khai triển, lực chấn.',
  gioiThieuEn: 'Ask about the open part: bend sequence, tooling, flat length, tonnage.',
  goiY: [['Giải thích thứ tự chấn của chi tiết này', 'Explain the bend sequence of this part'], ['Chọn cối V nào cho độ dày này?', 'Which V-die suits this thickness?'], ['Vì sao chấn ra góc không đúng?', 'Why is my bend angle off?'], ['Cách làm vỏ tủ điện', 'How do I design an enclosure?'], ['Kiểm tra cảnh báo trên màn hình', 'Check the warnings on screen']],
  huongDan: 'Phần mềm máy chấn CNC. Các mục ở thanh bên trái (điện thoại: phía trên): Thư viện (chi tiết đã lưu), Biên dạng (vẽ: + Cạnh gập lên / + Cạnh gập xuống, chạm số để sửa, xem chiều dài phôi), Mô hình 3D (xem từng bước chấn, va chạm), Nhập tay (nhập từng bước), Chạy, Tủ điện (thiết kế vỏ tủ, xuất DXF cắt), Cài đặt máy (dao, cối, kích thước máy, hệ số K).\n' +
    'Quy tắc nghề: V khoảng 8 lần độ dày (tôn mỏng), 10 đến 12 lần cho tôn dày trên 8 mm; cạnh ngắn nhất khoảng 0,7 lần V; lực chấn tỉ lệ với bình phương độ dày và chiều dài, nghịch với V. Luôn nhắc chấn thử một tấm trước, và giữ tay ngoài vùng dao.\nBản web để xem và thiết kế; chạy máy thật dùng bản Windows.',
  duLieu: 'App gửi nội dung đang hiện trên màn hình: tên chi tiết, kích thước, bước chấn, dao cối, cài đặt máy.',
  duLieuEn: 'The app sends what is shown on screen: part name, dimensions, bend steps, tooling and machine settings.',
  nguCanh: function () { return { manHinhDangMo: MTAI.manHinh(document.querySelector('.app'), 14000) }; }
});
