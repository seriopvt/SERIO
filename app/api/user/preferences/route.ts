import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";

function normalizeAllergyIngredients(input: unknown) {
  if (!Array.isArray(input)) return { ok: false as const, error: "invalid_body" as const };

  const trimmed = input
    .filter((v) => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 50)
    .map((v) => v.slice(0, 50));

  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const item of trimmed) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }

  return { ok: true as const, value: deduped };
}

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { allergyIngredients: true },
  });

  return NextResponse.json({ allergyIngredients: user?.allergyIngredients ?? [] }, { status: 200 });
}

export async function PUT(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const normalized = normalizeAllergyIngredients((body as { allergyIngredients?: unknown })?.allergyIngredients);
  if (!normalized.ok) {
    return NextResponse.json({ error: normalized.error }, { status: 400 });
  }

  await db.user.update({
    where: { id: userId },
    data: { allergyIngredients: normalized.value },
  });

  return NextResponse.json({ allergyIngredients: normalized.value }, { status: 200 });
}

