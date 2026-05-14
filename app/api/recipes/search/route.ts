import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import type { Prisma, Recipe, RecipeAm } from "@prisma/client";

export const dynamic = "force-dynamic";

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }

  return prev[b.length];
}

function rankByQuery<T extends { name: string }>(items: T[], query: string): T[] {
  const q = query.toLowerCase();
  return [...items].sort((a, b) => {
    const an = a.name.toLowerCase();
    const bn = b.name.toLowerCase();

    const aIncludes = an.includes(q) ? 0 : 1;
    const bIncludes = bn.includes(q) ? 0 : 1;
    if (aIncludes !== bIncludes) return aIncludes - bIncludes;

    const ad = levenshtein(an, q);
    const bd = levenshtein(bn, q);
    return ad - bd;
  });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const type = searchParams.get("type") ?? "all"; // "title" | "ingredient" | "all"

  if (!q || q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const userLocale = req.cookies.get("NEXT_LOCALE")?.value || "en";
  const isAm = userLocale === "am";

  try {
    const tokens = q.split(/\s+/).filter(Boolean);
    const patterns = [q, ...tokens].map((t) => `%${t}%`);

    // Ingredient search: Prisma's `hasSome` is case-sensitive for string[].
    // Use a SQL EXISTS + ILIKE against UNNEST(ingredients) for case-insensitive, partial matching.
    let ingredientIds: number[] = [];
    if (type === "ingredient" || type === "all") {
      const clauses = patterns.map((_, idx) => `ing ILIKE $${idx + 1}`).join(" OR ");
      const rows = (await db.$queryRawUnsafe(
        `
        SELECT r.id
        FROM "Recipe" r
        WHERE r.generated_by IS NULL
          AND EXISTS (
            SELECT 1
            FROM unnest(r.ingredients) ing
            WHERE ${clauses}
          )
        ORDER BY r.created_at DESC
        LIMIT 50
        `,
        ...patterns
      )) as Array<{ id: number }>;

      ingredientIds = rows.map((r) => r.id);
    }

    // Title/all: get a bigger candidate set, then rank fuzzily in memory.
    const titleCandidates = (type === "title" || type === "all")
      ? await db.recipe.findMany({
          where: {
            generatedBy: null,
            OR: ((): Prisma.RecipeWhereInput[] => {
              const or: Prisma.RecipeWhereInput[] = [
                { name: { contains: q, mode: "insensitive" as const } },
              ];
              if (isAm) {
                or.push({
                  recipeAm: {
                    is: { name: { contains: q, mode: "insensitive" as const } },
                  },
                });
              }
              return or;
            })(),
          },
          take: 80,
          orderBy: { createdAt: "desc" },
          include: { recipeAm: isAm },
        })
      : [];

    const ingredientCandidates =
      ingredientIds.length > 0
        ? await db.recipe.findMany({
            where: { id: { in: ingredientIds } },
            take: 80,
            orderBy: { createdAt: "desc" },
            include: { recipeAm: isAm },
          })
        : [];

    const combined = [...titleCandidates, ...ingredientCandidates];
    const uniqueById = new Map<number, (Recipe & { recipeAm: RecipeAm | null })>();
    for (const r of combined as Array<Recipe & { recipeAm: RecipeAm | null }>) {
      uniqueById.set(r.id, r);
    }

    const ranked = rankByQuery(Array.from(uniqueById.values()), q).slice(0, 10);

    // Shape the response — pull spiceLevel and isVegan from the JSON blob
    type RecipeWithAm = Recipe & { recipeAm: RecipeAm | null };
    const results = (ranked as RecipeWithAm[]).map((r) => {
      const source = isAm && r.recipeAm ? r.recipeAm : r;
      const data = source.recipeData as Record<string, unknown> | null;
      return {
        id: r.id,
        name: source.name,
        difficulty: source.difficulty,
        prepTime: source.prepTime,
        cookTime: source.cookTime,
        servings: source.servings,
        ingredients: source.ingredients.slice(0, 5), // preview only
        spiceLevel: (data?.spiceLevel as string) ?? "medium",
        isVegan: (data?.isVegan as boolean) ?? false,
      };
    });

    return NextResponse.json({ results });
  } catch (err) {
    console.error("[/api/recipes/search] Error:", err);
    return NextResponse.json(
      { error: "Search failed. Please try again." },
      { status: 500 }
    );
  }
}
