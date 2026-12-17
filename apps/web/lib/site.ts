// Adresses de l'interface et de l'API.
// Mode habituel : interface et API sur le même domaine (BASE et API_BASE vides).
// Mode statique (GitHub Pages + API Supabase) : l'interface vit sous un sous-chemin (/kolo-crm) et appelle l'API sur un autre domaine,
// avec le cookie de session « Partitioned » et le jeton CSRF.
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/$/, '');
export const CROSS_SITE = !!API_BASE;
export const credentials: RequestCredentials = CROSS_SITE ? 'include' : 'same-origin';

/** Chemin courant de l'application, sans le sous-chemin de publication. */
export const appPath = () => (typeof window === 'undefined' ? '/' : location.pathname.slice(BASE.length) || '/');
/** Adresse complète d'une page de l'application, pour les redirections hors routeur. */
export const appHref = (p: string) => `${BASE}${p}`;
/** Adresse complète d'une ressource de l'API. */
export const apiUrl = (p: string) => `${API_BASE}${p}`;
