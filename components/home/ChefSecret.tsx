"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nContext";

interface Tip {
  id: number;
  tip: string;
  author?: string | null;
}

// Fallback tips while DB is being seeded or if fetch fails
function getFallbackTips(t: (key: string, params?: Record<string, string>) => string): Tip[] {
  return [
    { id: 0, tip: t("home.chefSecret.tip.0"), author: t("home.chefSecret.tip.0.author") },
    { id: 1, tip: t("home.chefSecret.tip.1"), author: t("home.chefSecret.tip.1.author") },
    { id: 2, tip: t("home.chefSecret.tip.2"), author: t("home.chefSecret.tip.2.author") },
    { id: 3, tip: t("home.chefSecret.tip.3"), author: t("home.chefSecret.tip.3.author") },
    { id: 4, tip: t("home.chefSecret.tip.4"), author: t("home.chefSecret.tip.4.author") },
  ];
}

export default function ChefSecret() {
  const { t } = useI18n();
  const [tip, setTip] = useState<Tip | null>(null);
  const [loading, setLoading] = useState(true);
  const [localIdx, setLocalIdx] = useState(0);

  const fallbackTips = useMemo(() => getFallbackTips(t), [t]);

  const fetchTip = useCallback(async () => {
    try {
      const res = await fetch("/api/tips/daily");
      const data = await res.json();
      if (data.tip) {
        setTip(data.tip);
        return;
      }
    } catch { /* fall through */ }
    // Use fallback keyed by day of year
    const day = Math.floor(Date.now() / 86_400_000);
    setTip(fallbackTips[day % fallbackTips.length]);
  }, [fallbackTips]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await fetchTip();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchTip]);

  const cycleTip = () => {
    const nextIdx = (localIdx + 1) % fallbackTips.length;
    setLocalIdx(nextIdx);
    setTip(fallbackTips[nextIdx]);
  };

  const displayTip = tip ?? fallbackTips[0];

  return (
    <div
      className="
        bg-gradient-to-br from-[#3a2a1a] to-[#2a1e12]
        rounded-[var(--radius-2xl)]
        p-5 text-white relative overflow-hidden
      "
    >
      {/* Background decoration */}
      <div className="absolute -top-4 -right-4 w-20 h-20 rounded-full bg-orange-500/10 pointer-events-none" />
      <div className="absolute -bottom-6 -left-3 w-16 h-16 rounded-full bg-orange-600/8 pointer-events-none" />

      {/* Header */}
      <div className="flex items-center justify-between mb-3 relative z-10">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-orange-500/20 flex items-center justify-center">
            <Sparkles size={12} className="text-orange-300" />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
            {t("home.chefSecret.title")}
          </p>
        </div>
        <button
          onClick={cycleTip}
          aria-label={t("home.chefSecret.nextTip")}
          className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors cursor-pointer"
        >
          <RefreshCw size={11} className="text-white/70" />
        </button>
      </div>

      {/* Tip text */}
      {loading ? (
        <div className="animate-pulse space-y-2 mb-3">
          <div className="h-3 bg-white/10 rounded w-full" />
          <div className="h-3 bg-white/10 rounded w-5/6" />
          <div className="h-3 bg-white/10 rounded w-4/6" />
        </div>
      ) : (
        <p className="text-[var(--text-sm)] leading-relaxed text-white/90 mb-3 relative z-10">
          &ldquo;{displayTip.tip}&rdquo;
        </p>
      )}

      {/* Author */}
      {displayTip.author && (
        <p className="text-[11px] text-orange-300/70 font-medium relative z-10">
          {t("home.chefSecret.tipAuthorPrefix", { author: displayTip.author })}
        </p>
      )}
    </div>
  );
}
