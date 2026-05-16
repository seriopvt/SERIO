"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Clock,
  Flame,
  Leaf,
  ChefHat,
  Lightbulb,
  Users,
  Loader2,
  BookmarkCheck,
  Bookmark,
  ArrowLeft,
  MapPin,
  CheckCircle2,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";
import FeedbackWidget from "@/components/feedback/FeedbackWidget";
import { formatAllergenList } from "@/lib/allergy";
import Link from "next/link";

interface NutritionalFacts {
  serving_size: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  saturated_fat_g: number;
  trans_fat_g: number;
  cholesterol_mg: number;
  sodium_mg: number;
  as_displayed: string;
}

interface RecipeDetail {
  id: number;
  name: string;
  title: string;
  category: string;
  region: string;
  difficulty?: string | null;
  spiceLevel: string;
  isVegan: boolean;
  prepTime?: string | null;
  cookTime?: string | null;
  time?: number | null;
  servings?: string | null;
  ingredients: string[];
  steps: string[];
  tip?: string | null;
  nutritionalFacts?: NutritionalFacts | null;
  isSaved: boolean;
}

const SPICE_CONFIG: Record<string, { label: string; color: string; bg: string; flames: number }> = {
  mild:        { label: "Mild",      color: "#22c55e", bg: "rgba(34,197,94,0.12)",  flames: 1 },
  medium:      { label: "Medium",    color: "#f59e0b", bg: "rgba(245,158,11,0.12)", flames: 2 },
  hot:         { label: "Hot",       color: "#f97316", bg: "rgba(249,115,22,0.12)", flames: 3 },
  "extra-hot": { label: "Extra Hot", color: "#ef4444", bg: "rgba(239,68,68,0.12)",  flames: 4 },
};

const DIFFICULTY_STYLE: Record<string, { dot: string }> = {
  easy:   { dot: "#22c55e" },
  medium: { dot: "#f59e0b" },
  hard:   { dot: "#ef4444" },
};

const CARD_GRADIENTS = [
  ["rgba(249, 115, 22, 0.1)", "rgba(245, 158, 11, 0.1)"],
  ["rgba(244, 63, 94, 0.1)", "rgba(249, 115, 22, 0.1)"],
  ["rgba(245, 158, 11, 0.1)", "rgba(249, 115, 22, 0.1)"],
  ["rgba(234, 179, 8, 0.1)", "rgba(132, 204, 22, 0.1)"],
  ["rgba(239, 68, 68, 0.1)", "rgba(244, 63, 94, 0.1)"],
  ["rgba(249, 115, 22, 0.1)", "rgba(239, 68, 68, 0.1)"],
];

const CARD_MOTIFS = ["🍲", "🌿", "🫘", "🌶️", "🧅", "🥘"];

export default function RecipeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { locale, t } = useI18n();

  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "unsaving">("idle");
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(new Set());
  const [allergyTerms, setAllergyTerms] = useState<string[]>([]);
  const [prefsUnauthorized, setPrefsUnauthorized] = useState(false);

  useEffect(() => {
    fetch("/api/user/preferences")
      .then(async (res) => {
        if (res.status === 401) {
          setPrefsUnauthorized(true);
          return null;
        }
        return (await res.json()) as { allergyIngredients?: unknown };
      })
      .then((prefs) => {
        if (!prefs) return;
        const list = Array.isArray(prefs.allergyIngredients)
          ? prefs.allergyIngredients.filter((v): v is string => typeof v === "string").map((v) => v.trim()).filter(Boolean)
          : [];
        setAllergyTerms(list);
      })
      .catch(() => {
        // ignore
      });
  }, []);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetch(`/api/recipes/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error(t("recipeDetail.notFound"));
        return r.json();
      })
      .then((data) => {
        setRecipe(data);
        setSaveStatus(data.isSaved ? "saved" : "idle");
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, locale]);

  const handleSave = useCallback(async () => {
    if (!recipe) return;
    setSaveStatus("saving");
    try {
      const res = await fetch("/api/recipes/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId: recipe.id }),
      });
      if (res.ok || res.status === 409) setSaveStatus("saved");
      else throw new Error();
    } catch {
      setSaveStatus("idle");
    }
  }, [recipe]);

  const handleUnsave = useCallback(async () => {
    if (!recipe) return;
    setSaveStatus("unsaving");
    try {
      const res = await fetch(`/api/recipes/saved?recipeId=${recipe.id}`, { method: "DELETE" });
      if (res.ok) setSaveStatus("idle");
      else throw new Error();
    } catch {
      setSaveStatus("saved");
    }
  }, [recipe]);

  const toggleStep = (i: number) => {
    setCheckedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  /* ── Loading skeleton ── */
  if (loading) {
    const numId = parseInt(id ?? "0", 10);
    const [g1, g2] = CARD_GRADIENTS[numId % CARD_GRADIENTS.length];
    return (
      <div className="animate-pulse">
        <div className="h-5 w-28 bg-[var(--color-neutral-100)] rounded-full mb-8" />
        <div
          className="w-full h-64 rounded-[var(--radius-2xl)] mb-8 bg-[var(--color-surface-card)]"
          style={{ backgroundImage: `linear-gradient(135deg, ${g1}, ${g2})` }}
        />
        <div className="grid lg:grid-cols-[1fr_380px] gap-8">
          <div className="space-y-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-5 bg-[var(--color-neutral-100)] rounded" style={{ width: `${80 - i * 5}%` }} />
            ))}
          </div>
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-10 bg-[var(--color-neutral-100)] rounded-[var(--radius-xl)]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ── Error ── */
  if (error || !recipe) {
    return (
      <div className="text-center py-24">
        <p className="text-[var(--color-error)] text-[var(--text-lg)] mb-4">{error ?? t("recipeDetail.notFound")}</p>
        <button
          onClick={() => router.push("/home/recipes")}
          className="text-[var(--color-brand-primary)] hover:underline text-[var(--text-base)] cursor-pointer"
        >
          {t("recipeDetail.backToRecipes")}
        </button>
      </div>
    );
  }

  const spice = SPICE_CONFIG[recipe.spiceLevel] ?? SPICE_CONFIG.medium;
  const displayDiff = (recipe.difficulty ?? "").toLowerCase();
  const diff = DIFFICULTY_STYLE[displayDiff];
  const displayTime = recipe.time ? `${recipe.time} min` : recipe.cookTime ?? recipe.prepTime ?? null;
  const numId = recipe.id;
  const [g1, g2] = CARD_GRADIENTS[numId % CARD_GRADIENTS.length];
  const motif = CARD_MOTIFS[numId % CARD_MOTIFS.length];
  const completedCount = checkedSteps.size;
  const totalSteps = recipe.steps.length;
  const allergyMatches =
    allergyTerms.length === 0
      ? []
      : allergyTerms.filter((term) =>
          recipe.ingredients.some((ing) => ing.toLowerCase().includes(term.toLowerCase()))
        );

  return (
    <div>
      {/* Back */}
      <button
        onClick={() => router.back()}
        className="
          flex items-center gap-1.5 mb-8
          text-[var(--text-sm)] font-medium
          text-[var(--color-neutral-500)]
          hover:text-[var(--color-neutral-900)]
          transition-colors cursor-pointer
        "
      >
        <ArrowLeft size={14} />
        {t("recipeDetail.back")}
      </button>

      {!prefsUnauthorized && allergyTerms.length === 0 && (
        <div className="mb-6 flex items-center justify-between gap-3 px-5 py-4 rounded-[var(--radius-xl)] bg-[var(--color-brand-primary-light)] border border-[var(--color-neutral-100)]">
          <div className="text-[var(--text-base)] font-semibold text-[var(--color-neutral-700)]">
            {t("account.allergy.subtitle")}
          </div>
          <Link
            href="/home/account#allergy-profile"
            className="
              inline-flex items-center justify-center
              px-4 py-2 rounded-full
              bg-[var(--color-brand-primary)] text-white
              font-semibold text-[var(--text-sm)]
              hover:bg-[var(--color-brand-primary-hover)]
              transition-colors shadow-[var(--shadow-brand)]
              flex-shrink-0
            "
          >
            {t("allergy.cta.createProfile")}
          </Link>
        </div>
      )}

      {/* ── Hero Banner ── */}
      <div
        className="
          relative w-full rounded-[var(--radius-2xl)] overflow-hidden mb-8
          border border-[var(--color-neutral-100)]
          shadow-[var(--shadow-md)]
          bg-[var(--color-surface-card)]
        "
        style={{
          backgroundImage: `linear-gradient(135deg, ${g1} 0%, ${g2} 100%)`,
          minHeight: "280px",
        }}
      >
        {/* Decorative circles */}
        <div
          className="absolute -top-10 -right-10 w-64 h-64 rounded-full pointer-events-none"
          style={{ background: spice.color, opacity: 0.08 }}
        />
        <div
          className="absolute -bottom-16 -left-8 w-48 h-48 rounded-full pointer-events-none"
          style={{ background: spice.color, opacity: 0.06 }}
        />

        {/* Big decorative motif */}
        <div className="absolute right-10 inset-y-0 flex items-center pointer-events-none select-none">
          <span className="text-[140px] opacity-15">{motif}</span>
        </div>

        {/* Content */}
        <div className="relative z-10 p-10 flex flex-col justify-between h-full" style={{ minHeight: "280px" }}>
          {/* Top pill row */}
          <div className="flex items-center gap-2 flex-wrap">
            {recipe.category && (
              <span
                className="inline-flex items-center px-3 py-1 rounded-full text-[var(--text-xs)] font-bold uppercase tracking-wider"
                style={{ background: spice.bg, color: spice.color }}
              >
                {recipe.category}
              </span>
            )}
            {recipe.region && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-black/5 text-[var(--text-xs)] font-medium text-[var(--color-neutral-600)]">
                <MapPin size={11} />
                {recipe.region}
              </span>
            )}
          </div>

          {/* Title */}
          <div>
            <h1 className="text-4xl font-extrabold text-[var(--color-neutral-900)] leading-tight mb-5 max-w-xl">
              {recipe.title || recipe.name}
            </h1>

            {/* Meta badges row */}
            <div className="flex flex-wrap items-center gap-2">
              {diff && recipe.difficulty && (
                <span
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[var(--text-sm)] font-semibold bg-[var(--color-surface-card)]/70 backdrop-blur-sm text-[var(--color-neutral-700)]"
                >
                  <span className="w-2 h-2 rounded-full" style={{ background: diff.dot }} />
                  {recipe.difficulty}
                </span>
              )}
              {displayTime && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[var(--text-sm)] bg-[var(--color-surface-card)]/70 backdrop-blur-sm text-[var(--color-neutral-700)]">
                  <Clock size={13} />
                  {displayTime}
                </span>
              )}
              {recipe.servings && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[var(--text-sm)] bg-[var(--color-surface-card)]/70 backdrop-blur-sm text-[var(--color-neutral-700)]">
                  <Users size={13} />
                  {recipe.servings} servings
                </span>
              )}
              <span
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[var(--text-sm)] font-semibold"
                style={{ background: spice.bg, color: spice.color }}
              >
                {Array.from({ length: spice.flames }).map((_, i) => (
                  <Flame key={i} size={12} fill="currentColor" />
                ))}
                {spice.label}
              </span>
              {recipe.isVegan && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[var(--text-sm)] font-semibold bg-green-50 text-green-600">
                  <Leaf size={12} fill="currentColor" />
                  {t("recipeDetail.vegan")}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Spice accent stripe at bottom */}
        <div
          className="absolute bottom-0 left-0 right-0 h-1"
          style={{ background: `linear-gradient(to right, ${spice.color}, transparent)` }}
        />
      </div>

      {allergyMatches.length > 0 && (
        <div
          className="
            mb-6 px-5 py-4 rounded-[var(--radius-xl)]
            bg-[var(--color-error)]/10 border border-[var(--color-error)]/20
            text-[var(--color-error)]
          "
        >
          <p className="text-[var(--text-base)] font-semibold">
            {t("allergy.mayTrigger", { items: formatAllergenList(allergyMatches, t) })}
          </p>
        </div>
      )}

      {/* ── Save button (full-width on mobile, auto on desktop) ── */}
      <div className="mb-8">
        <button
          id="save-recipe-btn"
          onClick={saveStatus === "saved" ? handleUnsave : handleSave}
          disabled={saveStatus === "saving" || saveStatus === "unsaving"}
          className={`
            inline-flex items-center gap-2
            px-6 py-3 rounded-full
            text-[var(--text-base)] font-bold
            shadow-[var(--shadow-sm)]
            transition-all duration-200 cursor-pointer
            disabled:opacity-60 disabled:cursor-not-allowed
            ${
              saveStatus === "saved"
                ? "bg-[var(--color-brand-primary)] text-white shadow-[var(--shadow-brand)] hover:bg-[var(--color-brand-primary-hover)]"
                : "bg-[var(--color-surface-card)] border border-[var(--color-neutral-200)] text-[var(--color-neutral-700)] hover:border-[var(--color-brand-primary)] hover:text-[var(--color-brand-primary)] hover:shadow-[var(--shadow-brand)]"
            }
          `}
        >
          {saveStatus === "saving" || saveStatus === "unsaving" ? (
            <><Loader2 size={16} className="animate-spin" />{saveStatus === "saving" ? t("common.saving") : t("common.removing")}</>
          ) : saveStatus === "saved" ? (
            <><BookmarkCheck size={16} />{t("recipeDetail.saved")}</>
          ) : (
            <><Bookmark size={16} />{t("recipeDetail.save")}</>
          )}
        </button>
      </div>

      {/* ── Body: 2-col layout ── */}
      <div className="grid lg:grid-cols-[1fr_360px] gap-8 items-start">

        {/* LEFT: Instructions */}
        <div>
          {/* Progress bar (if steps have been checked) */}
          {totalSteps > 0 && (
            <div className="bg-[var(--color-surface-card)] rounded-[var(--radius-2xl)] border border-[var(--color-neutral-100)] shadow-[var(--shadow-sm)] p-6 mb-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[var(--text-lg)] font-extrabold text-[var(--color-neutral-900)]">
                  {t("recipeDetail.instructions")}
                </h2>
                <span className="text-[var(--text-sm)] font-semibold text-[var(--color-neutral-500)]">
                  {completedCount}/{totalSteps} done
                </span>
              </div>

              {/* Progress track */}
              <div className="h-1.5 bg-[var(--color-neutral-100)] rounded-full mb-6 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${totalSteps > 0 ? (completedCount / totalSteps) * 100 : 0}%`,
                    background: `linear-gradient(to right, ${spice.color}, color-mix(in srgb, ${spice.color} 60%, orange))`,
                  }}
                />
              </div>

              <ol className="space-y-3">
                {recipe.steps.map((step, i) => {
                  const done = checkedSteps.has(i);
                  return (
                    <li key={i}>
                      <button
                        onClick={() => toggleStep(i)}
                        className="
                          w-full text-left flex gap-4 items-start
                          p-4 rounded-[var(--radius-xl)]
                          transition-all duration-200 cursor-pointer
                          group
                        "
                        style={{
                          background: done ? `color-mix(in srgb, ${spice.color} 6%, var(--color-surface-card))` : "transparent",
                          border: done
                            ? `1px solid color-mix(in srgb, ${spice.color} 25%, var(--color-surface-card))`
                            : "1px solid transparent",
                        }}
                      >
                        {/* Step number / check */}
                        <div className="shrink-0 mt-0.5">
                          {done ? (
                            <CheckCircle2
                              size={22}
                              style={{ color: spice.color }}
                              fill={`color-mix(in srgb, ${spice.color} 15%, var(--color-surface-card))`}
                            />
                          ) : (
                            <span
                              className="
                                flex items-center justify-center
                                w-6 h-6 rounded-full
                                text-[var(--text-xs)] font-extrabold
                                border-2 transition-colors duration-200
                                group-hover:border-opacity-100
                              "
                              style={{
                                borderColor: `color-mix(in srgb, ${spice.color} 40%, var(--color-neutral-200))`,
                                color: spice.color,
                              }}
                            >
                              {i + 1}
                            </span>
                          )}
                        </div>
                        <p
                          className="text-[var(--text-base)] leading-relaxed transition-all duration-200"
                          style={{
                            color: done ? "var(--color-neutral-400)" : "var(--color-neutral-700)",
                            textDecoration: done ? "line-through" : "none",
                          }}
                        >
                          {step}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* Chef's Tip */}
          {recipe.tip && (
            <div
              className="flex gap-4 p-6 rounded-[var(--radius-2xl)] border"
              style={{
                background: `linear-gradient(135deg, color-mix(in srgb, ${spice.color} 6%, var(--color-surface-card)), color-mix(in srgb, ${spice.color} 3%, var(--color-surface-card)))`,
                borderColor: `color-mix(in srgb, ${spice.color} 20%, var(--color-surface-card))`,
              }}
            >
              <div
                className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center"
                style={{ background: spice.bg }}
              >
                <Lightbulb size={18} style={{ color: spice.color }} />
              </div>
              <div>
                <p className="text-[var(--text-sm)] font-extrabold uppercase tracking-wider mb-1.5" style={{ color: spice.color }}>
                  {t("recipeDetail.tip")}
                </p>
                <p className="text-[var(--text-base)] text-[var(--color-neutral-700)] leading-relaxed">
                  {recipe.tip}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Ingredients */}
        <div className="sticky top-8">
          <div className="bg-[var(--color-surface-card)] rounded-[var(--radius-2xl)] border border-[var(--color-neutral-100)] shadow-[var(--shadow-sm)] overflow-hidden mb-6">
            {/* Header */}
            <div
              className="px-6 py-5 flex items-center gap-3"
              style={{
                background: `linear-gradient(135deg, color-mix(in srgb, ${spice.color} 8%, var(--color-surface-card)), color-mix(in srgb, ${spice.color} 4%, var(--color-surface-card)))`,
                borderBottom: `1px solid color-mix(in srgb, ${spice.color} 15%, var(--color-surface-card))`,
              }}
            >
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ background: spice.bg }}
              >
                <ChefHat size={17} style={{ color: spice.color }} />
              </div>
              <div>
                <h2 className="text-[var(--text-md)] font-extrabold text-[var(--color-neutral-900)]">
                  {t("recipeDetail.ingredients")}
                </h2>
                <p className="text-[var(--text-xs)] text-[var(--color-neutral-400)]">
                  {recipe.ingredients.length} items
                </p>
              </div>
            </div>

            {/* List */}
            <ul className="divide-y divide-[var(--color-neutral-50)] px-6 py-2">
              {recipe.ingredients.map((ing, i) => (
                <li key={i} className="flex items-start gap-3 py-3">
                  <span
                    className="mt-1.5 w-2 h-2 rounded-full shrink-0"
                    style={{ background: spice.color, opacity: 0.7 }}
                  />
                  <span
                    className="text-[var(--text-base)] leading-snug"
                    style={{
                      color: allergyMatches.some((term) => ing.toLowerCase().includes(term.toLowerCase()))
                        ? "var(--color-error)"
                        : "var(--color-neutral-700)",
                      fontWeight: allergyMatches.some((term) => ing.toLowerCase().includes(term.toLowerCase()))
                        ? 700
                        : 400,
                    }}
                  >
                    {ing}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Recipe feedback */}
          <div className="bg-[var(--color-surface-card)] rounded-[var(--radius-2xl)] border border-[var(--color-neutral-100)] shadow-[var(--shadow-sm)] overflow-hidden mb-6">
            <div className="px-6 py-5 flex items-center justify-between gap-3 border-b border-[var(--color-neutral-100)]">
              <div>
                <h2 className="text-[var(--text-md)] font-extrabold text-[var(--color-neutral-900)]">
                  {t("feedback.recipe.title")}
                </h2>
                <p className="text-[var(--text-xs)] text-[var(--color-neutral-400)]">
                  {t("feedback.recipe.subtitle")}
                </p>
              </div>
              <FeedbackWidget
                context={`RECIPE:${recipe.id}`}
                metadata={{ recipeId: recipe.id, recipeName: recipe.name }}
              />
            </div>
            <div className="px-6 py-5">
              <p className="text-[var(--text-sm)] text-[var(--color-neutral-600)] leading-relaxed">
                {t("feedback.recipe.body")}
              </p>
            </div>
          </div>

          {/* Nutrition */}
          {recipe.nutritionalFacts && (
            <div className="bg-[var(--color-surface-card)] rounded-[var(--radius-2xl)] border border-[var(--color-neutral-100)] shadow-[var(--shadow-sm)] overflow-hidden">
              <div
                className="px-6 py-5 flex items-center gap-3"
                style={{
                  background: `linear-gradient(135deg, color-mix(in srgb, ${spice.color} 8%, var(--color-surface-card)), color-mix(in srgb, ${spice.color} 4%, var(--color-surface-card)))`,
                  borderBottom: `1px solid color-mix(in srgb, ${spice.color} 15%, var(--color-surface-card))`,
                }}
              >
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center"
                  style={{ background: spice.bg }}
                >
                  <Flame size={17} style={{ color: spice.color }} />
                </div>
                <div>
                  <h2 className="text-[var(--text-md)] font-extrabold text-[var(--color-neutral-900)]">
                    {t("recipeDetail.nutritionTitle")}
                  </h2>
                  <p className="text-[var(--text-xs)] text-[var(--color-neutral-400)]">
                    {t("recipeDetail.nutritionPer", { serving: recipe.nutritionalFacts.serving_size })}
                  </p>
                </div>
              </div>

              <div className="px-6 py-5">
                <p className="text-[var(--text-sm)] text-[var(--color-neutral-600)] leading-relaxed mb-4">
                  {recipe.nutritionalFacts.as_displayed}
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-[var(--radius-xl)] border border-[var(--color-neutral-100)] p-3">
                    <p className="text-[var(--text-xs)] text-[var(--color-neutral-400)] font-semibold uppercase tracking-wider">
                      {t("recipeDetail.nutrition.calories")}
                    </p>
                    <p className="text-[var(--text-lg)] font-extrabold text-[var(--color-neutral-900)]">
                      {Math.round(recipe.nutritionalFacts.calories)}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-xl)] border border-[var(--color-neutral-100)] p-3">
                    <p className="text-[var(--text-xs)] text-[var(--color-neutral-400)] font-semibold uppercase tracking-wider">
                      {t("recipeDetail.nutrition.protein")}
                    </p>
                    <p className="text-[var(--text-lg)] font-extrabold text-[var(--color-neutral-900)]">
                      {recipe.nutritionalFacts.protein_g.toFixed(1)}g
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-xl)] border border-[var(--color-neutral-100)] p-3">
                    <p className="text-[var(--text-xs)] text-[var(--color-neutral-400)] font-semibold uppercase tracking-wider">
                      {t("recipeDetail.nutrition.carbs")}
                    </p>
                    <p className="text-[var(--text-lg)] font-extrabold text-[var(--color-neutral-900)]">
                      {recipe.nutritionalFacts.carbs_g.toFixed(1)}g
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-xl)] border border-[var(--color-neutral-100)] p-3">
                    <p className="text-[var(--text-xs)] text-[var(--color-neutral-400)] font-semibold uppercase tracking-wider">
                      {t("recipeDetail.nutrition.fat")}
                    </p>
                    <p className="text-[var(--text-lg)] font-extrabold text-[var(--color-neutral-900)]">
                      {recipe.nutritionalFacts.fat_g.toFixed(1)}g
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
