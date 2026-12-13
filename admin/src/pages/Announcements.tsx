import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth'
import { Button, Card, Empty, ErrorText, Field, Input, PageHeader, Spinner, Textarea } from '../components/ui'
import { useAnnouncements } from '../data'
import { fmtDate } from '../lib/format'
import { fail, supabase } from '../lib/supabase'

export default function Announcements() {
  const { session } = useAuth()
  const qc = useQueryClient()
  const list = useAnnouncements()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')

  const refresh = () => qc.invalidateQueries({ queryKey: ['announcements'] })

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('announcements')
        .insert({ title: title.trim(), body: body.trim(), sent_by: session?.user.id })
      fail(error)
    },
    onSuccess: () => {
      setTitle('')
      setBody('')
      refresh()
    },
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('announcements').delete().eq('id', id)
      fail(error)
    },
    onSuccess: refresh,
  })

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    create.mutate()
  }

  return (
    <>
      <PageHeader title="Announcements" />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="h-fit lg:order-2">
          <form onSubmit={onSubmit} className="space-y-3">
            <h2 className="font-bold">New announcement</h2>
            <Field label="Title">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={100} />
            </Field>
            <Field label="Message">
              <Textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} required maxLength={1000} />
            </Field>
            <ErrorText error={create.error} />
            <Button type="submit" disabled={create.isPending}>
              Post to all members
            </Button>
            <p className="text-xs text-muted">
              Shown on every active member's Home screen. Push notifications are not enabled yet, so members see it when they open the app.
            </p>
          </form>
        </Card>

        <div className="space-y-3 lg:order-1 lg:col-span-2">
          <ErrorText error={list.error ?? remove.error} />
          {list.isLoading ? (
            <Spinner />
          ) : (list.data ?? []).length === 0 ? (
            <Card>
              <Empty>Nothing posted yet.</Empty>
            </Card>
          ) : (
            (list.data ?? []).map((a) => (
              <Card key={a.id} className="space-y-1">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-bold">{a.title}</h3>
                  <span className="shrink-0 text-xs text-muted">{fmtDate(a.created_at)}</span>
                </div>
                <p className="whitespace-pre-wrap text-sm text-muted">{a.body}</p>
                <button
                  className="pt-1 text-xs text-bad hover:underline"
                  onClick={() => {
                    if (window.confirm(`Delete "${a.title}"?`)) remove.mutate(a.id)
                  }}
                >
                  Delete
                </button>
              </Card>
            ))
          )}
        </div>
      </div>
    </>
  )
}
