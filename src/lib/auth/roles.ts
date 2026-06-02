export type OrgRole = 'owner' | 'admin' | 'agent' | 'viewer'

const PERMISSIONS = {
  'org:delete':             ['owner'],
  'org:update':             ['owner', 'admin'],
  'settings:billing':       ['owner'],
  'settings:team':          ['owner', 'admin'],
  'broadcasts:send':        ['owner', 'admin'],
  'broadcasts:create':      ['owner', 'admin'],
  'contacts:delete':        ['owner', 'admin'],
  'contacts:create':        ['owner', 'admin', 'agent'],
  'contacts:edit':          ['owner', 'admin', 'agent'],
  'contacts:view':          ['owner', 'admin', 'agent', 'viewer'],
  'conversations:reply':    ['owner', 'admin', 'agent'],
  'conversations:assign':   ['owner', 'admin'],
  'conversations:close':    ['owner', 'admin', 'agent'],
  'conversations:view':     ['owner', 'admin', 'agent', 'viewer'],
  'pipelines:manage':       ['owner', 'admin'],
  'deals:create':           ['owner', 'admin', 'agent'],
  'deals:edit':             ['owner', 'admin', 'agent'],
  'automations:manage':     ['owner', 'admin'],
  'flows:manage':           ['owner', 'admin'],
  'ai:suggest':             ['owner', 'admin', 'agent'],
} as const

export type Permission = keyof typeof PERMISSIONS

export function can(role: OrgRole, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly string[]).includes(role)
}

export function roleLabel(role: OrgRole): string {
  return { owner: 'Owner', admin: 'Admin', agent: 'Agent', viewer: 'Viewer' }[role]
}

export const ROLE_OPTIONS: { value: OrgRole; label: string; description: string }[] = [
  { value: 'admin',  label: 'Admin',  description: 'Full access except billing and org deletion' },
  { value: 'agent',  label: 'Agent',  description: 'Can view and reply to conversations and manage contacts' },
  { value: 'viewer', label: 'Viewer', description: 'Read-only access to conversations and contacts' },
]
