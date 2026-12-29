"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { CopyButton } from "@/components/CopyButton";
import { ProgressMeter } from "@/components/ProgressMeter";
import { StatusChip } from "@/components/StatusChip";
import { useToast } from "@/components/ToastProvider";
import { AREA_META, getSortedQuestions } from "@/lib/areas";
import { CHOICE_LETTERS, formatQuestionsText } from "@/lib/brief";
import { approveNewAddition, applyReplyProposals } from "@/lib/reply";
import { SAMPLE_REQUESTS } from "@/lib/samples";
import { buildTextSegments } from "@/lib/segments";
import type { BriefItem, NewAddition } from "@/lib/types";

const DEMO_SAMPLE = SAMPLE_REQUESTS[0]!; // Neighborhood Bakery Website
const DEMO_REPLY =
  "5 pages total (Home, Menu, Catering, Gift Cards, Contact). Need it live by 20 January. I will write the copy too. Also add online payments.";

const WALKTHROUGH_STEPS = [
  { id: 0, label: "1. Sample request" },
  { id: 1, label: "2. Review" },
  { id: 2, label: "3. Questions" },
  { id: 3, label: "4. Sample reply" },
] as const;

export function DemoWalkthrough() {
  const { showToast } = useToast();
  const [step, setStep] = useState(0);
  const [items, setItems] = useState<BriefItem[]>(DEMO_SAMPLE.items);
  const [addition, setAddition] = useState<NewAddition | null>(null);
  const [additionDecision, setAdditionDecision] = useState<"pending" | "approved" | "skipped">("pending");
  const [openId, setOpenId] = useState<string>("");
  const [replyApplied, setReplyApplied] = useState(false);

  const segments = useMemo(() => buildTextSegments(DEMO_SAMPLE.text, DEMO_SAMPLE.items), []);
  const questions = useMemo(() => getSortedQuestions(items), [items]);
  const questionsMessage = useMemo(
    () => formatQuestionsText(items, { isSample: true }),
    [items],
  );

  function resetDemo() {
    setStep(0);
    setItems(DEMO_SAMPLE.items);
    setAddition(null);
    setAdditionDecision("pending");
    setOpenId("");
    setReplyApplied(false);
    showToast("Demo reset to step 1.", "info");
  }

  function applySampleReply() {
    if (replyApplied) return;
    const result = applyReplyProposals(DEMO_SAMPLE.items, DEMO_REPLY, [
      {
        kind: "answers_open",
        area: "deadline",
        targetItemId: "bakery-deadline",
        detail: "Live by 20 January.",
        quote: "Need it live by 20 January",
        ambiguous: false,
        question: "",
        options: [],
      },
      {
        kind: "answers_open",
        area: "content_provider",
        targetItemId: "bakery-content",
        detail: "Client will write the copy and supply photos.",
        quote: "I will write the copy too",
        ambiguous: false,
        question: "",
        options: [],
      },
      {
        kind: "answers_open",
        area: "pages_and_features",
        targetItemId: "bakery-pages-gifts",
        detail: "Include Gift Cards page (5 pages total).",
        quote: "5 pages total (Home, Menu, Catering, Gift Cards, Contact)",
        ambiguous: false,
        question: "",
        options: [],
      },
      {
        kind: "new_addition",
        area: "pages_and_features",
        targetItemId: "",
        detail: "Online payments",
        quote: "add online payments",
        ambiguous: false,
        question: "",
        options: [],
      },
    ]);

    setItems(result.updatedItems);
    setAddition(result.additions[0] ?? null);
    setAdditionDecision("pending");
    setReplyApplied(true);
    showToast("Sample reply checked: 3 updated, 1 awaiting approval.", "info");
  }

  function handleAddition(decision: "approve" | "leave_out") {
    if (!addition) return;
    if (decision === "approve") {
      setItems((prev) => approveNewAddition(prev, addition));
      setAdditionDecision("approved");
      showToast("Approved: Online payments added to sample brief.", "success");
    } else {
      setAdditionDecision("skipped");
      showToast("Left out: Online payments excluded.", "info");
    }
  }

  return (
    <div className="split-grid">
      {/* Left cobalt blue panel */}
      <section className="flex flex-col gap-6 bg-[#2b35e8] px-5 py-8 text-white sm:px-10 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="brut-tag" style={{ ["--c" as string]: "var(--hm)" }}>
            Sample data · Guided demo
          </span>
          <button type="button" onClick={resetDemo} className="brut-btn-on-blue text-xs">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Restart demo</span>
          </button>
        </div>

        <nav aria-label="Demo steps" className="flex flex-wrap gap-1.5">
          {WALKTHROUGH_STEPS.map((entry) => {
            const active = step === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => {
                  setStep(entry.id);
                  if (entry.id === 3 && !replyApplied) applySampleReply();
                }}
                className={`border-2 px-2.5 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "border-[#12131a] bg-[#d8ff4a] text-[#12131a]"
                    : "border-white/50 text-white hover:bg-white hover:text-[#12131a]"
                }`}
              >
                {entry.label}
              </button>
            );
          })}
        </nav>

        <h1 className="font-display text-[clamp(30px,4.2vw,48px)] font-extrabold leading-[1.06] tracking-[-0.02em]">
          {step === 0
            ? "Start with one messy client email."
            : step === 1
              ? "Every phrase is checked against the message."
              : step === 2
                ? "Send clear A / B / C questions."
                : "Verify the reply and approve new requests."}
        </h1>

        <div className={`slip text-[clamp(16px,1.5vw,20px)] leading-[1.8] ${step >= 1 ? "checked" : ""}`}>
          {step === 0 ? (
            <p>{DEMO_SAMPLE.text}</p>
          ) : (
            <p>
              {segments.map((seg) => {
                if (!seg.itemId || !seg.label) return <span key={seg.key}>{seg.text}</span>;
                const color = seg.label === "Confirmed" ? "var(--yes)" : "var(--hm)";
                return (
                  <button
                    key={seg.key}
                    type="button"
                    onClick={() => setOpenId(seg.itemId!)}
                    style={{ ["--c" as string]: color }}
                    className="hl"
                  >
                    {seg.text}
                  </button>
                );
              })}
            </p>
          )}
        </div>

        {step === 3 ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-white">Sample client replied:</p>
            <div className="chat-bubble-client">{DEMO_REPLY}</div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((prev) => prev - 1)}
              className="brut-btn-on-blue"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous</span>
            </button>
          ) : null}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                const next = step + 1;
                setStep(next);
                if (next === 3 && !replyApplied) applySampleReply();
              }}
              className="brut-btn"
            >
              <span>
                {step === 0
                  ? "Find the gaps"
                  : step === 1
                    ? "See questions"
                    : "Play sample reply"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <Link href="/" className="brut-btn">
              <span>Try your own request</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>

        <p className="chat-box text-xs leading-relaxed">
          <strong>Sample data only.</strong> Nothing in this walkthrough touches your saved session
          or calls the AI.
        </p>
      </section>

      {/* Right paper panel */}
      <section className="space-y-6 bg-paper px-5 py-8 sm:px-10 sm:py-12">
        <ProgressMeter items={step === 0 ? [] : items} />

        {step === 0 ? (
          <div className="space-y-3 border-t border-line pt-5">
            <h3 className="font-display text-2xl font-bold text-ink">
              What happens next
            </h3>
            <p className="text-base text-soft">
              Press <strong className="text-ink">&ldquo;Find the gaps&rdquo;</strong> on the left to
              watch BriefReady highlight every Confirmed and Unclear phrase in the bakery email and
              create Missing items for anything left out.
            </p>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="stagger-in divide-y divide-line border-t border-line">
            {items.map((item, idx) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id} className="brut-row" style={{ ["--i" as string]: idx }}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? "" : item.id)}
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
                        <p>Backed by an exact quote in the sample request.</p>
                      ) : (
                        <p>
                          <strong className="text-ink">Ask:</strong> {item.question}
                        </p>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5 border-t border-line pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-2xl font-bold text-ink">
                Message preview (chat bubble)
              </h3>
              <CopyButton
                text={questionsMessage}
                label="Copy questions"
                copiedLabel="Questions copied."
              />
            </div>

            <div className="chat-bubble">{questionsMessage}</div>

            <ol className="divide-y divide-line border-t border-b border-line">
              {questions.slice(0, 5).map((q, idx) => (
                <li key={q.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {idx + 1}. {AREA_META[q.area].title}
                    </span>
                    <StatusChip label={q.label} />
                  </div>
                  <p className="mt-1 text-sm text-ink">{q.question}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {q.options.slice(0, 3).map((opt, optIdx) => (
                      <span
                        key={opt}
                        className="inline-flex items-center gap-1 border border-line px-2 py-0.5 text-xs text-ink"
                      >
                        <strong>{CHOICE_LETTERS[optIdx]}</strong> {opt}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5 border-t border-line pt-5">
            {addition && additionDecision === "pending" ? (
              <div className="flex flex-col gap-3 border-2 border-dashed border-ink p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="brut-tag" style={{ ["--c" as string]: "var(--hm)" }}>
                    New addition
                  </span>
                  <p className="mt-1 text-base font-bold text-ink">{addition.detail}</p>
                  <p className="text-xs text-soft">
                    Client wrote &ldquo;{addition.quote}&rdquo; — never added without your approval.
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddition("approve")}
                    className="brut-btn px-4 py-1.5 text-sm"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddition("leave_out")}
                    className="brut-btn-plain px-4 py-1.5 text-sm"
                  >
                    Leave out
                  </button>
                </div>
              </div>
            ) : additionDecision === "approved" ? (
              <p className="border-2 border-[#12131a] bg-[#d8ff4a] px-4 py-3 text-sm font-semibold text-[#12131a]">
                Online payments added to the sample brief with your approval.
              </p>
            ) : additionDecision === "skipped" ? (
              <p className="border-2 border-ink bg-surface-alt px-4 py-3 text-sm font-semibold text-ink">
                Online payments left out of the sample brief.
              </p>
            ) : null}

            <div className="divide-y divide-line border-t border-b border-line">
              {items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <small className="block text-xs text-soft">
                      {AREA_META[item.area].title}
                      {item.source === "reply" ? " · Updated from sample reply" : ""}
                    </small>
                    <p className="text-sm font-semibold text-ink">
                      {item.label === "Confirmed" ? item.detail : "To be confirmed"}
                    </p>
                    {item.quote ? (
                      <small className="block text-xs text-soft">
                        &ldquo;{item.quote}&rdquo;
                      </small>
                    ) : null}
                  </div>
                  <StatusChip label={item.label} />
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
