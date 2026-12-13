import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge, Card, Empty, ErrorText, Input, PageHeader, Select, Spinner } from '../components/ui'
import { useMembers } from '../data'
import { fmtDate, membershipInfo, type PlanState } from '../lib/format'
import type { Role, Status } from '../lib/supabase'

export const statusTone = { pending: 'warn', active: 'ok', rejected: 'bad', suspended: 'bad' } as const
export const stateTone = { none: 'muted', active: 'ok', expiring: 'warn', expired: 'bad' } as const
export const stateLabel: Record<PlanState, string> = {
  none: 'No plan',
  active: 'Active',
  expiring: 'Expiring soon',
  expired: 'Expired',
}

export default function Members() {
  const members = useMembers()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'all' | Status>('all')
  const [plan, setPlan] = useState<'all' | PlanState>('all')
  const [role, setRole] = useState<'all' | Role>('all')

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (members.data ?? [])
      .map((m) => ({ m, info: membershipInfo(m.memberships) }))
      .filter(({ m, info }) => {
        if (status !== 'all' && m.status !== status) return false
        if (role !== 'all' && m.role !== role) return false
        if (plan !== 'all' && info.state !== plan) return false
        if (!needle) return true
        return [m.full_name, m.phone, m.email].some((v) => v?.toLowerCase().includes(needle))
      })
  }, [members.data, q, status, plan, role])

  if (members.isLoading) return <Spinner />
  if (members.error) return <ErrorText error={members.error} />

  return (
    <>
      <PageHeader title={`Members (${rows.length})`} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input placeholder="Search name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="all">All accounts</option>
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </Select>
        <Select value={plan} onChange={(e) => setPlan(e.target.value as typeof plan)}>
          <option value="all">Any membership</option>
          <option value="active">Active</option>
          <option value="expiring">Expiring soon</option>
          <option value="expired">Expired</option>
          <option value="none">No plan</option>
        </Select>
        <Select value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
          <option value="all">All roles</option>
          <option value="member">Members</option>
          <option value="trainer">Trainers</option>
          <option value="admin">Admins</option>
        </Select>
      </div>
      <Card className="overflow-x-auto p-0">
        {rows.length === 0 ? (
          <Empty>No matches.</Empty>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Phone</th>
                <th className="p-3">Account</th>
                <th className="p-3">Membership</th>
                <th className="p-3">Ends</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ m, info }) => (
                <tr key={m.id} className="border-t border-line hover:bg-white/5">
                  <td className="p-3">
                    <Link className="font-semibold hover:text-brand" to={`/members/${m.id}`}>
                      {m.full_name || m.email}
                    </Link>
                    {m.role !== 'member' && <span className="ml-2 text-xs text-brand">{m.role}</span>}
                    <div className="text-xs text-muted">{m.email}</div>
                  </td>
                  <td className="p-3">{m.phone ?? '—'}</td>
                  <td className="p-3">
                    <Badge tone={statusTone[m.status]}>{m.status}</Badge>
                  </td>
                  <td className="p-3">
                    <Badge tone={stateTone[info.state]}>{stateLabel[info.state]}</Badge>
                  </td>
                  <td className="p-3">{fmtDate(info.latest?.end_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
