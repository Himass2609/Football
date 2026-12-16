import { beforeEach, describe, expect, it, vi } from 'vitest';
import { masterDataService } from '../src/services/master-data.service.js';
import { masterDataSchemas } from '../src/validators/master-data.validator.js';

// vi.hoisted: tạo biến trước khi vi.mock chạy
const repo = vi.hoisted(() => ({ findById: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() }));
const prisma = vi.hoisted(() => ({
  brand: { findFirst: vi.fn() },
  category: { findFirst: vi.fn(), count: vi.fn(), findUnique: vi.fn() },
  size: { findFirst: vi.fn() },
}));
vi.mock('../src/lib/prisma.js', () => ({ prisma }));
vi.mock('../src/repositories/crud.repository.js', () => ({ createCrudRepository: () => repo }));

const unused = { products: 0, children: 0, vouchers: 0, promotions: 0 };
const category = (overrides) => ({ id: 1, name: 'Áo CLB', parentId: null, _count: unused, ...overrides });

beforeEach(() => vi.clearAllMocks());

describe('masterDataService.remove', () => {
  it('danh mục còn sản phẩm thì không được xóa', async () => {
    repo.findById.mockResolvedValue(category({ _count: { ...unused, products: 5 } }));

    await expect(masterDataService.remove('categories', 1)).rejects.toMatchObject({ status: 409, code: 'IN_USE' });
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('danh mục còn danh mục con thì không được xóa', async () => {
    repo.findById.mockResolvedValue(category({ _count: { ...unused, children: 2 } }));

    await expect(masterDataService.remove('categories', 1)).rejects.toMatchObject({ code: 'IN_USE' });
  });

  it('danh mục không được dùng thì xóa được', async () => {
    repo.findById.mockResolvedValue(category());

    await masterDataService.remove('categories', 1);

    expect(repo.remove).toHaveBeenCalledWith(1);
  });

  it('không tìm thấy danh mục thì lỗi 404', async () => {
    repo.findById.mockResolvedValue(null);

    await expect(masterDataService.remove('categories', 99)).rejects.toMatchObject({ status: 404 });
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('loại dữ liệu không tồn tại thì lỗi 404', async () => {
    await expect(masterDataService.remove('khong-co', 1)).rejects.toMatchObject({ status: 404 });
  });
});

describe('masterDataService.create', () => {
  it('trùng tên thương hiệu thì lỗi 409 DUPLICATE và không tạo', async () => {
    prisma.brand.findFirst.mockResolvedValue({ id: 3 });

    await expect(masterDataService.create('brands', { name: 'Nike' })).rejects.toMatchObject({ status: 409, code: 'DUPLICATE' });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('tạo mới thì tự sinh slug từ tên tiếng Việt', async () => {
    prisma.category.findFirst.mockResolvedValue(null);
    repo.create.mockResolvedValue({ id: 5 });
    repo.findById.mockResolvedValue(category({ id: 5 }));

    await masterDataService.create('categories', { name: 'Áo Đội Tuyển' });

    expect(repo.create).toHaveBeenCalledWith({ name: 'Áo Đội Tuyển', slug: 'ao-doi-tuyen' });
  });

  it('danh mục cha không tồn tại thì lỗi INVALID_REFERENCE', async () => {
    prisma.category.findFirst.mockResolvedValue(null);
    prisma.category.count.mockResolvedValue(0);

    await expect(masterDataService.create('categories', { name: 'Retro', parentId: 42 })).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_REFERENCE',
    });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('size chỉ bị coi là trùng khi trùng cả tên và loại size', async () => {
    prisma.size.findFirst.mockResolvedValue(null);
    repo.create.mockResolvedValue({ id: 1 });
    repo.findById.mockResolvedValue({ id: 1, name: 'M', sizeType: 'KID', _count: { variants: 0 } });

    await masterDataService.create('sizes', { name: 'M', sizeType: 'KID' });

    expect(prisma.size.findFirst.mock.calls[0][0].where.OR).toEqual([{ name: 'M', sizeType: 'KID' }]);
  });
});

describe('masterDataService.update', () => {
  it('danh mục không thể chọn chính nó làm cha', async () => {
    repo.findById.mockResolvedValue(category());

    await expect(masterDataService.update('categories', 1, { parentId: 1 })).rejects.toMatchObject({ code: 'INVALID_PARENT' });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('không thể chọn danh mục cháu làm cha (tránh vòng lặp cây danh mục)', async () => {
    // Cây hiện tại: 1 → 2 → 3. Đặt cha của 1 là 3 sẽ tạo vòng lặp
    repo.findById.mockResolvedValue(category());
    prisma.category.count.mockResolvedValue(1);
    prisma.category.findUnique.mockImplementation(async ({ where }) => ({ 3: { parentId: 2 }, 2: { parentId: 1 } })[where.id]);

    await expect(masterDataService.update('categories', 1, { parentId: 3 })).rejects.toMatchObject({ code: 'INVALID_PARENT' });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('đổi tên trùng với chính nó thì không bị báo trùng (bỏ qua bản ghi đang sửa)', async () => {
    repo.findById.mockResolvedValue(category());
    prisma.category.findFirst.mockResolvedValue(null);

    await masterDataService.update('categories', 1, { name: 'Áo CLB' });

    expect(prisma.category.findFirst.mock.calls[0][0].where.id).toEqual({ not: 1 });
    expect(repo.update).toHaveBeenCalledWith(1, { name: 'Áo CLB', slug: 'ao-clb' });
  });
});

describe('masterDataService.getById', () => {
  it('trả về usageCount bằng tổng số liên kết', async () => {
    repo.findById.mockResolvedValue(category({ _count: { products: 3, children: 1, vouchers: 0, promotions: 1 } }));

    const item = await masterDataService.getById('categories', 1);

    expect(item.usageCount).toBe(5);
    expect(item).not.toHaveProperty('_count');
  });
});

describe('masterDataSchemas', () => {
  it('mã màu đúng dạng #RRGGBB thì được chấp nhận và đổi sang chữ hoa', () => {
    const result = masterDataSchemas.colors.safeParse({ name: 'Đỏ', hex: '#ff0000' });

    expect(result.success).toBe(true);
    expect(result.data.hex).toBe('#FF0000');
  });

  it.each(['ff0000', '#f00', '#GG0000', 'red'])('mã màu "%s" sai dạng bị từ chối', (hex) => {
    expect(masterDataSchemas.colors.safeParse({ name: 'Đỏ', hex }).success).toBe(false);
  });

  it('tên danh mục để trống bị từ chối', () => {
    expect(masterDataSchemas.categories.safeParse({ name: '   ' }).success).toBe(false);
  });
});
