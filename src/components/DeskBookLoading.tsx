export function DeskBookLoading() {
  return (
    <div role="status" className="absolute inset-0 z-[18] grid place-content-center justify-items-center gap-3 bg-[#211913] text-sm text-[#f5e8d2]">
      <svg viewBox="0 0 112 80" width="112" height="80" aria-hidden="true" className="desk-loading-book">
        <path d="M56 25C42 15 25 15 10 19v43c15-4 32-4 46 6 14-10 31-10 46-6V19c-15-4-32-4-46 6Z" fill="#755140" stroke="#c69d71" strokeWidth="2" />
        <path d="M56 22C43 13 28 12 14 16v41c14-4 30-3 42 6 12-9 28-10 42-6V16c-14-4-29-3-42 6Z" fill="#f1e1c4" stroke="#a48768" strokeWidth="1.5" />
        <path d="M56 23v39M22 25c9-2 17-1 25 3m-25 6c9-2 17-1 25 3m-25 6c9-2 17-1 25 3m18-18c8-4 16-5 25-3m-25 12c8-4 16-5 25-3m-25 12c8-4 16-5 25-3" fill="none" stroke="#ae9472" strokeWidth="1.5" strokeLinecap="round" />
        <path d="m57 61 6-4v17l-3-2-3 3Z" fill="#a44742" />
      </svg>
      <span>جارٍ تحميل المكتب…</span>
    </div>
  );
}
