'use client'

import { useEffect, useState, useRef } from 'react'
import { UserCircle, ChevronDown, X } from 'lucide-react'
import type { OrganizationMember } from '@/types'

interface Props {
  conversationId: string
  assignedTo?: string | null
  onAssigned?: (userId: string | null) => void
  disabled?: boolean
}

export default function AssigneeDropdown({ conversationId, assignedTo, onAssigned, disabled }: Props) {
  const [open, setOpen] = useState(false)
  const [members, setMembers] = useState<OrganizationMember[]>([])
  const [saving, setSaving] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetch('/api/org/members')
      .then(r => r.json())
      .then(d => setMembers(d.members ?? []))
  }, [])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const assigned = members.find(m => m.user_id === assignedTo)
  const assignedProfile = (assigned as any)?.profiles

  async function assign(userId: string | null) {
    setSaving(true)
    setOpen(false)
    await fetch(`/api/conversations/${conversationId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assigned_to: userId }),
    })
    onAssigned?.(userId)
    setSaving(false)
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => !disabled && setOpen(o => !o)}
        disabled={disabled || saving}
        className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 border border-gray-200 hover:border-gray-300 rounded-lg px-2.5 py-1.5 transition-colors disabled:opacity-50"
      >
        <UserCircle size={13} />
        <span className="max-w-[90px] truncate">
          {assigned ? (assignedProfile?.full_name || assignedProfile?.email || 'Assigned') : 'Unassigned'}
        </span>
        <ChevronDown size={11} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-gray-200 rounded-xl shadow-lg z-50 py-1">
          <button
            onClick={() => assign(null)}
            className="w-full text-left px-3 py-2 text-xs text-gray-500 hover:bg-gray-50 flex items-center gap-2"
          >
            <X size={12} /> Unassign
          </button>
          <div className="border-t border-gray-100 my-1" />
          {members.map(m => {
            const p = (m as any).profiles
            return (
              <button
                key={m.id}
                onClick={() => assign(m.user_id)}
                className={`w-full text-left px-3 py-2 text-xs hover:bg-gray-50 flex items-center gap-2 ${
                  m.user_id === assignedTo ? 'text-green-700 font-medium' : 'text-gray-700'
                }`}
              >
                <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center text-[10px] font-semibold text-green-700 shrink-0">
                  {p?.full_name?.[0]?.toUpperCase() || '?'}
                </div>
                <span className="truncate">{p?.full_name || p?.email || '—'}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
