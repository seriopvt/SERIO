import { notFound } from "next/navigation";
import { Card } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { db } from "@/lib/prisma";
import { Shield, MessageSquareText, ChartNoAxesCombined, Users } from "lucide-react";
import { cookies } from "next/headers";
import { getTranslation, Locale } from "@/lib/i18n/translations";

export const dynamic = "force-dynamic";

function startOfUtcToday() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export default async function AdminPage() {
  const admin = await requireAdmin();
  if (!admin.ok) notFound();

  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get("NEXT_LOCALE")?.value;
  const locale: Locale =
    cookieLocale === "am" || cookieLocale === "en"
      ? (cookieLocale as Locale)
      : "en";
  const t = (key: string, params?: Record<string, string>) =>
    getTranslation(locale, key, params);

  const today = startOfUtcToday();
  const now = new Date();

  const [
    dauRows,
    generatedRecipesToday,
    failedLoginsToday,
    failedSignupsToday,
    signupsToday,
    feedbackToday,
    appSessions,
    feedback,
  ] = await Promise.all([
    db.activityLog.findMany({
      where: { date: today },
      distinct: ["userId"],
      select: { userId: true },
    }),
    db.recipe.count({ where: { createdAt: { gte: today } } }),
    db.usageEvent.count({ where: { createdAt: { gte: today }, eventType: "auth_login_failed" } }),
    db.usageEvent.count({ where: { createdAt: { gte: today }, eventType: "auth_signup_failed" } }),
    db.usageEvent.count({ where: { createdAt: { gte: today }, eventType: "auth_signup_success" } }),
    db.feedback.count({ where: { createdAt: { gte: today } } }),
    db.appSession.findMany({
      where: { revokedAt: null, expiresAt: { gt: now } },
      select: { userId: true },
    }),
    db.feedback.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 50,
      select: {
        id: true,
        context: true,
        message: true,
        rating: true,
        createdAt: true,
        user: { select: { email: true, name: true } },
      },
    }),
  ]);

  const stats = {
    dailyActiveUsersToday: dauRows.length,
    currentlySignedIn: new Set(appSessions.map((s: { userId: string }) => s.userId)).size,
    generatedRecipesToday,
    signupsToday,
    failedLoginsToday,
    failedSignupsToday,
    feedbackToday,
  };

  return (
    <div className="space-y-6">
      <Card padding="lg" className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,rgba(232,101,44,0.15),transparent_55%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_60%,rgba(249,115,22,0.10),transparent_55%)] pointer-events-none" />
        <div className="relative flex items-start justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--color-neutral-100)] text-[var(--color-neutral-700)] text-xs font-semibold">
              <Shield size={14} />
              {t("admin.badge")}
            </div>
            <h1 className="mt-3 text-[length:var(--text-2xl)] font-bold text-[color:var(--color-neutral-900)]">
              {t("admin.heroTitle")}
            </h1>
            <p className="mt-1 text-[length:var(--text-sm)] text-[color:var(--color-neutral-600)]">
              {t("admin.heroSubtitle")}
            </p>
          </div>
          <div className="hidden md:flex items-center gap-2 text-[var(--color-neutral-500)]">
            <ChartNoAxesCombined size={18} />
            <span className="text-xs font-semibold">{t("admin.utcLabel")}</span>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
              {t("admin.stats.dau")}
            </div>
            <Users size={16} className="text-[var(--color-neutral-400)]" />
          </div>
          <div className="mt-2 text-[length:var(--text-2xl)] font-semibold text-[color:var(--color-neutral-900)]">
            {stats.dailyActiveUsersToday}
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between gap-3">
            <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
              {t("admin.stats.signedIn")}
            </div>
            <Users size={16} className="text-[var(--color-neutral-400)]" />
          </div>
          <div className="mt-2 text-[length:var(--text-2xl)] font-semibold text-[color:var(--color-neutral-900)]">
            {stats.currentlySignedIn}
          </div>
        </Card>
        <Card>
          <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
            {t("admin.stats.generated")}
          </div>
          <div className="mt-2 text-[length:var(--text-2xl)] font-semibold text-[color:var(--color-neutral-900)]">
            {stats.generatedRecipesToday}
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between gap-3">
            <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
              {t("admin.stats.feedback")}
            </div>
            <MessageSquareText size={16} className="text-[var(--color-neutral-400)]" />
          </div>
          <div className="mt-2 text-[length:var(--text-2xl)] font-semibold text-[color:var(--color-neutral-900)]">
            {stats.feedbackToday}
          </div>
        </Card>
        <Card>
          <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
            {t("admin.stats.signups")}
          </div>
          <div className="mt-2 text-[length:var(--text-2xl)] font-semibold text-[color:var(--color-neutral-900)]">
            {stats.signupsToday}
          </div>
        </Card>
        <Card>
          <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
            {t("admin.stats.failedLogins")}
          </div>
          <div className="mt-2 text-[length:var(--text-2xl)] font-semibold text-[color:var(--color-neutral-900)]">
            {stats.failedLoginsToday}
          </div>
        </Card>
        <Card>
          <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
            {t("admin.stats.failedSignups")}
          </div>
          <div className="mt-2 text-[length:var(--text-2xl)] font-semibold text-[color:var(--color-neutral-900)]">
            {stats.failedSignupsToday}
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex items-baseline justify-between">
          <h2 className="text-[length:var(--text-lg)] font-semibold text-[color:var(--color-neutral-900)]">
            {t("admin.feedback.latest")}
          </h2>
          <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
            {t("admin.feedback.showing", { count: "50" })}
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {feedback.length === 0 ? (
            <div className="text-[length:var(--text-sm)] text-[color:var(--color-neutral-600)]">
              {t("admin.feedback.empty")}
            </div>
          ) : (
            feedback.map((f) => (
              <div key={f.id} className="border-t border-[var(--color-neutral-100)] pt-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
                    {new Date(f.createdAt).toLocaleString()}
                  </div>
                  <div className="text-[length:var(--text-xs)] font-medium text-[color:var(--color-neutral-900)]">
                    {f.context}
                  </div>
                  {typeof f.rating === "number" ? (
                    <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
                      {t("admin.feedback.rating", { rating: String(f.rating) })}
                    </div>
                  ) : null}
                  <div className="text-[length:var(--text-xs)] text-[color:var(--color-neutral-600)]">
                    {f.user?.name || f.user?.email || t("admin.feedback.unknownUser")}
                  </div>
                </div>

                <div className="mt-2 text-[length:var(--text-sm)] text-[color:var(--color-neutral-900)] whitespace-pre-wrap">
                  {f.message}
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
