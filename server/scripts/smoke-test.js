// Gọi thử website đang chạy: trang chủ, dữ liệu, đăng nhập và phân quyền. Chỉ đọc, không tạo dữ liệu.
// Chạy: npm run smoke   (đổi địa chỉ bằng biến BASE_URL)
const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
// Mặc định là tài khoản mẫu; web công khai đã đổi mật khẩu thì truyền qua biến môi trường
const ADMIN_PASSWORD = process.env.SMOKE_ADMIN_PASSWORD || 'Admin@123';
const CUSTOMER_PASSWORD = process.env.SMOKE_CUSTOMER_PASSWORD || 'Customer@123';

async function request(path, { token, body } = {}) {
  const res = await fetch(BASE_URL + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const isJson = res.headers.get('content-type')?.includes('json');
  return { status: res.status, body: isJson ? await res.json() : await res.text() };
}

async function login(email, password) {
  const { status, body } = await request('/api/auth/login', { body: { email, password } });
  if (status !== 200) throw new Error(`đăng nhập ${email} trả về ${status}`);
  return body.data.token;
}

function expect(actual, expected) {
  if (actual !== expected) throw new Error(`mong đợi ${expected}, nhận được ${actual}`);
}

const ADMIN_API = '/api/admin/orders';

const checks = {
  'API hoạt động': async () => expect((await request('/api/health')).status, 200),
  'Trang chủ mở được': async () => expect((await request('/')).body.includes('JERSEY'), true),
  'Có dữ liệu sản phẩm': async () => expect((await request('/api/products?limit=1')).body.data.length, 1),
  'Trang không tồn tại trả về 404': async () => expect((await request('/khong-co-trang-nay')).status, 404),
  'Sai mật khẩu bị từ chối': async () =>
    expect((await request('/api/auth/login', { body: { email: 'admin@jersey.vn', password: 'Sai@12345' } })).status, 401),
  'Khách vãng lai không vào được API quản trị': async () => expect((await request(ADMIN_API)).status, 401),
  'Khách hàng không vào được API quản trị': async () =>
    expect((await request(ADMIN_API, { token: await login('customer@jersey.vn', CUSTOMER_PASSWORD) })).status, 403),
  'Quản trị viên vào được API quản trị': async () =>
    expect((await request(ADMIN_API, { token: await login('admin@jersey.vn', ADMIN_PASSWORD) })).status, 200),
};

let failed = 0;
for (const [name, check] of Object.entries(checks)) {
  try {
    await check();
    console.info(`  đạt   ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`  LỖI   ${name}: ${error.message}`);
  }
}
console.info(`${Object.keys(checks).length - failed}/${Object.keys(checks).length} kiểm tra đạt`);
process.exitCode = failed ? 1 : 0;
