import { NextRequest, NextResponse } from "next/server";
import { requireAuth, serializeUser } from "@/lib/auth";
import { handleRouteError } from "@/lib/errors";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    return NextResponse.json({
      user: serializeUser(user),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
