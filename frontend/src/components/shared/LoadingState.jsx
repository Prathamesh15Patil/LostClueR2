export default function LoadingState({ message = 'Loading…' }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#081311] text-[#a7afa3]">
      <p aria-live="polite">{message}</p>
    </main>
  )
}
