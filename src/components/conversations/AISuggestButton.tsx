'use client'

import { useState } from 'react'
import { Sparkles, ChevronDown } from 'lucide-react'
import { toast } from 'sonner'
import AISuggestionCard from './AISuggestionCard'

const TONES = [
  { value: 'professional', label: 'Professional' },
  { value: 'friendly',     label: 'Friendly' },
  { value: 'concise',      label: 'Concise' },
  { value: 'empathetic',   label: 'Empathetic' },
]

interface Props {
  conversationId: string
  onSuggestion: (text: string) => void
}

export default function AISuggestButton({ conversationId, onSuggestion }: Props) {
  const [tone, setTone] = useState('professional')
  const [loading, setLoading] = useState(false)
  const [suggestion, setSuggestion] = useState('')
  const [showCard, setShowCard] = useState(false)
  const [showTonePicker, setShowTonePicker] = useState(false)

  async function generate() {
    setLoading(true)
    setShowCard(true)
    setSuggestion('')
    try {
      const res = await fetch('/api/ai/suggest-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId, tone }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'AI suggestion failed')
        setShowCard(false)
      } else {
        setSuggestion(data.suggestion)
      }
    } catch {
      toast.error('Failed to get AI suggestion')
      setShowCard(false)
    }
    setLoading(false)
  }

  function handleUse(text: string) {
    onSuggestion(text)
    setShowCard(false)
    setSuggestion('')
  }

  return (
    <div className="relative">
      {showCard && (
        <div className="absolute bottom-full right-0 mb-1 w-80 z-50">
          <AISuggestionCard
            suggestion={suggestion}
            loading={loading}
            onUse={handleUse}
            onDismiss={() => { setShowCard(false); setSuggestion('') }}
            onRegenerate={generate}
          />
        </div>
      )}

      <div className="flex items-center gap-0 border border-gray-200 rounded-lg overflow-hidden">
        <button
          onClick={generate}
          disabled={loading}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-purple-600 hover:bg-purple-50 transition-colors disabled:opacity-50 font-medium"
        >
          <Sparkles size={12} />
          AI Suggest
        </button>
        <div className="w-px h-4 bg-gray-200" />
        <div className="relative">
          <button
            onClick={() => setShowTonePicker(o => !o)}
            className="flex items-center gap-1 px-2 py-1.5 text-xs text-gray-400 hover:text-gray-600 hover:bg-gray-50 transition-colors"
          >
            <span className="capitalize">{tone}</span>
            <ChevronDown size={11} />
          </button>
          {showTonePicker && (
            <div className="absolute right-0 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 py-1 w-36">
              {TONES.map(t => (
                <button
                  key={t.value}
                  onClick={() => { setTone(t.value); setShowTonePicker(false) }}
                  className={`w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50 transition-colors ${
                    tone === t.value ? 'text-purple-600 font-medium' : 'text-gray-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
