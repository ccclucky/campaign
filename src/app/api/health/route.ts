import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDbAsync } from "@/db";
import { isBlobConfigured } from "@/lib/env";

export async function GET() {
  const blobConfigured = isBlobConfigured();
  try {
    const db = await getDbAsync();
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({
      status: "ok",
      database: { connected: true },
      blob: {
        configured: blobConfigured,
        mode: blobConfigured ? "vercel_blob" : "preset_assets_only",
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[Health Check Error]", err);
    return NextResponse.json(
      {
        status: "degraded",
        database: { connected: false },
        blob: {
          configured: blobConfigured,
          mode: blobConfigured ? "vercel_blob" : "preset_assets_only",
        },
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
