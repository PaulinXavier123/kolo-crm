// RBAC : permissions « module:action ». '*' = administrateur principal.
export const MODULES = ['crm', 'sales', 'marketing', 'automation', 'conversations', 'support', 'ecommerce', 'payments', 'loyalty', 'data', 'analytics', 'integrations', 'admin', 'ai'] as const;
export const ACTIONS = ['read', 'create', 'update', 'delete', 'export'] as const;
export type Module = (typeof MODULES)[number];
export type Action = (typeof ACTIONS)[number];

const all = (mods: readonly string[], acts: readonly string[] = ACTIONS) => mods.flatMap((m) => acts.map((a) => `${m}:${a}`));
const readAll = all(MODULES.filter((m) => m !== 'admin'), ['read']);

export const SYSTEM_ROLES: { key: string; name: string; permissions: string[] }[] = [
  { key: 'owner', name: 'Administrateur principal', permissions: ['*'] },
  { key: 'sysadmin', name: 'Administrateur système', permissions: [...all(['admin', 'integrations', 'data']), ...readAll] },
  { key: 'direction', name: 'Direction générale', permissions: [...readAll, ...all(MODULES.filter((m) => m !== 'admin'), ['export']), 'admin:read'] },
  { key: 'sales_manager', name: 'Responsable commercial', permissions: [...readAll, ...all(['crm', 'sales', 'conversations']), 'analytics:export', 'ai:create'] },
  { key: 'marketing_manager', name: 'Responsable marketing', permissions: [...readAll, ...all(['crm', 'marketing', 'automation', 'data']), 'analytics:export', 'ai:create'] },
  { key: 'communication_manager', name: 'Responsable communication', permissions: [...readAll, ...all(['marketing', 'conversations']), 'crm:update', 'ai:create'] },
  { key: 'cs_manager', name: 'Responsable relation client', permissions: [...readAll, ...all(['support', 'conversations', 'loyalty']), 'crm:create', 'crm:update', 'ai:create'] },
  { key: 'sales_rep', name: 'Commercial', permissions: [...readAll, ...all(['crm', 'sales'], ['read', 'create', 'update']), 'conversations:create', 'conversations:update', 'ai:create'] },
  { key: 'account_manager', name: 'Chargé de clientèle', permissions: [...readAll, ...all(['support', 'conversations'], ['read', 'create', 'update']), 'crm:update', 'ai:create'] },
  { key: 'collaborator', name: 'Collaborateur', permissions: [...readAll, 'crm:create', 'crm:update', 'sales:create', 'sales:update'] },
  { key: 'analyst', name: 'Analyste', permissions: [...readAll, 'analytics:create', 'analytics:export', 'data:export'] },
  { key: 'readonly', name: 'Lecture seule', permissions: readAll },
];

export function can(perms: string[], module: string, action: string) {
  return perms.includes('*') || perms.includes(`${module}:${action}`);
}
