import { beforeEach, describe, expect, it, vi } from 'vitest';
import { productRepository } from '../src/repositories/product.repository.js';
import { productService } from '../src/services/product.service.js';

// Không có khuyến mãi nào đang chạy
vi.mock('../src/lib/prisma.js', () => ({ prisma: { promotion: { findMany: async () => [] } } }));
vi.mock('../src/repositories/product.repository.js', () => ({
  cardInclude: {},
  productRepository: { findLight: vi.fn(), findByIds: vi.fn() },
}));

const make = (id, name, basePrice, soldCount = 0) => ({
  id,
  name,
  basePrice,
  slug: `sp-${id}`,
  salePrice: null,
  categoryId: 1,
  teamId: 1,
  soldCount,
  createdAt: new Date(2026, 0, id),
});
// Áo C mới nhất (ngày 3), Áo B bán chạy nhất
const rows = [make(1, 'Áo A', 300000, 5), make(2, 'Áo B', 900000, 40), make(3, 'Áo C', 600000, 10)];

beforeEach(() => {
  vi.clearAllMocks();
  productRepository.findLight.mockResolvedValue(rows);
  productRepository.findByIds.mockImplementation(async (ids) => rows.filter((p) => ids.includes(p.id)));
});

describe('productService.listPublic: sắp xếp', () => {
  it('sắp xếp giá tăng dần', async () => {
    const { items } = await productService.listPublic({ sort: 'price_asc' });

    expect(items.map((p) => p.price)).toEqual([300000, 600000, 900000]);
  });

  it('sắp xếp giá giảm dần', async () => {
    const { items } = await productService.listPublic({ sort: 'price_desc' });

    expect(items.map((p) => p.price)).toEqual([900000, 600000, 300000]);
  });

  it('không chọn cách sắp xếp thì mặc định mới nhất trước', async () => {
    const { items } = await productService.listPublic({});

    expect(items.map((p) => p.id)).toEqual([3, 2, 1]);
  });

  it('sắp xếp bán chạy theo số lượng đã bán', async () => {
    const { items } = await productService.listPublic({ sort: 'best_selling' });

    expect(items.map((p) => p.id)).toEqual([2, 3, 1]);
  });
});

describe('productService.listPublic: lọc giá', () => {
  it('lọc minPrice và maxPrice chỉ giữ sản phẩm trong khoảng giá', async () => {
    const { items, meta } = await productService.listPublic({ minPrice: 400000, maxPrice: 900000, sort: 'price_asc' });

    expect(items.map((p) => p.price)).toEqual([600000, 900000]);
    expect(meta.total).toBe(2);
  });

  it('khoảng giá không có sản phẩm nào thì trả về danh sách rỗng', async () => {
    const { items, meta } = await productService.listPublic({ minPrice: 1000000 });

    expect(items).toEqual([]);
    expect(meta.total).toBe(0);
    expect(meta.priceRange).toBeNull();
    expect(productRepository.findByIds).toHaveBeenCalledWith([]);
  });

  it('meta.priceRange cho biết giá thấp nhất và cao nhất', async () => {
    const { meta } = await productService.listPublic({});

    expect(meta.priceRange).toEqual({ min: 300000, max: 900000 });
  });
});

describe('productService.listPublic: phân trang', () => {
  it('trang 2 với limit 2 chỉ còn 1 sản phẩm, meta.total vẫn là 3', async () => {
    const { items, meta } = await productService.listPublic({ sort: 'price_asc', page: 2, limit: 2 });

    expect(items.map((p) => p.price)).toEqual([900000]);
    expect(meta).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  it('chỉ tải chi tiết các sản phẩm của trang đang xem', async () => {
    await productService.listPublic({ sort: 'price_asc', page: 1, limit: 2 });

    expect(productRepository.findByIds).toHaveBeenCalledWith([1, 3]);
  });
});
