// Day keys use the browser's local date (IST for the gym), not UTC.
export function toDateStr(d: Date = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parse(s: string) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(s: string, n: number) {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return toDateStr(d)
}

// whole days from today to `s` (negative = in the past)
export function diffFromToday(s: string) {
  return Math.round((parse(s).getTime() - parse(toDateStr()).getTime()) / 86400000)
}

export function fmtDate(s: string | null | undefined) {
  if (!s) return '—'
  const d = s.length > 10 ? new Date(s) : parse(s)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
})
export const money = (n: number) => inr.format(n)

export type PlanState = 'none' | 'active' | 'expiring' | 'expired'

export function membershipInfo(ms: { plan_name: string; start_date: string; end_date: string }[]) {
  if (ms.length === 0) return { state: 'none' as PlanState, latest: null, daysLeft: 0 }
  const latest = ms.reduce((a, b) => (b.end_date > a.end_date ? b : a))
  const diff = diffFromToday(latest.end_date)
  // end_date is inclusive, so on the last day there is still 1 day left
  const state: PlanState = diff < 0 ? 'expired' : diff <= 6 ? 'expiring' : 'active'
  return { state, latest, daysLeft: diff + 1 }
}

// local datetime-local input value <-> ISO
export function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
