// Khởi động trong Docker: cập nhật bảng → nạp dữ liệu mẫu nếu DB còn trống → chạy server
import { spawn, spawnSync } from 'node:child_process';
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
const needSeed = await isEmpty();

// Trên cloud (SEED_IN_BACKGROUND=true): mở web trước rồi nạp dữ liệu chạy nền, vì máy yếu nạp mất vài phút
// mà nền tảng sẽ báo lỗi nếu web chậm mở cổng. Còn lại: nạp xong mới mở web (CI chờ có dữ liệu rồi mới gọi thử).
if (needSeed && process.env.SEED_IN_BACKGROUND === 'true') {
  await import('../src/server.js');
  console.info('[docker] Nạp dữ liệu mẫu chạy nền...');
  spawn(process.execPath, ['prisma/seed.js'], { cwd: SERVER_DIR, stdio: 'inherit' }).on('exit', (code) =>
    console.info(code === 0 ? '[docker] Nạp dữ liệu mẫu xong' : '[docker] Nạp dữ liệu mẫu thất bại'),
  );
} else {
  if (needSeed) run('Nạp dữ liệu mẫu', ['prisma/seed.js']);
  await import('../src/server.js');
}
