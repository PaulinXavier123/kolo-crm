'use client';
import { useEffect } from 'react';
import { getCsrf } from '@/lib/api';
import { apiUrl, appPath, credentials } from '@/lib/site';

// Règle 30 — mesure de la vitesse réelle chez les utilisateurs (Core Web Vitals), sans bibliothèque tierce.
// Une mesure par chargement de page : LCP, FCP, TTFB, CLS et INP (pire interaction de la visite).
// Envoi à la fermeture ou au masquage de l'onglet, avec fetch keepalive (cookie de session + jeton CSRF).
export default function WebVitals() {
  useEffect(() => {
    if (typeof PerformanceObserver === 'undefined') return;
    const page = appPath();
    const m: Record<string, number> = {};
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (nav) m.TTFB = nav.responseStart;
    const observers: PerformanceObserver[] = [];
    const observe = (type: string, cb: (e: any) => void, opts: Record<string, unknown> = {}) => {
      try { const o = new PerformanceObserver((l) => l.getEntries().forEach(cb)); o.observe({ type, buffered: true, ...opts } as PerformanceObserverInit); observers.push(o); } catch { /* type non pris en charge par ce navigateur */ }
    };
    observe('paint', (e) => { if (e.name === 'first-contentful-paint') m.FCP = e.startTime; });
    observe('largest-contentful-paint', (e) => { m.LCP = e.startTime; });
    let cls = 0; observe('layout-shift', (e) => { if (!e.hadRecentInput) { cls += e.value; m.CLS = cls; } });
    observe('event', (e) => { if (e.interactionId) m.INP = Math.max(m.INP ?? 0, e.duration); }, { durationThreshold: 16 });

    let sent = false;
    const send = () => {
      if (sent || document.visibilityState !== 'hidden') return;
      const csrf = getCsrf(); const metrics = Object.entries(m).map(([name, value]) => ({ name, value: Math.round(value * 1000) / 1000 }));
      if (!csrf || !metrics.length) return;
      sent = true;
      const conn = (navigator as any).connection?.effectiveType as string | undefined;
      fetch(apiUrl('/api/v1/rum'), {
        method: 'POST', keepalive: true, credentials,
        headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
        body: JSON.stringify({ page, connection: conn, device: matchMedia('(max-width: 768px)').matches ? 'mobile' : 'desktop', metrics }),
      }).catch(() => {});
    };
    document.addEventListener('visibilitychange', send);
    window.addEventListener('pagehide', send);
    return () => { observers.forEach((o) => o.disconnect()); document.removeEventListener('visibilitychange', send); window.removeEventListener('pagehide', send); };
  }, []);
  return null;
}
