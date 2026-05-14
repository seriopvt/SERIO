import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

function startOfUtcToday() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json({ ok: false }, { status: admin.status });
  }

  const today = startOfUtcToday();
  const now = new Date();

  try {
    const [
      dauRows,
      generatedRecipesToday,
      failedLoginsToday,
      failedSignupsToday,
      signupsToday,
      feedbackToday,
      appSessions,
    ] = await Promise.all([
      db.activityLog.findMany({
        where: {
          date: today,
        },
        distinct: ["userId"],
        select: { userId: true },
      }),
      db.recipe.count({
        where: {
          createdAt: { gte: today },
        },
      }),
      db.usageEvent.count({
        where: {
          createdAt: { gte: today },
          eventType: "auth_login_failed",
        },
      }),
      db.usageEvent.count({
        where: {
          createdAt: { gte: today },
          eventType: "auth_signup_failed",
        },
      }),
      db.usageEvent.count({
        where: {
          createdAt: { gte: today },
          eventType: "auth_signup_success",
        },
      }),
      db.feedback.count({
        where: {
          createdAt: { gte: today },
        },
      }),
      db.appSession.findMany({
        where: {
          revokedAt: null,
          expiresAt: { gt: now },
        },
        select: { userId: true },
      }),
    ]);

    const currentlySignedIn = new Set(
      appSessions.map((s: { userId: string }) => s.userId)
    ).size;

    return NextResponse.json({
      ok: true,
      stats: {
        dailyActiveUsersToday: dauRows.length,
        currentlySignedIn,
        generatedRecipesToday,
        failedLoginsToday,
        failedSignupsToday,
        feedbackToday,
        signupsToday,
      },
    });
  } catch (err) {
    console.error("[GET /api/admin/stats]", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
