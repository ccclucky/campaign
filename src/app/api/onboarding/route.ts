import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDbAsync } from "@/db";
import { users } from "@/db/schema";
import { requireAuth, serializeUser } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";
import { importDemoDataForUser } from "@/lib/demo-seed";

const onboardingSchema = z.object({
  action: z.enum(["import_demo", "skip"]),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new AppError(422, "VALIDATION_ERROR", "请提供合法的引导操作参数");
    }

    const { action } = onboardingSchema.parse(rawBody);
    const db = await getDbAsync();

    let demoSummary = null;
    if (action === "import_demo") {
      demoSummary = await importDemoDataForUser(user.id);
    }

    const [updated] = await db
      .update(users)
      .set({ onboardingCompleted: true })
      .where(eq(users.id, user.id))
      .returning();

    return NextResponse.json({
      user: serializeUser(updated),
      demoImported: action === "import_demo",
      demoSummary,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
