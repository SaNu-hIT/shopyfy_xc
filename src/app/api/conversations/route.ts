import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentMembership } from '@/lib/auth/org'

// GET /api/conversations?status=open&assigned_to=me&search=bob&page=0
export async function GET(req: Request) {
  const membership = await getCurrentMembership()
  if (!membership) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const supabase = await createClient()
  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status') // open | pending | closed | null (all)
  const assignedTo = searchParams.get('assigned_to') // user_id | 'me' | 'unassigned'
  const search = searchParams.get('search')
  const page = parseInt(searchParams.get('page') || '0')
  const PAGE_SIZE = 30

  let query = supabase
    .from('conversations')
    .select(`
      id, status, assigned_to, last_message_text, last_message_at,
      unread_count, created_at, updated_at,
      contacts(id, name, phone, email, avatar_url)
    `, { count: 'exact' })
    .order('last_message_at', { ascending: false, nullsFirst: false })
    .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)

  if (status) query = query.eq('status', status)

  if (assignedTo === 'me') {
    query = query.eq('assigned_to', membership.user_id)
  } else if (assignedTo === 'unassigned') {
    query = query.is('assigned_to', null)
  } else if (assignedTo) {
    query = query.eq('assigned_to', assignedTo)
  }

  if (search) {
    query = query.or(`last_message_text.ilike.%${search}%,contacts.name.ilike.%${search}%,contacts.phone.ilike.%${search}%`)
  }

  const { data, error, count } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ conversations: data ?? [], total: count ?? 0 })
}
