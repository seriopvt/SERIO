"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  UtensilsCrossed,
  User,
  ChevronDown,
  ChefHat,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { Avatar } from "@/components/ui";
import { useI18n } from "@/lib/i18n/I18nContext";

interface SidebarItemProps {
  icon: React.ReactNode;
  label: string;
  href: string;
  exact?: boolean;
  collapsed?: boolean;
}

function SidebarItem({
  icon,
  label,
  href,
  exact = false,
  collapsed = false,
}: SidebarItemProps) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname.startsWith(href);

  return (
    <Link
      href={href}
      title={collapsed ? label : undefined}
      className={`
        flex items-center w-full
        ${collapsed ? "justify-center" : "gap-3"}
        px-3 py-2.5 rounded-[var(--radius-xl)]
        text-[var(--text-base)] font-medium
        transition-all duration-[var(--transition-base)]
        ${
          active
            ? "bg-[var(--color-brand-primary-light)] text-[var(--color-brand-primary)]"
            : "text-[var(--color-neutral-500)] hover:bg-[var(--color-neutral-50)] hover:text-[var(--color-neutral-700)]"
        }
      `}
    >
      {icon}
      {!collapsed ? <span>{label}</span> : null}
    </Link>
  );
}

interface SidebarProps {
  userName?: string;
  userEmail?: string;
  hasApiKey?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getDisplayName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name;
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export default function Sidebar({
  userName = "",
  userEmail = "",
  hasApiKey = true,
}: SidebarProps) {
  const { t } = useI18n();
  const initials = userName ? getInitials(userName) : t("common.unknownInitials");
  const displayName = userName ? getDisplayName(userName) : userEmail || t("common.user");
  const pathname = usePathname();
  const accountActive = pathname.startsWith("/home/account");
  const showDot = !hasApiKey;

  const [collapsed, setCollapsed] = React.useState(false);

  const applySidebarWidth = React.useCallback((isCollapsed: boolean) => {
    const width = isCollapsed ? "72px" : "220px";
    document.documentElement.style.setProperty("--sidebar-width", width);
  }, []);

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem("serio.sidebarCollapsed");
      const initial = stored === "1";
      setCollapsed(initial);
      applySidebarWidth(initial);
    } catch {
      applySidebarWidth(false);
    }
  }, [applySidebarWidth]);

  const toggleCollapsed = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      applySidebarWidth(next);
      try {
        localStorage.setItem("serio.sidebarCollapsed", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }, [applySidebarWidth]);

  return (
    <aside
      className="
        w-[var(--sidebar-width)] flex-shrink-0
        bg-[var(--color-surface-card)]
        border-r border-[var(--color-neutral-100)]
        flex flex-col justify-between
        py-6 px-4 fixed h-screen z-20
        transition-colors duration-300
      "
    >
      <div>
        {/* Logo */}
        <div className={`flex items-start ${collapsed ? "justify-center" : "justify-between"} mb-8 px-2`}>
          <Link href="/home" className={`flex items-center ${collapsed ? "justify-center" : "gap-2"} min-w-0`}>
            <div className="w-8 h-8 bg-[var(--color-brand-primary)] rounded-[var(--radius-lg)] flex items-center justify-center flex-shrink-0 text-white">
              <ChefHat size={18} strokeWidth={2.5} />
            </div>
            {!collapsed ? (
              <div className="min-w-0">
                <h1 className="text-[var(--text-base)] font-bold text-[var(--color-neutral-900)] leading-none truncate">
                  {t("common.appName")}
                </h1>
                <p className="text-[10px] text-[var(--color-neutral-600)] tracking-wider uppercase truncate">
                  {t("sidebar.ethiopiankitchen")}
                </p>
              </div>
            ) : null}
          </Link>

          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
            className={`
              ${collapsed ? "hidden" : "inline-flex"}
              w-9 h-9 items-center justify-center
              rounded-[var(--radius-xl)]
              text-[var(--color-neutral-500)]
              hover:bg-[var(--color-neutral-50)] hover:text-[var(--color-neutral-700)]
              transition-colors duration-[var(--transition-base)]
            `}
          >
            <PanelLeftClose size={18} />
          </button>
        </div>

        {collapsed ? (
          <button
            type="button"
            onClick={toggleCollapsed}
            title={t("sidebar.expand")}
            className="
              w-full mb-3
              inline-flex items-center justify-center
              py-2 rounded-[var(--radius-xl)]
              text-[var(--color-neutral-500)]
              hover:bg-[var(--color-neutral-50)] hover:text-[var(--color-neutral-700)]
              transition-colors duration-[var(--transition-base)]
            "
          >
            <PanelLeftOpen size={18} />
          </button>
        ) : null}

        {/* Main Navigation */}
        <nav className="flex flex-col gap-1">
          <SidebarItem
            icon={<LayoutDashboard size={18} />}
            label={t("nav.dashboard")}
            href="/home"
            exact
            collapsed={collapsed}
          />
          <SidebarItem
            icon={<UtensilsCrossed size={18} />}
            label={t("nav.recipes")}
            href="/home/recipes"
            collapsed={collapsed}
          />
          <SidebarItem
            icon={<BookOpen size={18} />}
            label={t("nav.cookbook")}
            href="/home/cookbook"
            collapsed={collapsed}
          />
        </nav>
      </div>

      {/* ── Bottom: profile + account icon ──────────────────────── */}
      <div className={`flex items-center ${collapsed ? "justify-center" : "gap-2"}`}>
        {/* Profile chip */}
        <div
          className="
            flex items-center gap-2.5 flex-1 min-w-0
            px-2 py-2.5 rounded-[var(--radius-xl)]
            hover:bg-[var(--color-neutral-50)]
            cursor-pointer transition-colors duration-[var(--transition-base)]
          "
          title={collapsed ? displayName : undefined}
        >
          <Avatar initials={initials} />
          {!collapsed ? (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-[var(--text-base)] font-semibold text-[var(--color-neutral-900)] truncate">
                  {displayName}
                </p>
                <p className="text-[var(--text-xs)] text-[var(--color-neutral-500)]">
                  {hasApiKey ? t("sidebar.promember") : t("sidebar.setupneeded")}
                </p>
              </div>
              <ChevronDown size={13} className="text-[var(--color-neutral-500)] shrink-0" />
            </>
          ) : null}
        </div>

        {/* Account icon button — with notification dot if no API key */}
        <Link
          href="/home/account"
          title={showDot ? t("sidebar.apiKeyCta") : t("sidebar.account")}
          className={`
            relative w-9 h-9 flex-shrink-0 flex items-center justify-center
            rounded-[var(--radius-xl)]
            transition-colors duration-[var(--transition-base)]
            ${accountActive
              ? "bg-[var(--color-brand-primary-light)] text-[var(--color-brand-primary)]"
              : "text-[var(--color-neutral-500)] hover:bg-[var(--color-neutral-50)] hover:text-[var(--color-neutral-700)]"
            }
            ${collapsed ? "ml-0" : ""}
          `}
        >
          <User size={17} />

          {/* Red notification dot */}
          {showDot && (
            <span
              className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-red-500 border-2 border-[var(--color-surface-card)] animate-pulse"
              aria-label={t("sidebar.actionRequired")}
            />
          )}
        </Link>
      </div>
    </aside>
  );
}
