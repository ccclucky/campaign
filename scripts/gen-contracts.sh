#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OPENAPI_SPEC="${ROOT_DIR}/contracts/openapi/campaign-api.yaml"

echo "[contracts] 校验 OpenAPI 契约文件存在性..."
test -f "${OPENAPI_SPEC}"

echo "[contracts] 生成前端 TypeScript 契约类型 (front/src/api/generated/schema.d.ts)..."
(
  cd "${ROOT_DIR}/front"
  npx --yes openapi-typescript "${OPENAPI_SPEC}" -o src/api/generated/schema.d.ts
)

echo "[contracts] 契约同步完成。"
