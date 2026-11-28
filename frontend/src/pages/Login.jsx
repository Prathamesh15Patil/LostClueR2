import LoginForm from '../components/login/LoginForm'
import LoginHeader from '../components/login/LoginHeader'

function Login() {
  return (
    <main className="screen screen--login min-h-screen">
      <div className="login-layout grid items-center">
        <LoginHeader />
        <section aria-label="Team login" className="login-panel">
          <LoginForm />
        </section>
      </div>
      <footer className="screen-footer">
        <span>TECHNICAL TREASURE HUNT</span>
        <span>ROUND 02 · TEAM PORTAL</span>
      </footer>
    </main>
  )
}

export default Login
