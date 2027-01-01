MTAI.setup({
  id: 'danduong', app: 'MachTech Dẫn Đường', appEn: 'MachTech Navigation', mau: '#1f6feb',
  gioiThieu: 'Hỏi đường đi, chỗ dừng nghỉ, luật tốc độ hoặc cách dùng app. Chỉ hỏi khi xe đã dừng.',
  gioiThieuEn: 'Ask about your trip, rest stops, speed limits or how to use the app. Only ask while the vehicle is stopped.',
  goiY: [['Lộ trình này qua những đường nào, đi bao lâu?', 'Which roads does this route use and how long does it take?'], ['Gợi ý chỗ dừng nghỉ, ăn uống', 'Suggest places to rest and eat'], ['Tốc độ tối đa của ô tô, xe máy trong khu dân cư?', 'Speed limits for cars and motorbikes in built-up areas?'],
    ['Làm sao để app đọc giọng hay hơn?', 'How do I get a better voice?'], ['Cách thêm camera của tôi', 'How do I add my own camera?']],
  huongDan: 'App dẫn đường có bản đồ, giọng đọc tiếng Việt, cảnh báo camera và tốc độ.\n' +
    '- Tìm đường: gõ vào ô "Bạn muốn đi đâu?", hoặc giữ ngón tay trên bản đồ để chọn điểm, rồi bấm Xem lộ trình hoặc Bắt đầu. Thêm điểm dừng, đảo chiều, chọn lộ trình khác ở thẻ điểm đi / điểm đến.\n' +
    '- Nút nhanh: Nhà, Cơ quan, Yêu thích, Cây xăng, trạm sạc, nhà hàng, cafe, sửa xe, khách sạn… Lưu địa điểm bằng ⭐.\n' +
    '- Cài đặt (biểu tượng bánh răng): Bản đồ & hiển thị; Âm thanh, giọng đọc; Cảnh báo (tốc độ, camera, thu phí, hầm); Dẫn đường & tìm kiếm (khóa Vietmap, Goong); Bản quyền; ngôn ngữ.\n' +
    '- Khi đang chạy, bấm nút camera bên phải để lưu camera tại chỗ.\n' +
    'Không có dữ liệu kẹt xe trực tiếp. Luật giao thông có thể đã đổi: nhắc người dùng theo biển báo trên đường. Muốn đưa người dùng tới một nơi thì dùng lệnh tim kèm tên nơi đó.',
  duLieu: 'App gửi khu vực đang đứng (làm tròn khoảng 1 km), điểm đến, tên các đường trên lộ trình và cài đặt cảnh báo. Không gửi địa điểm đã lưu.',
  duLieuEn: 'The app sends your approximate area (rounded to about 1 km), the destination, the road names on the route and your alert settings. Saved places are not sent.',
  nguCanh: function () {
    var t = function (p) { return p ? { lat: +p[1].toFixed(2), lon: +p[0].toFixed(2) } : null; }, r = { viTriGanDung: t(me), xe: veh === 'car' ? 'ô tô' : 'xe máy', dangDanDuong: !!nav };
    if (me && RG.road) r.dangO = [RG.road, RG.sub].filter(Boolean).join(', ');
    if (dest) r.diemDen = [dest.name, dest.sub].filter(Boolean).join(', ');
    if (route) { r.loTrinh = { km: +(route.distance / 1000).toFixed(1), phut: Math.round(route.duration / 60), cacDuong: route.steps.map(function (s) { return s.name; }).filter(function (x, i, a) { return x && x !== a[i - 1]; }).slice(0, 60) };
      var d = {}; (route.ev || []).forEach(function (e) { var k = EVN[e.k]; if (k) d[k] = (d[k] || 0) + 1; }); if (Object.keys(d).length) r.canhBaoTrenDuong = d; }
    r.caiDat = { baoVuotKmh: CFG.spdOver, baoCamera: CFG.cam, cachCameraMet: CFG.camDist, nguonGiong: CFG.ttsMode || 'may' };
    return r;
  },
  lenh: { tim: { moTa: 'tìm một địa điểm trên bản đồ, tham số là tên hoặc địa chỉ nơi cần tìm', nhan: ['Tìm trên bản đồ', 'Find on the map'], chay: function (t) { $('set').classList.add('hide'); $('q').value = t; $('q').focus(); search(t, true); } } }
});
