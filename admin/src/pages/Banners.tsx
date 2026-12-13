import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { Badge, Button, Card, Empty, ErrorText, Field, Input, PageHeader, Spinner } from '../components/ui'
import { useBanners } from '../data'
import { fmtDate, toLocalInput } from '../lib/format'
import { fail, supabase, type Banner } from '../lib/supabase'

const MAX_BYTES = 3 * 1024 * 1024

export default function Banners() {
  const qc = useQueryClient()
  const banners = useBanners()
  const fileRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  const [link, setLink] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [starts, setStarts] = useState(() => toLocalInput(new Date()))
  const [ends, setEnds] = useState('')
  const [order, setOrder] = useState('0')

  const refresh = () => qc.invalidateQueries({ queryKey: ['banners'] })

  const create = useMutation({
    mutationFn: async () => {
      if (!title.trim()) throw new Error('Enter a title')
      let imageUrl: string | null = null
      if (file) {
        if (!file.type.startsWith('image/')) throw new Error('Choose an image file')
        if (file.size > MAX_BYTES) throw new Error('Image must be under 3 MB')
        const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
        const path = `${crypto.randomUUID()}.${ext}`
        const { error } = await supabase.storage.from('banners').upload(path, file, { contentType: file.type })
        fail(error)
        imageUrl = supabase.storage.from('banners').getPublicUrl(path).data.publicUrl
      }
      const url = link.trim()
      if (url && !/^https?:\/\//i.test(url)) throw new Error('Link must start with http:// or https://')
      const { error } = await supabase.from('banners').insert({
        title: title.trim(),
        image_url: imageUrl,
        link_url: url || null,
        starts_at: new Date(starts).toISOString(),
        ends_at: ends ? new Date(ends).toISOString() : null,
        sort_order: Math.round(Number(order)) || 0,
      })
      fail(error)
    },
    onSuccess: () => {
      setTitle('')
      setLink('')
      setFile(null)
      setEnds('')
      setOrder('0')
      if (fileRef.current) fileRef.current.value = ''
      refresh()
    },
  })

  const toggle = useMutation({
    mutationFn: async (b: Banner) => {
      const { error } = await supabase.from('banners').update({ active: !b.active }).eq('id', b.id)
      fail(error)
    },
    onSuccess: refresh,
  })

  const remove = useMutation({
    mutationFn: async (b: Banner) => {
      const { error } = await supabase.from('banners').delete().eq('id', b.id)
      fail(error)
      const marker = '/banners/'
      const idx = b.image_url?.indexOf(marker) ?? -1
      if (b.image_url && idx >= 0) {
        // best effort: a leftover file is harmless
        await supabase.storage.from('banners').remove([b.image_url.slice(idx + marker.length)])
      }
    },
    onSuccess: refresh,
  })

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    create.mutate()
  }

  const now = Date.now()
  const live = (b: Banner) =>
    b.active && new Date(b.starts_at).getTime() <= now && (!b.ends_at || new Date(b.ends_at).getTime() >= now)

  return (
    <>
      <PageHeader title="Banners & ads" />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="h-fit lg:order-2">
          <form onSubmit={onSubmit} className="space-y-3">
            <h2 className="font-bold">New banner</h2>
            <Field label="Title">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </Field>
            <Field label="Image (wide, under 3 MB)">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-brand file:px-3 file:py-2 file:font-semibold file:text-black"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </Field>
            <Field label="Link (optional)">
              <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" />
            </Field>
            <Field label="Show from">
              <Input type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} required />
            </Field>
            <Field label="Show until (optional)">
              <Input type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} />
            </Field>
            <Field label="Order (lower shows first)">
              <Input type="number" value={order} onChange={(e) => setOrder(e.target.value)} />
            </Field>
            <ErrorText error={create.error} />
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? 'Uploading…' : 'Publish banner'}
            </Button>
          </form>
        </Card>

        <div className="space-y-3 lg:order-1 lg:col-span-2">
          <ErrorText error={banners.error ?? toggle.error ?? remove.error} />
          {banners.isLoading ? (
            <Spinner />
          ) : (banners.data ?? []).length === 0 ? (
            <Card>
              <Empty>No banners yet. Published banners appear on every active member's Home screen.</Empty>
            </Card>
          ) : (
            (banners.data ?? []).map((b) => (
              <Card key={b.id} className="flex flex-col gap-4 sm:flex-row">
                {b.image_url ? (
                  <img src={b.image_url} alt="" className="h-28 w-full rounded-lg object-cover sm:w-56" />
                ) : (
                  <div className="flex h-28 w-full items-center justify-center rounded-lg border border-line text-xs text-muted sm:w-56">
                    No image
                  </div>
                )}
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold">{b.title}</h3>
                    <Badge tone={live(b) ? 'ok' : 'muted'}>{live(b) ? 'live' : b.active ? 'scheduled / ended' : 'hidden'}</Badge>
                  </div>
                  <p className="text-xs text-muted">
                    {fmtDate(b.starts_at)} → {b.ends_at ? fmtDate(b.ends_at) : 'no end'} · order {b.sort_order}
                  </p>
                  {b.link_url && <p className="truncate text-xs text-brand">{b.link_url}</p>}
                  <div className="flex gap-3 pt-1">
                    <button className="text-xs text-muted hover:underline" onClick={() => toggle.mutate(b)}>
                      {b.active ? 'Hide' : 'Show'}
                    </button>
                    <button
                      className="text-xs text-bad hover:underline"
                      onClick={() => {
                        if (window.confirm(`Delete banner "${b.title}"?`)) remove.mutate(b)
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </>
  )
}
