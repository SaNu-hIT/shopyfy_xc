'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Search, Filter } from 'lucide-react'
import type { Conversation, ConversationStatus } from '@/types'
import { formatDistanceToNow } from 'date-fns'

const STATUS_TABS: { label: string; value: ConversationStatus | 'all' }[] = [
  { label: 'All',     value: 'all' },
  { label: 'Open',    value: 'open' },
  { label: 'Pending', value: 'pending' },
  { label: 'Closed',  value: 'closed' },
]

interface Props {
  selectedId?: string
  onSelect: (conv: Conversation) => void
}

export default function ConversationList({ selectedId, onSelect }: Props) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [status, setStatus] = useState<ConversationStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const load = useCallback(async (q?: string, s?: string) => {
    setLoading(true)
    const params = new URLSearchParams()
    if (s && s !== 'all') params.set('status', s)
    if (q) params.set('search', q)
    const res = await fetch(`/api/conversations?${params}`)
    if (res.ok) {
      const data = await res.json()
      setConversations(data.conversations)
    }
    setLoading(false)
  }, [])

  useEffect(() => { load(search, status) }, [status])

  useEffect(() => {
    clearTimeout(searchTimeout.current)
    searchTimeout.current = setTimeout(() => load(search, status), 300)
    return () => clearTimeout(searchTimeout.current)
  }, [search])

  // Real-time updates
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel('conversations-list')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'conversations',
      }, () => load(search, status))
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [search, status])

  return (
    <div className="flex flex-col h-full border-r border-gray-100">
      {/* Search */}
      <div className="p-3 border-b border-gray-100">
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search conversations…"
            className="w-full pl-8 pr-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:bg-white transition"
          />
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex border-b border-gray-100 px-1 pt-1">
        {STATUS_TABS.map(tab => (
          <button
            key={tab.value}
            onClick={() => setStatus(tab.value)}
            className={`flex-1 text-xs font-medium py-2 border-b-2 transition-colors ${
              status === tab.value
                ? 'border-green-600 text-green-700'
                : 'border-transparent text-gray-400 hover:text-gray-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center h-24 text-sm text-gray-400">
            Loading…
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-sm text-gray-400">
            <p>No conversations</p>
          </div>
        ) : (
          conversations.map(conv => {
            const contact = (conv as any).contacts
            const isSelected = conv.id === selectedId
            return (
              <button
                key={conv.id}
                onClick={() => onSelect(conv)}
                className={`w-full text-left px-4 py-3 border-b border-gray-50 hover:bg-gray-50 transition-colors ${
                  isSelected ? 'bg-green-50 border-l-2 border-l-green-500' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative shrink-0">
                      <div className="w-9 h-9 rounded-full bg-green-100 flex items-center justify-center text-sm font-semibold text-green-700">
                        {contact?.name?.[0]?.toUpperCase() || contact?.phone?.[0] || '?'}
                      </div>
                      {conv.status === 'open' && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">
                        {contact?.name || contact?.phone || 'Unknown'}
                      </p>
                      <p className="text-xs text-gray-400 truncate mt-0.5">
                        {conv.last_message_text || 'No messages yet'}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {conv.last_message_at && (
                      <p className="text-[10px] text-gray-400">
                        {formatDistanceToNow(new Date(conv.last_message_at), { addSuffix: false })}
                      </p>
                    )}
                    {conv.unread_count > 0 && (
                      <span className="inline-flex items-center justify-center w-4 h-4 bg-green-600 text-white text-[10px] font-bold rounded-full mt-1">
                        {conv.unread_count > 9 ? '9+' : conv.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}
