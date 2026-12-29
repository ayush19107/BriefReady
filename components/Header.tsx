"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, Moon, Sun, FileCheck2 } from "lucide-react";
import { useBrief } from "./BriefProvider";

const STEPS = [
  { href: "/", label: "Paste", index: 1 },
  { href: "/review", label: "Review", index: 2 },
  { href: "/brief", label: "Brief", index: 3 },
] as const;

export function Header() {
  const pathname = usePathname();
  const { theme, toggleTheme, analysisMeta } = useBrief();

  const currentStepIndex =
    STEPS.find((step) => step.href === pathname)?.index ?? 1;

  const badgeText =
    analysisMeta.status === "ready"
      ? analysisMeta.source === "sample"
        ? "Sample"
        : "Verified"
      : null;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-md py-1 pr-1 text-base font-semibold tracking-tight text-ink"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-navy-950 text-teal-confirmed dark:bg-teal-confirmed dark:text-navy-950">
              <FileCheck2 className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span>BriefReady</span>
          </Link>
          {badgeText ? (
            <span className="hidden rounded-full border border-border bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary sm:inline-flex">
              {badgeText}
            </span>
          ) : null}
        </div>

        <nav aria-label="Progress steps" className="order-3 w-full sm:order-2 sm:w-auto">
          <ol className="flex items-center justify-between gap-1 rounded-lg border border-border bg-surface-subtle p-1 sm:justify-center sm:gap-1.5">
            {STEPS.map((step) => {
              const isCurrent = step.href === pathname;
              const isDone = step.index < currentStepIndex;
              return (
                <li key={step.href} className="flex-1 sm:flex-initial">
                  <Link
                    href={step.href}
                    aria-current={isCurrent ? "step" : undefined}
                    className={`flex min-h-9 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                      isCurrent
                        ? "bg-surface text-ink shadow-xs"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                        isCurrent
                          ? "bg-primary text-primary-ink"
                          : isDone
                            ? "status-confirmed border"
                            : "border border-border-strong text-ink-muted"
                      }`}
                    >
                      {isDone ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        step.index
                      )}
                    </span>
                    <span>{step.label}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="order-2 flex items-center gap-2 sm:order-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
          >
            {theme === "dark" ? (
              <>
                <Sun className="h-4 w-4 text-amber-unclear" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
