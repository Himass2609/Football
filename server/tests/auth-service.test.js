import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sendMail } from '../src/lib/mailer.js';
import { prisma } from '../src/lib/prisma.js';
import { accountRepository } from '../src/repositories/account.repository.js';
import { otpRepository } from '../src/repositories/otp.repository.js';
import { roleRepository } from '../src/repositories/role.repository.js';
import { authService } from '../src/services/auth.service.js';
import { verifyToken } from '../src/utils/token.js';
import { changePasswordSchema, registerSchema, verifyOtpSchema } from '../src/validators/auth.validator.js';

vi.mock('../src/lib/prisma.js', () => ({ prisma: { account: { update: vi.fn() }, $transaction: vi.fn() } }));
vi.mock('../src/lib/mailer.js', () => ({ sendMail: vi.fn() }));
vi.mock('../src/repositories/account.repository.js', () => ({
  accountRepository: {
    findAuthByEmail: vi.fn(),
    findAuthById: vi.fn(),
    findByEmail: vi.fn(),
    findActiveByPhone: vi.fn(),
    createWithProfile: vi.fn(),
  },
}));
vi.mock('../src/repositories/otp.repository.js', () => ({
  otpRepository: { findLatest: vi.fn(), findLatestActive: vi.fn(), incrementAttempts: vi.fn(), invalidateAll: vi.fn(), create: vi.fn() },
}));
vi.mock('../src/repositories/role.repository.js', () => ({ roleRepository: { findByCode: vi.fn() } }));

const account = {
  id: 1,
  email: 'khach@jersey.vn',
  passwordHash: bcrypt.hashSync('MatKhau123', 4),
  status: 'ACTIVE',
  deletedAt: null,
  role: { code: 'CUSTOMER', permissions: [{ permission: { code: 'cart.use' } }] },
  customer: { id: 1, fullName: 'Khách' },
};

const otpRecord = (overrides) => ({ id: 9, codeHash: bcrypt.hashSync('123456', 4), attempts: 0, ...overrides });

beforeEach(() => vi.clearAllMocks());

describe('authService.login', () => {
  it('đúng mật khẩu thì trả về token chứa id và vai trò', async () => {
    accountRepository.findAuthByEmail.mockResolvedValue(account);

    const result = await authService.login({ email: account.email, password: 'MatKhau123' });

    expect(verifyToken(result.token)).toMatchObject({ sub: 1, role: 'CUSTOMER' });
    expect(result.user).toMatchObject({ id: 1, role: 'CUSTOMER', permissions: ['cart.use'], customerId: 1 });
    expect(prisma.account.update).toHaveBeenCalledOnce();
  });

  it('sai mật khẩu thì báo lỗi INVALID_CREDENTIALS', async () => {
    accountRepository.findAuthByEmail.mockResolvedValue(account);

    await expect(authService.login({ email: account.email, password: 'SaiRoi123' })).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
    expect(prisma.account.update).not.toHaveBeenCalled();
  });

  it('email không tồn tại thì báo giống hệt sai mật khẩu (không lộ email đã đăng ký)', async () => {
    accountRepository.findAuthByEmail.mockResolvedValue(account);
    const wrongPassword = await authService.login({ email: account.email, password: 'SaiRoi123' }).catch((e) => e);
    accountRepository.findAuthByEmail.mockResolvedValue(null);

    const noAccount = await authService.login({ email: 'khongco@jersey.vn', password: 'MatKhau123' }).catch((e) => e);

    expect(noAccount).toMatchObject({ status: wrongPassword.status, code: wrongPassword.code, message: wrongPassword.message });
  });

  it('tài khoản đã xóa mềm thì không đăng nhập được', async () => {
    accountRepository.findAuthByEmail.mockResolvedValue({ ...account, deletedAt: new Date() });

    await expect(authService.login({ email: account.email, password: 'MatKhau123' })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('tài khoản bị khóa thì lỗi 403 ACCOUNT_LOCKED', async () => {
    accountRepository.findAuthByEmail.mockResolvedValue({ ...account, status: 'LOCKED' });

    await expect(authService.login({ email: account.email, password: 'MatKhau123' })).rejects.toMatchObject({
      status: 403,
      code: 'ACCOUNT_LOCKED',
    });
  });
});

describe('authService.register', () => {
  const input = { fullName: 'Khách mới', email: 'moi@jersey.vn', phone: '0912345678', password: 'MatKhau123' };

  it('email đã có thì lỗi 409 EMAIL_EXISTS và không tạo tài khoản', async () => {
    accountRepository.findByEmail.mockResolvedValue({ id: 3 });

    await expect(authService.register(input)).rejects.toMatchObject({ status: 409, code: 'EMAIL_EXISTS' });
    expect(accountRepository.createWithProfile).not.toHaveBeenCalled();
  });

  it('số điện thoại đã có thì lỗi 409 PHONE_EXISTS', async () => {
    accountRepository.findByEmail.mockResolvedValue(null);
    accountRepository.findActiveByPhone.mockResolvedValue({ id: 4 });

    await expect(authService.register(input)).rejects.toMatchObject({ status: 409, code: 'PHONE_EXISTS' });
  });

  it('hợp lệ thì tạo tài khoản CUSTOMER, mật khẩu được băm và có giỏ hàng', async () => {
    accountRepository.findByEmail.mockResolvedValue(null);
    accountRepository.findActiveByPhone.mockResolvedValue(null);
    roleRepository.findByCode.mockResolvedValue({ id: 2 });
    accountRepository.createWithProfile.mockResolvedValue({ ...account, id: 7, email: input.email });

    const result = await authService.register(input);

    expect(roleRepository.findByCode).toHaveBeenCalledWith('CUSTOMER');
    const data = accountRepository.createWithProfile.mock.calls[0][0];
    expect(data).toMatchObject({ email: input.email, roleId: 2, withCart: true });
    expect(data.passwordHash).not.toBe(input.password);
    expect(await bcrypt.compare(input.password, data.passwordHash)).toBe(true);
    expect(result.token).toBeTruthy();
  });
});

describe('authService.changePassword', () => {
  it('mật khẩu hiện tại sai thì lỗi WRONG_PASSWORD và không đổi', async () => {
    accountRepository.findAuthById.mockResolvedValue(account);

    await expect(authService.changePassword(1, { currentPassword: 'SaiRoi123', newPassword: 'MoiMoi123' })).rejects.toMatchObject({
      status: 400,
      code: 'WRONG_PASSWORD',
    });
    expect(prisma.account.update).not.toHaveBeenCalled();
  });

  it('mật khẩu hiện tại đúng thì lưu hash của mật khẩu mới', async () => {
    accountRepository.findAuthById.mockResolvedValue(account);

    await authService.changePassword(1, { currentPassword: 'MatKhau123', newPassword: 'MoiMoi123' });

    const { data } = prisma.account.update.mock.calls[0][0];
    expect(await bcrypt.compare('MoiMoi123', data.passwordHash)).toBe(true);
  });
});

describe('authService.forgotPassword', () => {
  it('email không tồn tại thì không gửi mail nhưng vẫn không báo lỗi', async () => {
    accountRepository.findByEmail.mockResolvedValue(null);

    await expect(authService.forgotPassword({ email: 'khongco@jersey.vn' })).resolves.toBeUndefined();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('vừa gửi mã dưới 60 giây thì không gửi lại', async () => {
    accountRepository.findByEmail.mockResolvedValue(account);
    otpRepository.findLatest.mockResolvedValue({ createdAt: new Date(Date.now() - 10_000) });

    await authService.forgotPassword({ email: account.email });

    expect(otpRepository.create).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('email hợp lệ thì tạo OTP 6 số (chỉ lưu hash) và gửi mail', async () => {
    accountRepository.findByEmail.mockResolvedValue(account);
    otpRepository.findLatest.mockResolvedValue(null);

    await authService.forgotPassword({ email: account.email });

    const code = sendMail.mock.calls[0][0].text.match(/\d{6}/)[0];
    const saved = otpRepository.create.mock.calls[0][0];
    expect(saved.codeHash).not.toContain(code);
    expect(await bcrypt.compare(code, saved.codeHash)).toBe(true);
    expect(saved.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(otpRepository.invalidateAll).toHaveBeenCalledWith(account.email, 'RESET_PASSWORD');
  });
});

describe('authService.verifyOtp', () => {
  const email = account.email;

  it('OTP hết hạn hoặc không có thì lỗi OTP_INVALID', async () => {
    otpRepository.findLatestActive.mockResolvedValue(null);

    await expect(authService.verifyOtp({ email, otp: '123456' })).rejects.toMatchObject({ status: 400, code: 'OTP_INVALID' });
  });

  it('OTP đúng thì trả về bản ghi OTP', async () => {
    const record = otpRecord();
    otpRepository.findLatestActive.mockResolvedValue(record);

    await expect(authService.verifyOtp({ email, otp: '123456' })).resolves.toBe(record);
    expect(otpRepository.incrementAttempts).not.toHaveBeenCalled();
  });

  it('OTP sai thì tăng số lần thử và báo số lần còn lại', async () => {
    otpRepository.findLatestActive.mockResolvedValue(otpRecord({ attempts: 1 }));

    const error = await authService.verifyOtp({ email, otp: '000000' }).catch((e) => e);

    expect(otpRepository.incrementAttempts).toHaveBeenCalledWith(9);
    expect(error).toMatchObject({ code: 'OTP_INVALID' });
    expect(error.message).toContain('còn 3 lần');
  });

  it('sai đến lần thứ 5 thì khóa mã OTP_LOCKED', async () => {
    otpRepository.findLatestActive.mockResolvedValue(otpRecord({ attempts: 4 }));

    await expect(authService.verifyOtp({ email, otp: '000000' })).rejects.toMatchObject({ code: 'OTP_LOCKED' });
  });

  it('đã sai 5 lần thì nhập đúng cũng bị chặn OTP_LOCKED', async () => {
    otpRepository.findLatestActive.mockResolvedValue(otpRecord({ attempts: 5 }));

    await expect(authService.verifyOtp({ email, otp: '123456' })).rejects.toMatchObject({ code: 'OTP_LOCKED' });
    expect(otpRepository.incrementAttempts).not.toHaveBeenCalled();
  });
});

describe('authService.resetPassword', () => {
  it('OTP sai thì không đổi mật khẩu', async () => {
    otpRepository.findLatestActive.mockResolvedValue(otpRecord());

    await expect(authService.resetPassword({ email: account.email, otp: '000000', newPassword: 'MoiMoi123' })).rejects.toMatchObject({
      code: 'OTP_INVALID',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('OTP đúng thì đổi mật khẩu và vô hiệu hóa OTP trong cùng một transaction', async () => {
    otpRepository.findLatestActive.mockResolvedValue(otpRecord());
    const tx = { account: { update: vi.fn() } };
    prisma.$transaction.mockImplementation((fn) => fn(tx));

    await authService.resetPassword({ email: account.email, otp: '123456', newPassword: 'MoiMoi123' });

    const { data } = tx.account.update.mock.calls[0][0];
    expect(await bcrypt.compare('MoiMoi123', data.passwordHash)).toBe(true);
    expect(otpRepository.invalidateAll).toHaveBeenCalledWith(account.email, 'RESET_PASSWORD', tx);
  });
});

describe('validator tài khoản', () => {
  const valid = { fullName: 'Nguyễn Văn A', email: 'a@jersey.vn', phone: '0912345678', password: 'MatKhau123' };

  it('registerSchema chấp nhận dữ liệu hợp lệ', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['mật khẩu ngắn hơn 8 ký tự', { password: 'Ab1' }],
    ['mật khẩu không có chữ số', { password: 'KhongCoSo' }],
    ['mật khẩu không có chữ cái', { password: '12345678' }],
    ['số điện thoại sai định dạng', { phone: '0123' }],
    ['email sai định dạng', { email: 'khong-phai-email' }],
  ])('registerSchema từ chối %s', (_name, override) => {
    expect(registerSchema.safeParse({ ...valid, ...override }).success).toBe(false);
  });

  it('changePasswordSchema từ chối mật khẩu mới trùng mật khẩu cũ', () => {
    const result = changePasswordSchema.safeParse({ currentPassword: 'MatKhau123', newPassword: 'MatKhau123' });

    expect(result.success).toBe(false);
    expect(result.error.issues[0].path).toEqual(['newPassword']);
  });

  it('verifyOtpSchema chỉ nhận mã gồm đúng 6 chữ số', () => {
    expect(verifyOtpSchema.safeParse({ email: 'a@jersey.vn', otp: '123456' }).success).toBe(true);
    expect(verifyOtpSchema.safeParse({ email: 'a@jersey.vn', otp: '12345a' }).success).toBe(false);
  });
});
