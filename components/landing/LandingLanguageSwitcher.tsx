"use client";

import React from "react";
import { useI18n } from "@/lib/i18n/I18nContext";

export default function LandingLanguageSwitcher() {
  const { t, locale, setLocale } = useI18n();

  return (
    <div className="flex bg-[var(--color-surface-card)] border border-[var(--color-neutral-200)] dark:border-[var(--color-neutral-700)] p-1 rounded-full items-center shadow-[var(--shadow-xs)]">
      <button
        type="button"
        onClick={() => setLocale("en")}
        className={`
          px-3 py-1 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer
          ${
            locale === "en"
              ? "bg-[var(--color-brand-primary-light)] text-[var(--color-brand-primary)]"
              : "text-[var(--color-neutral-500)] hover:text-[var(--color-neutral-900)]"
          }
        `}
        aria-label={t("lang.en")}
        title={t("lang.en")}
      >
        {t("lang.en")}
      </button>
      <button
        type="button"
        onClick={() => setLocale("am")}
        className={`
          px-3 py-1 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer
          ${
            locale === "am"
              ? "bg-[var(--color-brand-primary-light)] text-[var(--color-brand-primary)]"
              : "text-[var(--color-neutral-500)] hover:text-[var(--color-neutral-900)]"
          }
        `}
        aria-label={t("lang.am")}
        title={t("lang.am")}
      >
        {t("lang.am")}
      </button>
    </div>
  );
}

