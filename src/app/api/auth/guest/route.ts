import crypto from "crypto";
import { NextResponse } from "next/server";
import { getDbAsync } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, setSessionCookie, serializeUser } from "@/lib/auth";
import { handleRouteError } from "@/lib/errors";
import { importDemoDataForUser } from "@/lib/demo-seed";

export async function POST() {
  try {
    const db = await getDbAsync();
    const suffix = crypto.randomBytes(3).toString("hex");
    const username = `guest_${suffix}`;
    const randomPassword = crypto.randomBytes(16).toString("hex");

    const [created] = await db
      .insert(users)
      .values({
        username,
        passwordHash: hashPassword(randomPassword),
        monthlyQuota: 300,
        onboardingCompleted: true,
        isGuest: true,
      })
      .returning();

    const demoSummary = await importDemoDataForUser(created.id);

    const response = NextResponse.json(
      {
        user: serializeUser(created),
        isNewUser: true,
        demoImported: true,
        demoSummary,
      },
      { status: 201 }
    );
    setSessionCookie(response, created);
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
