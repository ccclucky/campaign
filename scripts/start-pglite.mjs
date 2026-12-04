#!/usr/bin/env node
/**
 * 本地零配置 PGlite Socket 启动脚本
 * 通过官方 @electric-sql/pglite-socket 将 .data/pglite/local 暴露为标准 PostgreSQL TCP 端口，
 * 供 Java Spring Boot (PostgreSQL JDBC + Alibaba Druid) 本地直连。
 */
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const host = process.env.PGLITE_HOST || "127.0.0.1";
const port = Number(process.env.PGLITE_PORT || 5432);
const dataDir = path.resolve(
  process.cwd(),
  process.env.PGLITE_DATA_DIR || ".data/pglite/local"
);

fs.mkdirSync(dataDir, { recursive: true });

const db = await PGlite.create({ dataDir });
const server = new PGLiteSocketServer({ db, host, port });

await server.start();
console.log(
  `[pglite-socket] 已启动本地 PostgreSQL 兼容服务: postgresql://postgres:postgres@${host}:${port}/postgres (数据目录: ${dataDir})`
);

const shutdown = async () => {
  console.log("\n[pglite-socket] 正在优雅关闭...");
  await server.stop();
  await db.close();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
