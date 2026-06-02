import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCurrentMembership } from '@/lib/auth/org'

// PATCH /api/conversations/[id] — update status or assignment
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const membership = await getCurrentMembership()
  if (!membership) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await req.json()
  const supabase = await createClient()

  const allowed: Record<string, unknown> = {}
  if ('status' in body) allowed.status = body.status
  if ('assigned_to' in body) allowed.assigned_to = body.assigned_to

  if (Object.keys(allowed).length === 0) {
    return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('conversations')
    .update(allowed)
    .eq('id', id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ conversation: data })
}
