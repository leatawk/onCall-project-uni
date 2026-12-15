// Wraps pages that need a logged-in user (optionally of a given role).
// Used around a single page, or with no children around a whole group of routes.
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import Loading from '../ui/Loading.jsx'

export default function RequireAuth({ role, children }) {
  const { user, ready } = useAuth()
  const location = useLocation()

  if (!ready) return <Loading label="Checking your session" />
  if (!user) {
    // Opening the site: plain login page. Following a link to a page: come back to it after logging in.
    const target = location.pathname + location.search
    return <Navigate to={target === '/' ? '/login' : `/login?next=${encodeURIComponent(target)}`} replace />
  }
  if (role && user.role !== role) {
    return (
      <main className="page container container-narrow">
        <h1 className="page-title">This page is for {role === 'customer' ? 'customers' : 'professionals'}</h1>
        <p className="lede">You are logged in with a {user.role} account. Log out and use a {role} account to continue.</p>
      </main>
    )
  }
  return children ?? <Outlet />
}
