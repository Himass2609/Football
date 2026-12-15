# Chạy website công khai bằng GitHub Codespaces

Codespaces là máy ảo của GitHub. Mở một Codespace thì website (web + SQL Server + dữ liệu mẫu) tự chạy bằng `docker compose`, và GitHub cấp một địa chỉ dạng `https://<tên>-3000.app.github.dev` để gửi cho người khác.

Chỉ cần tài khoản GitHub có quyền vào repo. Không cần Render, Azure hay cài gì trên máy.

**Phù hợp để demo, không phải chạy lâu dài:** địa chỉ chỉ sống khi Codespace đang bật. Muốn web chạy liên tục thì dùng [Render + Azure SQL](deploy-render.md).

## Lần đầu

1. Vào https://github.com/Himass2609/Football, bấm nút xanh **Code** → tab **Codespaces** → **Create codespace on main**.
   Muốn chạy nhánh khác thì bấm **…** → **New with options**, chọn nhánh, Machine type **2-core**.
2. Codespace mở VS Code ngay trên trình duyệt. Website tự dựng ở nền, lần đầu mất khoảng **5–10 phút**. Xem tiến độ trong Terminal:
   ```bash
   docker compose logs -f app
   ```
   Thấy dòng `JERSEY API đang chạy tại ...` là xong. Bấm `Ctrl + C` để thoát xem log (web vẫn chạy).
3. Mở tab **PORTS** (cạnh Terminal). Cột **Visibility** của cổng 3000 phải là **Public**: script đã tự chuyển, nếu vẫn ghi Private thì chuột phải → **Port Visibility** → **Public**.
4. Chép địa chỉ ở cột **Forwarded Address** và gửi cho người khác. Không cần đăng nhập GitHub vẫn mở được.

## Những lần sau

- **Mở lại:** **Code** → **Codespaces** → bấm tên Codespace cũ. Web tự chạy lại sau khoảng 1 phút, dữ liệu (đơn hàng, tài khoản mới tạo) vẫn còn. Địa chỉ giữ nguyên.
- **Tắt khi không dùng:** **Code** → **Codespaces** → **…** → **Stop codespace**. Đóng tab trình duyệt thì Codespace tự tắt sau 30 phút không thao tác.
- **Xóa:** **…** → **Delete**. Mất toàn bộ dữ liệu; lần tạo sau là một địa chỉ mới.

## Giới hạn cần biết

| Giới hạn | Chi tiết |
|---|---|
| Thời gian miễn phí | Tài khoản cá nhân có 120 core-giờ mỗi tháng, tức khoảng **60 giờ** với máy 2-core. Tính cho người tạo Codespace. Tắt khi không dùng để tiết kiệm |
| Tự tắt | Không thao tác trong Codespace 30 phút thì máy tắt và link chết. Trước buổi demo, vào https://github.com/settings/codespaces đặt **Default idle timeout** lên 240 phút, và giữ tab Codespace mở |
| Mật khẩu quản trị | Trang đăng nhập có nút điền sẵn `admin@jersey.vn / Admin@123`. Link đang công khai thì ai cũng vào được trang quản trị: đổi mật khẩu admin sau khi web lên, hoặc chỉ bật Public trong lúc demo |
| Email | Không có máy chủ email: mã OTP quên mật khẩu xem bằng `docker compose logs app` |

## Lỗi hay gặp

| Gặp | Cách xử lý |
|---|---|
| Mở link báo 502 / không kết nối | Web chưa dựng xong. Xem `docker compose logs -f app`, đợi dòng `JERSEY API đang chạy` |
| Người khác mở link bị bắt đăng nhập GitHub | Cổng 3000 vẫn là Private, xem bước 3 |
| Muốn dựng lại sau khi sửa code | `docker compose up -d --build` |
| Muốn xóa dữ liệu, nạp lại từ đầu | `docker compose down -v && docker compose up -d --build` |
| Không thấy nút Create codespace | Tài khoản chưa có quyền với repo, hoặc tổ chức tắt Codespaces. Nhờ chủ repo thêm làm collaborator |
