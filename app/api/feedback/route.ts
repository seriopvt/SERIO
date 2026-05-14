import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

type FeedbackBody = {
  context?: unknown;
  message?: unknown;
  rating?: unknown;
  metadata?: unknown;
};

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  let body: FeedbackBody = {};
  try {
    body = (await req.json()) as FeedbackBody;
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON" }, { status: 400 });
  }

  const context = typeof body.context === "string" ? body.context.trim().slice(0, 50) : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  let rating: number | null = null;
  if (typeof body.rating === "number" && Number.isFinite(body.rating)) {
    rating = Math.trunc(body.rating);
  } else if (typeof body.rating === "string" && body.rating.trim() !== "") {
    const parsed = Number(body.rating);
    if (Number.isFinite(parsed)) rating = Math.trunc(parsed);
  }

  if (!context) {
    return NextResponse.json({ ok: false, message: "Context is required" }, { status: 400 });
  }

  if (!message) {
    return NextResponse.json({ ok: false, message: "Message is required" }, { status: 400 });
  }

  if (rating !== null && (rating < 1 || rating > 5)) {
    return NextResponse.json({ ok: false, message: "Rating must be 1–5" }, { status: 400 });
  }

  try {
    const feedback = await db.feedback.create({
      data: {
        userId: session.user.id,
        context,
        message,
        rating: rating ?? undefined,
        metadata: (body.metadata ?? undefined) as Prisma.InputJsonValue,
      },
      select: {
        id: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ ok: true, feedback });
  } catch (err) {
    console.error("[POST /api/feedback]", err);
    return NextResponse.json({ ok: false, message: "Failed to save feedback" }, { status: 500 });
  }
}
