import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { SAMPLE_REQUESTS } from "@/lib/samples";

interface EmptyStateProps {
  title: string;
  description: string;
  onSelectSample: (sampleId: string) => void;
}

export function EmptyState({ title, description, onSelectSample }: EmptyStateProps) {
  return (
    <section
      aria-labelledby="empty-state-heading"
      className="mx-auto max-w-2xl rounded-xl border border-border bg-surface p-6 sm:p-10"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface-subtle text-ink-secondary">
        <FileText className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1 id="empty-state-heading" className="mt-4 text-2xl font-semibold tracking-tight text-ink">
        {title}
      </h1>
      <p className="mt-2 text-base leading-relaxed text-ink-secondary">{description}</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-ink transition-colors hover:bg-primary-hover"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Paste</span>
        </Link>
      </div>

      <div className="mt-8 border-t border-border pt-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Or load a sample request
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample.id)}
              className="flex flex-col items-start rounded-lg border border-border bg-surface-subtle p-3.5 text-left transition-colors hover:border-border-strong hover:bg-surface"
            >
              <span className="text-xs font-medium text-ink-muted">{sample.clientType}</span>
              <span className="mt-1 text-sm font-semibold text-ink">{sample.title}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
