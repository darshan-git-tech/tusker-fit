import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { Button, Card, ErrorText, Field, inputCls } from '../components/ui'
import { configured, supabase } from '../lib/supabase'

export default function Login() {
  const { session, isAdmin } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  if (session && isAdmin) return <Navigate to="/" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) setError(new Error(error.message))
  }

  return (
    <div className="mx-auto mt-16 max-w-sm px-4">
      <img src="/logo.jpg" alt="Tusker Fit Mysuru" className="mb-6 w-full rounded-xl" />
      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <h1 className="text-xl font-extrabold">Admin login</h1>
          {!configured && (
            <p className="text-sm text-warn">Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.</p>
          )}
          <Field label="Email">
            <input
              className={inputCls}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <Field label="Password">
            <input
              className={inputCls}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          <ErrorText error={error} />
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Log in'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
