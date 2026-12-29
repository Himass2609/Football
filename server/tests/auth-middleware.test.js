import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authenticate, optionalAuth, requireAnyPermission, requirePermission, requireRole } from '../src/middlewares/auth.js';
import { accountRepository } from '../src/repositories/account.repository.js';
import { signAccessToken, signPurposeToken } from '../src/utils/token.js';

vi.mock('../src/lib/prisma.js', () => ({ prisma: {} }));
vi.mock('../src/repositories/account.repository.js', () => ({ accountRepository: { findAuthById: vi.fn() } }));

const admin = {
  id: 1,
  email: 'admin@jersey.vn',
  status: 'ACTIVE',
  deletedAt: null,
  role: { code: 'ADMIN', permissions: [{ permission: { code: 'order.manage' } }, { permission: { code: 'user.manage' } }] },
  customer: null,
};

const withToken = (token) => ({ headers: { authorization: `Bearer ${token}` } });

beforeEach(() => vi.clearAllMocks());

describe('authenticate', () => {
  it('không gửi token thì lỗi 401', async () => {
    const next = vi.fn();

    await expect(authenticate({ headers: {} }, {}, next)).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(next).not.toHaveBeenCalled();
  });

  it('header không theo dạng "Bearer <token>" thì coi như chưa đăng nhập', async () => {
    await expect(authenticate({ headers: { authorization: signAccessToken(admin) } }, {}, vi.fn())).rejects.toMatchObject({
      status: 401,
    });
  });

  it('token hợp lệ thì gắn req.user gồm vai trò và danh sách quyền', async () => {
    accountRepository.findAuthById.mockResolvedValue(admin);
    const req = withToken(signAccessToken(admin));
    const next = vi.fn();

    await authenticate(req, {}, next);

    expect(req.user).toMatchObject({ id: 1, role: 'ADMIN', permissions: ['order.manage', 'user.manage'], customerId: null });
    expect(next).toHaveBeenCalledOnce();
  });

  it('token bị sửa thì lỗi 401 INVALID_TOKEN', async () => {
    const token = `${signAccessToken(admin)}x`;

    await expect(authenticate(withToken(token), {}, vi.fn())).rejects.toMatchObject({ status: 401, code: 'INVALID_TOKEN' });
    expect(accountRepository.findAuthById).not.toHaveBeenCalled();
  });

  it('token dùng cho mục đích khác (vd đặt lại mật khẩu) không dùng để đăng nhập được', async () => {
    const token = signPurposeToken({ sub: 1 }, 'RESET_PASSWORD', '5m');

    await expect(authenticate(withToken(token), {}, vi.fn())).rejects.toMatchObject({ code: 'INVALID_TOKEN' });
  });

  it('tài khoản đã bị xóa thì lỗi 401', async () => {
    accountRepository.findAuthById.mockResolvedValue({ ...admin, deletedAt: new Date() });

    await expect(authenticate(withToken(signAccessToken(admin)), {}, vi.fn())).rejects.toMatchObject({ status: 401 });
  });

  it('tài khoản bị khóa sau khi đăng nhập thì token cũ cũng bị chặn 403 ACCOUNT_LOCKED', async () => {
    accountRepository.findAuthById.mockResolvedValue({ ...admin, status: 'LOCKED' });

    await expect(authenticate(withToken(signAccessToken(admin)), {}, vi.fn())).rejects.toMatchObject({
      status: 403,
      code: 'ACCOUNT_LOCKED',
    });
  });
});

describe('optionalAuth', () => {
  it('token sai thì vẫn cho đi tiếp như khách vãng lai', async () => {
    const req = withToken('khong-hop-le');
    const next = vi.fn();

    await optionalAuth(req, {}, next);

    expect(req.user).toBeNull();
    expect(next).toHaveBeenCalledOnce();
  });
});

describe('requireRole', () => {
  it('chưa đăng nhập thì báo lỗi 401', () => {
    const next = vi.fn();

    expect(() => requireRole('ADMIN')({}, {}, next)).toThrow(expect.objectContaining({ status: 401 }));
    expect(next).not.toHaveBeenCalled();
  });

  it('khách hàng vào chỗ chỉ dành cho ADMIN thì lỗi 403', () => {
    const req = { user: { role: 'CUSTOMER', permissions: [] } };
    const next = vi.fn();

    expect(() => requireRole('ADMIN')(req, {}, next)).toThrow(expect.objectContaining({ status: 403, code: 'FORBIDDEN' }));
    expect(next).not.toHaveBeenCalled();
  });

  it('đúng vai trò thì cho đi tiếp', () => {
    const next = vi.fn();

    requireRole('ADMIN')({ user: { role: 'ADMIN', permissions: [] } }, {}, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it('cho phép nhiều vai trò thì chỉ cần có một trong số đó', () => {
    const next = vi.fn();

    requireRole('ADMIN', 'CUSTOMER')({ user: { role: 'CUSTOMER', permissions: [] } }, {}, next);

    expect(next).toHaveBeenCalledOnce();
  });
});

describe('requirePermission', () => {
  it('có đủ quyền thì cho đi tiếp', () => {
    const req = { user: { role: 'ADMIN', permissions: ['order.manage'] } };
    const next = vi.fn();

    requirePermission('order.manage')(req, {}, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it('chưa đăng nhập thì lỗi 401', () => {
    expect(() => requirePermission('order.manage')({}, {}, vi.fn())).toThrow(expect.objectContaining({ status: 401 }));
  });

  it('thiếu một trong các quyền yêu cầu thì lỗi 403', () => {
    const req = { user: { role: 'ADMIN', permissions: ['order.manage'] } };
    const next = vi.fn();

    expect(() => requirePermission('order.manage', 'user.manage')(req, {}, next)).toThrow(expect.objectContaining({ status: 403 }));
    expect(next).not.toHaveBeenCalled();
  });

  it('là ADMIN nhưng không có quyền thì vẫn bị chặn (kiểm tra theo quyền, không theo vai trò)', () => {
    const req = { user: { role: 'ADMIN', permissions: [] } };

    expect(() => requirePermission('setting.manage')(req, {}, vi.fn())).toThrow(expect.objectContaining({ status: 403 }));
  });
});

describe('requireAnyPermission', () => {
  it('có một trong các quyền là cho đi tiếp', () => {
    const req = { user: { role: 'ADMIN', permissions: ['news.manage'] } };
    const next = vi.fn();

    requireAnyPermission('product.manage', 'news.manage')(req, {}, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it('chưa đăng nhập thì lỗi 401', () => {
    expect(() => requireAnyPermission('news.manage')({}, {}, vi.fn())).toThrow(expect.objectContaining({ status: 401 }));
  });

  it('không có quyền nào trong danh sách thì lỗi 403', () => {
    const req = { user: { role: 'ADMIN', permissions: ['order.manage'] } };
    const next = vi.fn();

    expect(() => requireAnyPermission('product.manage', 'news.manage')(req, {}, next)).toThrow(expect.objectContaining({ status: 403 }));
    expect(next).not.toHaveBeenCalled();
  });
});
