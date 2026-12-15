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

Ảnh sản phẩm nằm sẵn trong thư mục `image/`, không cần tải thêm.

| Việc cần làm | Lệnh |
|---|---|
| Chạy nền | `docker compose up --build -d` |
| Xem log (có mã OTP quên mật khẩu) | `docker compose logs -f app` |
| Dừng, giữ dữ liệu | `docker compose down` |
| Xóa hết dữ liệu, làm lại từ đầu | `docker compose down -v` |

- Cổng 3000 đã bị dùng: tạo file `.env` ở thư mục gốc, ghi `APP_PORT=3001`.
- Xem database bằng SSMS: server `127.0.0.1,14333`, tài khoản `sa`, mật khẩu `Jersey2026Dev`.
- Mật khẩu mặc định chỉ dùng trên máy cá nhân. Khi triển khai thật phải đặt `DB_PASSWORD` và `JWT_SECRET` trong `.env`.

## Chạy công khai bằng GitHub Codespaces

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/Himass2609/Football)

Bấm nút trên (hoặc **Code → Codespaces → Create codespace on main**): website tự chạy trên máy ảo của GitHub và có địa chỉ `https://…-3000.app.github.dev` để gửi người khác. Hợp để demo; chi tiết và giới hạn ở [docs/deploy-codespaces.md](docs/deploy-codespaces.md).

## CI/CD

[![CI/CD](https://github.com/Himass2609/Football/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/Himass2609/Football/actions/workflows/ci-cd.yml)

GitHub Actions tự chạy theo [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml):

| Bước | Khi nào chạy | Làm gì |
|---|---|---|
| Kiểm tra code & unit test | Mở pull request, push vào `main` | Cú pháp JS, đường dẫn import, schema Prisma, `npm test` (khi đã có) |
| Chạy thử website trong Docker | Sau khi bước trên đạt | Dựng SQL Server + web + dữ liệu mẫu, gọi thử trang chủ, API, đăng nhập và phân quyền |
| Đóng gói & phát hành | Chỉ trên `main`, khi hai bước trên đạt | Đẩy image lên `ghcr.io/himass2609/football` |
| Triển khai lên Render | Sau khi đóng gói, nếu đã cấu hình | Render chạy đúng bản vừa đóng gói, đợi web lên bản mới rồi gọi thử trên Internet |

Cách tạo database Azure SQL miễn phí, web trên Render và nối với CI/CD: [docs/deploy-render.md](docs/deploy-render.md).

Tự kiểm tra trước khi push (trong thư mục `server`): `npm run check`; khi web đang chạy: `npm run smoke`.

Chạy bản đã phát hành mà không cần build:

```bash
docker compose -f docker-compose.yml -f docker-compose.ghcr.yml up -d
```

Quay về một phiên bản cũ: đặt `APP_VERSION=<mã commit đầy đủ>` trong `.env` rồi chạy lại lệnh trên.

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
