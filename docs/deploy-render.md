# Triển khai miễn phí: Render + Azure SQL

Website chạy trên **Render** (gói Free), database trên **Azure SQL Database** (gói free offer). Làm một lần, từ đó mỗi lần merge vào `main` thì GitHub Actions tự đưa bản mới lên.

```
merge vào main → CI kiểm tra → đóng gói image (ghcr.io) → báo Render chạy đúng image đó → đợi web lên bản mới → gọi thử trên Internet
```

Tên dưới đây chỉ là gợi ý, đổi được. Mật khẩu và chuỗi kết nối **không** ghi vào code hay gửi qua nhóm chat. Chúng chỉ nằm trong phần cài đặt của Render và GitHub.

## Phần 1. Tạo database trên Azure

1. Đăng nhập https://portal.azure.com. Ô tìm kiếm trên cùng gõ **Azure SQL**, chọn **SQL databases → Create**.
2. Nếu có dòng **Want to try Azure SQL Database for free?**, bấm **Apply offer**. Không thấy dòng này nghĩa là gói Azure đang dùng không có free offer (ví dụ *Azure for Students Starter*). Khi đó dừng lại, đừng tạo tiếp vì sẽ bị tính phí.
3. Tab **Basics**:
   - **Resource group**: Create new, đặt `jersey`.
   - **Database name**: `JerseyShop`.
   - **Server**: Create new.
     - Server name: một tên chưa ai dùng, ví dụ `jersey-nhom26`.
     - Location: **(Asia Pacific) Southeast Asia**, gần Render Singapore nên nhanh hơn.
     - Authentication: **Use SQL authentication**. Admin login `jerseyadmin`, mật khẩu mạnh. **Không dùng ký tự `}` và `;`** vì sẽ làm hỏng chuỗi kết nối.
   - **Behavior when free limit reached**: chọn **Auto-pause the database until next month**. Chọn như vậy thì không bao giờ bị trừ tiền.
4. Tab **Networking**:
   - Connectivity method: **Public endpoint**.
   - **Allow Azure services and resources to access this server**: No.
   - **Add current client IP address**: Yes, để máy bạn kết nối thử được.
5. Bấm **Review + create → Create**, đợi vài phút.
6. Mở database vừa tạo. Ở **Overview**, chép **Server name** (dạng `jersey-nhom26.database.windows.net`).

Ghép chuỗi kết nối như sau, thay chữ in hoa bằng giá trị của bạn:

```
sqlserver://TEN-SERVER.database.windows.net:1433;database=JerseyShop;user=jerseyadmin;password={MAT-KHAU};encrypt=true;trustServerCertificate=false;connectTimeout=120
```

`connectTimeout=120` là cần thiết: database miễn phí tự ngủ khi không dùng, lần kết nối đầu sau khi ngủ mất khoảng một phút.

## Phần 2. Tạo website trên Render

1. Đăng nhập https://render.com bằng GitHub. Bấm **New → Web Service**.
2. Chọn **Existing Image**, điền `ghcr.io/himass2609/football:latest`, bấm **Connect**.
3. Điền:
   - Name: `jersey-nhom26`. Địa chỉ web sẽ là `https://jersey-nhom26.onrender.com`.
   - Region: **Singapore**.
   - Instance Type: **Free**.
4. **Environment Variables**, thêm từng dòng:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | Chuỗi kết nối ở phần 1 |
   | `JWT_SECRET` | Bấm **Generate** |
   | `NODE_ENV` | `production` |
   | `SEED_IN_BACKGROUND` | `true` |
   | `APP_URL` | Địa chỉ web, ví dụ `https://jersey-nhom26.onrender.com` |

5. Mở **Advanced**, đặt **Health Check Path** là `/api/health`.
6. Bấm **Deploy Web Service**.

### Cho Render vào được database
Lần đầu Render sẽ báo lỗi kết nối database, vì Azure chưa cho phép.

1. Trên Render, mở service, bấm **Connect** (góc trên bên phải), chọn tab **Outbound**, chép các địa chỉ IP.
2. Trên Azure, mở **SQL server** (không phải database), vào **Security → Networking**. Thêm mỗi IP một dòng (Start IP và End IP giống nhau), rồi bấm **Save**.
3. Quay lại Render, bấm **Manual Deploy → Deploy latest reference**.

Lần đầu web mở sau khoảng một phút. Dữ liệu mẫu nạp nền thêm khoảng 5 đến 10 phút. Xem tiến độ ở tab **Logs**: thấy dòng `Nạp dữ liệu mẫu xong` là xong.

## Phần 3. Nối với CI/CD

1. Trên Render, vào **Settings → Deploy Hook**, chép địa chỉ. **Không đưa địa chỉ này cho ai**, vì ai có nó cũng ra lệnh deploy được.
2. Trên GitHub, vào repo **Settings → Secrets and variables → Actions**:
   - Tab **Secrets → New repository secret**: Name `RENDER_DEPLOY_HOOK`, Value là địa chỉ vừa chép.
   - Tab **Variables → New repository variable**: Name `RENDER_URL`, Value là địa chỉ web, ví dụ `https://jersey-nhom26.onrender.com` (không có `/` ở cuối).
3. Lần tới có pull request được merge vào `main`, tab **Actions** sẽ có thêm bước **Triển khai lên Render**. Repo có thêm mục **Environments → production** ghi lại mỗi lần triển khai.

Muốn thử ngay mà không cần sửa code: tab **Actions → CI/CD → Run workflow**, chọn `main`.

## Phần 4. Bảo vệ tài khoản quản trị

Web công khai mà mật khẩu admin vẫn là `Admin@123` (ghi sẵn ở trang đăng nhập) thì ai cũng vào quản trị được.

1. Đăng nhập web trên Render bằng `admin@jersey.vn / Admin@123`, vào **Tài khoản → Đổi mật khẩu**, đặt mật khẩu mới.
2. Trên GitHub, thêm secret `SMOKE_ADMIN_PASSWORD` bằng mật khẩu mới, để bước gọi thử trong CI/CD vẫn đăng nhập được. Nếu đổi cả mật khẩu khách hàng mẫu thì thêm `SMOKE_CUSTOMER_PASSWORD`.

## Giới hạn của gói miễn phí

- Không ai vào trong 15 phút thì Render tắt web, lần mở sau phải đợi khoảng một phút. Trước khi demo nên mở web trước vài phút.
- Ảnh do admin tải lên bị mất khi Render khởi động lại. Ảnh sản phẩm có sẵn trong image thì không sao.
- Database tự tạm dừng khi hết lượt miễn phí của tháng, không bị trừ tiền.
- Không có máy chủ gửi email, nên mã OTP quên mật khẩu chỉ hiện trong **Logs** của Render.

## Lỗi hay gặp

| Gặp | Cách xử lý |
|---|---|
| Logs báo `Can't reach database server` | Chưa thêm IP của Render trong Azure (phần 2), hoặc database đang thức dậy. Đợi một phút rồi Deploy lại |
| Logs báo `Login failed for user` | Sai user hoặc mật khẩu trong `DATABASE_URL`, hoặc mật khẩu có ký tự `}` hay `;` |
| Bước **Triển khai lên Render** báo không chạy bản mới sau 20 phút | Xem **Logs** trên Render. Thường do database, hoặc image `ghcr.io/himass2609/football` đang để riêng tư (phải là Public) |
| Bước **Triển khai lên Render** không xuất hiện | Chưa tạo variable `RENDER_URL`, hoặc đang tạo nhầm ở tab Secrets |
