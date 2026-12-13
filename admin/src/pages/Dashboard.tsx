import { Link } from 'react-router-dom'
import { Badge, Card, Empty, ErrorText, PageHeader, Spinner } from '../components/ui'
import { useMembers, useMonthPayments } from '../data'
import { fmtDate, membershipInfo, money } from '../lib/format'

function Stat({ label, value, to, tone }: { label: string; value: string | number; to?: string; tone?: string }) {
  const body = (
    <Card className="h-full transition hover:border-brand/50">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-3xl font-extrabold ${tone ?? ''}`}>{value}</p>
    </Card>
  )
  return to ? <Link to={to}>{body}</Link> : body
}

export default function Dashboard() {
  const members = useMembers()
  const revenue = useMonthPayments()

  if (members.isLoading) return <Spinner />
  if (members.error) return <ErrorText error={members.error} />

  const all = (members.data ?? []).filter((m) => m.role === 'member')
  const active = all.filter((m) => m.status === 'active')
  const withInfo = active.map((m) => ({ m, info: membershipInfo(m.memberships) }))
  const pending = (members.data ?? []).filter((m) => m.status === 'pending').length
  const expiring = withInfo
    .filter((x) => x.info.state === 'expiring')
    .sort((a, b) => a.info.daysLeft - b.info.daysLeft)

  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Pending approvals" value={pending} to="/approvals" tone={pending > 0 ? 'text-brand' : ''} />
        <Stat label="Active members" value={withInfo.filter((x) => x.info.state === 'active' || x.info.state === 'expiring').length} to="/members" />
        <Stat label="Expiring in 7 days" value={expiring.length} tone={expiring.length > 0 ? 'text-warn' : ''} />
        <Stat label="Expired / no plan" value={withInfo.filter((x) => x.info.state === 'expired' || x.info.state === 'none').length} to="/members" />
        <Stat label="Collected this month" value={revenue.data === undefined ? '…' : money(revenue.data)} />
      </div>

      <h2 className="mb-3 mt-8 text-lg font-bold">Expiring soon</h2>
      <Card className="overflow-x-auto p-0">
        {expiring.length === 0 ? (
          <Empty>No memberships expiring in the next 7 days.</Empty>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="p-3">Member</th>
                <th className="p-3">Phone</th>
                <th className="p-3">Plan</th>
                <th className="p-3">Ends</th>
                <th className="p-3">Left</th>
              </tr>
            </thead>
            <tbody>
              {expiring.map(({ m, info }) => (
                <tr key={m.id} className="border-t border-line">
                  <td className="p-3">
                    <Link className="font-semibold text-brand" to={`/members/${m.id}`}>
                      {m.full_name || m.email}
                    </Link>
                  </td>
                  <td className="p-3">{m.phone ?? '—'}</td>
                  <td className="p-3">{info.latest?.plan_name}</td>
                  <td className="p-3">{fmtDate(info.latest?.end_date)}</td>
                  <td className="p-3">
                    <Badge tone="warn">{info.daysLeft} day{info.daysLeft === 1 ? '' : 's'}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
