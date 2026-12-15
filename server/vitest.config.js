import { defineConfig } from 'vitest/config';

// Unit test không kết nối database: mọi truy cập DB đều được giả lập bằng vi.mock.
// Biến môi trường dưới đây chỉ để env.js không báo thiếu khi chạy test (máy cá nhân lẫn CI).
export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'sqlserver://localhost:1433;database=test;user=test;password=test',
      JWT_SECRET: 'chi-dung-cho-unit-test',
    },
    coverage: {
      include: ['src/services/**', 'src/middlewares/**', 'src/validators/**'],
      reporter: ['text', 'html'],
    },
  },
});
