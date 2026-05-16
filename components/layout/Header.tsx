"use client";

import React from "react";
import { Bell, Plus, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui";
import ThemeToggle from "@/components/ui/ThemeToggle";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/I18nContext";

interface HeaderProps {
  timeOfDay: "Morning" | "Afternoon" | "Evening";
  name: string;
  hasApiKey?: boolean;
}

export default function Header({ timeOfDay, name, hasApiKey }: HeaderProps) {
  const { t, locale, setLocale } = useI18n();

  return (
    <header
      className="
        relative
        flex items-center justify-between
        px-8 py-5
        bg-[var(--color-surface-card)]
        border-b border-[var(--color-neutral-100)]
        transition-colors duration-300
      "
    >
      {hasApiKey === false && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 pt-3 z-10">
          <Link 
            href="/home/account" 
            className="
              flex items-center gap-1.5 px-3.5 py-1.5 
              bg-[color:var(--color-brand-primary-light)] dark:bg-amber-900/30
              text-[color:var(--color-brand-primary)] dark:text-amber-400 
              text-xs font-semibold 
              rounded-full border border-[color:var(--color-neutral-200)] dark:border-amber-800/50
              shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-sm)] hover:bg-[color:var(--color-neutral-50)] dark:hover:bg-amber-900/50 
              transition-all shrink-0 animate-in fade-in slide-in-from-top-2
            "
          >
            <AlertCircle size={14} className="text-[color:var(--color-brand-primary)] dark:text-amber-500" />
            {t("header.missingKey")}
          </Link>
        </div>
      )}

      <div>
        <h2 className="text-[var(--text-xl)] font-bold text-[var(--color-neutral-900)]">
          {t("header.greeting", { timeOfDay, name })}
        </h2>
        <p className="text-[var(--text-base)] text-[var(--color-brand-primary)]">
          {t("header.subtitle")}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex bg-[var(--color-surface-card)] border border-[var(--color-neutral-200)] dark:border-[var(--color-neutral-700)] p-1 rounded-full items-center shadow-[var(--shadow-xs)]">
          <button
            onClick={() => setLocale("en")}
            className={`
              px-3 py-1 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer
              ${locale === "en" ? "bg-[var(--color-brand-primary-light)] text-[var(--color-brand-primary)]" : "text-[var(--color-neutral-500)] hover:text-[var(--color-neutral-900)]"}
            `}
          >
            {t("lang.en")}
          </button>
          <button
            onClick={() => setLocale("am")}
            className={`
              px-3 py-1 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer
              ${locale === "am" ? "bg-[var(--color-brand-primary-light)] text-[var(--color-brand-primary)]" : "text-[var(--color-neutral-500)] hover:text-[var(--color-neutral-900)]"}
            `}
          >
            {t("lang.am")}
          </button>
        </div>
        <ThemeToggle />
        {/* <Button variant="icon" size="md">
          <Bell size={18} />
        </Button>
        <Button variant="primary" size="md">
          <Plus size={16} />
          New Recipe
        </Button> */}
      </div>
    </header>
  );
}
