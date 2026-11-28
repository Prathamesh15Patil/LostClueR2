export default function ErrorState({ title = 'Something went wrong', message }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#081311] p-6 text-[#f3edda]">
      <section className="w-full max-w-md rounded-xl border border-[#d7ad52]/20 bg-[#0c1a17] p-8">
        <h1 className="mb-3 text-2xl font-semibold">{title}</h1>
        <p className="mb-5 text-sm leading-6 text-[#a7afa3]">{message}</p>
        <a className="inline-flex rounded-md bg-[#d7ad52] px-5 py-3 font-bold text-[#081311]" href="/dashboard">Return to dashboard</a>
      </section>
    </main>
  )
}
