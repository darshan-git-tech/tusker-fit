import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth'
import { useMembers } from '../data'
import { Button } from './ui'

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/approvals', label: 'Approvals', badge: true },
  { to: '/members', label: 'Members' },
  { to: '/plans', label: 'Plans' },
  { to: '/banners', label: 'Banners' },
  { to: '/announcements', label: 'Announcements' },
]

export default function Layout() {
  const { profile, signOut } = useAuth()
  const { data: members } = useMembers()
  const pending = members?.filter((m) => m.status === 'pending').length ?? 0

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-line bg-card md:w-60 md:border-b-0 md:border-r">
        <img src="/logo.jpg" alt="Tusker Fit Mysuru" className="h-20 w-full object-cover" />
        <nav className="flex gap-1 overflow-x-auto p-3 md:flex-1 md:flex-col">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `flex items-center justify-between whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${
                  isActive ? 'bg-brand text-black' : 'text-white hover:bg-white/5'
                }`
              }
            >
              {l.label}
              {l.badge && pending > 0 && (
                <span className="ml-2 rounded-full bg-bad px-2 text-xs text-white">{pending}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="hidden space-y-2 border-t border-line p-3 md:block">
          <p className="truncate text-xs text-muted">{profile?.email}</p>
          <Button variant="ghost" className="w-full" onClick={signOut}>
            Log out
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Outlet />
        <div className="mt-8 md:hidden">
          <Button variant="ghost" className="w-full" onClick={signOut}>
            Log out
          </Button>
        </div>
      </main>
    </div>
  )
}
