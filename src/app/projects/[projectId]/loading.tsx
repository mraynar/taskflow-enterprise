export default function ProjectLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-pulse">
      <div className="mb-6 h-5 w-32 rounded bg-slate-200" />
      <div className="mb-6 flex items-center justify-between">
        <div className="h-8 w-64 rounded-lg bg-slate-200" />
        <div className="flex gap-2">
          <div className="h-10 w-36 rounded-lg bg-slate-200" />
          <div className="h-10 w-28 rounded-lg bg-slate-200" />
        </div>
      </div>
      <div className="mb-6 h-16 rounded-xl bg-slate-200" />
      <div className="grid gap-5 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-96 rounded-xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}
