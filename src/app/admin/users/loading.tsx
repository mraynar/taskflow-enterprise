export default function AdminUsersLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-pulse">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <div className="h-7 w-48 rounded-lg bg-slate-200" />
          <div className="mt-2 h-4 w-80 rounded-lg bg-slate-200" />
        </div>
        <div className="h-10 w-32 rounded-lg bg-slate-200" />
      </div>
      <div className="h-96 rounded-xl border border-slate-200 bg-white" />
    </div>
  );
}
