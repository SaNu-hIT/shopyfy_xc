'use client'

import { Copy, CheckCheck, X, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

interface Props {
  suggestion: string
  loading?: boolean
  onUse: (text: string) => void
  onDismiss: () => void
  onRegenerate: () => void
}

export default function AISuggestionCard({ suggestion, loading, onUse, onDismiss, onRegenerate }: Props) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    await navigator.clipboard.writeText(suggestion)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    toast.success('Copied to clipboard')
  }

  if (loading) {
    return (
      <div className="mx-3 mb-2 p-3 bg-purple-50 border border-purple-100 rounded-xl">
        <div className="flex items-center gap-2 text-xs text-purple-500">
          <div className="w-3 h-3 rounded-full border-2 border-purple-400 border-t-transparent animate-spin" />
          Generating suggestion…
        </div>
      </div>
    )
  }

  if (!suggestion) return null

  return (
    <div className="mx-3 mb-2 bg-purple-50 border border-purple-100 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-purple-100">
        <div className="flex items-center gap-1.5 text-xs text-purple-600 font-medium">
          <span>✨</span>
          <span>AI Suggestion</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onRegenerate}
            className="p-1 text-purple-400 hover:text-purple-600 transition-colors"
            title="Regenerate"
          >
            <RefreshCw size={12} />
          </button>
          <button
            onClick={copy}
            className="p-1 text-purple-400 hover:text-purple-600 transition-colors"
            title="Copy"
          >
            {copied ? <CheckCheck size={12} /> : <Copy size={12} />}
          </button>
          <button
            onClick={onDismiss}
            className="p-1 text-purple-400 hover:text-purple-600 transition-colors"
            title="Dismiss"
          >
            <X size={12} />
          </button>
        </div>
      </div>

      <div className="px-3 py-2.5">
        <p className="text-sm text-gray-700 leading-relaxed">{suggestion}</p>
      </div>

      <div className="px-3 pb-2.5">
        <button
          onClick={() => onUse(suggestion)}
          className="w-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-medium py-1.5 rounded-lg transition-colors"
        >
          Use this reply
        </button>
      </div>
    </div>
  )
}
