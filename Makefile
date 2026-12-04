.PHONY: help gen backend-dev front-dev dev backend-test front-test verify

help:
	@echo "跨平台广告批量创建工作台 (front/ + backend/ 双服务 Monorepo)"
	@echo "  make backend-dev   启动 Java 后端 (8080，自动内置启动 PostgreSQL + Flyway 初始化)"
	@echo "  make front-dev     启动 React 前端 (5173，自动代理 /api -> 8080)"
	@echo "  make dev           一键并行启动后端 (8080) + 前端 (5173)"
	@echo "  make gen           基于 contracts/openapi/campaign-api.yaml 生成前端契约类型"
	@echo "  make backend-test  运行 Java 静态检查、ArchUnit 架构守护与测试"
	@echo "  make front-test    运行前端 TypeScript、ESLint 与 Vitest 测试"
	@echo "  make verify        运行全栈零信任门禁（分支保护 + 契约 + 后端 + 前端）"

gen:
	bash scripts/gen-contracts.sh

backend-dev:
	cd backend && mvn install -DskipTests -q && mvn -pl campaign-api-web spring-boot:run -Dspring-boot.run.profiles=local

front-dev:
	cd front && npm run dev

dev:
	@echo "并行启动 Java 后端 (8080，内置 PostgreSQL) 与 React 前端 (5173)..."
	@bash -c 'trap "kill 0" EXIT; \
		(cd backend && mvn install -DskipTests -q && mvn -pl campaign-api-web spring-boot:run -Dspring-boot.run.profiles=local) & \
		(cd front && npm run dev) & \
		wait'

backend-test:
	cd backend && mvn test checkstyle:check

front-test:
	cd front && npm run typecheck && npm run lint && npm test

verify:
	bash scripts/verify-all.sh
