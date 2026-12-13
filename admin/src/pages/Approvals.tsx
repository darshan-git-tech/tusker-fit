import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, Empty, ErrorText, Input, PageHeader, Spinner } from '../components/ui'
import { updateProfile, useMembers } from '../data'
import { fmtDate } from '../lib/format'

export default function Approvals() {
  const qc = useQueryClient()
  const members = useMembers()
  const [rejecting, setRejecting] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  const decide = useMutation({
    mutationFn: (v: { id: string; approve: boolean; reason?: string }) =>
      updateProfile(
        v.id,
        v.approve
          ? { status: 'active', rejection_reason: null }
          : { status: 'rejected', rejection_reason: v.reason?.trim() || null },
      ),
    onSuccess: () => {
      setRejecting(null)
      setReason('')
      qc.invalidateQueries({ queryKey: ['members'] })
    },
  })

  if (members.isLoading) return <Spinner />
  if (members.error) return <ErrorText error={members.error} />

  const pending = (members.data ?? []).filter((m) => m.status === 'pending').reverse()

  return (
    <>
      <PageHeader title="Pending approvals" />
      <ErrorText error={decide.error} />
      {pending.length === 0 ? (
        <Card>
          <Empty>No signups waiting. New requests appear here.</Empty>
        </Card>
      ) : (
        <div className="space-y-3">
          {pending.map((m) => (
            <Card key={m.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link to={`/members/${m.id}`} className="text-lg font-bold hover:text-brand">
                    {m.full_name || '(no name)'}
                  </Link>
                  <p className="text-sm text-muted">
                    {m.phone ?? 'no phone'} · {m.email} · requested {fmtDate(m.created_at)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button disabled={decide.isPending} onClick={() => decide.mutate({ id: m.id, approve: true })}>
                    Approve
                  </Button>
                  <Button variant="danger" onClick={() => setRejecting(rejecting === m.id ? null : m.id)}>
                    Reject
                  </Button>
                </div>
              </div>
              {rejecting === m.id && (
                <div className="flex flex-wrap gap-2">
                  <Input
                    placeholder="Reason shown to the member (optional)"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="min-w-64 flex-1"
                  />
                  <Button
                    variant="danger"
                    disabled={decide.isPending}
                    onClick={() => decide.mutate({ id: m.id, approve: false, reason })}
                  >
                    Confirm reject
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
