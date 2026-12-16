import { beforeEach, describe, expect, it, vi } from 'vitest';
import { orderRepository } from '../src/repositories/order.repository.js';
import { evaluateVoucher } from '../src/services/voucher-check.service.js';

// Giả lập prisma và repository để test không kết nối database thật
vi.mock('../src/lib/prisma.js', () => ({ prisma: {} }));
vi.mock('../src/repositories/order.repository.js', () => ({ orderRepository: { countVoucherUses: vi.fn() } }));

// Database giả: tìm voucher theo mã thì trả về đúng voucher truyền vào
const fakeTx = (voucher) => ({ voucher: { findUnique: vi.fn().mockResolvedValue(voucher) } });

// Voucher hợp lệ: giảm 10%, tối đa 50.000₫, áp dụng toàn cửa hàng
const voucher = {
  id: 1,
  code: 'SALE10',
  isActive: true,
  scope: 'ALL',
  categoryId: null,
  productId: null,
  startAt: new Date('2020-01-01'),
  endAt: new Date('2099-01-01'),
  usageLimit: null,
  usedCount: 0,
  perUserLimit: null,
  minOrderValue: 0,
  discountType: 'PERCENT',
  discountValue: 10,
  maxDiscount: 50000,
};
// Giỏ hàng có 1 dòng 1.000.000₫
const lines = [{ product: { id: 1, categoryId: 1, parentCategoryId: null }, lineTotal: 1000000 }];
const cart = { customerId: 1, lines, subtotal: 1000000 };

const check = (overrides, input = cart) => evaluateVoucher('SALE10', input, fakeTx({ ...voucher, ...overrides }));
const expectInvalid = (promise) => expect(promise).rejects.toMatchObject({ status: 422, code: 'VOUCHER_INVALID' });

beforeEach(() => vi.clearAllMocks());

describe('evaluateVoucher: điều kiện hợp lệ', () => {
  it('voucher không tìm thấy thì lỗi VOUCHER_INVALID', async () => {
    await expectInvalid(evaluateVoucher('KHONGCO', cart, fakeTx(null)));
  });

  it('voucher đã tắt thì lỗi', async () => {
    await expectInvalid(check({ isActive: false }));
  });

  it('voucher chưa đến ngày bắt đầu thì lỗi', async () => {
    await expectInvalid(check({ startAt: new Date('2099-01-01') }));
  });

  it('voucher đã hết hạn thì lỗi', async () => {
    await expectInvalid(check({ endAt: new Date('2021-01-01') }));
  });

  it('hết lượt dùng (usedCount bằng usageLimit) thì lỗi', async () => {
    await expectInvalid(check({ usageLimit: 100, usedCount: 100 }));
  });

  it('còn lượt dùng thì hợp lệ', async () => {
    const { discount } = await check({ usageLimit: 100, usedCount: 99 });

    expect(discount).toBe(50000);
  });

  it('mỗi khách chỉ dùng 1 lần mà đã dùng rồi thì lỗi', async () => {
    orderRepository.countVoucherUses.mockResolvedValue(1);

    await expectInvalid(check({ perUserLimit: 1 }));
    expect(orderRepository.countVoucherUses).toHaveBeenCalledWith(1, 1, expect.anything());
  });

  it('mỗi khách 1 lần và chưa dùng thì hợp lệ', async () => {
    orderRepository.countVoucherUses.mockResolvedValue(0);

    await expect(check({ perUserLimit: 1 })).resolves.toMatchObject({ discount: 50000 });
  });

  it('đơn chưa đủ giá trị tối thiểu thì lỗi, thông báo ghi rõ số tiền', async () => {
    const error = await check({ minOrderValue: 2000000 }).catch((e) => e);

    expect(error).toMatchObject({ code: 'VOUCHER_INVALID' });
    expect(error.message).toContain('2.000.000');
    expect(error.details[0].field).toBe('voucherCode');
  });

  it('đơn vừa đủ giá trị tối thiểu thì hợp lệ', async () => {
    await expect(check({ minOrderValue: 1000000 })).resolves.toBeTruthy();
  });
});

describe('evaluateVoucher: tính số tiền giảm', () => {
  it('giảm 10% nhưng không vượt quá maxDiscount', async () => {
    const { discount } = await check({});

    // 10% của 1.000.000 là 100.000, nhưng chỉ được giảm tối đa 50.000
    expect(discount).toBe(50000);
  });

  it('giảm % không có maxDiscount thì giảm đủ phần trăm', async () => {
    const { discount } = await check({ maxDiscount: null });

    expect(discount).toBe(100000);
  });

  it('giảm tiền cố định thì giảm đúng số tiền đó', async () => {
    const { discount } = await check({ discountType: 'FIXED', discountValue: 30000, maxDiscount: null });

    expect(discount).toBe(30000);
  });

  it('giảm cố định lớn hơn tiền hàng thì chỉ giảm bằng tiền hàng, không âm', async () => {
    const small = { customerId: 1, lines: [{ ...lines[0], lineTotal: 20000 }], subtotal: 20000 };

    const { discount } = await check({ discountType: 'FIXED', discountValue: 30000, maxDiscount: null }, small);

    expect(discount).toBe(20000);
  });

  it('giá trị Decimal từ DB (dạng chuỗi) vẫn tính đúng', async () => {
    const { discount } = await check({ discountValue: '10', maxDiscount: '50000', minOrderValue: '0' });

    expect(discount).toBe(50000);
  });
});

describe('evaluateVoucher: phạm vi áp dụng', () => {
  const mixed = {
    customerId: 1,
    subtotal: 900000,
    lines: [
      { product: { id: 1, categoryId: 2, parentCategoryId: null }, lineTotal: 500000 }, // đúng danh mục 2
      { product: { id: 2, categoryId: 5, parentCategoryId: 2 }, lineTotal: 300000 }, // danh mục con của 2
      { product: { id: 3, categoryId: 9, parentCategoryId: null }, lineTotal: 100000 }, // danh mục khác
    ],
  };

  it('voucher theo danh mục chỉ tính trên các dòng thuộc danh mục đó, kể cả danh mục con', async () => {
    const { discount } = await check({ scope: 'CATEGORY', categoryId: 2, maxDiscount: null }, mixed);

    // 10% của (500.000 + 300.000), không tính dòng 100.000 thuộc danh mục khác
    expect(discount).toBe(80000);
  });

  it('voucher theo danh mục mà giỏ không có sản phẩm nào thuộc danh mục thì lỗi', async () => {
    await expectInvalid(check({ scope: 'CATEGORY', categoryId: 77 }, mixed));
  });

  it('voucher theo sản phẩm chỉ tính trên dòng của sản phẩm đó', async () => {
    const { discount } = await check({ scope: 'PRODUCT', productId: 3, maxDiscount: null }, mixed);

    expect(discount).toBe(10000);
  });

  it('voucher theo sản phẩm mà giỏ không có sản phẩm đó thì lỗi', async () => {
    await expectInvalid(check({ scope: 'PRODUCT', productId: 99 }, mixed));
  });

  it('giảm cố định theo phạm vi không vượt quá tiền hàng trong phạm vi', async () => {
    const { discount } = await check({ scope: 'PRODUCT', productId: 3, discountType: 'FIXED', discountValue: 300000, maxDiscount: null }, mixed);

    expect(discount).toBe(100000);
  });
});
