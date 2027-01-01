MTAI.setup({
  id: 'khaosat', app: 'MachTech Khảo sát', appEn: 'MachTech Survey', mau: '#d96a00',
  gioiThieu: 'Hỏi cách đo, cách vẽ, hoặc hỏi về số đo và vật tư của công trình đang mở.',
  gioiThieuEn: 'Ask how to measure or draw, or ask about the measurements and materials of the open project.',
  goiY: [['Kiểm tra số đo công trình này, chỗ nào chưa hợp lý?', 'Check this project\'s measurements. What looks wrong?'], ['Còn thiếu số đo nào chưa ghi?', 'Which measurements are still missing?'],
    ['Tính diện tích sàn và tường từng phòng', 'Give the floor and wall area of each room'], ['Tóm tắt vật tư cần đặt cho thiết kế', 'Summarise the materials to order'], ['Cách xuất bản vẽ sang AutoCAD', 'How do I export to AutoCAD?']],
  huongDan: 'App khảo sát hiện trạng trên điện thoại. Trang chủ: danh sách công trình, nút "＋ Công trình mới". Trong công trình có các mục ở thanh dưới: Khảo sát, Cửa, Nội thất, Điện nước, Vật tư.\n' +
    '- Khảo sát: chụp ảnh hoặc chọn ảnh, Mặt bằng (vẽ phòng theo số đo tường), mở file CAD .dxf, Vẽ tay. Trên ảnh: 📏 Kích thước (chạm 2 điểm, nhập số), ✏️ Nét, 🔤 Chữ, Bảng số đo, DXF để xuất AutoCAD, Ảnh JPG.\n' +
    '- Thước laser: bấm nút 📡 ở đầu trang để nối Bluetooth; iPhone phải mở bằng app Bluefy. Thước Xiaomi Mi Home không đọc được, gõ tay số đo.\n' +
    '- Cửa, Nội thất, Điện nước: chọn mẫu, nhập rộng × cao (mm), xem bản vẽ, 3D, xuất PDF, tem. Vật tư: tổng hợp sắt cây, kính, ván, phụ kiện, sơ đồ cắt.\n' +
    '- File .dwg chưa đọc được: trong AutoCAD lưu lại thành DXF.\n- Đổi ngôn ngữ, bản quyền, phiên bản: nút ⓘ ở đầu trang. Kích thước trong số liệu tính bằng mm.',
  duLieu: 'App gửi tên công trình đang mở, ghi chú, số đo các nét, phòng, danh sách thiết kế và vật tư. Không gửi ảnh, không gửi địa chỉ.',
  duLieuEn: 'The app sends the name of the open project, its notes, measurements, rooms, designs and materials. Photos and the address are not sent.',
  nguCanh: function () {
    if (!CT) return { manHinh: 'Trang chủ', congTrinh: DB.cts.map(function (c) { return { ten: c.ten, soTrang: (c.trang || []).length, soThietKe: (c.tk || []).length }; }) };
    var so = function (v) { return Math.round((+v || 0) * 100) / 100; }, r = { congTrinh: CT.ten, donViKichThuoc: 'mm' };
    r.trang = (CT.trang || []).slice(0, 40).map(function (p) {
      var sg = p.segs || [], co = sg.filter(function (s) { return s.val; }), o = { ten: p.ten };
      if (p.kind === 'mb') o.phong = (p.rooms || []).map(function (m) {
        var t = KS.roomStats(m); return { ten: m.ten, tuong: (m.walls || []).map(function (w) { return { dai: so(w.len), goc: w.turn }; }), caoTran: m.cao, sanM2: so(t.dienTich), tuongM2: so(t.tuong), phongHo: so(t.closeErr),
          cua: (m.mo || []).map(function (c) { return { loai: c.loai, tuongSo: c.wall + 1, cach: c.cach, rong: c.rong, cao: c.cao }; }) }; });
      else { o.soDo = co.map(function (s) { return so(s.val); }); o.netChuaCoSoDo = sg.length - co.length; }
      var gc = (p.texts || []).map(function (t) { return t.s; }).filter(Boolean); if (gc.length) o.ghiChu = gc; return o;
    });
    if ((CT.tk || []).length) {
      r.thietKe = CT.tk.map(function (d) { return { ma: d.code, viTri: d.loc, rong: d.W, cao: d.H, soBo: d.sets || 1 }; });
      try {
        var P = TKC.project(CT.tk, DB.cfg.tk || {});
        r.vatTu = { satNhom: P.mats.map(function (m) { return { hop: m.prof, vatLieu: m.mat, mau: m.color, soDoan: m.count, tongMet: so(m.total / 1000), soCay: m.nBars, dauCay: P.L }; }),
          kinh: P.glass.map(function (g) { return { loai: g.type, mau: g.color, day: g.thk, rong: so(g.w), cao: so(g.h), soTam: g.qty, m2: so(g.area) }; }),
          van: P.van.map(function (v) { return { loai: v.mat, day: v.t, mau: v.mau, soTam: v.xep && (v.xep.sheets || v.xep.tam || []).length, soChiTiet: v.qty, m2: so(v.area), danCanhMet: so(v.band / 1000) }; }),
          phuKien: P.acc.map(function (a) { return { ten: a.name, dai: a.len, co: a.size, so: so(a.qty), donVi: a.unit }; }) };
      } catch (e) { }
    }
    return r;
  }
});
