# Chấm Công Tính Lương – bản App Store / Google Play

Thư mục này đóng gói web app `../cham-cong` thành app iOS và Android bằng Capacitor 8.
Sửa giao diện/tính năng ở `../cham-cong/index.html`; app gốc tự lấy bản mới khi build.

- `npm ci && npm run sync` : chép web vào `www/` (kèm SheetJS, capacitor.js để chạy không cần mạng) rồi đồng bộ vào `ios/`, `android/`.
- `npm run icons` : tạo icon và màn hình khởi động từ `assets/`.
- Bundle ID / applicationId: `vn.machtech.chamcong`. Phiên bản: `MARKETING_VERSION` trong `ios/App/App.xcodeproj`, `versionName` trong `android/app/build.gradle`.
- Build trên GitHub: workflow `.github/workflows/cham-cong-app.yml` (macOS cho iOS, Ubuntu cho Android APK).

Khác biệt khi chạy trong app gốc (biến `NATIVE` trong index.html):
- GPS, chia sẻ, lưu file Excel/sao lưu qua plugin Capacitor (Geolocation, Share, Filesystem).
- Lần đầu mở app chọn vai trò Quản lý / Nhân viên; nhân viên dán link quản lý gửi để lấy địa chỉ máy chủ.
- Link gửi nhân viên luôn là link web cố định (`WEB_URL`).

## Thông tin khai báo App Store Connect

| Mục | Nội dung |
|---|---|
| Tên app (≤30 ký tự) | Chấm Công Tính Lương (nếu Apple báo trùng tên: Chấm Công Tính Lương MachTech) |
| Tên dưới biểu tượng | Chấm Công |
| Phụ đề (≤30 ký tự) | Bảng công, lương thợ, công trình |
| Danh mục | Kinh doanh (Business), phụ: Năng suất |
| Độ tuổi | 4+ |
| Giá tải | Miễn phí |
| Mua trong app | **Gói đăng ký tự gia hạn** (Auto-Renewable Subscription), nhóm `Bản quyền`: `vn.machtech.chamcong.thang` (1 tháng) và `vn.machtech.chamcong.nam` (1 năm). Chế độ quản lý dùng thử 7 ngày từ ngày tải, sau đó cần 1 gói; hết hạn vẫn lưu dữ liệu ra file được. Máy nhân viên luôn miễn phí. Có Khôi phục giao dịch, Quản lý gói. Google Play: cùng Product ID, base plan `thang` / `nam`. |
| URL chính sách quyền riêng tư | https://raw.githack.com/lenamqb-afk/machtech-version/cham-cong/cham-cong/chinh-sach.html |
| URL hỗ trợ | cùng link trên (có hotline) |
| Quyền riêng tư (App Privacy) | **Data Not Collected** – nhà phát triển không thu thập dữ liệu; dữ liệu ở trong máy hoặc Google Drive của chính người dùng |
| Mã hoá | Không (ITSAppUsesNonExemptEncryption = NO đã khai trong Info.plist) |

**Từ khoá (≤100 ký tự):** `cham cong,chấm công,tính lương,bảng công,công trình,thợ,tạm ứng,thu chi,nhân viên,lịch âm`

**Mô tả:**

> Chấm Công Tính Lương giúp chủ xưởng, chủ thầu công trình chấm công và tính lương thợ ngay trên điện thoại, dùng được cả khi không có mạng.
>
> • Chấm công nhanh: 1 công, 1/2 công, nghỉ có lý do, không lý do, nghỉ có lương. Chấm cả nhóm một lần.
> • Lịch tháng có ngày âm lịch.
> • Tính lương tự động: lương ngày × số công + tăng ca + phụ cấp − tạm ứng − trừ tiền. Thanh toán tự tính số còn phải trả, gửi bảng lương qua Zalo.
> • Nhân viên tự chấm Vào ca / Ra ca bằng GPS tại công trình, quản lý đối chiếu trên máy mình.
> • Chấm công bằng nhận diện khuôn mặt (xử lý ngay trên máy): trên điện thoại nhân viên hoặc máy tính bảng đặt tại công trình, có ảnh lúc chấm để đối chiếu.
> • Quản lý công trình: thu tiền chủ nhà, chi vật tư, tạm ứng mua vật tư và quyết toán, tiến độ từng hạng mục, lãi tạm tính.
> • Nhân viên gửi đề nghị ứng lương, xin nghỉ ngay trên app; quản lý duyệt, app tự ghi khoản ứng và ngày nghỉ.
> • Trả lương, ứng lương bằng mã QR chuyển khoản theo tài khoản ngân hàng của nhân viên; lưu ảnh hoá đơn, biên lai.
> • Nhắc chấm công hằng ngày bằng thông báo, tự bỏ qua ngày đã chấm.
> • Xuất Excel bảng công, bảng lương có cột ký nhận.
> • Khoá app bằng mật khẩu. Sao lưu ra file, đồng bộ nhiều máy qua Google Drive của chính anh/chị.
> • Không quảng cáo, không cần tài khoản.
> • Tải miễn phí, dùng thử đầy đủ 7 ngày. Sau đó chọn gói tháng hoặc năm (tự gia hạn, huỷ bất cứ lúc nào trong Cài đặt Apple ID). Máy nhân viên luôn miễn phí.

**Ghi chú cho người duyệt (App Review Notes, tiếng Anh):**

> The app works fully offline without an account. On first launch choose "Chủ / quản lý" (manager). Tap "+" to add a work group and employees, then tap "Chấm công" on an employee to record a work day; the Bảng tab shows payroll; Thu chi / Tiến độ tabs track project money and progress; "Xuất Excel" exports a spreadsheet via the share sheet.
> The optional "Nhân viên" (employee) mode lets workers clock in/out with GPS against a server the business owner deploys in their own Google account. Demo employee link and credentials: (fill in before submitting).
> Subscriptions: manager mode is a 7-day free trial (banner on the home screen); after it ends the subscription screen appears with a monthly and a yearly auto-renewable subscription, the auto-renew terms, links to the Privacy Policy and Apple's standard EULA, Restore Purchases and Manage Subscription (also ⚙️ › ⭐). Employee mode is always free. The web version of the app uses license keys, but the iOS app never shows key entry and only sells through In-App Purchase.
> Location is requested only while in use, when clocking in/out or when the manager saves a site location.

**Ảnh chụp màn hình:** cần ảnh iPhone 6.9" (1320×2868 hoặc 1290×2796). Có thể chụp từ máy anh hoặc để Claude tạo.

## Bán gói tháng / năm (làm 1 lần trong App Store Connect)

1. **Agreements, Tax, and Banking** › ký *Paid Applications Agreement*, khai tài khoản ngân hàng nhận tiền và thuế. Chưa ký thì app không bán được.
2. Đăng ký **App Store Small Business Program** (phí Apple 15% thay vì 30%).
3. App › **Monetization › Subscriptions** › tạo nhóm *Bản quyền*, thêm 2 gói:
   - Reference name `Goi thang`, Product ID `vn.machtech.chamcong.thang`, thời hạn 1 tháng, giá (VD 99.000 đ).
   - Reference name `Goi nam`, Product ID `vn.machtech.chamcong.nam`, thời hạn 1 năm, giá (VD 990.000 đ).
   - Mỗi gói: Localization tiếng Việt (tên hiển thị "Gói 1 tháng" / "Gói 1 năm", mô tả "Dùng đầy đủ chế độ quản lý"), ảnh chụp màn hình bảng mua (cho người duyệt), Review Notes.
4. Ở trang phiên bản app, mục **In-App Purchases and Subscriptions** chọn 2 gói để gửi duyệt cùng app (lần đầu bắt buộc gửi kèm).
5. Mô tả app (Description) phải có link Điều khoản sử dụng: thêm dòng `Điều khoản sử dụng: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`.

## Tặng dùng miễn phí bằng mã ưu đãi (Offer Code)

Sau khi app và 2 gói được duyệt: App Store Connect › app › Subscriptions › chọn gói › **Offer Codes** › tạo mã (mã chung tự đặt tên, ví dụ `TANGBANBE`, giới hạn số lượt + ngày hết hạn; hoặc mã dùng 1 lần). Loại ưu đãi **Free** 1–12 tháng. Người nhận: trong app ⚙️ › ⭐ › **🎁 Nhập mã ưu đãi** (hoặc App Store › ảnh đại diện › Đổi mã). Hết thời gian miễn phí gói tự gia hạn trả phí nếu không huỷ. Tặng vĩnh viễn: dùng bản web + key "Vĩnh viễn".

**Bản web** (link raw.githack) không qua Apple: dùng thử 7 ngày rồi nhập key. Key tạo bằng file riêng `TaoKey-ChamCong-RIENG.html` (chỉ nằm trong thư mục dự án, KHÔNG đưa lên GitHub). Apple không cho mở khoá app iOS bằng key bán ngoài, nên app iOS không có ô nhập key.
