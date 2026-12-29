export function SplitSkeleton({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="split-grid" role="status" aria-busy="true" aria-label={label}>
      <section className="flex flex-col gap-6 bg-[#2b35e8] px-5 py-8 sm:px-10 sm:py-12">
        <div className="skeleton-bar-blue h-6 w-36" />
        <div className="skeleton-bar-blue h-12 w-4/5" />
        <div className="slip space-y-3">
          <div className="skeleton-bar h-5 w-full" />
          <div className="skeleton-bar h-5 w-11/12" />
          <div className="skeleton-bar h-5 w-3/4" />
        </div>
        <div className="skeleton-bar-blue h-11 w-40" />
      </section>

      <section className="space-y-5 bg-paper px-5 py-8 sm:px-10 sm:py-12">
        <div className="skeleton-bar h-9 w-2/3" />
        <div className="meter" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, idx) => (
            <i key={idx} />
          ))}
        </div>
        <div className="space-y-4 pt-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="space-y-2 border-b border-line pb-4">
              <div className="skeleton-bar h-4 w-24" />
              <div className="skeleton-bar h-5 w-4/5" />
              <div className="skeleton-bar h-4 w-1/2" />
            </div>
          ))}
        </div>
        <span className="sr-only">{label}</span>
      </section>
    </div>
  );
}
