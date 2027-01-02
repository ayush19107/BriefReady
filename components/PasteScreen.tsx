"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Lock, Play, RotateCcw } from "lucide-react";
import { useBrief } from "@/components/BriefProvider";
import { ScrollShowcase } from "@/components/ScrollShowcase";
import { StatusChip } from "@/components/StatusChip";
import { AREA_META, countByLabel } from "@/lib/areas";
import { MAX_REQUEST_CHARS } from "@/lib/constants";
import { SAMPLE_REQUESTS } from "@/lib/samples";

const HEADLINE_WORDS = "A brief that never guesses silently".split(" ");

export function PasteScreen() {
  const router = useRouter();
  const {
    requestText,
    setRequestText,
    activeSampleId,
    selectSample,
    analyzeRequest,
    continueInBasicMode,
    isAnalyzing,
    analysisMeta,
    clearWorkspace,
  } = useBrief();

  const [openRowId, setOpenRowId] = useState<string>("");

  const activeSample = useMemo(
    () => SAMPLE_REQUESTS.find((s) => s.id === activeSampleId) ?? null,
    [activeSampleId],
  );

  const charCount = requestText.length;
  const remaining = MAX_REQUEST_CHARS - charCount;
  const hasAnyText = requestText.trim().length > 0;
  const errorMessage = analysisMeta.status === "error" ? analysisMeta.errorMessage : "";

  async function runAnalyze() {
    if (isAnalyzing) return;
    const outcome = await analyzeRequest();
    if (outcome === "ok" || outcome === "not_project_request" || outcome === "sample_fallback") {
      router.push("/review");
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runAnalyze();
  }

  const previewItems = activeSample ? activeSample.items : [];
  const previewCounts = countByLabel(previewItems);

  return (
    <>
      <div id="top-paste" className="split-grid">
        {/* Left cobalt blue panel */}
        <section className="flex flex-col gap-6 bg-[#2b35e8] px-5 py-8 text-white sm:px-10 sm:py-12">
          <div className="font-display text-[22px] font-extrabold tracking-tight">
            Paste one client message
          </div>

          <h1 className="font-display text-[clamp(34px,4.6vw,58px)] font-extrabold leading-[1.05] tracking-[-0.02em]">
            {HEADLINE_WORDS.map((word, index) => (
              <span
                key={`${word}-${index}`}
                className="hero-word"
                style={{ ["--i" as string]: index }}
              >
                {word}
              </span>
            ))}
          </h1>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="slip">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#dfe0ea] pb-2">
                <label
                  htmlFor="client-request-input"
                  className="text-sm font-semibold text-[#12131a]"
                >
                  Client request
                </label>
                <span
                  id="char-counter"
                  aria-live="polite"
                  className={`text-xs font-semibold tabular-nums ${
                    remaining === 0 ? "text-[#b91c1c]" : "text-[#5b5e70]"
                  }`}
                >
                  {charCount.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()}
                </span>
              </div>

              <textarea
                id="client-request-input"
                value={requestText}
                onChange={(event) => setRequestText(event.target.value)}
                maxLength={MAX_REQUEST_CHARS}
                rows={6}
                disabled={isAnalyzing}
                aria-describedby="char-counter privacy-note"
                placeholder="Need a modern website for my bakery quickly. Show our menu, maybe take orders..."
                className="w-full resize-y border-0 bg-transparent p-0 text-[clamp(17px,1.5vw,21px)] leading-[1.6] text-[#12131a] placeholder:text-[#5b5e70]/70 focus:outline-none disabled:opacity-60"
              />
            </div>

            {errorMessage ? (
              <div
                role="alert"
                className="flex flex-col gap-3 border-2 border-[#12131a] bg-[#ff8a78] px-4 py-3 text-sm font-medium text-[#12131a] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p>{errorMessage}</p>
                </div>
                {analysisMeta.errorCode === "RATE_LIMIT" ||
                analysisMeta.errorCode === "AI_FAILURE" ||
                analysisMeta.errorCode === "NO_API_KEY" ? (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {analysisMeta.errorCode !== "NO_API_KEY" ? (
                      <button
                        type="button"
                        onClick={() => void runAnalyze()}
                        disabled={isAnalyzing}
                        className="border-2 border-[#12131a] bg-white px-3 py-1 text-xs font-semibold text-[#12131a] hover:bg-[#d8ff4a]"
                      >
                        Retry
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        continueInBasicMode();
                        router.push("/review");
                      }}
                      disabled={isAnalyzing}
                      className="border-2 border-[#12131a] bg-[#ffc233] px-3 py-1 text-xs font-semibold text-[#12131a] hover:bg-[#d8ff4a]"
                    >
                      Continue in basic mode
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={isAnalyzing} className="brut-btn">
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Checking...</span>
                  </>
                ) : (
                  <span>Find the gaps</span>
                )}
              </button>

              <Link href="/demo" className="brut-btn-on-blue">
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Try the demo</span>
              </Link>

              {hasAnyText ? (
                <button
                  type="button"
                  onClick={clearWorkspace}
                  disabled={isAnalyzing}
                  className="brut-btn-on-blue"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              ) : null}
            </div>
          </form>

          <p id="privacy-note" className="chat-box flex items-start gap-2.5 text-sm leading-relaxed">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Privacy note:</strong> text you analyze is sent to Google&rsquo;s Gemini API.
              Under Google&rsquo;s current terms, free-tier (unpaid) API inputs may be used to
              improve Google products and machine learning technologies and may be read by human
              reviewers (EEA, Switzerland, and UK receive paid-tier terms). Remove names, passwords,
              emails, and private data before pasting. BriefReady itself has no accounts, no
              database, and stores work only in this browser.
            </span>
          </p>
        </section>

        {/* Right paper panel */}
        <section className="flex flex-col justify-between gap-6 bg-paper px-5 py-8 sm:px-10 sm:py-12">
          <div className="space-y-5">
            {activeSample ? (
              <div className="stagger-in">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-display text-[28px] font-bold leading-tight text-ink sm:text-[32px]">
                    {previewCounts.Confirmed} of {previewItems.length} points confirmed
                  </h2>
                  <span
                    className="brut-tag"
                    style={{ ["--c" as string]: "var(--hm)" }}
                  >
                    Sample preview
                  </span>
                </div>

                <div className="meter mt-4 mb-2" aria-hidden="true">
                  {previewItems.map((item) => (
                    <i
                      key={item.id}
                      style={{
                        backgroundColor: item.label === "Confirmed" ? "var(--yes)" : undefined,
                      }}
                    />
                  ))}
                </div>

                <p className="mb-3 text-sm text-soft">
                  Loaded sample: <strong className="text-ink">{activeSample.title}</strong>. Press
                  &ldquo;Find the gaps&rdquo; to open Review.
                </p>

                <div>
                  {previewItems.slice(0, 7).map((item, idx) => {
                    const isOpen = openRowId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="brut-row"
                        style={{ ["--i" as string]: idx }}
                      >
                        <button
                          type="button"
                          onClick={() => setOpenRowId(isOpen ? "" : item.id)}
                          aria-expanded={isOpen}
                          className="brut-row-head"
                        >
                          <span>
                            <small className="block text-sm text-soft">
                              {AREA_META[item.area].title}
                            </small>
                            <b className="block text-[17px] font-semibold text-ink">
                              {item.label === "Confirmed" ? item.detail : "To be confirmed"}
                            </b>
                            <small className="block text-sm text-soft">
                              {item.quote ? `Client wrote “${item.quote}”` : "Not mentioned"}
                            </small>
                          </span>
                          <StatusChip label={item.label} />
                        </button>
                        {isOpen ? (
                          <div className="pb-4 text-sm text-soft">
                            {item.label === "Confirmed" ? (
                              <p>Backed by the client&rsquo;s own words.</p>
                            ) : (
                              <>
                                <p>
                                  <strong className="text-ink">Ask:</strong> {item.question}
                                </p>
                                {item.options.length > 0 ? (
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    {item.options.map((opt) => (
                                      <span
                                        key={opt}
                                        className="border border-line px-2.5 py-1 text-xs text-ink"
                                      >
                                        {opt}
                                      </span>
                                    ))}
                                  </div>
                                ) : null}
                              </>
                            )}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div>
                <h2 className="font-display text-[30px] font-bold leading-tight text-ink">
                  Your brief appears here
                </h2>
                <p className="mt-2 text-base text-soft">
                  Paste a client request and press &ldquo;Find the gaps&rdquo;, or pick a sample
                  request below to preview how BriefReady marks every detail.
                </p>
              </div>
            )}

            {/* Three sample request selectors */}
            <div className="pt-2">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-soft">
                Try a sample request
              </p>
              <div className="divide-y divide-line border-t border-b border-line">
                {SAMPLE_REQUESTS.map((sample) => {
                  const selected = activeSampleId === sample.id;
                  const counts = countByLabel(sample.items);
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => {
                        selectSample(sample.id);
                        setOpenRowId("");
                      }}
                      disabled={isAnalyzing}
                      aria-pressed={selected}
                      className="brut-row-head"
                    >
                      <span>
                        <small className="block text-xs text-soft">
                          {sample.clientType} · {counts.Confirmed} confirmed, {counts.Unclear}{" "}
                          unclear, {counts.Missing} missing
                        </small>
                        <b className="block text-[17px] font-semibold text-ink">{sample.title}</b>
                      </span>
                      <span
                        className="brut-tag"
                        style={{ ["--c" as string]: selected ? "var(--yes)" : "var(--hm)" }}
                      >
                        {selected ? "Loaded" : "Load"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="text-sm text-soft">
            Every Confirmed or Unclear item is verified in code against your source text.
          </p>
        </section>
      </div>

      <ScrollShowcase />
    </>
  );
}
