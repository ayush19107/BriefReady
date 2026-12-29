import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SAMPLE_REQUESTS } from "@/lib/samples";

interface EmptyStateProps {
  title: string;
  description: string;
  onSelectSample: (sampleId: string) => void;
}

export function EmptyState({ title, description, onSelectSample }: EmptyStateProps) {
  return (
    <div className="split-grid">
      <section className="flex flex-col gap-6 bg-[#2b35e8] p-6 text-white sm:p-12">
        <div className="font-display text-[22px] font-extrabold">BriefReady</div>
        <h1 className="font-display text-[clamp(34px,4.5vw,56px)] font-extrabold leading-[1.05] tracking-tight">
          {title}
        </h1>
        <p className="max-w-md text-lg text-white/90">{description}</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/" className="brut-btn">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Paste</span>
          </Link>
          <Link href="/demo" className="brut-btn-on-blue">
            <span>Try the demo</span>
          </Link>
        </div>
      </section>

      <section className="flex flex-col justify-center gap-4 bg-paper p-6 sm:p-12">
        <h2 className="font-display text-[28px] font-bold text-ink">
          Or load a sample request
        </h2>
        <div className="divide-y divide-line">
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample.id)}
              className="brut-row-head"
            >
              <span>
                <small className="block text-sm text-soft">{sample.clientType}</small>
                <b className="block text-lg font-semibold text-ink">{sample.title}</b>
                <small className="block text-sm text-soft">{sample.summary}</small>
              </span>
              <span className="brut-tag" style={{ ["--c" as string]: "var(--yes)" }}>
                Load
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
