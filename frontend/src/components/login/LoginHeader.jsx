import BrandMark from '../BrandMark'

function LoginHeader() {
  return (
    <header className="login-brand">
      <BrandMark />
      <p className="eyebrow">A TEAM PUZZLE CHALLENGE</p>
      <h1>
        Technical
        <br />
        Treasure Hunt
      </h1>
      <span className="round-label">ROUND 02</span>
      <p className="login-brand__note">
        Read the clues. Trust your team. Find the way forward.
      </p>
    </header>
  )
}

export default LoginHeader
