export default function Loading() {
  return (
    <div className="flex min-h-screen flex-col bg-muted/50" aria-busy="true" aria-label="Loading document">
      <div className="h-[92px] border-b border-border bg-background" />
      <div className="mx-auto mt-8 w-full max-w-[816px] space-y-3 rounded-sm border border-border bg-card px-16 py-16">
        <div className="h-7 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-4 w-11/12 animate-pulse rounded bg-muted" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
