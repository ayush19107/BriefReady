"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Moon, Sun } from "lucide-react";
import { useBrief } from "./BriefProvider";
import { StartOverControl } from "./StartOverControl";

const STEPS = [
  { href: "/", label: "Paste", index: 1 },
  { href: "/review", label: "Review", index: 2 },
  { href: "/brief", label: "Brief", index: 3 },
] as const;

export function Header() {
  const pathname = usePathname();
  const { theme, toggleTheme, analysisMeta } = useBrief();
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    function handleScroll() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    }
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, [pathname]);

  const currentStepIndex = STEPS.find((step) => step.href === pathname)?.index ?? 1;
  const badgeText =
    analysisMeta.status === "ready"
      ? analysisMeta.source === "basic"
        ? "Basic mode"
        : analysisMeta.source === "sample"
          ? "Sample"
          : "Verified"
      : null;

  return (
    <>
      <div
        className="scroll-bar"
        aria-hidden="true"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />
      <header className="sticky top-0 z-30 border-b border-line bg-paper/95 pt-[6px] backdrop-blur-xs">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="font-display text-[22px] font-extrabold tracking-tight text-ink"
            >
              BriefReady
            </Link>
            {badgeText ? (
              <span
                className="brut-tag hidden sm:inline-flex"
                style={{
                  ["--c" as string]:
                    analysisMeta.source === "basic" || analysisMeta.source === "sample"
                      ? "var(--hm)"
                      : "var(--yes)",
                }}
              >
                {badgeText}
              </span>
            ) : null}
          </div>

          <nav aria-label="Progress steps" className="order-3 w-full sm:order-2 sm:w-auto">
            <ol className="flex items-center gap-1.5 sm:justify-center">
              {STEPS.map((step) => {
                const isCurrent = step.href === pathname;
                const isDone = step.index < currentStepIndex;
                return (
                  <li key={step.href} className="flex-1 sm:flex-initial">
                    <Link
                      href={step.href}
                      aria-current={isCurrent ? "step" : undefined}
                      className={`flex min-h-9 items-center justify-center gap-1 border-2 px-2 py-1 text-xs font-semibold transition-colors sm:gap-1.5 sm:px-3 sm:text-sm ${
                        isCurrent
                          ? "border-[#12131a] bg-[#d8ff4a] text-[#12131a]"
                          : isDone
                            ? "border-ink bg-surface-alt text-ink"
                            : "border-transparent text-soft hover:border-line hover:text-ink"
                      }`}
                    >
                      <span className="inline-flex h-4 w-4 items-center justify-center text-xs font-bold">
                        {isDone ? (
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          `${step.index}.`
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
            <StartOverControl />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              className="brut-btn-plain min-h-9 px-3 py-1.5 text-sm"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
