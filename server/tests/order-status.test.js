import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ORDER_TRANSITIONS } from '../src/config/constants.js';
import { orderRepository } from '../src/repositories/order.repository.js';
import { orderService } from '../src/services/order.service.js';

// vi.hoisted: tạo biến trước khi vi.mock chạy
const prisma = vi.hoisted(() => ({ $transaction: vi.fn() }));
vi.mock('../src/lib/prisma.js', () => ({ prisma }));
vi.mock('../src/repositories/order.repository.js', () => ({
  orderRepository: { findDetail: vi.fn(), findForUpdate: vi.fn(), reviewsByProduct: vi.fn() },
}));
vi.mock('../src/repositories/cart.repository.js', () => ({ cartRepository: {} }));
vi.mock('../src/repositories/setting.repository.js', () => ({ settingRepository: {} }));

const order = {
  id: 1,
  orderCode: 'JS261215ABCD',
  status: 'PENDING',
  paymentMethod: 'COD',
  paymentStatus: 'UNPAID',
  voucherId: null,
  details: [],
  payments: [],
  history: [],
  customer: { id: 2 },
};

// Database giả bên trong transaction: ghi lại mọi lệnh để kiểm tra
function fakeTx({ updatedRows = 1 } = {}) {
  return {
    order: { updateMany: vi.fn().mockResolvedValue({ count: updatedRows }) },
    payment: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    orderStatusHistory: { create: vi.fn() },
    productVariant: { update: vi.fn().mockResolvedValue({ stockQuantity: 12 }) },
    inventoryLog: { create: vi.fn() },
    product: { update: vi.fn() },
    $executeRaw: vi.fn().mockResolvedValue(1),
  };
}

// Cho $transaction chạy thật hàm bên trong với database giả
const runTransactionWith = (tx) => prisma.$transaction.mockImplementation((fn) => fn(tx));

beforeEach(() => {
  vi.clearAllMocks();
  orderRepository.reviewsByProduct.mockResolvedValue(new Map());
});

describe('ORDER_TRANSITIONS (vòng đời đơn hàng)', () => {
  it('chỉ cho phép đi tiến theo đúng thứ tự', () => {
    expect(ORDER_TRANSITIONS).toEqual({
      PENDING: ['CONFIRMED', 'CANCELLED'],
      CONFIRMED: ['PROCESSING', 'CANCELLED'],
      PROCESSING: ['SHIPPING'],
      SHIPPING: ['DELIVERED'],
      DELIVERED: [],
      CANCELLED: [],
    });
  });
});

describe('orderService.changeStatus: chặn chuyển trạng thái sai', () => {
  it('không tìm thấy đơn thì lỗi 404', async () => {
    orderRepository.findDetail.mockResolvedValue(null);

    await expect(orderService.changeStatus(1, { status: 'CONFIRMED' }, 99)).rejects.toMatchObject({ status: 404 });
  });

  it('đơn đã giao không thể chuyển về đang xử lý', async () => {
    orderRepository.findDetail.mockResolvedValue({ ...order, status: 'DELIVERED' });

    await expect(orderService.changeStatus(1, { status: 'PROCESSING' }, 99)).rejects.toMatchObject({
      status: 422,
      code: 'INVALID_TRANSITION',
    });
    // Bị chặn thì không được đụng tới database
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPING', 'DELIVERED'])('đơn đã hủy không chuyển sang %s được nữa', async (status) => {
    orderRepository.findDetail.mockResolvedValue({ ...order, status: 'CANCELLED' });

    await expect(orderService.changeStatus(1, { status }, 99)).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
  });

  it('không được nhảy cóc từ chờ xác nhận sang đã giao', async () => {
    orderRepository.findDetail.mockResolvedValue(order);

    await expect(orderService.changeStatus(1, { status: 'DELIVERED' }, 99)).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
  });

  it('đơn đang giao thì admin không hủy được', async () => {
    orderRepository.findDetail.mockResolvedValue({ ...order, status: 'SHIPPING' });

    await expect(orderService.changeStatus(1, { status: 'CANCELLED' }, 99)).rejects.toMatchObject({ code: 'INVALID_TRANSITION' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('đơn online chưa trả tiền thì admin không xác nhận được, lỗi PAYMENT_REQUIRED', async () => {
    orderRepository.findDetail.mockResolvedValue({ ...order, paymentMethod: 'ONLINE', paymentStatus: 'UNPAID' });

    await expect(orderService.changeStatus(1, { status: 'CONFIRMED' }, 99)).rejects.toMatchObject({
      status: 422,
      code: 'PAYMENT_REQUIRED',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('orderService.changeStatus: chuyển hợp lệ', () => {
  it('PENDING sang CONFIRMED thì cập nhật có điều kiện và ghi lịch sử trong 1 transaction', async () => {
    orderRepository.findDetail.mockResolvedValue(order);
    const tx = fakeTx();
    runTransactionWith(tx);

    const result = await orderService.changeStatus(1, { status: 'CONFIRMED', note: 'OK' }, 99);

    expect(prisma.$transaction).toHaveBeenCalledOnce();
    // Chỉ cập nhật nếu đơn vẫn đang ở trạng thái cũ (tránh 2 admin sửa cùng lúc)
    expect(tx.order.updateMany).toHaveBeenCalledWith({ where: { id: 1, status: 'PENDING' }, data: { status: 'CONFIRMED' } });
    expect(tx.orderStatusHistory.create).toHaveBeenCalledWith({
      data: { orderId: 1, fromStatus: 'PENDING', toStatus: 'CONFIRMED', note: 'OK', changedById: 99 },
    });
    expect(result.nextStatuses).toBeDefined();
  });

  it('đơn online đã trả tiền thì xác nhận được', async () => {
    orderRepository.findDetail.mockResolvedValue({ ...order, paymentMethod: 'ONLINE', paymentStatus: 'PAID' });
    runTransactionWith(fakeTx());

    await expect(orderService.changeStatus(1, { status: 'CONFIRMED' }, 99)).resolves.toBeTruthy();
  });

  it('đơn COD giao thành công thì đánh dấu đã thu tiền', async () => {
    orderRepository.findDetail.mockResolvedValue({ ...order, status: 'SHIPPING' });
    const tx = fakeTx();
    runTransactionWith(tx);

    await orderService.changeStatus(1, { status: 'DELIVERED' }, 99);

    expect(tx.order.updateMany.mock.calls[0][0].data).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID' });
    expect(tx.payment.updateMany.mock.calls[0][0].data).toMatchObject({ status: 'SUCCESS', transactionRef: 'COD-JS261215ABCD' });
  });

  it('đơn vừa bị người khác cập nhật thì lỗi 409 STALE_ORDER và không ghi lịch sử', async () => {
    orderRepository.findDetail.mockResolvedValue(order);
    const tx = fakeTx({ updatedRows: 0 });
    runTransactionWith(tx);

    await expect(orderService.changeStatus(1, { status: 'CONFIRMED' }, 99)).rejects.toMatchObject({ status: 409, code: 'STALE_ORDER' });
    expect(tx.orderStatusHistory.create).not.toHaveBeenCalled();
  });
});

describe('Hủy đơn: hoàn kho và hoàn lượt voucher', () => {
  const withItems = {
    ...order,
    voucherId: 7,
    details: [
      { variantId: 11, productId: 1, quantity: 2 },
      { variantId: 12, productId: 2, quantity: 1 },
    ],
  };

  it('admin hủy đơn đã xác nhận thì cộng lại kho từng biến thể, ghi InventoryLog CANCEL và hoàn voucher', async () => {
    orderRepository.findDetail.mockResolvedValue({ ...order, status: 'CONFIRMED' });
    orderRepository.findForUpdate.mockResolvedValue({ ...withItems, status: 'CONFIRMED' });
    const tx = fakeTx();
    runTransactionWith(tx);

    await orderService.changeStatus(1, { status: 'CANCELLED', note: 'Hết hàng' }, 99);

    expect(tx.productVariant.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 11 }, data: { stockQuantity: { increment: 2 } } }));
    expect(tx.productVariant.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 12 }, data: { stockQuantity: { increment: 1 } } }));
    expect(tx.inventoryLog.create).toHaveBeenCalledTimes(2);
    expect(tx.inventoryLog.create.mock.calls[0][0].data).toMatchObject({ variantId: 11, change: 2, reason: 'CANCEL', orderId: 1 });
    expect(tx.$executeRaw).toHaveBeenCalledOnce(); // hoàn 1 lượt dùng voucher
    expect(tx.orderStatusHistory.create.mock.calls[0][0].data).toMatchObject({ fromStatus: 'CONFIRMED', toStatus: 'CANCELLED', note: 'Hết hàng' });
  });

  it('hủy đơn đã thanh toán thì chuyển trạng thái thanh toán sang REFUNDED', async () => {
    orderRepository.findDetail.mockResolvedValue({ ...order, status: 'CONFIRMED' });
    orderRepository.findForUpdate.mockResolvedValue({ ...order, status: 'CONFIRMED', paymentMethod: 'ONLINE', paymentStatus: 'PAID' });
    const tx = fakeTx();
    runTransactionWith(tx);

    await orderService.changeStatus(1, { status: 'CANCELLED' }, 99);

    expect(tx.order.updateMany.mock.calls[0][0].data).toMatchObject({ status: 'CANCELLED', paymentStatus: 'REFUNDED' });
  });

  it('đơn đã bị hủy bởi yêu cầu khác cùng lúc thì không hoàn kho lần 2', async () => {
    orderRepository.findDetail.mockResolvedValue({ ...order, status: 'CONFIRMED' });
    orderRepository.findForUpdate.mockResolvedValue({ ...withItems, status: 'CONFIRMED' });
    const tx = fakeTx({ updatedRows: 0 });
    runTransactionWith(tx);

    await expect(orderService.changeStatus(1, { status: 'CANCELLED' }, 99)).rejects.toMatchObject({ code: 'INVALID_STATUS' });
    expect(tx.productVariant.update).not.toHaveBeenCalled();
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});

describe('orderService.cancelByCustomer', () => {
  const customer = { id: 5, customerId: 2 };

  it('khách không hủy được đơn đã xác nhận', async () => {
    orderRepository.findDetail.mockResolvedValue({ ...order, status: 'CONFIRMED' });

    await expect(orderService.cancelByCustomer(customer, order.orderCode, { reason: 'Đổi ý' })).rejects.toMatchObject({
      code: 'INVALID_STATUS',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('khách hủy đơn của người khác (không tìm thấy theo customerId) thì lỗi 404', async () => {
    orderRepository.findDetail.mockResolvedValue(null);

    await expect(orderService.cancelByCustomer(customer, 'JS261215ZZZZ', { reason: 'Đổi ý' })).rejects.toMatchObject({ status: 404 });
    expect(orderRepository.findDetail).toHaveBeenCalledWith({ orderCode: 'JS261215ZZZZ', customerId: 2 });
  });

  it('khách hủy đơn đang chờ xác nhận thì hủy thành công và ghi người hủy', async () => {
    orderRepository.findDetail.mockResolvedValue(order);
    orderRepository.findForUpdate.mockResolvedValue({ ...order, details: [{ variantId: 11, productId: 1, quantity: 1 }] });
    const tx = fakeTx();
    runTransactionWith(tx);

    await orderService.cancelByCustomer(customer, order.orderCode, { reason: 'Đổi ý' });

    // Khách chỉ được hủy khi đơn còn PENDING, kiểm tra lại ngay trong câu lệnh cập nhật
    expect(tx.order.updateMany.mock.calls[0][0].where).toEqual({ id: 1, status: { in: ['PENDING'] } });
    expect(tx.productVariant.update).toHaveBeenCalledOnce();
    expect(tx.orderStatusHistory.create.mock.calls[0][0].data).toMatchObject({ changedById: 5, note: 'Đổi ý' });
  });
});
