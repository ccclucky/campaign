#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

CURRENT_BRANCH="$(git -C "${ROOT_DIR}" rev-parse --abbrev-ref HEAD)"
if [ "${CURRENT_BRANCH}" = "main" ]; then
  echo "[FAIL] 当前位于 main 分支！严禁在 main 分支执行开发与校验提交。"
  exit 1
fi

echo "==> [1/3] 校验 OpenAPI 契约文件..."
test -f "${ROOT_DIR}/contracts/openapi/campaign-api.yaml"

echo "==> [2/3] 运行后端 Maven 编译、Checkstyle、ArchUnit 与测试..."
(
  cd "${ROOT_DIR}/backend"
  mvn test checkstyle:check
)

echo "==> [3/3] 运行前端 TypeScript 严格检查、ESLint 边界与 Vitest 测试..."
(
  cd "${ROOT_DIR}/front"
  npm run typecheck
  npm run lint
  npm test
)

echo "[OK] 全栈零信任门禁全部通过。"
