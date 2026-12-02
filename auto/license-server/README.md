# MachTech Auto – Máy chủ bản quyền

Máy chủ phát và kiểm tra mã kích hoạt cho app MachTech Auto. Ký số ECDSA P-256:
app kích hoạt online 1 lần rồi **dùng offline** trong gara nhiều ngày (mặc định 10 ngày),
thỉnh thoảng tự kết nối lại để gia hạn / phát hiện key bị thu hồi.

Chỉ cần **Node.js >= 16**, không có thư viện ngoài.

## 1. Khóa riêng (QUAN TRỌNG – không chia sẻ)

Khóa riêng để ký key nằm ở file:
`/mnt/project-files/machtech/auto/banquyen/license-private-KHONG-CHIA-SE.pem`

- **Không bao giờ** đưa file này lên GitHub hay vào app. Khóa công khai tương ứng đã nhúng sẵn trong `license.js` của app.
- Khi chạy máy chủ, nạp khóa riêng bằng 1 trong 2 cách:
  - Đặt file cạnh `server.js` và đổi tên thành `private.pem`, **hoặc**
  - Đặt nội dung PEM vào biến môi trường `LICENSE_PRIVATE_KEY`.

## 2. Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|------|----------|---------|
| `ADMIN_TOKEN` | `doi-mat-khau-nay` | Mật khẩu quản trị để tạo key. **Phải đổi.** |
| `PORT` | `8787` | Cổng chạy |
| `GRACE_DAYS` | `10` | Số ngày dùng offline trước khi phải kết nối lại |
| `TRIAL_DAYS` | `7` | Số ngày dùng thử |
| `LICENSE_PRIVATE_KEY` | – | Khóa riêng dạng PEM (nếu không dùng file `private.pem`) |
| `STORE` | `./licenses.json` | File lưu danh sách key |

## 3. Chạy thử trên máy

```bash
cp /duong-dan/den/license-private-KHONG-CHIA-SE.pem private.pem
ADMIN_TOKEN=matkhaucuaban node server.js
```

Mở `admin.html` bằng trình duyệt, nhập địa chỉ `http://localhost:8787` và mật khẩu
quản trị để tạo key.

## 4. Đưa lên mạng (chọn 1)

Cần một địa chỉ HTTPS cố định để app kích hoạt được. Gợi ý rẻ/miễn phí:

- **Render.com / Railway.app / Fly.io** (gói free): tạo "Web Service" từ repo này,
  thư mục gốc `auto/license-server`, lệnh chạy `node server.js`. Thêm biến
  `ADMIN_TOKEN` và `LICENSE_PRIVATE_KEY` (dán nội dung file .pem) trong phần Environment.
  Lưu ý gói free có thể "ngủ" khi không dùng — app có cơ chế offline nên không sao.
- **VPS nhỏ** (gcloud, AWS Lightsail, Vultr…): cài Node, chạy sau `nginx` hoặc `caddy`
  để có HTTPS. Dùng `pm2` hoặc `systemd` để chạy nền.

Lưu ý: với gói free hay bị ngủ, nên tăng `GRACE_DAYS` (ví dụ 20–30) để gara ít bị
hỏi kích hoạt lại.

## 5. Nối app với máy chủ

Sau khi có địa chỉ (ví dụ `https://license.machtech.vn`):

1. Mở `auto/license.js`, sửa dòng `const SERVER = '...'` thành địa chỉ đó.
2. Phát hành lại app (tăng phiên bản + cache `sw.js`).

Khi `SERVER` còn để placeholder, app **không khóa** (mở tự do) để tiện phát triển.

## 6. Đường dẫn API (tham khảo)

- `POST /activate` `{key, dev, name}` → `{ok, token}`
- `POST /check` `{key, dev}` → `{ok, token}` (gia hạn token / báo thu hồi)
- `POST /trial` `{dev}` → `{ok, token}` (mỗi máy 1 lần)
- `GET /admin/keys`, `POST /admin/create`, `POST /admin/revoke`, `POST /admin/unrevoke`
  (cần header `X-Admin-Token`)

Hotline MachTech 0911337373.
