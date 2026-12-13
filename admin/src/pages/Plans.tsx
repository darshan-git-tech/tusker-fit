import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Badge, Button, Card, Empty, ErrorText, Field, Input, PageHeader, Spinner } from '../components/ui'
import { usePlans } from '../data'
import { money } from '../lib/format'
import { fail, supabase, type Plan } from '../lib/supabase'

export default function Plans() {
  const qc = useQueryClient()
  const plans = usePlans()
  const [editing, setEditing] = useState<Plan | null>(null)
  const [name, setName] = useState('')
  const [days, setDays] = useState('30')
  const [price, setPrice] = useState('')

  function reset() {
    setEditing(null)
    setName('')
    setDays('30')
    setPrice('')
  }

  const save = useMutation({
    mutationFn: async () => {
      const row = { name: name.trim(), duration_days: Math.round(Number(days)), price: Number(price) }
      if (!row.name) throw new Error('Enter a plan name')
      if (!(row.duration_days > 0)) throw new Error('Duration must be at least 1 day')
      if (!(row.price >= 0)) throw new Error('Enter a valid price')
      const { error } = editing
        ? await supabase.from('membership_plans').update(row).eq('id', editing.id)
        : await supabase.from('membership_plans').insert(row)
      fail(error)
    },
    onSuccess: () => {
      reset()
      qc.invalidateQueries({ queryKey: ['plans'] })
    },
  })

  const toggle = useMutation({
    mutationFn: async (p: Plan) => {
      const { error } = await supabase.from('membership_plans').update({ active: !p.active }).eq('id', p.id)
      fail(error)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['plans'] }),
  })

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    save.mutate()
  }

  return (
    <>
      <PageHeader title="Membership plans" />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="h-fit lg:order-2">
          <form onSubmit={onSubmit} className="space-y-3">
            <h2 className="font-bold">{editing ? 'Edit plan' : 'New plan'}</h2>
            <Field label="Name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Monthly" required />
            </Field>
            <Field label="Duration (days)">
              <Input type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} required />
            </Field>
            <Field label="Price (₹)">
              <Input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
            </Field>
            <ErrorText error={save.error} />
            <div className="flex gap-2">
              <Button type="submit" disabled={save.isPending}>
                {editing ? 'Save changes' : 'Add plan'}
              </Button>
              {editing && (
                <Button type="button" variant="ghost" onClick={reset}>
                  Cancel
                </Button>
              )}
            </div>
            <p className="text-xs text-muted">
              Changing a plan does not alter memberships already assigned. Deactivate old plans instead of deleting them.
            </p>
          </form>
        </Card>

        <Card className="overflow-x-auto p-0 lg:order-1 lg:col-span-2">
          {plans.isLoading ? (
            <Spinner />
          ) : (plans.data ?? []).length === 0 ? (
            <Empty>No plans yet. Add your first plan (for example Monthly, Quarterly, Yearly).</Empty>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted">
                <tr><th className="p-3">Plan</th><th className="p-3">Days</th><th className="p-3">Price</th><th className="p-3">Status</th><th className="p-3" /></tr>
              </thead>
              <tbody>
                {(plans.data ?? []).map((p) => (
                  <tr key={p.id} className="border-t border-line">
                    <td className="p-3 font-semibold">{p.name}</td>
                    <td className="p-3">{p.duration_days}</td>
                    <td className="p-3">{money(Number(p.price))}</td>
                    <td className="p-3"><Badge tone={p.active ? 'ok' : 'muted'}>{p.active ? 'active' : 'inactive'}</Badge></td>
                    <td className="space-x-3 p-3 text-right">
                      <button
                        className="text-xs text-brand hover:underline"
                        onClick={() => {
                          setEditing(p)
                          setName(p.name)
                          setDays(String(p.duration_days))
                          setPrice(String(p.price))
                        }}
                      >
                        Edit
                      </button>
                      <button className="text-xs text-muted hover:underline" onClick={() => toggle.mutate(p)}>
                        {p.active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
      <ErrorText error={plans.error ?? toggle.error} />
    </>
  )
}
