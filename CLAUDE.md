# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Repo **công khai**, gồm file báo phiên bản và app Khảo sát, không liên quan nhau. Giao diện, ghi chú và commit viết bằng tiếng Việt.

## `version.json`: báo bản mới cho phần mềm MachTech

Phần mềm trên máy khách đọc file này từ `main` để báo có bản mới, nên sửa trên `main` là có tác dụng ngay với khách. File và các Releases do GitHub Actions của repo `machtech` ghi tự động mỗi lần phát hành; chỉ sửa tay khi cần gỡ một bản. Khoá: `machtech`, `robot`, `chan`, `tien`, `thephinh`; mỗi khoá có `version`, `note`, `url`.

## `khaosat/`: MachTech Khảo sát

Web app (PWA) đo vẽ hiện trạng công trình: chụp ảnh, kéo kích thước, xuất DXF. JavaScript thuần, không có bước build, không có package.json.

```bash
node khaosat/test/khaosat-core.test.js
node khaosat/test/thietke-core.test.js
```

Mỗi file test chạy hết một lượt, không có lựa chọn chạy một test riêng.

- `khaosat-core.js`, `thietke-core.js`: tính toán thuần, không đụng DOM, chạy được cả trình duyệt lẫn Node. Logic cần test đặt ở đây.
- `index.html`: toàn bộ giao diện khảo sát viết trong một file. `thietke.js` gắn thêm các tab thiết kế (cửa, nội thất, điện nước, vật tư) vào màn công trình, dữ liệu lưu trong `CT.tk`.
- Ra bản mới phải đổi số ở **hai chỗ**: `PHIEN_BAN` trong `index.html` và `CACHE` trong `sw.js`. Thêm file mới thì thêm vào `FILES` của `sw.js` và danh sách chép trong `khaosat-app/scripts/build-www.js`.
- `tao-key.html` tạo key kích hoạt; khoá bí mật do người bán nạp vào trình duyệt, không bao giờ đưa vào repo.

## `khaosat-app/`: bản Android (Capacitor)

Bọc thư mục `khaosat/` ở trên, không có giao diện riêng.

```bash
cd khaosat-app && npm ci
npm run www     # chép ../khaosat vào www/ và gắn src/native.js
```

- `build-www.js` sửa `index.html` bằng regex và dừng với lỗi "Không thấy ..." nếu không còn đoạn cần tìm. Sửa các đoạn đó trong `index.html` thì chạy lại `npm run www` để kiểm tra.
- Phiên bản APK lấy từ `PHIEN_BAN`, không lấy từ `package.json`.
- APK do `.github/workflows/khaosat-android.yml` build; workflow chỉ tự chạy ở nhánh `claude/project-thread-xazbc7`, nhánh khác phải bấm chạy tay.

Các web app khác (chấm công, bán hàng, dẫn đường) không có trên `main`, mỗi app nằm ở nhánh riêng.
