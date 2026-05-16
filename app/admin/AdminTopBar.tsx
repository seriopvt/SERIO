"use client";

import React from "react";
import { signOut } from "next-auth/react";
import ThemeToggle from "@/components/ui/ThemeToggle";
import { useI18n } from "@/lib/i18n/I18nContext";
import { LogOut } from "lucide-react";

export default function AdminTopBar() {
  const { t, locale, setLocale } = useI18n();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-[length:var(--text-2xl)] font-bold text-[color:var(--color-neutral-900)]">
          {t("admin.title")}
        </h1>
        <p className="text-[length:var(--text-sm)] text-[color:var(--color-neutral-600)]">
          {t("admin.subtitle")}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex bg-[var(--color-surface-card)] border border-[var(--color-neutral-200)] dark:border-[var(--color-neutral-700)] p-1 rounded-full items-center shadow-[var(--shadow-xs)]">
          <button
            onClick={() => setLocale("en")}
            className={`
              px-3 py-1 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer
              ${
                locale === "en"
                  ? "bg-[var(--color-brand-primary-light)] text-[var(--color-brand-primary)]"
                  : "text-[var(--color-neutral-500)] hover:text-[var(--color-neutral-900)]"
              }
            `}
          >
            {t("lang.en")}
          </button>
          <button
            onClick={() => setLocale("am")}
            className={`
              px-3 py-1 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer
              ${
                locale === "am"
                  ? "bg-[var(--color-brand-primary-light)] text-[var(--color-brand-primary)]"
                  : "text-[var(--color-neutral-500)] hover:text-[var(--color-neutral-900)]"
              }
            `}
          >
            {t("lang.am")}
          </button>
        </div>

        <ThemeToggle />

        <button
          onClick={() => signOut({ callbackUrl: "/" })}
          className="
            inline-flex items-center gap-2
            px-3.5 py-2 rounded-[var(--radius-xl)]
            bg-[var(--color-brand-primary)] text-white
            hover:bg-[var(--color-brand-primary-hover)]
            transition-colors duration-[var(--transition-base)]
            shadow-[var(--shadow-brand)]
          "
        >
          <LogOut size={16} />
          <span className="text-[var(--text-sm)] font-semibold">
            {t("admin.logout")}
          </span>
        </button>
      </div>
    </div>
  );
}
