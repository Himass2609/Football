import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { P } from '../src/config/constants.js';
import { accountRepository } from '../src/repositories/account.repository.js';
import { signAccessToken } from '../src/utils/token.js';

// Test API thật: request đi qua toàn bộ middleware của app (không cần database vì bị chặn trước khi truy vấn)
vi.mock('../src/repositories/account.repository.js', () => ({ accountRepository: { findAuthById: vi.fn() } }));
// Tắt log request cho gọn kết quả test
vi.mock('morgan', () => ({ default: () => (_req, _res, next) => next() }));

const ALL_ADMIN_PERMISSIONS = Object.values(P).filter((code) => !['profile.manage', 'cart.use', 'order.place', 'review.write'].includes(code));

const makeAccount = (id, role, permissions, overrides = {}) => ({
  id,
  email: `${role.toLowerCase()}${id}@jersey.vn`,
  status: 'ACTIVE',
  deletedAt: null,
  role: { code: role, permissions: permissions.map((code) => ({ permission: { code } })) },
  customer: role === 'CUSTOMER' ? { id, fullName: 'Khách' } : null,
  ...overrides,
});

const customer = makeAccount(2, 'CUSTOMER', ['profile.manage', 'cart.use', 'order.place', 'review.write']);
const admin = makeAccount(1, 'ADMIN', ALL_ADMIN_PERMISSIONS);

const bearer = (account) => `Bearer ${signAccessToken(account)}`;
const loginAs = (account) => accountRepository.findAuthById.mockResolvedValue(account);

const ADMIN_ENDPOINTS = ['/api/admin/users', '/api/admin/orders', '/api/admin/products', '/api/admin/settings', '/api/admin/categories'];

beforeEach(() => vi.clearAllMocks());

describe('API quản trị: chặn người không có quyền', () => {
  it.each(ADMIN_ENDPOINTS)('không gửi token thì %s trả về 401', async (url) => {
    const res = await request(app).get(url);

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ success: false, error: { code: 'UNAUTHORIZED' } });
  });

  it.each(ADMIN_ENDPOINTS)('khách hàng đã đăng nhập gọi %s vẫn bị chặn 403', async (url) => {
    loginAs(customer);

    const res = await request(app).get(url).set('Authorization', bearer(customer));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('token sai hoặc bị sửa thì 401 INVALID_TOKEN', async () => {
    const res = await request(app).get('/api/admin/users').set('Authorization', `${bearer(admin)}sua`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('tài khoản admin bị khóa thì 403 ACCOUNT_LOCKED', async () => {
    loginAs({ ...admin, status: 'LOCKED' });

    const res = await request(app).get('/api/admin/users').set('Authorization', bearer(admin));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('tài khoản ADMIN nhưng bị gỡ quyền user.manage thì vẫn bị chặn 403', async () => {
    const limited = makeAccount(3, 'ADMIN', ALL_ADMIN_PERMISSIONS.filter((code) => code !== P.USER_MANAGE));
    loginAs(limited);

    const res = await request(app).get('/api/admin/users').set('Authorization', bearer(limited));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('khách hàng không gọi được API đổi trạng thái đơn hàng', async () => {
    loginAs(customer);

    const res = await request(app)
      .patch('/api/admin/orders/1/status')
      .set('Authorization', bearer(customer))
      .send({ status: 'DELIVERED' });

    expect(res.status).toBe(403);
  });
});

describe('API quản trị: admin đủ quyền đi qua được lớp phân quyền', () => {
  // Gửi id sai để request dừng ở bước validate (400), chứng minh đã qua authenticate + requireRole + requirePermission
  it.each(['/api/admin/users/abc', '/api/admin/products/abc', '/api/admin/categories/abc'])(
    'admin gọi %s thì không bị 401/403 mà tới bước kiểm tra dữ liệu',
    async (url) => {
      loginAs(admin);

      const res = await request(app).get(url).set('Authorization', bearer(admin));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    },
  );
});

describe('API tải ảnh quản trị: cần ít nhất một quyền quản lý nội dung', () => {
  it('ADMIN không có quyền sản phẩm / dữ liệu nền / khuyến mãi / tin tức thì bị chặn 403', async () => {
    const contentPermissions = [P.PRODUCT_MANAGE, P.CATALOG_MANAGE, P.MARKETING_MANAGE, P.NEWS_MANAGE];
    const limited = makeAccount(4, 'ADMIN', ALL_ADMIN_PERMISSIONS.filter((code) => !contentPermissions.includes(code)));
    loginAs(limited);

    const res = await request(app).post('/api/admin/uploads').set('Authorization', bearer(limited));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('chỉ có quyền tin tức vẫn tải ảnh được (không gửi file thì dừng ở bước kiểm tra file)', async () => {
    const newsEditor = makeAccount(5, 'ADMIN', [P.NEWS_MANAGE]);
    loginAs(newsEditor);

    const res = await request(app).post('/api/admin/uploads').set('Authorization', bearer(newsEditor));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_FILE');
  });
});

describe('API khách hàng', () => {
  it('chưa đăng nhập thì không xem được giỏ hàng', async () => {
    const res = await request(app).get('/api/cart');

    expect(res.status).toBe(401);
  });
});
