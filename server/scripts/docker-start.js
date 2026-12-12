// Khởi động trong Docker: cập nhật bảng → nạp dữ liệu mẫu nếu DB còn trống → chạy server
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const SERVER_DIR = path.resolve(import.meta.dirname, '..');

function run(label, args) {
  console.info(`[docker] ${label}...`);
  const { status } = spawnSync(process.execPath, args, { cwd: SERVER_DIR, stdio: 'inherit' });
  if (status !== 0) {
    console.error(`[docker] ${label} thất bại`);
    process.exit(1);
  }
}

// Đơn hàng được seed sau cùng → chưa có đơn nghĩa là chưa seed xong.
// Không seed lại khi đã có dữ liệu vì seed ghi đè giá và quyền admin đã chỉnh.
async function isEmpty() {
  const prisma = new PrismaClient();
  try {
    return (await prisma.order.count()) === 0;
  } finally {
    await prisma.$disconnect();
  }
}

run('Cập nhật cấu trúc database', ['node_modules/prisma/build/index.js', 'migrate', 'deploy']);
if (await isEmpty()) run('Nạp dữ liệu mẫu', ['prisma/seed.js']);

await import('../src/server.js');
