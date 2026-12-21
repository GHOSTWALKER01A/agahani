export default function WebLoading() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <div className="animate-pulse space-y-8">
        <div className="h-12 max-w-xl rounded-xl bg-ink-200/70" />
        <div className="grid gap-6 md:grid-cols-3">
          <div className="h-64 rounded-2xl bg-ink-200/60" />
          <div className="h-64 rounded-2xl bg-ink-200/60" />
          <div className="h-64 rounded-2xl bg-ink-200/60" />
        </div>
      </div>
    </main>
  );
}
