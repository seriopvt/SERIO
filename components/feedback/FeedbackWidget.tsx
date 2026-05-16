"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { Star } from "lucide-react";

type FeedbackWidgetProps = {
  context: string;
  metadata?: Record<string, unknown>;
  buttonVariant?: "primary" | "secondary" | "ghost";
};

export default function FeedbackWidget({
  context,
  metadata,
  buttonVariant = "secondary",
}: FeedbackWidgetProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const mergedMetadata = useMemo(() => {
    return {
      ...(metadata ?? {}),
      route: typeof window !== "undefined" ? window.location.pathname : undefined,
    };
  }, [metadata]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setError(null);
      setTimeout(() => textareaRef.current?.focus(), 0);
    }
  }, [open]);

  const submit = useCallback(async () => {
    const trimmed = message.trim();
    if (!trimmed) {
      setError("Please enter your feedback.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context,
          message: trimmed,
          rating,
          metadata: mergedMetadata,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || "Failed to submit feedback");
      }

      setOpen(false);
      setMessage("");
      setRating(5);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit feedback");
    } finally {
      setSubmitting(false);
    }
  }, [context, mergedMetadata, message, rating]);

  return (
    <>
      <Button variant={buttonVariant} size="sm" onClick={() => setOpen(true)}>
        Feedback
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <button
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            aria-label="Close feedback"
            onClick={() => setOpen(false)}
          />

          <div
            className="relative w-[92vw] max-w-lg rounded-[var(--radius-2xl)] bg-[var(--color-surface-card)] border border-[var(--color-neutral-100)] shadow-[var(--shadow-lg)] p-6"
            role="dialog"
            aria-modal="true"
            aria-label="Feedback dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-[var(--text-lg)] font-semibold text-[var(--color-neutral-900)]">
                  Feedback
                </h3>
                <p className="text-[var(--text-sm)] text-[var(--color-neutral-600)]">
                  Tell us what to improve.
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="text-[var(--color-neutral-400)] hover:text-[var(--color-neutral-700)] transition-colors"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-[var(--text-xs)] font-semibold text-[var(--color-neutral-600)] mb-2">
                  Rating
                </label>
                <div
                  role="radiogroup"
                  aria-label="Rating"
                  className="
                    flex items-center justify-between gap-2
                    p-2 rounded-[var(--radius-2xl)]
                    bg-[var(--color-neutral-50)] border border-[var(--color-neutral-200)]
                  "
                >
                  {[1, 2, 3, 4, 5].map((n) => {
                    const active = rating >= n;
                    return (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={rating === n}
                        onClick={() => setRating(n)}
                        className={`
                          flex-1 min-w-0
                          flex items-center justify-center gap-1.5
                          py-2 rounded-[var(--radius-xl)]
                          border transition-all duration-[var(--transition-base)]
                          cursor-pointer
                          ${
                            rating === n
                              ? "bg-[var(--color-surface-card)] border-[var(--color-brand-primary)] shadow-[var(--shadow-xs)]"
                              : "bg-transparent border-transparent hover:bg-white/70 hover:border-[var(--color-neutral-200)]"
                          }
                        `}
                        aria-label={`${n} out of 5`}
                      >
                        <Star
                          size={16}
                          className={active ? "text-[var(--color-brand-primary)]" : "text-[var(--color-neutral-300)]"}
                          fill={active ? "currentColor" : "none"}
                        />
                        <span className="text-[var(--text-xs)] font-semibold text-[var(--color-neutral-700)]">
                          {n}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[var(--text-xs)] font-semibold text-[var(--color-neutral-600)] mb-2">
                  Message
                </label>
                <textarea
                  ref={textareaRef}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={5}
                  className="w-full px-4 py-3 rounded-[var(--radius-xl)] bg-[var(--color-neutral-50)] border border-[var(--color-neutral-200)] text-[var(--text-base)] text-[var(--color-neutral-700)] placeholder:text-[var(--color-neutral-500)] focus:outline-none focus:border-[var(--color-brand-primary)] focus:ring-2 focus:ring-[var(--color-brand-primary-shadow)]"
                  placeholder="What worked? What didn’t?"
                />
              </div>

              {error && (
                <div className="text-[var(--text-sm)] text-[var(--color-error)]">{error}</div>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={submit}
                  disabled={submitting}
                  className={submitting ? "opacity-60 cursor-not-allowed" : ""}
                >
                  {submitting ? "Submitting…" : "Submit"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
