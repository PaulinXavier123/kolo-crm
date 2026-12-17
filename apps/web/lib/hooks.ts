'use client';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, setCsrf } from './api';

export type Me = { id: string; name: string; email: string; role: string; role_name: string; permissions: string[]; workspace_name: string; currency: string; ai_enabled: boolean; mfa_enabled: boolean; csrf_token: string };

/** Utilisateur courant : un seul appel partagé par tous les composants (règle 3). */
export function useMe() {
  return useQuery({
    queryKey: ['me'], staleTime: 5 * 60_000, retry: false,
    queryFn: async () => { const me = await api<Me>('/auth/me'); setCsrf(me.csrf_token); return me; },
  });
}
export function can(me: Me | undefined, module: string, action = 'read') {
  if (!me) return false;
  return me.permissions.includes('*') || me.permissions.includes(`${module}:${action}`);
}

export type FieldMeta = { name: string; type: string; values?: string[]; required?: boolean; ref?: string };
export type ResourceMeta = { name: string; module: string; label: string; softDelete: boolean; fields: FieldMeta[]; list: string[]; filters: string[]; sorts: string[]; search: boolean; readOnly: boolean; noCreate: boolean };
export function useMeta() {
  return useQuery({ queryKey: ['meta'], staleTime: Infinity, queryFn: () => api<ResourceMeta[]>('/meta/resources') });
}
export function useResourceMeta(name: string) {
  const m = useMeta();
  return { ...m, data: m.data?.find((r) => r.name === name) };
}

/** Règle 4 : on attend la fin de la frappe avant d'interroger le serveur. */
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function useUsers() {
  return useQuery({ queryKey: ['users-directory'], staleTime: 5 * 60_000, queryFn: () => api<{ id: string; name: string }[]>('/users/directory') });
}
