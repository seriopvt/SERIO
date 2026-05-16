import { NextRequest, NextResponse } from "next/server";
import { generateEthiopianRecipe as generateWithGemini, GeneratedRecipe, RecipePreferences } from "@/lib/gemini";
import { generateEthiopianRecipe as generateWithOpenRouter } from "@/lib/openrouter";
import { db } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { decrypt } from "@/lib/encryption";
import { Prisma } from "@prisma/client";

async function logUsageEvent(params: {
  userId: string | null;
  eventType: string;
  success: boolean;
  metadata?: Record<string, unknown>;
}) {
  try {
    await db.usageEvent.create({
      data: {
        userId: params.userId,
        eventType: params.eventType.slice(0, 80),
        success: params.success,
        metadata: (params.metadata ?? undefined) as Prisma.InputJsonValue,
      },
    });
  } catch (err) {
    console.error("[/api/recipes/generate] UsageEvent logging failed:", err);
  }
}

async function logGenerateActivity(userId: string) {
  try {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    await db.activityLog.create({
      data: {
        userId,
        date: today,
        action: "generate",
      },
    });
  } catch (err) {
    console.error("[/api/recipes/generate] ActivityLog logging failed:", err);
  }
}

export async function POST(req: NextRequest) {
  // ── Auth ─────────────────────────────────────────────────────────────
  const session = await auth();
  const sessionUserId = session?.user?.id ?? null;
  let allergyIngredients: string[] = [];

  // ── Resolve user's Gemini API key ────────────────────────────────────
  // Priority: user's own DB key → server env key
  let resolvedApiKey: string | undefined;

  if (session?.user?.id) {
    try {
      const userRecord = await db.user.findUnique({
        where: { id: session.user.id },
        select: { geminiApiKey: true, allergyIngredients: true },
      });
      if (userRecord?.geminiApiKey) {
        resolvedApiKey = decrypt(userRecord.geminiApiKey);
      }
      if (Array.isArray(userRecord?.allergyIngredients)) {
        allergyIngredients = userRecord.allergyIngredients
          .filter((v): v is string => typeof v === "string")
          .map((v) => v.trim())
          .filter(Boolean)
          .slice(0, 50);
      }
    } catch {
      // If decryption fails, fall through to env key
    }
  }

  // Fall back to env key if user hasn't set one
  // if (!resolvedApiKey) {
  //   resolvedApiKey = process.env.GEMINI_API_KEY;
  // }

  // If there's genuinely no key anywhere, return a friendly error
  if (!resolvedApiKey) {
    await logUsageEvent({
      userId: sessionUserId,
      eventType: "recipe_generate_failed",
      success: false,
      metadata: { reason: "no_api_key" },
    });
    return NextResponse.json(
      {
        error: "no_api_key",
        message:
          "You haven't added a Gemini API key yet. Head to Account Settings to add yours — it only takes a second!",
      },
      { status: 403 }
    );
  }

  // ── Parse body ──────────────────────────────────────────────────────
  let body: { ingredients?: unknown; preferences?: RecipePreferences };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // ── Validate ────────────────────────────────────────────────────────
  const { ingredients, preferences } = body;

  if (
    !Array.isArray(ingredients) ||
    ingredients.length === 0 ||
    ingredients.some((i) => typeof i !== "string")
  ) {
    return NextResponse.json(
      { error: "ingredients must be a non-empty array of strings" },
      { status: 400 }
    );
  }

  // Sanitise — trim whitespace, lowercase for matching, cap at 20 items
  const cleanIngredients: string[] = (ingredients as string[])
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 20);

  if (cleanIngredients.length === 0) {
    return NextResponse.json(
      { error: "ingredients array is required and must not be empty" },
      { status: 400 }
    );
  }

  // ── 1. DB Cache Check (Similarity Search) ──────────────────────────
  try {
    const candidates = await db.recipe.findMany({
      where: {
        ingredients: {
          hasSome: cleanIngredients,
        },
      },
      take: 50,
    });

    const matchedRecipes = candidates
      .map((r) => {
        const dbIngs = r.ingredients || [];
        const intersection = cleanIngredients.filter((i) => dbIngs.includes(i));
        const union = new Set([...cleanIngredients, ...dbIngs]);
        const similarity = intersection.length / union.size;
        return { recipe: r, similarity };
      })
      .filter((r) => r.similarity >= 0.5)
      .sort((a, b) => b.similarity - a.similarity);

    const bestMatch = matchedRecipes.find(({ recipe }) => {
      const data = recipe.recipeData as unknown as { isVegan?: boolean; spiceLevel?: string };
      if (preferences?.vegan && !data.isVegan) return false;
      if (
        preferences?.spicy &&
        !(typeof data.spiceLevel === "string" && ["hot", "extra-hot"].includes(data.spiceLevel))
      ) {
        return false;
      }
      return true;
    });

    if (bestMatch) {
      console.log(
        `[/api/recipes/generate] Cache Hit (Similarity: ${Math.round(bestMatch.similarity * 100)}%)`
      );

      const cachedData =
        bestMatch.recipe.recipeData &&
        typeof bestMatch.recipe.recipeData === "object" &&
        !Array.isArray(bestMatch.recipe.recipeData)
          ? (bestMatch.recipe.recipeData as Record<string, unknown>)
          : {};

      if (sessionUserId) {
        await logGenerateActivity(sessionUserId);
      }
      await logUsageEvent({
        userId: sessionUserId,
        eventType: "recipe_generate_success",
        success: true,
        metadata: { usedCache: true, hitType: "similarity_cache" },
      });

      return NextResponse.json(
        {
          id: bestMatch.recipe.id,
          ...cachedData,
          hitType: "similarity_cache",
          ...(allergyIngredients.length > 0 ? { allergyWarnings: { avoided: allergyIngredients } } : {}),
        },
        { status: 200 }
      );
    }
  } catch (err) {
    console.error("[/api/recipes/generate] DB Cache Error:", err);
  }

  // ── 2. Generate via Gemini (with user's key) ─────────────────────────
  let generatedRecipe: GeneratedRecipe;
  const rawIngredients = (ingredients as string[]).map((s) => s.trim()).filter(Boolean);
  const preferencesWithAllergies: RecipePreferences = {
    ...(preferences ?? {}),
    ...(allergyIngredients.length > 0 ? { avoidIngredients: allergyIngredients } : {}),
  };

  try {
    generatedRecipe = await generateWithGemini(rawIngredients, preferencesWithAllergies, resolvedApiKey);
  } catch (geminiErr) {
    const errorMsg = geminiErr instanceof Error ? geminiErr.message : String(geminiErr);

    // If the key is invalid/expired, surface that specifically
    if (
      errorMsg.includes("API_KEY_INVALID") ||
      errorMsg.includes("400") ||
      errorMsg.includes("401")
    ) {
      await logUsageEvent({
        userId: sessionUserId,
        eventType: "recipe_generate_failed",
        success: false,
        metadata: { reason: "invalid_api_key", provider: "gemini" },
      });
      return NextResponse.json(
        {
          error: "invalid_api_key",
          message:
            "Your Gemini API key seems to be invalid or expired. Please update it in Account Settings.",
        },
        { status: 403 }
      );
    }

    console.warn("[/api/recipes/generate] Gemini failed. Trying OpenRouter fallback...", errorMsg);

    try {
      generatedRecipe = await generateWithOpenRouter(rawIngredients, preferencesWithAllergies ?? {}) as unknown as GeneratedRecipe;
    } catch (openRouterErr) {
      const finalMsg =
        openRouterErr instanceof Error ? openRouterErr.message : "AI generation failed";
      console.error("[/api/recipes/generate] OpenRouter fallback also failed:", finalMsg);

      if (finalMsg.includes("429") || finalMsg.includes("quota")) {
        await logUsageEvent({
          userId: sessionUserId,
          eventType: "recipe_generate_failed",
          success: false,
          metadata: { reason: "rate_limited", provider: "openrouter" },
        });
        return NextResponse.json(
          { error: "Our chef is a bit busy! Please try again in a few seconds." },
          { status: 429 }
        );
      }

      await logUsageEvent({
        userId: sessionUserId,
        eventType: "recipe_generate_failed",
        success: false,
        metadata: { reason: "generation_failed", provider: "openrouter" },
      });
      return NextResponse.json(
        { error: "Failed to generate recipe. Please try again." },
        { status: 500 }
      );
    }
  }

  // ── 3. Save to Cache ───────────────────────────────────────────────
  try {
    const savedInDb = await db.recipe.create({
      data: {
        name: generatedRecipe.title,
        ingredients: cleanIngredients,
        recipeData: generatedRecipe as unknown as Prisma.InputJsonValue,
        nutritionalFacts: generatedRecipe.nutritionalFacts as unknown as Prisma.InputJsonValue,
        generatedBy: session?.user?.id ?? null,
        difficulty:
          generatedRecipe.time > 60 ? "Hard" : generatedRecipe.time > 30 ? "Medium" : "Easy",
        prepTime: `${Math.round(generatedRecipe.time * 0.3)}m`,
        cookTime: `${Math.round(generatedRecipe.time * 0.7)}m`,
        servings: generatedRecipe.servings.toString(),
      },
    });

    if (sessionUserId) {
      await logGenerateActivity(sessionUserId);
    }

    await logUsageEvent({
      userId: sessionUserId,
      eventType: "recipe_generate_success",
      success: true,
      metadata: { recipeId: savedInDb.id, usedCache: false, cached: true },
    });

    // ── 4. Save Amharic translation to RecipeAm ────────────────────────
    const am = generatedRecipe.amharicVersion;
    try {
      await db.recipeAm.upsert({
        where:  { recipeId: savedInDb.id },
        create: {
          recipeId:        savedInDb.id,
          name:            am.title,
          recipeData:      am as unknown as Prisma.InputJsonValue,
          ingredients:     cleanIngredients,
          generatedBy:     session?.user?.id ?? null,
          difficulty:
            am.time > 60 ? "Hard" : am.time > 30 ? "Medium" : "Easy",
          prepTime:        `${Math.round(am.time * 0.3)}m`,
          cookTime:        `${Math.round(am.time * 0.7)}m`,
          servings:        am.servings.toString(),
          nutritionalFacts: am.nutritionalFacts as unknown as Prisma.InputJsonValue,
        },
        update: {
          name:            am.title,
          recipeData:      am as unknown as Prisma.InputJsonValue,
          nutritionalFacts: am.nutritionalFacts as unknown as Prisma.InputJsonValue,
        },
      });
    } catch (amErr) {
      console.error("[/api/recipes/generate] Failed to save Amharic translation:", amErr);
      // Non-fatal — the English recipe is already saved
    }

    return NextResponse.json(
      {
        id: savedInDb.id,
        ...generatedRecipe,
        ...(allergyIngredients.length > 0 ? { allergyWarnings: { avoided: allergyIngredients } } : {}),
      },
      { status: 200 }
    );
  } catch (dbErr) {
    console.error("[/api/recipes/generate] Failed to cache generated recipe:", dbErr);

    if (sessionUserId) {
      await logGenerateActivity(sessionUserId);
    }
    await logUsageEvent({
      userId: sessionUserId,
      eventType: "recipe_generate_success",
      success: true,
      metadata: { usedCache: false, cached: false },
    });

    return NextResponse.json(
      {
        ...generatedRecipe,
        ...(allergyIngredients.length > 0 ? { allergyWarnings: { avoided: allergyIngredients } } : {}),
      },
      { status: 200 }
    );
  }
}
