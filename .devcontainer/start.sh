#!/usr/bin/env bash
# Chạy khi Codespace khởi động: dựng web + SQL Server, rồi mở cổng 3000 cho người ngoài truy cập.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "[codespace] Đợi Docker sẵn sàng..."
for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done

echo "[codespace] Dựng website (lần đầu mất khoảng 5–10 phút để tải image và nạp dữ liệu mẫu)..."
docker compose up -d --build

# Cổng mặc định là Private (chỉ chủ Codespace xem được) → chuyển sang Public để gửi link cho người khác
if [ -n "${CODESPACE_NAME:-}" ]; then
  gh codespace ports visibility 3000:public -c "$CODESPACE_NAME" >/dev/null 2>&1 \
    || echo "[codespace] Chưa mở công khai được: vào tab PORTS, chuột phải cổng 3000 → Port Visibility → Public"
  echo "[codespace] Địa chỉ website: https://${CODESPACE_NAME}-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
fi
echo "[codespace] Xem tiến độ: docker compose logs -f app"
