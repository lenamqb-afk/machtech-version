MTAI.setup({
  id: 'chamcong', app: 'Chấm Công MachTech', appEn: 'MachTech Timekeeping', mau: '#1565c0',
  gioiThieu: 'Hỏi về công, lương, tạm ứng, thu chi công trình hoặc cách dùng app.',
  gioiThieuEn: 'Ask about attendance, pay, advances, project income and expenses, or how to use the app.',
  goiY: [['Hôm nay ai chưa chấm công?', 'Who has not clocked in today?'], ['Tháng này còn phải trả ai bao nhiêu?', 'How much is still owed to each person this month?'], ['Công trình nào đang lãi, công trình nào lỗ?', 'Which projects are making a profit or a loss?'],
    ['Tháng này chi nhiều nhất vào việc gì?', 'What did I spend the most on this month?'], ['Viết tin nhắn nhắc nhân viên chấm công', 'Write a message reminding staff to clock in']],
  huongDan: 'App chấm công và thu chi công trình, máy của quản lý. 4 mục ở thanh dưới: Công trình, Nhân viên, Thu chi, Cài đặt.\n' +
    '- Công trình: bấm ＋ tạo nhóm, bấm vào nhóm để chấm công cả nhóm, xem bảng công, tổng quan, tiến độ, thu chi, xuất Excel.\n' +
    '- Nhân viên: danh sách, tạm ứng, bảng công tháng, đơn từ (ứng lương, nghỉ phép). Bấm vào một người để chấm từng ngày, ghi tạm ứng, phụ cấp, thanh toán, hồ sơ, gửi link cài app cho nhân viên.\n' +
    '- Thu chi: nguồn tiền, ghi chi, ghi thu, chuyển tiền, sổ thu chi tháng, hạng mục thu chi.\n' +
    '- Cài đặt: ngôn ngữ, bản quyền, nhắc chấm công, mật khẩu mở app, sao lưu và khôi phục, đồng bộ nhiều máy.\n' +
    'Cách tính: lương = số công × lương ngày; còn lại = lương + tăng ca + phụ cấp − ứng − trừ − đã trả. Tiền tính bằng đồng.',
  duLieu: 'App gửi tên nhân viên, số công, lương, tạm ứng và tổng thu chi công trình. Không gửi số điện thoại, CCCD, tài khoản ngân hàng, ảnh và vị trí.',
  duLieuEn: 'The app sends staff names, work days, pay, advances and project income and expense totals. Phone numbers, ID cards, bank accounts, photos and locations are not sent.',
  nguCanh: function () {
    var th = thangNay(), nay = homNay(), tr = themThang(th, -1), lam = Math.round;
    var gon = function (t) { return { cong: t.cong, nghiPhep: t.nP, nghiKhongPhep: t.nK, chuaCham: t.nChua, luong: lam(t.luong), tangCa: lam(t.tangca), phuCap: lam(t.phucap), ung: lam(t.ung), tru: lam(t.tru), daTra: lam(t.thanhtoan), conLai: lam(t.conLai) }; };
    var ch = {}; (db.tc || []).forEach(function (x) { if (x.xoa || !x.ngay || x.ngay.slice(0, 7) !== th || x.loai !== 'chi' && x.loai !== 'thu') return; var k = x.loai + ': ' + (x.hang || 'Khác'); ch[k] = (ch[k] || 0) + (+x.tien || 0); });
    var sd = soDuNguon();
    return { homNay: nay, thang: th,
      congTrinh: nhomDS().map(function (g) { var r = tinhCT(g); return { ten: g.ten, hopDong: lam(r.hopDong), daThu: lam(r.thu), chiVatTu: lam(r.chiVT), chiKhac: lam(r.chiKhac), nhanCong: lam(r.nhanCong), tongChi: lam(r.tongChi), laiTam: lam(r.lai), tienDoPhanTram: r.td === null ? null : lam(r.td) }; }),
      nhanVien: db.nv.filter(function (n) { return !n.xoa && !n.tamNgung; }).slice(0, 150).map(function (n) {
        var g = timNhom(n.nhomId), c = getCong(n.id, nay); return { ten: n.ten, congTrinh: g ? g.ten : '', luongNgay: +n.luongNgay || 0, homNay: c ? (LOAI_CONG[c.tt] || {}).ten || c.tt : 'chưa chấm', thangNay: gon(tinh(n, th)), thangTruoc: gon(tinh(n, tr)), conLaiTatCa: lam(tinh(n, null).conLai) }; }),
      thuChiThangNay: ch, nguonTien: ntDS().map(function (n) { return { ten: n.ten, soDu: lam(sd[n.id]) }; }), donChoDuyet: dnCho().length };
  }
});
