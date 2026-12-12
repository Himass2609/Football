# JERSEY — Website bán đồ bóng đá

Đồ án Chuyên đề Tổng hợp — Nhóm 26, lớp 68PM2, ĐH Xây dựng Hà Nội.
HTML/CSS/JavaScript · Node.js + Express · Prisma · SQL Server

## Chạy bằng Docker

Chỉ cần cài [Docker Desktop](https://www.docker.com/products/docker-desktop/), không cần Node.js hay SQL Server.

```bash
git clone https://github.com/Himass2609/Football.git
cd Football
docker compose up --build
```

Mở http://localhost:3000. Lần đầu mất vài phút để tải image, tạo bảng và nạp dữ liệu mẫu.

| Tài khoản mẫu | Email | Mật khẩu |
|---|---|---|
| Quản trị | `admin@jersey.vn` | `Admin@123` |
| Khách hàng | `customer@jersey.vn` | `Customer@123` |

Ảnh sản phẩm thật không có trên GitHub. Chép thư mục `image/` vào gốc dự án **trước khi chạy lần đầu**; nếu thiếu, giao diện dùng áo vẽ minh họa.

| Việc cần làm | Lệnh |
|---|---|
| Chạy nền | `docker compose up --build -d` |
| Xem log (có mã OTP quên mật khẩu) | `docker compose logs -f app` |
| Dừng, giữ dữ liệu | `docker compose down` |
| Xóa hết dữ liệu, làm lại từ đầu | `docker compose down -v` |

- Cổng 3000 đã bị dùng: tạo file `.env` ở thư mục gốc, ghi `APP_PORT=3001`.
- Xem database bằng SSMS: server `127.0.0.1,14333`, tài khoản `sa`, mật khẩu `Jersey2026Dev`.
- Mật khẩu mặc định chỉ dùng trên máy cá nhân. Khi triển khai thật phải đặt `DB_PASSWORD` và `JWT_SECRET` trong `.env`.

## Chạy không dùng Docker

Cần Node.js 20 trở lên và SQL Server (bật TCP/IP cổng 1433).

```bash
cd server
npm install
npx prisma generate
cp .env.example .env    # điền mật khẩu database và JWT_SECRET
npm run db:deploy
npm run db:seed
npm run dev
```
