import LoginForm from '../components/login/LoginForm'
import LoginHeader from '../components/login/LoginHeader'
import { Link } from 'react-router'

function Login() {
  return (
    <main className="screen screen--login min-h-screen">
      <div className="login-layout grid items-center">
        <LoginHeader />
        <section aria-label="Team login" className="login-panel">
          <LoginForm />
          <Link className="admin-portal-link" to="/admin">
            Admin portal <span aria-hidden="true">→</span>
          </Link>
        </section>
      </div>
    </main>
  )
}

export default Login
