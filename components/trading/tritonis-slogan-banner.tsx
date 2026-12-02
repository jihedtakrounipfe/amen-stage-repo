function MapleLeaf({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={className}
      fill="currentColor"
    >
      <path d="M12 1.8c.2 1.6.8 3 1.6 4.1.4.5 1.1.7 1.8.5 1.8-.4 3.6.3 3.9 1.8.2 1-.3 1.9-1.1 2.5 1.4.6 2.3 1.9 1.9 3.3-.4 1.3-1.7 2-3.1 1.9.5 1.5.1 3.1-1.1 3.8-1.1.7-2.5.3-3.5-.6V22h-1.2v-3.9c-1 .9-2.4 1.3-3.5.6-1.2-.7-1.6-2.3-1.1-3.8-1.4.1-2.7-.6-3.1-1.9-.4-1.4.5-2.7 1.9-3.3-.8-.6-1.3-1.5-1.1-2.5.3-1.5 2.1-2.2 3.9-1.8.7.2 1.4 0 1.8-.5.8-1.1 1.4-2.5 1.6-4.1Z" />
    </svg>
  )
}

const redClass = "text-[var(--trading-crimson)] dark:text-[var(--trading-crimson-light)]"

function GlobeMark() {
  return (
    <span
      className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(180deg,#6b7178_0%,#3a3f45_42%,#2c3036_100%)] p-[2px] shadow-[0_1px_4px_rgba(0,0,0,0.22)] dark:bg-[linear-gradient(180deg,#e8eaed_0%,#c5c9ce_42%,#8b9198_100%)] sm:h-11 sm:w-11 md:h-12 md:w-12"
      aria-hidden
    >
      <span className={`flex h-full w-full items-center justify-center rounded-full bg-white dark:bg-[#0A0A0A] ${redClass}`}>
        <svg viewBox="0 0 48 48" className="h-[78%] w-[78%]">
          <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <ellipse cx="24" cy="24" rx="10" ry="21" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <ellipse cx="24" cy="24" rx="21" ry="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <line x1="24" y1="3" x2="24" y2="45" stroke="currentColor" strokeWidth="1.5" />
          <line x1="3" y1="24" x2="45" y2="24" stroke="currentColor" strokeWidth="1.5" />
          <line x1="7" y1="13" x2="41" y2="13" stroke="currentColor" strokeWidth="1.2" />
          <line x1="7" y1="35" x2="41" y2="35" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </span>
    </span>
  )
}

const pill =
  "flex min-h-[2.25rem] min-w-0 items-center gap-0.5 overflow-hidden border-2 border-[#6B7178] bg-[linear-gradient(180deg,#ffffff_0%,#f3f3f3_48%,#ffffff_100%)] py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_3px_rgba(0,0,0,0.12)] dark:border-[#C5C9CE] dark:bg-[linear-gradient(180deg,#1a1a1a_0%,#0a0a0a_50%,#1a1a1a_100%)] sm:min-h-[2.5rem] sm:gap-1.5 sm:py-2 md:min-h-[2.75rem] md:gap-2"

const label =
  "font-serif text-[0.62rem] font-bold uppercase leading-tight tracking-[0.04em] sm:text-[0.78rem] sm:tracking-[0.1em] sm:whitespace-nowrap md:text-[0.85rem]"

export function TritonisSloganBanner() {
  return (
    <div className="mx-auto mt-2 w-full max-w-full min-w-0 overflow-hidden px-1 text-center sm:px-2 md:max-w-3xl">
      <p className="mb-2 flex w-full min-w-0 items-center justify-center gap-2 font-serif text-xs font-semibold uppercase tracking-[0.12em] text-[#2C3036] dark:text-[var(--trading-metallic)] sm:gap-3 sm:text-sm sm:tracking-[0.22em] md:text-base">
        <span className="h-[1.5px] w-6 shrink-0 bg-[linear-gradient(90deg,transparent,#2C3036)] dark:bg-[linear-gradient(90deg,transparent,#c5c9ce)] sm:w-8 md:w-12" />
        <span className="min-w-0 truncate">Global Trading Inc.</span>
        <span className="h-[1.5px] w-6 shrink-0 bg-[linear-gradient(90deg,#2C3036,transparent)] dark:bg-[linear-gradient(90deg,#c5c9ce,transparent)] sm:w-8 md:w-12" />
      </p>

      <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center">
        <div className={`${pill} justify-end rounded-l-full border-r-0 pl-2 pr-4 sm:pl-4 sm:pr-6 md:pr-7`}>
          <span className={`${label} ${redClass}`}>Import</span>
          <MapleLeaf className={`h-3 w-3 shrink-0 sm:h-4 sm:w-4 ${redClass}`} />
          <span className={`${label} ${redClass}`}>Export</span>
          <MapleLeaf className={`hidden h-3 w-3 shrink-0 sm:block sm:h-4 sm:w-4 ${redClass}`} />
        </div>

        <GlobeMark />

        <div className={`${pill} justify-start rounded-r-full border-l-0 pl-4 pr-2 sm:pl-6 sm:pr-4 md:pl-7`}>
          <MapleLeaf className={`h-3 w-3 shrink-0 sm:h-4 sm:w-4 ${redClass}`} />
          <span className={`${label} ${redClass} sm:hidden`}>Courtage intl.</span>
          <span className={`${label} ${redClass} hidden sm:inline`}>Courtage international</span>
        </div>
      </div>
    </div>
  )
}
