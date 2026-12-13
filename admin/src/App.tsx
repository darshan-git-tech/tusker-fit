import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import { Button, Card, Spinner } from './components/ui'
import Announcements from './pages/Announcements'
import Approvals from './pages/Approvals'
import Banners from './pages/Banners'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import MemberDetail from './pages/MemberDetail'
import Members from './pages/Members'
import Plans from './pages/Plans'

function RequireAdmin() {
  const { loading, session, profile, isAdmin, signOut } = useAuth()
  if (loading) return <Spinner />
  if (!session) return <Navigate to="/login" replace />
  if (!profile) return <Spinner />
  if (!isAdmin) {
    return (
      <div className="mx-auto mt-24 max-w-md px-4">
        <Card className="space-y-3 text-center">
          <h1 className="text-xl font-bold">Not an admin account</h1>
          <p className="text-sm text-muted">
            {profile.email} does not have admin access. Ask an existing admin to promote this account.
          </p>
          <Button variant="ghost" onClick={signOut}>
            Log out
          </Button>
        </Card>
      </div>
    )
  }
  return <Layout />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<RequireAdmin />}>
        <Route index element={<Dashboard />} />
        <Route path="approvals" element={<Approvals />} />
        <Route path="members" element={<Members />} />
        <Route path="members/:id" element={<MemberDetail />} />
        <Route path="plans" element={<Plans />} />
        <Route path="banners" element={<Banners />} />
        <Route path="announcements" element={<Announcements />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
