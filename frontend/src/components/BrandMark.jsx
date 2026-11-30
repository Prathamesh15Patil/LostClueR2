function BrandMark({ compact = false }) {
  return (
    <div className={`brand-mark${compact ? ' brand-mark--compact' : ''}`}>
      <svg
        aria-hidden="true"
        className="brand-mark__icon"
        viewBox="0 0 48 48"
        fill="none"
      >
        <circle cx="24" cy="24" r="18" />
        <path d="M24 5v8m0 22v8M5 24h8m22 0h8M24 12l5 12-5 12-5-12 5-12Z" />
        <path d="m18 18 6 6 6-6" />
      </svg>
      <span className="brand-mark__word">TECHNICAL TREASURE HUNT</span>
    </div>
  )
}

export default BrandMark
