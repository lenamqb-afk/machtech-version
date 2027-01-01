# Bán Hàng MachTech trên App Store

## Thông tin app (App Store Connect › Apps › + New App)
- Nền tảng: iOS. Tên: **Bán Hàng MachTech** (nếu trùng: "Bán Hàng MachTech – Sổ bán hàng")
- Ngôn ngữ chính: Vietnamese. Bundle ID: **vn.machtech.banhang**. SKU: banhang-machtech
- Danh mục: Business (phụ: Finance). Độ tuổi: 4+
- Giá: Miễn phí (bản quyền bán qua Mua trong app nếu anh chọn cách này)

## Phụ đề (30 ký tự)
Bán hàng, in hóa đơn, sổ nợ

## Mô tả
Bán Hàng MachTech là sổ bán hàng gọn nhẹ cho cửa hàng nhỏ: tạp hóa, quần áo, cà phê, quán ăn, mỹ phẩm, điện thoại…

• Bán nhanh bằng máy tính tiền hoặc chọn hàng vào giỏ, giảm giá, khách trả trước
• Thu tiền mặt, chuyển khoản bằng mã QR ngân hàng (VietQR), ghi nợ hoặc thu hộ COD
• In hóa đơn qua máy in nhiệt Bluetooth, WiFi/LAN hoặc AirPrint; in tem giao hàng 40×60 có người nhận và tiền thu hộ
• Quản lý sản phẩm, tồn kho, nhập hàng, giá vốn
• Khách hàng và sổ nợ: ghi nợ, thu nợ, gửi tin nhắc nợ qua Zalo
• Giao hàng: theo dõi shipper, đơn đang giao, đối soát COD, phí ship
• Thu chi, quỹ tiền mặt và ngân hàng
• Báo cáo doanh thu, lãi gộp, hàng bán chạy, ước tính thuế hộ kinh doanh, xuất Excel
• Trợ lý AI trả lời về doanh thu, hàng sắp hết, khách nợ; viết bài quảng cáo (dùng khóa AI của bạn)
• Dữ liệu lưu ngay trên máy, dùng được khi mất mạng; sao lưu và chuyển máy bằng một file

Hỗ trợ: Zalo / điện thoại 0911337373

## Từ khóa (100 ký tự)
bán hàng,sổ bán hàng,in hóa đơn,máy in nhiệt,công nợ,tồn kho,pos,cửa hàng,tạp hóa,COD,thu chi

## Liên kết
- Chính sách quyền riêng tư: xem link trong tin nhắn (ban-hang/chinh-sach.html)
- Hỗ trợ (Support URL): https://zalo.me/0911337373

## Quyền riêng tư (App Privacy)
- Dữ liệu cửa hàng chỉ lưu trên máy; nhà phát triển KHÔNG thu thập dữ liệu → chọn "Data Not Collected".
- Lưu ý: Trợ lý AI gửi câu hỏi tới Google/Anthropic bằng khóa của chính người dùng, app có ghi rõ trong màn hình cài đặt AI.

## Ảnh chụp màn hình
iPhone 6.9" (1320×2868) tối thiểu 3 ảnh: Trang chủ, Bán hàng, Hóa đơn/in, Giao hàng, Trợ lý AI.

## Ghi chú cho người duyệt (App Review notes)
App lưu dữ liệu trên máy, không cần đăng nhập. Bấm chọn loại cửa hàng ở màn hình đầu để có sản phẩm mẫu.
In Bluetooth/WiFi cần máy in nhiệt ESC/POS; có thể thử in qua AirPrint ("In qua hệ thống").
Trợ lý AI là tùy chọn, cần khóa AI riêng của người dùng.

## Đưa bản build lên (một lần)
1. Đăng ký Apple Developer Program (99 USD/năm).
2. App Store Connect › Users and Access › Integrations › App Store Connect API › tạo khóa quyền **Admin**, tải file .p8.
3. GitHub › kho machtech-version › Settings › Secrets and variables › Actions: thêm ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (dán nội dung file .p8), APPLE_TEAM_ID (dùng chung với Chấm Công).
4. GitHub › Actions › "Ban Hang iOS" › Run workflow › tick "Gửi bản iOS lên App Store Connect".
5. Bản build hiện ở TestFlight sau ~15 phút; điền thông tin trên, chọn build, Submit for Review.
