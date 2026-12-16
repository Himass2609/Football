import { describe, expect, it, vi } from 'vitest';
import { priceFor } from '../src/services/pricing.service.js';

// Giả lập prisma để test không kết nối database thật
vi.mock('../src/lib/prisma.js', () => ({ prisma: {} }));

const product = { id: 1, categoryId: 1, teamId: 1, basePrice: 500000, salePrice: null };

const promo = (overrides) => ({
  id: 1,
  name: 'Khuyến mãi',
  slug: 'khuyen-mai',
  scope: 'ALL',
  discountType: 'PERCENT',
  discountValue: 10,
  ...overrides,
});

describe('priceFor: giá gốc, giá sale, giá biến thể', () => {
  it('không có khuyến mãi thì trả về giá gốc', () => {
    const result = priceFor(product, []);

    expect(result.price).toBe(500000);
    expect(result.originalPrice).toBe(500000);
    expect(result.discountPercent).toBe(0);
    expect(result.promotion).toBeNull();
  });

  it('có giá sale thì dùng giá sale, giá niêm yết vẫn là giá gốc', () => {
    const result = priceFor({ ...product, salePrice: 400000 }, []);

    expect(result.price).toBe(400000);
    expect(result.originalPrice).toBe(500000);
    expect(result.discountPercent).toBe(20);
  });

  it('biến thể có giá riêng thì dùng giá riêng, bỏ qua giá sale', () => {
    const result = priceFor({ ...product, salePrice: 400000 }, [], 650000);

    expect(result.price).toBe(650000);
    expect(result.originalPrice).toBe(650000);
    expect(result.discountPercent).toBe(0);
  });

  it('giá dạng chuỗi (Decimal từ DB) vẫn được đổi sang số', () => {
    const result = priceFor({ ...product, basePrice: '500000' }, []);

    expect(result.price).toBe(500000);
  });
});

describe('priceFor: cách tính khuyến mãi', () => {
  it('khuyến mãi 10% toàn cửa hàng thì giảm còn 450.000', () => {
    const result = priceFor(product, [promo({ name: 'Giảm 10%', slug: 'giam-10' })]);

    expect(result.price).toBe(450000);
    expect(result.originalPrice).toBe(500000);
    expect(result.discountPercent).toBe(10);
    expect(result.promotion).toMatchObject({ id: 1, name: 'Giảm 10%', slug: 'giam-10' });
  });

  it('giảm số tiền cố định thì trừ đúng số tiền đó', () => {
    const result = priceFor(product, [promo({ discountType: 'FIXED', discountValue: 120000 })]);

    expect(result.price).toBe(380000);
  });

  it('khuyến mãi tính trên giá sale, không tính trên giá gốc', () => {
    const result = priceFor({ ...product, salePrice: 400000 }, [promo({ discountValue: 10 })]);

    expect(result.price).toBe(360000);
    expect(result.originalPrice).toBe(500000);
  });

  it('giá sau khi giảm % được làm tròn đến nghìn đồng', () => {
    // 15% của 255.000 → 216.750 → làm tròn 217.000
    const result = priceFor({ ...product, basePrice: 255000 }, [promo({ discountValue: 15 })]);

    expect(result.price).toBe(217000);
    expect(result.price % 1000).toBe(0);
  });

  it('giảm cố định nhiều hơn giá bán thì giá bằng 0, không âm', () => {
    const result = priceFor(product, [promo({ discountType: 'FIXED', discountValue: 900000 })]);

    expect(result.price).toBe(0);
    expect(result.discountPercent).toBe(100);
  });
});

describe('priceFor: chọn khuyến mãi và phạm vi áp dụng', () => {
  it('có hai khuyến mãi thì chọn cái có lợi nhất cho khách, không cộng dồn', () => {
    const small = promo({ id: 1, discountValue: 10 });
    const big = promo({ id: 2, discountType: 'FIXED', discountValue: 100000 });

    const result = priceFor(product, [small, big]);

    expect(result.price).toBe(400000);
    expect(result.promotion.id).toBe(2);
  });

  it('khuyến mãi của đội khác thì không áp dụng', () => {
    const result = priceFor(product, [promo({ scope: 'TEAM', teamId: 99 })]);

    expect(result.price).toBe(500000);
    expect(result.promotion).toBeNull();
  });

  it('khuyến mãi đúng đội thì được áp dụng', () => {
    const result = priceFor(product, [promo({ scope: 'TEAM', teamId: 1 })]);

    expect(result.price).toBe(450000);
  });

  it('khuyến mãi của danh mục cha áp dụng cho sản phẩm thuộc danh mục con', () => {
    const child = { ...product, categoryId: 5, category: { parentId: 2 } };

    const result = priceFor(child, [promo({ scope: 'CATEGORY', categoryId: 2 })]);

    expect(result.price).toBe(450000);
  });

  it('khuyến mãi của danh mục khác thì không áp dụng', () => {
    const result = priceFor({ ...product, category: { parentId: null } }, [promo({ scope: 'CATEGORY', categoryId: 7 })]);

    expect(result.price).toBe(500000);
  });

  it('khuyến mãi theo sản phẩm chỉ áp dụng đúng sản phẩm đó', () => {
    const promotions = [promo({ scope: 'PRODUCT', productId: 2 })];

    expect(priceFor(product, promotions).price).toBe(500000);
    expect(priceFor({ ...product, id: 2 }, promotions).price).toBe(450000);
  });
});
