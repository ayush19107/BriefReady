import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { BriefProvider } from "@/components/BriefProvider";
import { Header } from "@/components/Header";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BriefReady — A brief that never guesses silently",
  description:
    "Turn one client request into an editable freelance brief where every detail is Confirmed, Unclear, or Missing. Stage 1 preview running on sample data.",
};

const THEME_INIT_SCRIPT = `
(function () {
  try {
    var stored = window.localStorage.getItem("briefready.theme");
    var theme = stored ? JSON.parse(stored) : null;
    if (theme !== "dark" && theme !== "light") {
      theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-ink"
        >
          Skip to main content
        </a>
        <BriefProvider>
          <div className="flex min-h-screen flex-col">
            <Header />
            <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
              {children}
            </main>
            <footer className="border-t border-border bg-surface-subtle/60">
              <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-5 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
                <p>BriefReady — Stage 1 interface preview using sample data. No AI calls are made yet.</p>
                <p>Local browser storage only. No accounts, no database.</p>
              </div>
            </footer>
          </div>
        </BriefProvider>
      </body>
    </html>
  );
}
