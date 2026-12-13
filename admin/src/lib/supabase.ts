import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const configured = Boolean(url && key)

// Browser code only ever gets the publishable key. Never put the service_role key here.
export const supabase = createClient(
  url || 'https://placeholder.supabase.co',
  key || 'placeholder',
)

export type Role = 'member' | 'trainer' | 'admin'
export type Status = 'pending' | 'active' | 'rejected' | 'suspended'
export type PaymentMode = 'cash' | 'upi' | 'card' | 'other'

export type Profile = {
  id: string
  full_name: string
  phone: string | null
  email: string | null
  role: Role
  status: Status
  rejection_reason: string | null
  created_at: string
}

export type Membership = {
  id: string
  plan_name: string
  start_date: string
  end_date: string
  created_at: string
}

export type Member = Profile & {
  memberships: Pick<Membership, 'plan_name' | 'start_date' | 'end_date'>[]
}

export type Plan = {
  id: string
  name: string
  duration_days: number
  price: number
  active: boolean
}

export type Payment = {
  id: string
  amount: number
  mode: PaymentMode
  paid_on: string
  receipt_no: string | null
  note: string | null
  created_at: string
}

export type Banner = {
  id: string
  title: string
  image_url: string | null
  link_url: string | null
  starts_at: string
  ends_at: string | null
  active: boolean
  sort_order: number
}

export type Announcement = {
  id: string
  title: string
  body: string
  created_at: string
}

export function fail(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(error.message)
}
