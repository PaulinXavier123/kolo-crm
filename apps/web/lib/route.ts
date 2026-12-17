'use client';
import { useParams, usePathname } from 'next/navigation';

/** Segment générique des pages dynamiques pré-générées pour l'hébergement statique (GitHub Pages). */
export const PLACEHOLDER = '_';

/**
 * Paramètres de la route courante. En hébergement statique, une seule page est générée par route dynamique
 * (par exemple /r/_/_) ; les vraies valeurs sont alors lues dans l'adresse affichée, segment par segment.
 */
export function useRouteParams<T extends Record<string, string>>(pattern: string): T {
  const params = (useParams() ?? {}) as Record<string, string>;
  const path = usePathname() ?? '/';
  if (!Object.values(params).includes(PLACEHOLDER)) return params as T;
  const segs = path.split('/').filter(Boolean);
  const out: Record<string, string> = { ...params };
  pattern.split('/').filter(Boolean).forEach((p, i) => {
    const m = /^\[(.+)\]$/.exec(p);
    if (m && segs[i]) out[m[1]] = decodeURIComponent(segs[i]);
  });
  return out as T;
}
