.PHONY: help db gen dev backend-build backend-test front-dev front-test verify

help:
	@echo "跨平台广告批量创建工作台 (front/ + backend/ Monorepo)"
	@echo "  make db            启动本地零配置 PGlite Socket (127.0.0.1:5432)"
	@echo "  make gen           基于 contracts/openapi/campaign-api.yaml 生成前后端契约代码"
	@echo "  make dev           一键并行启动 PGlite + Spring Boot(8080) + Vite(5173)"
	@echo "  make backend-test  运行 Java 静态检查、ArchUnit 架构守护与测试"
	@echo "  make front-test    运行前端 TypeScript、ESLint 与 Vitest 测试"
	@echo "  make verify        运行全栈零信任门禁（分支保护 + 契约 + 后端 + 前端）"

db:
	node scripts/start-pglite.mjs

gen:
	bash scripts/gen-contracts.sh

backend-dev:
	cd backend && mvn -pl campaign-api-web -am spring-boot:run -Dspring-boot.run.profiles=local

front-dev:
	cd front && npm run dev

dev:
	@echo "并行启动 PGlite Socket、Spring Boot (local) 与 Vite 前端..."
	@bash -c 'trap "kill 0" EXIT; \
		node scripts/start-pglite.mjs & \
		sleep 2; \
		(cd backend && mvn -pl campaign-api-web -am spring-boot:run -Dspring-boot.run.profiles=local) & \
		(cd front && npm run dev) & \
		wait'

backend-test:
	cd backend && mvn test checkstyle:check

front-test:
	cd front && npm run typecheck && npm run lint && npm test

verify:
	bash scripts/verify-all.sh
