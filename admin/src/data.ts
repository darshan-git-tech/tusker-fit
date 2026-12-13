import { useQuery } from '@tanstack/react-query'
import {
  fail,
  supabase,
  type Announcement,
  type Banner,
  type Member,
  type Payment,
  type Plan,
  type Role,
  type Status,
} from './lib/supabase'

export function useMembers() {
  return useQuery({
    queryKey: ['members'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select(
          'id, full_name, phone, email, role, status, rejection_reason, created_at, memberships!member_id(plan_name, start_date, end_date)',
        )
        .order('created_at', { ascending: false })
      fail(error)
      return data as unknown as Member[]
    },
  })
}

export function usePlans() {
  return useQuery({
    queryKey: ['plans'],
    queryFn: async () => {
      const { data, error } = await supabase.from('membership_plans').select('*').order('duration_days')
      fail(error)
      return data as Plan[]
    },
  })
}

export function useBanners() {
  return useQuery({
    queryKey: ['banners'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('banners')
        .select('*')
        .order('sort_order')
        .order('created_at', { ascending: false })
      fail(error)
      return data as Banner[]
    },
  })
}

export function useAnnouncements() {
  return useQuery({
    queryKey: ['announcements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('announcements')
        .select('id, title, body, created_at')
        .order('created_at', { ascending: false })
        .limit(50)
      fail(error)
      return data as Announcement[]
    },
  })
}

export function useMonthPayments() {
  return useQuery({
    queryKey: ['payments', 'month'],
    queryFn: async () => {
      const now = new Date()
      const first = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
      const { data, error } = await supabase.from('payments').select('amount').gte('paid_on', first)
      fail(error)
      return (data as Pick<Payment, 'amount'>[]).reduce((s, p) => s + Number(p.amount), 0)
    },
  })
}

export async function updateProfile(
  id: string,
  patch: { status?: Status; role?: Role; rejection_reason?: string | null },
) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', id)
  fail(error)
}
