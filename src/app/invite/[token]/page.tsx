'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Invitation } from '@/types'

type Step = 'loading' | 'preview' | 'auth' | 'joining' | 'error' | 'expired' | 'done'

export default function AcceptInvitePage() {
  const { token } = useParams<{ token: string }>()
  const router = useRouter()
  const [step, setStep] = useState<Step>('loading')
  const [invitation, setInvitation] = useState<Invitation | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup')
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    loadInvitation()
  }, [token])

  async function loadInvitation() {
    const res = await fetch(`/api/org/invite/${token}`)
    if (!res.ok) {
      setStep(res.status === 410 ? 'expired' : 'error')
      return
    }
    const data = await res.json()
    setInvitation(data.invitation)
    setEmail(data.invitation.email)

    // Check if already logged in
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      await joinOrg(token)
    } else {
      setStep('preview')
    }
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault()
    setAuthError('')
    const supabase = createClient()

    if (authMode === 'signup') {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      })
      if (error) { setAuthError(error.message); return }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) { setAuthError(error.message); return }
    }

    await joinOrg(token)
  }

  async function joinOrg(t: string) {
    setStep('joining')
    const res = await fetch(`/api/org/invite/${t}/accept`, { method: 'POST' })
    if (!res.ok) {
      const d = await res.json()
      setAuthError(d.error || 'Failed to join workspace')
      setStep('preview')
      return
    }
    setStep('done')
    setTimeout(() => router.push('/dashboard'), 1500)
  }

  if (step === 'loading') return (
    <div className="min-h-screen flex items-center justify-center text-gray-500 text-sm">
      Loading invitation…
    </div>
  )

  if (step === 'expired') return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <p className="text-lg font-semibold text-gray-800">Invitation expired</p>
        <p className="text-sm text-gray-500 mt-1">Ask the workspace admin to send a new invite.</p>
      </div>
    </div>
  )

  if (step === 'error') return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-sm text-red-600">Invalid or already used invitation link.</p>
    </div>
  )

  if (step === 'done') return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-sm text-green-600 font-medium">Joined! Redirecting to dashboard…</p>
    </div>
  )

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md">
        <div className="mb-6">
          <p className="text-xs text-gray-400 uppercase tracking-wide font-medium mb-1">You&apos;re invited</p>
          <h1 className="text-2xl font-bold text-gray-900">
            Join {invitation?.organization?.name || 'the workspace'}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            You&apos;ve been invited as <span className="font-medium capitalize">{invitation?.role}</span>
          </p>
        </div>

        <div className="flex gap-2 mb-5 border-b border-gray-100">
          {(['signup', 'login'] as const).map(mode => (
            <button
              key={mode}
              onClick={() => setAuthMode(mode)}
              className={`pb-2 text-sm font-medium border-b-2 transition-colors ${
                authMode === mode
                  ? 'border-green-600 text-green-700'
                  : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              {mode === 'signup' ? 'Create account' : 'Sign in'}
            </button>
          ))}
        </div>

        <form onSubmit={handleAuth} className="space-y-3">
          {authMode === 'signup' && (
            <input
              type="text"
              value={fullName}
              onChange={e => setFullName(e.target.value)}
              placeholder="Full name"
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          )}
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Email"
            required
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
          />
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Password"
            required
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
          />

          {authError && <p className="text-xs text-red-600">{authError}</p>}

          <button
            type="submit"
            className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 rounded-lg text-sm transition-colors"
          >
            {authMode === 'signup' ? 'Create account & join' : 'Sign in & join'}
          </button>
        </form>
      </div>
    </div>
  )
}
