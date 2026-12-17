'use client';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button, Card, Textarea, useToast } from '../ui';

// Numéro au format international sans « + » (les numéros ivoiriens à 10 chiffres reçoivent l'indicatif 225).
export function waNumber(raw?: string | null): string | null {
  if (!raw) return null;
  let d = String(raw).replace(/[^\d]/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 10 && /^0[1579]/.test(d)) d = '225' + d;
  return d.length >= 8 ? d : null;
}

// Écrire à un contact depuis son propre WhatsApp (lien wa.me), sans l'API Meta. L'envoi est tracé dans l'historique.
export default function WhatsAppQuick({ id, row }: { id: string; row: any }) {
  const qc = useQueryClient(); const toast = useToast();
  const num = waNumber(row.phone);
  const [text, setText] = useState(`Bonjour${row.first_name ? ` ${row.first_name}` : ''}, `);
  const open = () => {
    if (!num) return;
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    api('/activities', { body: { type: 'whatsapp', subject: 'Message WhatsApp ouvert depuis le CRM', body: text.slice(0, 2000), contact_id: id } })
      .then(() => qc.invalidateQueries({ queryKey: ['contacts', id, 'timeline'] }))
      .catch(() => toast('WhatsApp ouvert, mais l’historique n’a pas pu être mis à jour.', 'error'));
  };
  return <Card title="WhatsApp">
    {!num ? <p className="text-sm text-muted">Ajoutez un numéro de téléphone à ce contact pour lui écrire sur WhatsApp.</p> : <div className="space-y-3">
      {row.whatsapp_consent === false && <p className="rounded-xl bg-rose p-3 text-sm">Ce contact n’a pas donné son accord pour WhatsApp : réservez ce canal aux échanges qu’il a sollicités.</p>}
      <Textarea value={text} onChange={(e) => setText(e.target.value)} aria-label="Message WhatsApp" />
      <div className="flex flex-wrap items-center gap-3"><Button onClick={open}>Écrire sur WhatsApp</Button><span className="text-xs text-muted">Ouvre WhatsApp avec le +{num}. Vous envoyez le message depuis votre téléphone ou WhatsApp Web ; l’échange est noté dans l’historique.</span></div>
    </div>}
  </Card>;
}
