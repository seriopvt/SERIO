import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return NextResponse.json({ ok: false }, { status: admin.status });
  }

  const { searchParams } = new URL(req.url);
  const takeParam = searchParams.get("take");
  const take = Math.min(Math.max(Number(takeParam ?? 50) || 50, 1), 100);

  try {
    const feedback = await db.feedback.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take,
      select: {
        id: true,
        context: true,
        message: true,
        rating: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json({ ok: true, feedback });
  } catch (err) {
    console.error("[GET /api/admin/feedback]", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
