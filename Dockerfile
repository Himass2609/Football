# Image chạy cả API lẫn giao diện (Express phục vụ client/ và /api)
FROM node:22-bookworm-slim

# Prisma cần openssl để kết nối SQL Server
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app/server

# Cài thư viện trước khi chép code để tận dụng cache khi build lại
COPY server/package.json server/package-lock.json ./
COPY server/prisma ./prisma
RUN npm ci && npx prisma generate && npx prisma version

COPY server/ ./
COPY client/ /app/client/
# Ảnh sản phẩm có sẵn: đóng gói kèm để chạy được trên cloud (docker compose vẫn gắn đè thư mục trên máy)
COPY image/ /app/image/

# Mã commit của bản đóng gói, hiện ở /api/health để CD biết cloud đã chạy đúng bản mới chưa
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION

# Không chạy bằng root; uploads là nơi duy nhất app ghi file
RUN mkdir -p uploads && chown -R node:node uploads
USER node

EXPOSE 3000
# Lần đầu nạp dữ liệu mẫu có thể mất vài phút; trong start-period lỗi không bị tính
HEALTHCHECK --interval=10s --timeout=5s --start-period=600s --retries=6 \
  CMD ["node", "-e", "fetch('http://localhost:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", "scripts/docker-start.js"]
