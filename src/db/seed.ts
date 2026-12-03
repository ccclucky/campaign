import "dotenv/config";
import { getDb } from "@/db";
import { seedMasterData } from "@/db/seed-data";

async function main() {
  const db = getDb();
  await seedMasterData(db);
  console.log("全局基础主数据与预置素材 Seed 完成（幂等写入）。");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed 执行失败:", err);
    process.exit(1);
  });
