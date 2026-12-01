export default function RoundShell({ roundName, roundNumber, timer, points, children, attackEffect, overlay }) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#081311] text-[#f3edda]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_85%,rgba(45,86,68,.22),transparent_34%),radial-gradient(circle_at_90%_5%,rgba(45,86,68,.16),transparent_28%)]" />
      <header className="relative z-10 flex items-center justify-between border-b border-[#d7ad52]/15 px-5 py-4 text-sm md:px-8">
        <div>
          <span className="text-[10px] font-bold tracking-[.18em] text-[#d7ad52]">TECHNICAL TREASURE HUNT</span>
          <h1 className="mt-1 text-lg font-semibold">Round {roundNumber}: {roundName}</h1>
        </div>
        <div className="flex items-center gap-3">
          {timer !== undefined && (
            <span className="rounded-md border border-[#d7ad52]/35 bg-[#10211d] px-3 py-2 text-[#f2cf79]">⏱ {timer}</span>
          )}
          {points !== undefined && (
            <span className="rounded-md border border-[#d7ad52]/20 bg-[#10211d] px-3 py-2">Points: <b className="text-[#f2cf79]">{points}</b></span>
          )}
        </div>
      </header>
      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-77px)] w-full max-w-6xl items-center justify-center p-5 md:p-8">
        <div className={`w-full ${attackEffect || ''}`}>{children}</div>
      </div>
      {overlay && (
        <div className="pointer-events-none absolute inset-x-4 top-24 z-20 flex justify-center">
          {overlay}
        </div>
      )}
    </main>
  )
}
