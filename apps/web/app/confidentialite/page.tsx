import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Politique de confidentialité — Kolo Brand Studio', robots: { index: true, follow: true } };

const SITE = 'https://kolobrandstudio.com/';
const MAJ = '22 décembre 2026';
const WA = { label: '+225 07 49 62 32 33', href: 'https://wa.me/2250749623233' };
const MAIL = 'xavier.kadjo@kolobrandstudio.com';

// Page publique exigée par Meta (WhatsApp Business Platform) et par la loi ivoirienne n° 2013-450 du 19 juin 2013.
export default function Confidentialite() {
  return <main className="mx-auto max-w-3xl px-6 py-16 leading-relaxed">
    <p className="text-sm text-muted">Kolo Brand Studio · Dernière mise à jour : {MAJ}</p>
    <h1 className="mt-2 text-3xl font-semibold">Politique de confidentialité</h1>
    <p className="mt-4">Kolo Brand Studio accompagne les entreprises dans leur stratégie de marque, de marketing et de développement commercial. Cette politique explique quelles données personnelles nous traitons lorsque vous échangez avec nous, notamment par e-mail, formulaire, SMS ou WhatsApp, pourquoi nous les traitons et quels sont vos droits.</p>

    <Section titre="1. Responsable du traitement">
      <p>Le responsable du traitement est Kolo Brand Studio, entreprise établie en Côte d'Ivoire. Pour toute question sur vos données, contactez-nous sur WhatsApp au <a className="underline" href={WA.href}>{WA.label}</a> ou par e-mail à <a className="underline" href={`mailto:${MAIL}`}>{MAIL}</a> ou via notre site : <a className="underline" href={SITE}>{SITE.replace('https://', '').replace(/\/$/, '')}</a>.</p>
    </Section>

    <Section titre="2. Données que nous traitons">
      <ul className="list-disc space-y-1 pl-6">
        <li>Identité et coordonnées : nom, prénom, adresse e-mail, numéro de téléphone, entreprise, fonction.</li>
        <li>Échanges : messages envoyés par e-mail, formulaire, SMS ou WhatsApp, et leur date.</li>
        <li>Relation commerciale : demandes de devis, rendez-vous, prestations, factures.</li>
        <li>Consentements : votre accord pour recevoir nos communications, et son historique.</li>
        <li>Statistiques d'envoi : remise, ouverture et clic sur nos messages, lorsque la messagerie le permet.</li>
      </ul>
      <p className="mt-2">Nous ne collectons jamais de données bancaires : les paiements éventuels sont traités par des prestataires agréés.</p>
    </Section>

    <Section titre="3. Pourquoi nous les utilisons">
      <ul className="list-disc space-y-1 pl-6">
        <li>Répondre à vos demandes et assurer le suivi de nos échanges (intérêt légitime ou mesures précontractuelles).</li>
        <li>Exécuter nos prestations et gérer la relation client (exécution du contrat).</li>
        <li>Vous envoyer nos informations et offres, uniquement avec votre consentement, retirable à tout moment.</li>
        <li>Respecter nos obligations légales, comptables et fiscales.</li>
      </ul>
    </Section>

    <Section titre="4. WhatsApp">
      <p>Lorsque vous nous écrivez sur WhatsApp, ou que vous acceptez d'y recevoir nos messages, nous utilisons la plateforme WhatsApp Business de Meta. Votre numéro, votre nom de profil et le contenu des messages sont alors traités par Meta conformément à sa propre politique de confidentialité. Nous n'envoyons de messages promotionnels qu'aux personnes qui l'ont accepté. Vous pouvez arrêter ces messages à tout moment en répondant « STOP ».</p>
    </Section>

    <Section titre="5. Destinataires et sous-traitants">
      <p>Vos données sont réservées aux équipes habilitées de Kolo Brand Studio. Elles sont hébergées et traitées par des prestataires techniques qui agissent sur nos instructions : hébergement de notre outil de gestion de la relation client, envoi d'e-mails (Brevo), messagerie WhatsApp (Meta) et envoi de SMS. Certains de ces prestataires sont situés hors de Côte d'Ivoire, notamment dans l'Union européenne et aux États-Unis ; ces transferts sont encadrés par des garanties contractuelles. Nous ne vendons jamais vos données.</p>
    </Section>

    <Section titre="6. Durée de conservation">
      <p>Les données des prospects sont conservées 3 ans après le dernier contact, celles des clients pendant la relation commerciale puis 3 ans. Les pièces comptables sont conservées 10 ans. Les consentements et désinscriptions sont conservés le temps nécessaire pour prouver le respect de vos choix.</p>
    </Section>

    <Section titre="7. Sécurité">
      <p>Les accès sont nominatifs et contrôlés, les connexions chiffrées, les informations sensibles chiffrées au repos, les actions journalisées et les données sauvegardées chaque jour.</p>
    </Section>

    <Section id="suppression" titre="8. Vos droits et la suppression de vos données">
      <p>Conformément à la loi ivoirienne n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel, vous disposez des droits suivants : accès, rectification, opposition, effacement et portabilité de vos données, ainsi que le retrait de votre consentement.</p>
      <p className="mt-2"><strong>Pour demander la suppression de vos données :</strong></p>
      <ol className="list-decimal space-y-1 pl-6">
        <li>Écrivez-nous sur WhatsApp au <a className="underline" href={WA.href}>{WA.label}</a>, par e-mail à <a className="underline" href={`mailto:${MAIL}`}>{MAIL}</a>, via notre site ou en répondant à l'un de nos messages, en précisant « Suppression de mes données » et le numéro ou l'adresse e-mail concerné.</li>
        <li>Nous vérifions votre identité, puis supprimons ou anonymisons vos données dans un délai d'un mois, sauf obligation légale de conservation.</li>
        <li>Nous vous confirmons la suppression.</li>
      </ol>
      <p className="mt-2">Pour ne plus recevoir nos e-mails, cliquez sur le lien de désinscription en bas de chaque message. Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir l'Autorité de Régulation des Télécommunications/TIC de Côte d'Ivoire (ARTCI).</p>
    </Section>

    <Section titre="9. Modifications">
      <p>Nous pouvons mettre à jour cette politique. La date de dernière mise à jour figure en haut de cette page.</p>
    </Section>

    <p className="mt-12 border-t border-line pt-6 text-sm text-muted">Kolo Brand Studio — Votre marque, visible et rentable.</p>
  </main>;
}

function Section({ titre, id, children }: { titre: string; id?: string; children: React.ReactNode }) {
  return <section id={id} className="mt-8"><h2 className="text-xl font-semibold">{titre}</h2><div className="mt-2">{children}</div></section>;
}
