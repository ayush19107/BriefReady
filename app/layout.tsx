import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BriefProvider } from "@/components/BriefProvider";
import { Header } from "@/components/Header";
import { LaunchIntro } from "@/components/LaunchIntro";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — A brief that never guesses silently",
  description:
    "Turn one client request into an editable freelance brief where every detail is Confirmed, Unclear, or Missing. Quotes verified in code.",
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Instrument+Sans:wght@400;600&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:border-2 focus:border-[#12131a] focus:bg-[#d8ff4a] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#12131a]"
        >
          Skip to main content
        </a>
        <LaunchIntro />
        <ToastProvider>
          <BriefProvider>
            <div className="flex min-h-screen flex-col">
              <Header />
              <main id="main-content" className="w-full flex-1">
                {children}
              </main>
              <footer className="border-t border-line bg-paper px-6 py-5">
                <div className="mx-auto flex max-w-6xl flex-col gap-1 text-sm text-soft sm:flex-row sm:items-center sm:justify-between">
                  <p>BriefReady — Quote-verified briefs where code checks every AI claim.</p>
                  <p>Local browser storage only. No accounts, no database.</p>
                </div>
              </footer>
            </div>
          </BriefProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
