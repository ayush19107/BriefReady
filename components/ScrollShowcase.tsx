"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { HEDGE_TERMS, VAGUE_TERMS } from "@/lib/rules";

const STATEMENT_WORDS = "Your client says modern, simple and quickly, and you are left to guess.".split(" ");
const KEY_WORDS = new Set(["modern,", "simple", "quickly,", "guess."]);

const HIGHLIGHT_PATTERN = new RegExp(
  `\\b(${[...HEDGE_TERMS, ...VAGUE_TERMS]
    .sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})\\b`,
  "gi",
);

const STEPS = [
  { text: "Paste the client’s message.", color: "var(--yes)" },
  { text: "See what is confirmed, unclear and missing.", color: "var(--hm)" },
  { text: "Send a short list of questions.", color: "var(--no)" },
  { text: "Paste the reply and approve any changes.", color: "var(--blue)" },
] as const;

export function ScrollShowcase() {
  const sayRef = useRef<HTMLDivElement | null>(null);
  const [litCount, setLitCount] = useState(0);
  const [ownText, setOwnText] = useState("Make me a simple app soon, maybe with login.");

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setLitCount(STATEMENT_WORDS.length);
      return;
    }

    function handleScroll() {
      const el = sayRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const progress = (window.innerHeight * 0.6 - rect.top) / (rect.height * 0.65);
      setLitCount(Math.max(0, Math.min(STATEMENT_WORDS.length, Math.ceil(progress * STATEMENT_WORDS.length))));
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>(".r-reveal");
    if (!nodes.length) return;

    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      nodes.forEach((node) => node.classList.add("on"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("on");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.2 },
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const highlighted = useMemo(() => {
    const parts: Array<{ key: string; text: string; isMark: boolean }> = [];
    let lastIndex = 0;
    let count = 0;
    const regex = new RegExp(HIGHLIGHT_PATTERN.source, "gi");
    let match: RegExpExecArray | null;

    while ((match = regex.exec(ownText)) !== null) {
      if (match.index > lastIndex) {
        parts.push({
          key: `txt-${lastIndex}`,
          text: ownText.slice(lastIndex, match.index),
          isMark: false,
        });
      }
      parts.push({
        key: `mk-${match.index}-${count}`,
        text: match[0],
        isMark: true,
      });
      count += 1;
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < ownText.length) {
      parts.push({
        key: `txt-${lastIndex}`,
        text: ownText.slice(lastIndex),
        isMark: false,
      });
    }

    return { parts, count };
  }, [ownText]);

  return (
    <div className="bg-paper text-ink">
      {/* Sticky scroll-lit headline */}
      <div ref={sayRef} className="say-section mx-auto max-w-[1000px] px-6 py-[12vh]">
        <p className="say-text">
          {STATEMENT_WORDS.map((word, index) => (
            <span
              key={`${word}-${index}`}
              className={`${KEY_WORDS.has(word) ? "k " : ""}${index < litCount ? "lit" : ""}`}
            >
              {word}{" "}
            </span>
          ))}
        </p>
      </div>

      {/* Alternating hard-shadow 4 steps */}
      <div className="mx-auto max-w-[1000px] px-6 py-[10vh]">
        <h2 className="r-reveal font-display text-[30px] font-bold leading-tight text-ink sm:text-[40px]">
          From message to agreed brief
        </h2>
        <ol className="brut-steps">
          {STEPS.map((step) => (
            <li
              key={step.text}
              className="r-reveal"
              style={{ ["--c" as string]: step.color }}
            >
              {step.text}
            </li>
          ))}
        </ol>
      </div>

      {/* Interactive live vague-word checker */}
      <div className="r-reveal mx-auto max-w-[1000px] px-6 py-[10vh] pb-[14vh]">
        <h2 className="font-display text-[30px] font-bold leading-tight text-ink sm:text-[40px]">
          Try your own words
        </h2>
        <label htmlFor="own-words-sandbox" className="mt-2 block text-base text-soft">
          Type a request and watch the vague words and hedges light up.
        </label>

        <textarea
          id="own-words-sandbox"
          value={ownText}
          onChange={(event) => setOwnText(event.target.value)}
          maxLength={400}
          className="my-5 min-h-[110px] w-full border-2 border-ink bg-paper p-4 text-xl text-ink"
        />

        <div className="live-out min-h-[40px]" aria-live="polite">
          {highlighted.parts.map((part) =>
            part.isMark ? <mark key={part.key}>{part.text}</mark> : <span key={part.key}>{part.text}</span>,
          )}
        </div>

        <p role="status" className="mt-3 text-base font-semibold text-ink">
          {highlighted.count === 1
            ? "1 word to ask the client about."
            : `${highlighted.count} words to ask the client about.`}
        </p>
        <p className="mt-1 text-sm text-soft">
          This preview checks BriefReady&rsquo;s exact vague and hedge word lists in your browser.
        </p>

        <div className="mt-6">
          <a href="#top-paste" className="brut-btn no-underline">
            Back to the top
          </a>
        </div>
      </div>
    </div>
  );
}
