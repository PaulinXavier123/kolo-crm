'use client';
import { useState } from 'react';
import { useMe } from '@/lib/hooks';
import { Card, Label, PageHeader, Select, Textarea } from '@/components/ui';
import AiBox from '@/components/panels/AiBox';

const FEATURES: [string, string, string][] = [
  ['write', 'Rédaction', 'Rédige un e-mail de présentation de l’offre d’audit de marque Kolo pour un dirigeant de PME à Abidjan.'],
  ['campaign', 'Création de campagne', 'Propose une campagne de 3 e-mails pour réactiver les prospects inactifs depuis 90 jours.'],
  ['subject_lines', 'Objets d’e-mails', 'Campagne : audit de marque offert aux 10 premières entreprises du mois.'],
  ['rephrase', 'Reformulation', 'Reformule de manière plus professionnelle : « on peut vous aider pour votre logo et vos réseaux ».'],
  ['sales_analysis', 'Analyse commerciale', 'Analyse mon pipeline et dis-moi où concentrer les efforts cette semaine.'],
  ['follow_up', 'Suggestion de relance', 'Relance un prospect qui n’a pas répondu à notre devis depuis 10 jours.'],
  ['segment_help', 'Aide à la segmentation', 'Quels segments créer pour cibler les entreprises prêtes à investir dans leur marque ?'],
  ['report_question', 'Interroger les rapports', 'Quelle source d’acquisition apporte le plus de clients ?'],
];
export default function AiPage() {
  const { data: me } = useMe(); const [f, setF] = useState(0); const [prompt, setPrompt] = useState(FEATURES[0][2]);
  return <div className="max-w-3xl">
    <PageHeader title="Assistant IA" subtitle="Les réponses s’affichent au fil de l’eau. Les données personnelles sont masquées avant envoi au fournisseur ; chaque appel est journalisé." />
    {!me?.ai_enabled ? <Card><p className="text-sm">Les fonctions IA sont désactivées pour cet espace (Administration → Paramètres).</p></Card> : <Card>
      <label className="mb-4 block"><Label>Fonction</Label><Select value={f} onChange={(e) => { const i = Number(e.target.value); setF(i); setPrompt(FEATURES[i][2]); }}>{FEATURES.map(([, l], i) => <option key={l} value={i}>{l}</option>)}</Select></label>
      <label className="mb-4 block"><Label>Votre demande</Label><Textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} className="min-h-28" /></label>
      <AiBox key={f} feature={FEATURES[f][0]} prompt={prompt} label="Lancer" />
      <p className="mt-4 text-xs text-muted">Garde-fou : l’assistant propose, il n’agit jamais seul (aucun envoi, paiement ou suppression sans validation humaine).</p>
    </Card>}
  </div>;
}
