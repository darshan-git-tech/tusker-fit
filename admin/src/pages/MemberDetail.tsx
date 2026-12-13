import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth'
import { Badge, Button, Card, Empty, ErrorText, Field, Input, PageHeader, Select, Spinner } from '../components/ui'
import { updateProfile, usePlans } from '../data'
import { addDays, diffFromToday, fmtDate, membershipInfo, money, toDateStr } from '../lib/format'
import {
  fail,
  supabase,
  type Member,
  type Membership,
  type Payment,
  type PaymentMode,
  type Role,
} from '../lib/supabase'
import { stateLabel, stateTone, statusTone } from './Members'

type MemberFull = Omit<Member, 'memberships'> & { memberships: Membership[] }

export default function MemberDetail() {
  const { id = '' } = useParams()
  const { profile: me } = useAuth()
  const qc = useQueryClient()
  const plans = usePlans()

  const member = useQuery({
    queryKey: ['member', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select(
          'id, full_name, phone, email, role, status, rejection_reason, created_at, memberships!member_id(id, plan_name, start_date, end_date, created_at)',
        )
        .eq('id', id)
        .maybeSingle()
      fail(error)
      return data as unknown as MemberFull | null
    },
  })

  const payments = useQuery({
    queryKey: ['payments', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('payments')
        .select('id, amount, mode, paid_on, receipt_no, note, created_at')
        .eq('member_id', id)
        .order('paid_on', { ascending: false })
        .order('created_at', { ascending: false })
      fail(error)
      return data as Payment[]
    },
  })

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['member', id] })
    qc.invalidateQueries({ queryKey: ['payments'] })
    qc.invalidateQueries({ queryKey: ['members'] })
  }

  const profileMut = useMutation({
    mutationFn: (patch: Parameters<typeof updateProfile>[1]) => updateProfile(id, patch),
    onSuccess: refresh,
  })

  const deleteMembership = useMutation({
    mutationFn: async (membershipId: string) => {
      const { error } = await supabase.from('memberships').delete().eq('id', membershipId)
      fail(error)
    },
    onSuccess: refresh,
  })

  // assign / renew form
  const [planId, setPlanId] = useState('')
  const [start, setStart] = useState('')
  const [amount, setAmount] = useState('')
  const [mode, setMode] = useState<PaymentMode>('cash')
  const [receipt, setReceipt] = useState('')
  const [note, setNote] = useState('')

  const m = member.data
  const info = m ? membershipInfo(m.memberships) : null
  const activePlans = (plans.data ?? []).filter((p) => p.active)
  const selectedPlan = activePlans.find((p) => p.id === planId)

  // renewing early continues from the current end date instead of overlapping it
  const defaultStart = info?.latest && diffFromToday(info.latest.end_date) >= 0 ? addDays(info.latest.end_date, 1) : toDateStr()
  const startValue = start || defaultStart

  const assign = useMutation({
    mutationFn: async () => {
      if (!selectedPlan) throw new Error('Choose a plan')
      const paid = amount.trim() === '' ? selectedPlan.price : Number(amount)
      if (!Number.isFinite(paid) || paid < 0) throw new Error('Enter a valid amount')
      const { error } = await supabase.rpc('assign_membership', {
        p_member: id,
        p_plan: selectedPlan.id,
        p_start: startValue,
        p_amount: paid,
        p_mode: mode,
        p_receipt: receipt || null,
        p_note: note || null,
      })
      fail(error)
    },
    onSuccess: () => {
      setPlanId('')
      setStart('')
      setAmount('')
      setReceipt('')
      setNote('')
      refresh()
    },
  })

  if (member.isLoading) return <Spinner />
  if (member.error) return <ErrorText error={member.error} />
  if (!m || !info) {
    return (
      <Card>
        <Empty>Member not found.</Empty>
      </Card>
    )
  }

  const isMe = m.id === me?.id
  const history = [...m.memberships].sort((a, b) => (a.end_date < b.end_date ? 1 : -1))

  function onAssign(e: FormEvent) {
    e.preventDefault()
    assign.mutate()
  }

  function changeRole(role: Role) {
    if (window.confirm(`Change ${m!.full_name || m!.email} to "${role}"?`)) profileMut.mutate({ role })
  }

  return (
    <>
      <p className="mb-2 text-sm">
        <Link to="/members" className="text-muted hover:text-brand">
          ← Members
        </Link>
      </p>
      <PageHeader title={m.full_name || m.email || 'Member'}>
        <Badge tone={statusTone[m.status]}>{m.status}</Badge>
        <Badge tone="brand">{m.role}</Badge>
      </PageHeader>
      <ErrorText error={profileMut.error ?? deleteMembership.error} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="font-bold">Account</h2>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Email</dt><dd>{m.email}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Phone</dt><dd>{m.phone ?? '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Signed up</dt><dd>{fmtDate(m.created_at)}</dd></div>
            {m.rejection_reason && (
              <div className="flex justify-between"><dt className="text-muted">Rejection reason</dt><dd>{m.rejection_reason}</dd></div>
            )}
          </dl>
          <div className="flex flex-wrap gap-2 pt-2">
            {(m.status === 'pending' || m.status === 'rejected') && (
              <Button disabled={profileMut.isPending} onClick={() => profileMut.mutate({ status: 'active', rejection_reason: null })}>
                Approve
              </Button>
            )}
            {m.status === 'pending' && (
              <Button
                variant="danger"
                disabled={profileMut.isPending}
                onClick={() => {
                  const reason = window.prompt('Reason for rejection (shown to the member, optional):')
                  if (reason !== null) profileMut.mutate({ status: 'rejected', rejection_reason: reason.trim() || null })
                }}
              >
                Reject
              </Button>
            )}
            {m.status === 'active' && !isMe && (
              <Button variant="danger" disabled={profileMut.isPending} onClick={() => profileMut.mutate({ status: 'suspended' })}>
                Suspend
              </Button>
            )}
            {m.status === 'suspended' && (
              <Button disabled={profileMut.isPending} onClick={() => profileMut.mutate({ status: 'active' })}>
                Reactivate
              </Button>
            )}
          </div>
          <Field label={isMe ? 'Role (you cannot change your own role)' : 'Role'}>
            <Select value={m.role} disabled={isMe || profileMut.isPending} onChange={(e) => changeRole(e.target.value as Role)}>
              <option value="member">Member</option>
              <option value="trainer">Trainer</option>
              <option value="admin">Admin</option>
            </Select>
          </Field>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-bold">Membership</h2>
          <div className="flex items-center gap-3">
            <Badge tone={stateTone[info.state]}>{stateLabel[info.state]}</Badge>
            {info.latest && (
              <span className="text-sm text-muted">
                {info.latest.plan_name} · ends {fmtDate(info.latest.end_date)}
                {info.state !== 'expired' && ` (${info.daysLeft} day${info.daysLeft === 1 ? '' : 's'} left)`}
              </span>
            )}
          </div>

          <form onSubmit={onAssign} className="space-y-3 border-t border-line pt-3">
            <h3 className="text-sm font-semibold">{info.latest ? 'Renew / add plan' : 'Assign a plan'}</h3>
            {m.status !== 'active' && (
              <p className="text-xs text-warn">This account is {m.status}. Approve it first so the member can use the app.</p>
            )}
            <Field label="Plan">
              <Select
                value={planId}
                onChange={(e) => {
                  setPlanId(e.target.value)
                  setAmount('')
                }}
                required
              >
                <option value="">Select a plan…</option>
                {activePlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.duration_days} days · {money(p.price)}
                  </option>
                ))}
              </Select>
            </Field>
            {activePlans.length === 0 && (
              <p className="text-xs text-muted">
                No plans yet. <Link to="/plans" className="text-brand">Create one first.</Link>
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Starts on">
                <Input type="date" value={startValue} onChange={(e) => setStart(e.target.value)} required />
              </Field>
              <Field label="Amount received (₹)">
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={amount}
                  placeholder={selectedPlan ? String(selectedPlan.price) : ''}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </Field>
              <Field label="Paid by">
                <Select value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="other">Other</option>
                </Select>
              </Field>
              <Field label="Receipt no. (optional)">
                <Input value={receipt} onChange={(e) => setReceipt(e.target.value)} />
              </Field>
            </div>
            <Field label="Note (optional)">
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            {selectedPlan && (
              <p className="text-xs text-muted">
                Will run {fmtDate(startValue)} to {fmtDate(addDays(startValue, selectedPlan.duration_days - 1))}.
              </p>
            )}
            <ErrorText error={assign.error} />
            <Button type="submit" disabled={assign.isPending || !planId}>
              {assign.isPending ? 'Saving…' : 'Save membership & payment'}
            </Button>
          </form>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-bold">Membership history</h2>
      <Card className="overflow-x-auto p-0">
        {history.length === 0 ? (
          <Empty>No memberships yet.</Empty>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr><th className="p-3">Plan</th><th className="p-3">From</th><th className="p-3">To</th><th className="p-3" /></tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id} className="border-t border-line">
                  <td className="p-3">{h.plan_name}</td>
                  <td className="p-3">{fmtDate(h.start_date)}</td>
                  <td className="p-3">{fmtDate(h.end_date)}</td>
                  <td className="p-3 text-right">
                    <button
                      className="text-xs text-bad hover:underline"
                      onClick={() => {
                        if (window.confirm('Delete this membership entry? Use this only to fix a mistake.')) deleteMembership.mutate(h.id)
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <h2 className="mb-3 mt-8 text-lg font-bold">Payments</h2>
      <Card className="overflow-x-auto p-0">
        {payments.isLoading ? (
          <Spinner />
        ) : (payments.data ?? []).length === 0 ? (
          <Empty>No payments recorded.</Empty>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr><th className="p-3">Date</th><th className="p-3">Amount</th><th className="p-3">Mode</th><th className="p-3">Receipt</th><th className="p-3">Note</th></tr>
            </thead>
            <tbody>
              {(payments.data ?? []).map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="p-3">{fmtDate(p.paid_on)}</td>
                  <td className="p-3 font-semibold">{money(Number(p.amount))}</td>
                  <td className="p-3 uppercase">{p.mode}</td>
                  <td className="p-3">{p.receipt_no ?? '—'}</td>
                  <td className="p-3">{p.note ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
